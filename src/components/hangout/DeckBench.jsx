import { useMemo, useState } from 'react';
import {
  Check, ChevronDown, ChevronsLeft, CircleHelp, Crown, Handshake, MessageCircle, Minus, Pencil, Plus, Sparkles, Tag, Undo2, Wand2, X
} from 'lucide-react';
import CardHover from '../CardHover';
import { ManaText } from '../CardActionMenu';
import CardFace from './CardFace.jsx';
import GuestDot from './GuestDot';
import { ROLES } from '../../services/hangoutTypes';
import { backgroundOf, commanderOf, identityOf } from '../../services/hangoutConstraints';
import { secondCommanderLabel } from '../../engine/commanderPermission';
import { deckNameOf, largestGap } from '../../services/deckRules';
import {
  FULL_DECK, ROLE_WORDS, RULE_ZERO_NOTE, backgroundChoices, basicsReport, benchRows, countLine, curveBars, engineParts, fillReport,
  freshLine, groupRows, leaderNotes, lightsOf, maybeRows, priceLine, roleLabels
} from './deckBenchModel';
import './brew.css';
import './DeckBench.css';

// Brew Night (0.96.0) — the deck, growing on the right of the room.
//
// THE PROBLEM THIS SOLVES. A deck under construction is a hundred lines and
// a dozen numbers, and the room has given it a column a third the width of
// the table. Draw all of it at one weight and the player reads none of it;
// hide it behind tabs and the two numbers they watch all evening — how many
// cards, how many dollars — are a click away from every decision. So the
// bench has two shapes and one rule of hierarchy:
//
//   * THE SPINE (the packs view, 84 px). While packs are being opened the
//     deck is a book on a shelf: its commander, its count, three thin meters
//     and its name down the side. One button opens it.
//   * THE BENCH (the build view, 348 px). The head never scrolls — who leads
//     the deck, what it is called, the count and the price large, the four
//     lights. Everything else (how fresh, the curve, what the deck still
//     wants, the list, the Maybe board) scrolls under it, and the four
//     actions stay pinned at the foot.
//
// THE BENCH NEVER DECIDES ANYTHING. Every button here is one call on the
// night's controller, and what comes back is shown as it came: a refusal is
// the gate's own sentence, with "anyway" only where the gate said the rule
// is the player's to waive. The slow calls (basics, "finish it for me") put
// their progress on their own button and leave the rest of the bench alive.
//
// Nothing here is said by colour alone, and no card picture is touched: the
// commander is a CardFace, every name in the list is a hover source.
//
// RULE 0 (0.97.0) is drawn as what it is — the table's leave, not a fault.
// The legality light has a state and an icon of its own for it (a handshake:
// the table agreed), a card in by it says so on its row or under the
// commander, and where the gate refuses a card that Rule 0 WOULD let in, the
// refusal says so and offers the switch — the one way a list-imported
// commander the rules would not let lead gets back to the command zone is the
// Maybe board's Lead, once Rule 0 is on.

// A state with no icon of its own is drawn as unknown — never a crash.
const LIGHT_ICONS = { ok: Check, bad: X, unverified: CircleHelp, rule0: Handshake };
const iconOf = (state) => LIGHT_ICONS[state] || CircleHelp;

const pipsOf = (identity) => (identity === null ? '' : identity.length ? identity.map(colour => `{${colour}}`).join('') : '{C}');

// Whatever opens under a row — the "file under" strip, the gate's answer —
// may open below the fold of the list: bring it into view, once, as it mounts.
const reveal = (el) => {
  if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
};

function Dots() {
  return <span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span>;
}

// ─── The spine ──────────────────────────────────────────────────────────────

function Spine({ brew }) {
  const { room, controller, stats } = brew;
  const commander = commanderOf(room);
  const count = countLine(stats.count);
  const price = priceLine(brew.spend, brew.chips);
  const fresh = freshLine(stats.fresh);
  const name = deckNameOf(room);

  return (
    <div className="cm-brew-spine cm-brew-rise">
      <div className="cm-brew-spine__leader" data-cm-brew-commander={commander ? commander.name : ''}>
        {commander
          ? <CardFace card={commander} size="thumb" facts={false} />
          : <span className="cm-brew-spine__ring" role="img" aria-label="No commander yet"><Crown size={18} aria-hidden="true" /></span>}
      </div>

      <div className="cm-brew-spine__stat cm-brew-spine__stat--count" data-tone={count.tone} role="group" aria-label={`${count.have} of ${count.want} cards — ${count.note}`}>
        <strong>{count.have}</strong>
        <span>of {count.want}</span>
        <div className="cm-brew-meter" data-tone={count.tone} style={{ '--fill': count.fill }} aria-hidden="true"><i /></div>
      </div>

      <div className="cm-brew-spine__stat" data-tone={price.tone} role="group" aria-label={`${price.text}${price.over ? ` — ${price.over}` : ''}${price.unpriced ? `. ${price.unpriced.text}` : ''}`} title={price.unpriced ? `${price.unpriced.text}: ${price.unpriced.title}` : 'Approximate, from Scryfall’s daily data'}>
        <span>{price.approx ? 'about' : 'price'}</span>
        <strong>{price.figure}</strong>
        {price.of ? <span>{price.of}</span> : null}
        {price.fill !== null
          ? <div className="cm-brew-meter" data-tone={price.tone} style={{ '--fill': price.fill }} aria-hidden="true"><i /></div>
          : null}
      </div>

      <div className="cm-brew-spine__stat" role="group" aria-label={fresh.text} title={`${fresh.text} · ${fresh.detail}`}>
        <strong>{fresh.counted ? `${fresh.percent}%` : '—'}</strong>
        <span>fresh</span>
        <div className="cm-brew-meter" data-tone="warm" style={{ '--fill': fresh.fill }} aria-hidden="true"><i /></div>
      </div>

      <div className="cm-brew-spine__name" aria-hidden="true"><span>{name}</span></div>

      <button
        type="button"
        className="cm-brew-btn cm-brew-spine__open"
        data-cm-brew-bench-open=""
        onClick={() => controller.show('build')}
        title="Open the deck: the list, the curve, what it still wants"
        aria-label={`Open the deck bench — ${name}, ${count.have} of ${count.want} cards`}
      >
        <ChevronsLeft size={14} aria-hidden="true" />
        <span>Deck</span>
      </button>
    </div>
  );
}

// ─── The head: who leads, what it is called, the two numbers ────────────────

function DeckName({ room, controller }) {
  const name = deckNameOf(room);
  const [draft, setDraft] = useState(null);   // null while the name is only being read

  const commit = () => {
    if (draft === null) return;
    const next = draft.trim();
    setDraft(null);
    if (next !== (room.deck.name || '').trim()) controller.rename(next);
  };

  if (draft !== null) {
    return (
      <input
        className="cm-brew-bench__name-input"
        autoFocus
        value={draft}
        maxLength={60}
        aria-label="Deck name"
        placeholder={name}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') setDraft(null);
        }}
      />
    );
  }
  return (
    <button type="button" className="cm-brew-bench__name" onClick={() => setDraft(room.deck.name || '')} title="Rename the deck" aria-label={`Deck name: ${name}. Rename`}>
      <span>{name}</span>
      <Pencil size={11} aria-hidden="true" />
    </button>
  );
}

function Leaders({ brew, choices, pickingBackground, onToggleBackground }) {
  const { room, controller } = brew;
  const commander = commanderOf(room);
  const background = backgroundOf(room);
  const byLeave = leaderNotes(room);
  // EDHREC cluster 550 — the second seat is a Background's or a partner's.
  const second = commander ? secondCommanderLabel(commander) : 'Background';

  if (!commander) {
    return (
      <div className="cm-brew-bench__leaders" data-cm-brew-commander="">
        <span className="cm-brew-bench__vacant" role="img" aria-label="No commander yet"><Crown size={22} aria-hidden="true" /></span>
      </div>
    );
  }
  return (
    <div className="cm-brew-bench__leaders" data-cm-brew-commander={commander.name} data-pair={background || choices ? 'true' : undefined}>
      <div className="cm-brew-bench__leader">
        <CardFace card={commander} facts={false} />
        {byLeave.commander ? <p className="cm-brew-bench__rule0" data-cm-brew-rule0-seat="commander">{byLeave.commander}</p> : null}
        <button
          type="button"
          className="cm-brew-bench__unseat"
          onClick={() => controller.remove(commander.id)}
          title="Step down — the deck keeps its cards and waits for another commander"
          aria-label={`Take ${commander.frontName || commander.name} out of the command zone`}
        >
          <X size={11} aria-hidden="true" />
        </button>
      </div>
      {background ? (
        <div className="cm-brew-bench__leader cm-brew-bench__leader--second">
          <CardFace card={background} facts={false} />
          {byLeave.background ? <p className="cm-brew-bench__rule0" data-cm-brew-rule0-seat="background">{byLeave.background}</p> : null}
          <button
            type="button"
            className="cm-brew-bench__unseat"
            onClick={() => controller.background(null)}
            title={`Send the ${second === 'Partner' ? 'partner' : 'Background'} away`}
            aria-label={`Send ${background.frontName || background.name} away`}
          >
            <X size={11} aria-hidden="true" />
          </button>
        </div>
      ) : null}
      {!background && choices ? (
        <button
          type="button"
          className="cm-brew-bench__bg-slot"
          aria-expanded={pickingBackground}
          onClick={onToggleBackground}
          title={`${commander.frontName || commander.name} can have a ${second === 'Partner' ? 'partner' : 'Background'} beside it`}
        >
          <Plus size={12} aria-hidden="true" />
          <span>{second}</span>
        </button>
      ) : null}
    </div>
  );
}

function BackgroundPanel({ brew, choices, onDone }) {
  const { controller } = brew;
  const leader = commanderOf(brew.room);
  const partner = leader ? secondCommanderLabel(leader) === 'Partner' : false;
  const [refused, setRefused] = useState(null);   // { cardId, reason, overridable }

  const stand = (card, override = false) => {
    controller.background(card.id, { override }).then(result => {
      if (result.ok) onDone();
      else setRefused(noteOf(card.id, result));
    });
  };

  return (
    <div className="cm-brew-bench__panel cm-brew-rise" role="region" aria-label={partner ? 'Choose a partner' : 'Choose a Background'}>
      {choices.length === 0 ? (partner
        ? <p>No partner for this commander on the table yet. Find one in <strong>Any card</strong> and add it or park it in Maybe: it will be offered here.</p>
        : <p>No Background on the table yet. Find one in <strong>Any card</strong> — type “Background” — and add it or park it in Maybe: it will be offered here.</p>
      ) : (
        <>
          <p>Who stands beside the commander?</p>
          <ul className="cm-brew-bench__picks">
            {choices.map(card => (
              <li key={card.id}>
                <CardHover as="button" type="button" card={card} className="cm-brew-bench__card">{card.frontName || card.name}</CardHover>
                <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => stand(card)}>Stand beside</button>
                {refused?.cardId === card.id ? (
                  <span className="cm-brew-bench__refusal" role="status">
                    {refused.reason}
                    {refused.overridable ? <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => stand(card, true)}>Stand anyway</button> : null}
                    {refused.waivable ? <RuleZeroOffer brew={brew} onDone={() => setRefused(null)} /> : null}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Numbers({ brew }) {
  const { room, stats } = brew;
  const count = countLine(stats.count);
  const price = priceLine(brew.spend, brew.chips);
  const pips = pipsOf(identityOf(room));
  const spells = stats.curve.reduce((n, bar) => n + bar, 0);

  return (
    <>
      <p className="cm-brew-bench__ident">
        {pips ? <span className="cm-brew-bench__pips"><ManaText text={pips} /></span> : null}
        <span>{spells ? `average mana value ${stats.avgMv.toFixed(1)}` : 'Commander · 100 cards'}</span>
      </p>
      <div className="cm-brew-bench__stats">
        <div className="cm-brew-bench__stat" data-tone={count.tone} title={count.note}>
          <div className="cm-brew-bench__figure" role="group" aria-label={`${count.have} of ${count.want} cards — ${count.note}`}>
            {/* Keyed on its tone: the figure pops once, on the card that makes a hundred. */}
            <strong key={count.tone || 'building'} className={count.tone === 'done' ? 'cm-brew-pop' : undefined}>{count.have}</strong>
            <span>/ {count.want}</span>
          </div>
          <div className="cm-brew-meter" data-tone={count.tone} style={{ '--fill': count.fill }} aria-hidden="true"><i /></div>
        </div>
        <div className="cm-brew-bench__stat" data-tone={price.tone}>
          <div className="cm-brew-bench__figure" role="group" aria-label={`${price.text}${price.over ? ` — ${price.over}` : ''}`}>
            {price.approx ? <span>about</span> : null}
            <strong>{price.figure}</strong>
            {price.of ? <span>{price.of}</span> : null}
          </div>
          {price.fill !== null
            ? <div className="cm-brew-meter" data-tone={price.tone} style={{ '--fill': price.fill }} aria-hidden="true"><i /></div>
            : null}
        </div>
      </div>
      <p className="cm-brew-bench__caption">
        {price.over ? <strong className="cm-brew-bench__over">{price.over}</strong> : null}
        {price.unpriced ? <span className="cm-brew-bench__unpriced" title={price.unpriced.title}>{price.unpriced.text}</span> : null}
        <span>approximate, from Scryfall’s daily data</span>
      </p>
    </>
  );
}

// ─── The four lights ────────────────────────────────────────────────────────

function Lights({ lights, open, onToggle }) {
  const shown = lights.find(light => light.key === open) || null;
  return (
    <>
      <div className="cm-brew-bench__lights" role="group" aria-label="Is it a legal Commander deck?">
        {lights.map(light => {
          const Icon = iconOf(light.state);
          return (
            <button
              key={light.key}
              type="button"
              className="cm-brew-bench__light"
              data-cm-brew-light={light.key}
              data-state={light.state}
              aria-expanded={open === light.key}
              aria-label={light.label}
              onClick={() => onToggle(light.key)}
            >
              <span className="cm-brew-bench__light-word">{light.word}</span>
              <span className="cm-brew-bench__light-state"><Icon size={11} strokeWidth={3} aria-hidden="true" />{light.stateWord}</span>
            </button>
          );
        })}
      </div>
      {shown ? (
        <div className="cm-brew-bench__panel cm-brew-rise" data-state={shown.state} role="region" aria-label={shown.label}>
          {shown.issues.length
            ? <ul>{shown.issues.map(text => <li key={text}>{text}</li>)}</ul>
            : <p>{shown.state === 'ok' ? shown.clear : 'Nothing could be checked here yet.'}</p>}
          {shown.state === 'rule0' ? <p className="cm-brew-bench__panel-note">{RULE_ZERO_NOTE}</p> : null}
        </div>
      ) : null}
    </>
  );
}

// ─── What scrolls: the deck's shape, then what it still wants ──────────────

function Shape({ brew }) {
  const { stats } = brew;
  const fresh = freshLine(stats.fresh);
  const engine = brew.supportReady ? engineParts(stats.engine) : [];
  const bars = curveBars(stats.curve);
  const drawn = bars.some(bar => bar.count > 0);

  return (
    <section className="cm-brew-bench__shape" aria-label="The deck’s shape">
      <div className="cm-brew-bench__shape-top" data-curve={drawn ? 'true' : undefined}>
        {drawn ? (
          <div
            className="cm-brew-bench__curve"
            role="img"
            aria-label={`Spells by mana value: ${bars.map(bar => `${bar.count} at ${bar.label}`).join(', ')}. Average ${stats.avgMv.toFixed(1)}.`}
          >
            {bars.map(bar => (
              <span key={bar.label} className="cm-brew-bench__bar" style={{ '--fill': bar.fill }}>
                <b>{bar.count || ''}</b>
                <i />
                <em>{bar.label}</em>
              </span>
            ))}
          </div>
        ) : null}
        <div className="cm-brew-bench__fresh">
          <p className="cm-brew-bench__fresh-line"><Sparkles size={12} aria-hidden="true" /><strong>{fresh.text}</strong></p>
          <div className="cm-brew-meter" data-tone="warm" style={{ '--fill': fresh.fill }} aria-hidden="true"><i /></div>
          <p className="cm-brew-bench__fresh-detail">{fresh.detail}</p>
        </div>
      </div>
      {engine.length ? (
        <p className="cm-brew-bench__engine" aria-label={`How the rules engine plays it: ${engine.map(part => part.text).join(', ')}`}>
          {engine.map(part => (
            <span key={part.level} title={part.mark.detail}>
              <b data-tone={part.mark.tone} aria-hidden="true">{part.mark.letter}</b>
              {part.text}
            </span>
          ))}
        </p>
      ) : null}
    </section>
  );
}

function Skeleton({ brew, asked, onAsk }) {
  const thinking = brew.turn !== null;
  return (
    <section className="cm-brew-bench__section" aria-label="What the deck wants">
      <h3 className="cm-brew-eyebrow">What it wants <span>click one to ask the table</span></h3>
      <div className="cm-brew-bench__bones">
        {brew.skeleton.map(row => {
          const done = row.have >= row.want;
          const asking = thinking && asked === row.role;
          return (
            <button
              key={row.role}
              type="button"
              className="cm-brew-bench__bone"
              data-cm-brew-skeleton={row.role}
              data-tone={done ? 'done' : undefined}
              onClick={() => onAsk(row.role)}
              title={`${row.label}: ${row.have} of ${row.want}. Ask the table for ${row.label.toLowerCase()}`}
              aria-label={`${row.label}: ${row.have} of ${row.want}${done ? ', enough' : ''}. Ask the table for ${row.label.toLowerCase()}`}
            >
              <span className="cm-brew-bench__bone-label">{row.label}</span>
              <span className="cm-brew-meter" data-tone={done ? 'done' : undefined} style={{ '--fill': row.want ? row.have / row.want : 0 }}><i /></span>
              <span className="cm-brew-bench__bone-count">
                {asking ? <Dots /> : <>{done ? <Check size={10} strokeWidth={3} aria-hidden="true" /> : null}<strong>{row.have}</strong>/{row.want}</>}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

// ─── The list ───────────────────────────────────────────────────────────────

// What a refusal is kept as, from a controller's answer: the gate's
// sentence, whether the player may waive it ("anyway"), and (0.97.0)
// whether Rule 0 would let the card in.
const noteOf = (cardId, result, more = {}) => ({
  cardId,
  ...more,
  reason: result.refusal?.reason || result.error || 'That did not work just now.',
  overridable: result.refusal?.overridable === true,
  waivable: result.refusal?.waivable === true
});

// The way in that Rule 0 would give (0.97.0): said, and offered, beside a
// refusal it would lift. The switch is the player's — and the card is not
// added behind their back: they press Add again once the table has agreed.
function RuleZeroOffer({ brew, onDone }) {
  return (
    <>
      <span className="cm-brew-bench__waive">Rule 0 would let it in.</span>
      <button
        type="button"
        className="cm-brew-btn cm-brew-btn--small"
        data-cm-brew-rule0-offer=""
        title="Cards Commander does not allow may join, if your table agrees"
        onClick={() => brew.controller.setRuleZero(true).then(onDone)}
      >
        <Handshake size={11} aria-hidden="true" />Switch on Rule 0
      </button>
    </>
  );
}

function Refusal({ brew, note, onAnyway, anywayLabel = 'Add anyway', onDismiss }) {
  return (
    <p ref={reveal} className="cm-brew-bench__refusal" role="status">
      <span>{note.reason}</span>
      {note.overridable ? <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={onAnyway}>{anywayLabel}</button> : null}
      {note.waivable ? <RuleZeroOffer brew={brew} onDone={onDismiss} /> : null}
      <button type="button" className="cm-brew-bench__x" onClick={onDismiss} aria-label="Dismiss"><X size={11} aria-hidden="true" /></button>
    </p>
  );
}

function DeckRow({ row, brew, labels, compact, menuOpen, onMenu, note, onNote }) {
  const { controller, personas } = brew;
  const guest = personas[row.by] || null;

  const setQty = (qty, override = false) => {
    controller.setQty(row.cardId, qty, { override }).then(result => {
      if (result.ok || !result.refusal) onNote(null);
      else onNote(noteOf(row.cardId, result, { qty }));
    });
  };

  return (
    <li className="cm-brew-bench__item cm-brew-rise" data-open={menuOpen ? 'true' : undefined}>
      <div className="cm-brew-bench__row">
        <span className="cm-brew-bench__qty" data-many={row.qty > 1 ? 'true' : undefined} aria-label={`${row.qty} in the deck`}>{row.qty}</span>

        <span className="cm-brew-bench__who">
          {row.card
            ? <CardHover as="button" type="button" card={row.card} className="cm-brew-bench__card">{row.name}</CardHover>
            : <span className="cm-brew-bench__card">{row.name}</span>}
          {guest ? <GuestDot persona={guest} size={14} title={row.why ? `${guest.short || guest.name}: ${row.why}` : `${guest.short || guest.name} offered it`} /> : null}
          {row.by === 'auto' ? <span className="cm-brew-bench__auto" role="img" aria-label="Added by the room" title={row.why ? `Added by the room. ${row.why}` : 'Added by the room'}><Wand2 size={10} aria-hidden="true" /></span> : null}
          {row.mark ? <span className="cm-brew-tag" data-tone={row.mark.tone} title={`${row.mark.word}. ${row.mark.detail}`} role="img" aria-label={row.mark.word}>{row.mark.letter}</span> : null}
          {row.stepper ? (
            <span className="cm-brew-bench__stepper">
              <button type="button" className="cm-brew-bench__step" onClick={() => setQty(row.qty - 1)} aria-label={`One fewer ${row.name}`} title="One fewer"><Minus size={10} aria-hidden="true" /></button>
              <button type="button" className="cm-brew-bench__step" onClick={() => setQty(row.qty + 1)} disabled={row.qty >= row.limit} aria-label={`One more ${row.name}`} title="One more"><Plus size={10} aria-hidden="true" /></button>
            </span>
          ) : null}
        </span>

        {row.cost ? <span className="cm-brew-bench__cost"><ManaText text={row.cost} /></span> : <span />}
        <span className="cm-brew-bench__price" data-quiet={row.price === '$?' || row.price === 'free' ? 'true' : undefined} title={row.price === 'free' ? 'Basic lands are free: the room hands them out' : row.price === '$?' ? 'No price on record' : 'Approximate, each'}>{row.price}</span>

        <button
          type="button"
          className="cm-brew-bench__role"
          aria-expanded={menuOpen}
          onClick={() => onMenu(menuOpen ? null : row.cardId)}
          title={`Filed under ${labels[row.role]} — click to re-file`}
          aria-label={`${row.name} is filed under ${labels[row.role]}. Re-file`}
        >
          {compact ? <Tag size={10} aria-hidden="true" /> : ROLE_WORDS[row.role]}
          <ChevronDown size={9} aria-hidden="true" />
        </button>

        <button type="button" className="cm-brew-bench__x" onClick={() => controller.remove(row.cardId)} aria-label={`Remove ${row.name}`} title="Remove from the deck">
          <X size={12} aria-hidden="true" />
        </button>
      </div>

      {row.exception ? <p className="cm-brew-bench__exception">{row.exception}</p> : null}
      {row.rule0 ? <p className="cm-brew-bench__exception" data-tone="rule0" data-cm-brew-rule0-row={row.cardId}>{row.rule0}</p> : null}

      {menuOpen ? (
        <div
          ref={reveal}
          className="cm-brew-bench__roles cm-brew-rise"
          role="group"
          aria-label={`File ${row.name} under`}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.stopPropagation();
            onMenu(null);
          }}
        >
          <span className="cm-brew-eyebrow">File under</span>
          {ROLES.map(role => (
            <button
              key={role}
              type="button"
              aria-pressed={row.role === role}
              className="cm-brew-bench__role-pick"
              title={labels[role]}
              onClick={() => {
                onMenu(null);
                if (role !== row.role) controller.setRole(row.cardId, role);
              }}
            >
              {row.role === role ? <Check size={10} strokeWidth={3} aria-hidden="true" /> : null}
              {ROLE_WORDS[role]}
            </button>
          ))}
        </div>
      ) : null}

      {note ? (
        <Refusal brew={brew} note={note} onAnyway={() => setQty(note.qty, true)} onDismiss={() => onNote(null)} />
      ) : null}
    </li>
  );
}

function DeckList({ brew, groupBy, onGroupBy, onAsk }) {
  const { room, supportOf, supportReady, skeleton } = brew;
  const [menuFor, setMenuFor] = useState(null);   // the card whose "file under" strip is open
  const [note, setNote] = useState(null);         // the gate's answer to one more copy

  const labels = useMemo(() => roleLabels(skeleton), [skeleton]);
  const rows = useMemo(() => benchRows(room, { supportOf, supportReady }), [room, supportOf, supportReady]);
  const groups = useMemo(() => groupRows(rows, { by: groupBy, labels }), [rows, groupBy, labels]);
  const cards = rows.reduce((n, row) => n + row.qty, 0);

  return (
    <section className="cm-brew-bench__section" aria-label="The deck list">
      <div className="cm-brew-bench__list-head">
        <h3 className="cm-brew-eyebrow">The list <span>{cards} {cards === 1 ? 'card' : 'cards'}</span></h3>
        <div className="cm-brew-bench__seg" role="group" aria-label="Group the list">
          <button type="button" aria-pressed={groupBy === 'role'} onClick={() => onGroupBy('role')}>by role</button>
          <button type="button" aria-pressed={groupBy === 'type'} onClick={() => onGroupBy('type')}>by type</button>
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="cm-brew-bench__nothing">
          <p>Nothing in the ninety-nine yet. Take what a guest holds up, add any card from the table — or just ask.</p>
          <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => onAsk(largestGap(room) || '')}>
            <MessageCircle size={12} aria-hidden="true" />{commanderOf(room) ? 'What’s missing?' : 'Who should lead?'}
          </button>
        </div>
      ) : groups.map(group => (
        <div key={group.key} className="cm-brew-bench__group">
          <h4 className="cm-brew-bench__group-head"><span>{group.label}</span><span>{group.count}</span></h4>
          <ul className="cm-brew-bench__rows" data-by={groupBy}>
            {group.rows.map(row => (
              <DeckRow
                key={row.cardId}
                row={row}
                brew={brew}
                labels={labels}
                compact={groupBy === 'role'}
                menuOpen={menuFor === row.cardId}
                onMenu={setMenuFor}
                note={note?.cardId === row.cardId ? note : null}
                onNote={setNote}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

// ─── The Maybe board ────────────────────────────────────────────────────────

function MaybeBoard({ brew }) {
  const { room, controller } = brew;
  const [note, setNote] = useState(null);   // the gate's answer to an Add
  const rows = useMemo(() => maybeRows(room), [room]);
  if (rows.length === 0) return null;

  // `how` is which call the note's "anyway" repeats: an Add, or a Lead.
  const run = (how, cardId, override = false) => {
    const call = how === 'lead' ? controller.crown : controller.add;
    call(cardId, { override }).then(result => {
      if (result.ok) setNote(null);
      else setNote(noteOf(cardId, result, { how }));
    });
  };

  return (
    <section className="cm-brew-bench__section" aria-label="The Maybe board">
      <h3 className="cm-brew-eyebrow">Maybe <span>{rows.length} set aside</span></h3>
      <ul className="cm-brew-bench__maybes">
        {rows.map(row => (
          <li key={row.cardId} className="cm-brew-bench__maybe">
            <div className="cm-brew-bench__maybe-top">
              {row.card
                ? <CardHover as="button" type="button" card={row.card} className="cm-brew-bench__card">{row.name}</CardHover>
                : <span className="cm-brew-bench__card">{row.name}</span>}
              <span className="cm-brew-bench__price" data-quiet={row.price === '$?' || row.price === 'free' ? 'true' : undefined}>{row.price}</span>
              {row.lead ? (
                <button
                  type="button"
                  className="cm-brew-btn cm-brew-btn--small"
                  data-cm-brew-maybe-lead={row.cardId}
                  onClick={() => run('lead', row.cardId)}
                  aria-label={`Lead the deck with ${row.name}`}
                  title="Crown it: nobody leads the deck yet"
                >
                  <Crown size={11} aria-hidden="true" />Lead
                </button>
              ) : null}
              <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => run('add', row.cardId)} aria-label={`Add ${row.name} to the deck`}>Add</button>
              <button type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--ghost" onClick={() => controller.unbench(row.cardId)} aria-label={`Drop ${row.name} from the Maybe board`}>Drop</button>
            </div>
            {row.reason ? <p className="cm-brew-bench__reason">{row.reason}</p> : null}
            {note?.cardId === row.cardId ? (
              <Refusal
                brew={brew}
                note={note}
                anywayLabel={note.how === 'lead' ? 'Lead anyway' : 'Add anyway'}
                onAnyway={() => run(note.how, row.cardId, true)}
                onDismiss={() => setNote(null)}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─── The actions ────────────────────────────────────────────────────────────

function Actions({ brew, labels, onFinish }) {
  const { room, controller, stats } = brew;
  const [busy, setBusy] = useState({ basics: false, fill: false });
  const [report, setReport] = useState(null);   // { text, deck } — what the last long call came to
  const full = stats.count === FULL_DECK;

  // The report belongs to the deck it was made about: pinned to that deck the
  // first time it is drawn, and gone as soon as the deck moves on.
  if (report && report.deck === undefined) setReport({ ...report, deck: room.deck });
  const said = report && (report.deck === undefined || report.deck === room.deck) ? report.text : '';

  const run = (key, call, tell) => {
    setBusy(now => ({ ...now, [key]: true }));
    setReport(null);
    call().then(result => {
      setBusy(now => ({ ...now, [key]: false }));
      setReport({ text: tell(result), deck: undefined });
    });
  };

  return (
    <footer className="cm-brew-bench__acts">
      {said ? <p className="cm-brew-bench__report cm-brew-rise" role="status">{said}</p> : null}
      <div className="cm-brew-bench__act-row">
        <button
          type="button"
          className="cm-brew-btn"
          data-cm-brew-undo=""
          onClick={() => controller.undo()}
          disabled={room.undo.length === 0}
          title={room.undo.length ? 'One step back' : 'Nothing to undo'}
        >
          <Undo2 size={13} aria-hidden="true" />Undo
        </button>
        <button
          type="button"
          className="cm-brew-btn"
          data-cm-brew-fill-basics=""
          onClick={() => run('basics', controller.fillBasics, basicsReport)}
          disabled={busy.basics}
          aria-busy={busy.basics}
          title="Hand out the basic lands the deck still owes, split by its colours"
        >
          {busy.basics ? <><Dots />Filling</> : 'Fill basics'}
        </button>
        <button
          type="button"
          className="cm-brew-btn cm-brew-bench__fill"
          data-cm-brew-finish-for-me=""
          onClick={() => run('fill', controller.finishForMe, (result) => fillReport(result, labels, stats.count))}
          disabled={busy.fill}
          aria-busy={busy.fill}
          title="Scripted — no model is asked. It fills the gaps from what’s on the table, inside the brief."
        >
          <span>{busy.fill ? <><Dots />Filling the gaps</> : <><Wand2 size={12} aria-hidden="true" />Finish it for me</>}</span>
          <small>scripted — from what’s on the table</small>
        </button>
      </div>
      <button
        type="button"
        className={`cm-brew-btn cm-brew-btn--wide${full ? ' cm-brew-btn--primary' : ''}`}
        data-cm-brew-finish=""
        onClick={onFinish}
        title={full ? 'Hear the verdicts, name it, save it' : 'The deck is not at a hundred yet — you can still look'}
      >
        Finish…{full ? '' : <span className="cm-brew-bench__finish-note">{stats.count} of {FULL_DECK}</span>}
      </button>
    </footer>
  );
}

// ─── The bench ──────────────────────────────────────────────────────────────

function Bench({ brew, onFinish, groupBy, onGroupBy }) {
  const { room, controller, skeleton, legality } = brew;
  const [openLight, setOpenLight] = useState(null);
  const [pickingBackground, setPickingBackground] = useState(false);
  const [asked, setAsked] = useState(null);   // the skeleton row the table was last asked for
  const [dealing, setDealing] = useState(false);   // a Legends pack is on its way

  const commander = commanderOf(room);
  const lights = useMemo(() => lightsOf(legality), [legality]);
  const labels = useMemo(() => roleLabels(skeleton), [skeleton]);
  const { cards, deck } = room;
  const choices = useMemo(() => backgroundChoices({ cards, deck }), [cards, deck]);

  const ask = (role) => {
    setAsked(role);
    controller.ask(role).then(() => setAsked(now => (now === role ? null : now)));
  };

  // A Legends pack is dealt from a search: the button says so while it is on
  // its way, and the room turns to the packs only once there is one to open.
  const openLegends = () => {
    setDealing(true);
    controller.openPack('legends').then(opened => {
      setDealing(false);
      if (opened.ok) controller.show('packs');
    });
  };

  return (
    <div className="cm-brew-bench__inner cm-brew-rise">
      <header className="cm-brew-bench__head">
        <div className="cm-brew-bench__top">
          <Leaders
            brew={brew}
            choices={choices}
            pickingBackground={pickingBackground && choices !== null}
            onToggleBackground={() => setPickingBackground(now => !now)}
          />
          <div className="cm-brew-bench__facts">
            <DeckName room={room} controller={controller} />
            <Numbers brew={brew} />
          </div>
        </div>

        {!commander ? (
          <div className="cm-brew-bench__nothing cm-brew-bench__nothing--lead">
            <p>No commander yet — open a Legends pack, or ask the table who should lead.</p>
            <div>
              <button type="button" className="cm-brew-btn cm-brew-btn--small cm-brew-btn--primary" onClick={openLegends} disabled={dealing} aria-busy={dealing}>
                {dealing ? <><Dots />Dealing the legends</> : <><Crown size={12} aria-hidden="true" />Open a Legends pack</>}
              </button>
              <button type="button" className="cm-brew-btn cm-brew-btn--small" onClick={() => ask('')}><MessageCircle size={12} aria-hidden="true" />Ask the table</button>
            </div>
          </div>
        ) : null}

        {pickingBackground && choices !== null
          ? <BackgroundPanel brew={brew} choices={choices} onDone={() => setPickingBackground(false)} />
          : null}

        <Lights lights={lights} open={openLight} onToggle={(key) => setOpenLight(now => (now === key ? null : key))} />
      </header>

      <div className="cm-brew-bench__body cm-brew-scroll">
        <Shape brew={brew} />
        <Skeleton brew={brew} asked={asked} onAsk={ask} />
        <DeckList brew={brew} groupBy={groupBy} onGroupBy={onGroupBy} onAsk={ask} />
        <MaybeBoard brew={brew} />
      </div>

      <Actions brew={brew} labels={labels} onFinish={onFinish} />
    </div>
  );
}

export default function DeckBench({ brew, onFinish }) {
  // Kept here, above both shapes, so the list is grouped the same way when
  // the bench is opened again after a pack.
  const [groupBy, setGroupBy] = useState('role');
  const wide = brew.room.view === 'build';

  return (
    <aside className="cm-brew-bench" data-cm-brew-bench="" data-cm-brew-count={brew.stats.count} data-shape={wide ? 'bench' : 'spine'} aria-label="The deck">
      {wide
        ? <Bench brew={brew} onFinish={onFinish} groupBy={groupBy} onGroupBy={setGroupBy} />
        : <Spine brew={brew} />}
    </aside>
  );
}
