// Summarize observed resolution routes, not rules correctness. A card whose
// ability never triggered cannot be certified from a capture. Older captures
// lack stack IDs and enactor seat metadata; keep those values unknown.
export const auditGameCapture = (capture) => {
  const entries = Array.isArray(capture?.entries) ? capture.entries : [];
  const cards = new Map();
  const review = [];
  const rowFor = (name) => {
    if (!cards.has(name)) cards.set(name, { name, engineEvents: 0, judge: 0, seats: new Set() });
    return cards.get(name);
  };
  for (const [index, entry] of entries.entries()) {
    if (entry.kind === 'ai-request' && entry.purpose === 'enactor') {
      const name = String(entry.prompt || '').match(/RESOLVING CARD:\s*\n- Name: "([^"\n]+)"/)?.[1] || 'Unknown card';
      const row = rowFor(name);
      row.judge++;
      if (entry.seat) row.seats.add(entry.seat);
      if (/was targeted, but is no longer in any public zone/.test(entry.prompt || '')) {
        review.push({ entry: index, kind: 'Target lookup', message: `${name}: the AI judge was told the target was missing. Check the stack and preceding zone changes.` });
      }
    }
    if (entry.kind === 'log') {
      const line = String(entry.line || '');
      // These identify engine log events, including trigger scheduling and
      // disposal after AI resolution. They do NOT identify a scripted route.
      // A cast, payment or judge's narration is not a resolution event.
      const match = line.match(/^\[(?:Spell|Ability|Ability\/Trigger|Trigger|Stack Resolve)\]\s*"([^"\n]+)"/);
      if (match) rowFor(match[1]).engineEvents++;
      if (/\[(?:Validator|Fizzle)\]|\b(?:unhandled|unsupported|not implemented|no legal target|does nothing)\b|\[Enactor\].*(?:Could not resolve|Running standard resolution)/i.test(line)) {
        review.push({ entry: index, kind: 'Game log', message: line });
      }
    }
    // 0.51.0 — fix pass 2: an AI seat's refused action is no longer a game
    // log line (it named cards from the seat's hidden hand); the table records
    // it in the capture as a `validator` entry instead (Tabletop's
    // `noteRefusals`), and it is reviewed exactly as the log line was.
    if (entry.kind === 'validator') {
      review.push({ entry: index, kind: 'Validator', message: `${entry.seat ? `${entry.seat}: ` : ''}${String(entry.line || '')}` });
    }
    // 0.96.0 — a capture can now hold Brew Night's calls beside a match's
    // (`purpose: 'hangout'`). A guest at the deckbuilding table who failed to
    // answer is not something that went wrong in the game this report is
    // about, so that one kind of error is left out of the review. So is a
    // failed connection test (0.101), which the player asked for and was told.
    if ((entry.kind === 'ai-error' && !['hangout', 'connection-test'].includes(entry.purpose)) || entry.kind === 'error') {
      review.push({ entry: index, kind: 'Error', message: String(entry.message || entry.error || 'Error recorded; inspect this capture entry.') });
    }
  }
  return {
    version: capture?.version || 'unknown', entries: entries.length,
    partial: !entries.some(e => e.kind === 'session' && /capture started|capture resumed/.test(e.message || '')),
    cards: [...cards.values()].map(r => ({ ...r, seats: [...r.seats] }))
      .sort((a, b) => b.judge - a.judge || a.name.localeCompare(b.name)),
    review
  };
};

const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
export const formatGameAudit = (audit) => {
  const lines = [
    '# Playtest mechanics report', '',
    `App ${audit.version}; ${audit.entries} captured events. ${audit.partial ? 'Only a rolling portion of the game is available.' : 'Capture start is present; events before capture began are unavailable.'}`,
    '',
    'Engine log events include trigger scheduling and disposal after resolution; they do not prove that an effect was scripted or correct. AI judge calls require review; they are not automatically failures. Cards with no matching log events or judge requests are absent.',
    '', '| Card / ability | Engine log events | AI judge calls | Judge seat |', '| --- | ---: | ---: | --- |',
    ...audit.cards.map(r => `| ${cell(r.name)} | ${r.engineEvents} | ${r.judge} | ${r.seats.join(', ') || '—'} |`),
    '', '## Events to review', '',
    ...(audit.review.length ? audit.review.map(r => `- Entry ${r.entry} (${r.kind}): ${cell(r.message)}`) : ['No explicit failures or missing-target claims were found in this capture.']),
    '', 'Entry numbers are zero-based indexes into the JSON entries array. A refusal or fizzle can be correct rules enforcement; inspect the surrounding events before treating it as a bug.', ''
  ];
  return lines.join('\n');
};
