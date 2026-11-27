import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Dices, Plus, Trash2, X } from 'lucide-react';
import { CONSTRAINT_KINDS } from '../../services/hangoutConstraints';
import GuestDot from './GuestDot';
import {
  BRIEF_FAMILIES, chipView, editorOf, exceptionsOf, ghostRules, probeLine, ruleMenu, ruleSource, ruleWith, themeChoices, themeRule, tribeRule
} from './briefModel';
import './BriefBar.css';

// Brew Night (0.96.0) — the brief, for the rest of the night: its rules as
// chips in the header.
//
// THE PROBLEM THIS SOLVES. The brief is what makes a night a puzzle rather
// than a search box, and a rule nobody can see is a rule nobody plays to. So
// the rules sit in the one strip that never leaves the screen, each saying
// how the deck stands against it RIGHT NOW — "about $31" of fifty, nine
// zombies of twenty-five, "2 cards break it" — and each is a button: a rule
// is changed or dropped from the chip that states it, and a new one is two
// clicks away. A guest's proposal sits beside them, dashed, until the player
// says yes or no; the cards added anyway are counted at the end.
//
// THE BAR NEVER GROWS. A header that wraps pushes the couch, the table and
// the bench down by a line every time a rule is added. So the chips live in
// a strip that scrolls sideways inside itself (the wheel turns it), and the
// "+ rule" button stands outside the strip, where it cannot scroll away.
//
// THE POPOVERS ARE FIXED, NOT ABSOLUTE. A strip that scrolls sideways clips
// everything that hangs below it — `overflow-x: auto` makes the other axis
// clip too. So a popover is placed in the window's own coordinates, read
// from its chip in the click that opens it, and handed to the stylesheet as
// two custom properties.
//
// A state is never a border colour alone: an over-run chip carries a warning
// glyph and its own words ("$3.10 over"), a goal not yet met carries its
// count, and every chip says "broken", "not there yet", "met" or "holding"
// to a screen reader.

const WIDTH = { rule: 296, menu: 452 };
const EDGE = 12;

// Where a popover goes: under its trigger, kept inside the window. Called
// from a click handler — a render never measures anything.
const placeUnder = (trigger, width) => {
  const box = trigger.getBoundingClientRect();
  return {
    x: Math.round(Math.max(EDGE, Math.min(box.left, window.innerWidth - width - EDGE))),
    y: Math.round(box.bottom + 8)
  };
};

// The floating box itself: its first control takes focus when it opens (a
// rule's number, ready to be typed over; the menu's close button), and it
// closes on Escape and on a press anywhere else. A press on a chip or on
// "+ rule" is left to that button, which knows whether it is closing this
// popover or opening another.
function Popover({ at, label, wide = false, onClose, children }) {
  const box = useRef(null);
  useEffect(() => {
    const first = box.current?.querySelector('input, select, button');
    (first || box.current)?.focus();
    if (first?.tagName === 'INPUT') first.select();
  }, []);
  useEffect(() => {
    const onDown = (event) => {
      if (box.current?.contains(event.target) || event.target.closest?.('[data-cm-brew-pop-trigger]')) return;
      onClose(false);
    };
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose(true);
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);
  return (
    <div
      ref={box}
      className={`cm-brew-rulepop cm-brew-rise${wide ? ' cm-brew-rulepop--wide' : ''}`}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      style={{ '--pop-x': `${at.x}px`, '--pop-y': `${at.y}px` }}
    >
      {children}
    </div>
  );
}

// One rule, opened: what it is, how the deck stands against it in the room's
// own sentence, its number (where it has one), who set it, and the way out.
function RuleEditor({ chip, personas, controller, onClose }) {
  const editor = editorOf(chip);
  const [typed, setTyped] = useState(editor ? String(editor.value) : '');
  const [refused, setRefused] = useState(false);
  const kind = CONSTRAINT_KINDS[chip.kind];
  const family = BRIEF_FAMILIES.find(one => one.key === chip.family);
  const apply = (event) => {
    event.preventDefault();
    const rule = ruleWith(chip, typed);
    if (!rule) {
      setRefused(true);
      return;
    }
    controller.setRule(rule);
    onClose(true);
  };
  return (
    <>
      <p className="cm-brew-eyebrow">{family ? `${family.label} · ` : ''}{kind?.label || 'Rule'}</p>
      <h3 className="cm-brew-title">{chip.label}</h3>
      <p className="cm-brew-rulepop__state" data-tone={chip.state === 'ok' ? undefined : chip.state}>
        {chip.state === 'over' ? <AlertTriangle size={13} aria-hidden="true" /> : null}
        <span>{chip.detail}</span>
      </p>
      {editor ? (
        // The range is checked here (`ruleWith`), not by the browser: with a
        // `min` of 1 and a step of 5 a browser calls 75 dollars invalid (it
        // counts 1, 6, 11…) and will not submit it. `step` is only how far
        // the arrows move.
        <form className="cm-brew-rulepop__edit" noValidate onSubmit={apply}>
          <label className="cm-brew-rulepop__field">
            <span className="cm-brew-quiet">{editor.label}</span>
            <span className="cm-brew-rulepop__number">
              {editor.unit ? <span aria-hidden="true">{editor.unit}</span> : null}
              <input
                type="number"
                inputMode="decimal"
                step={editor.step}
                value={typed}
                onChange={(event) => { setTyped(event.target.value); setRefused(false); }}
                aria-invalid={refused || undefined}
              />
            </span>
          </label>
          <button type="submit" className="cm-brew-btn cm-brew-btn--primary">Set</button>
        </form>
      ) : null}
      {refused && editor ? (
        <p className="cm-brew-rulepop__state" data-tone="over" role="alert">
          <span>That needs to be a number from {editor.min.toLocaleString('en-US')} to {editor.max.toLocaleString('en-US')}.</span>
        </p>
      ) : null}
      <p className="cm-brew-quiet">{ruleSource(chip.by, personas)}</p>
      <button
        type="button"
        className="cm-brew-btn cm-brew-btn--wide"
        data-cm-brew-rule-remove={chip.kind}
        onClick={() => { controller.removeRule(chip.kind); onClose(true); }}
      >
        <Trash2 size={13} aria-hidden="true" />Remove this rule
      </button>
    </>
  );
}

// The menu of rules: three families, ready-made rules as chips that toggle,
// a tribe typed, a theme chosen — and, underneath, whether the result can
// still be built.
function RuleMenu({ brew, onClose }) {
  const { room, controller, pendingBrief } = brew;
  const [tribe, setTribe] = useState('');
  const [dealing, setDealing] = useState(false);
  const constraints = room.brief.constraints;
  const menu = ruleMenu(constraints);
  const probe = probeLine(room.brief.probe);
  const themes = themeChoices();
  const heldTheme = constraints.find(rule => rule.kind === 'theme')?.params?.key || '';
  const heldTribe = constraints.find(rule => rule.kind === 'tribe')?.params?.type || '';
  const typedTribe = tribeRule(tribe);

  const toggle = (one) => (one.on ? controller.removeRule(one.kind) : controller.setRule({ kind: one.kind, params: one.params }));
  const setTribeRule = (event) => {
    event.preventDefault();
    if (!typedTribe) return;
    controller.setRule(typedTribe);
    setTribe('');
  };
  const deal = () => {
    setDealing(true);
    // The brief lands on the table (it takes the stage's place); the menu
    // has nothing more to say about it.
    controller.dealBrief().then(() => onClose(false));
  };

  return (
    <>
      <div className="cm-brew-rulepop__head">
        <div>
          <p className="cm-brew-eyebrow">The brief</p>
          <h3 className="cm-brew-title">Add a rule</h3>
        </div>
        <button type="button" className="cm-brew-btn cm-brew-btn--icon cm-brew-btn--ghost" aria-label="Close the rules menu" onClick={() => onClose(true)}>
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      {constraints.length === 0 && !pendingBrief ? (
        <button type="button" className="cm-brew-btn cm-brew-btn--wide" data-cm-brew-brief-deal disabled={dealing} onClick={deal}>
          {dealing
            ? <><span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span>checking it can be built…</>
            : <><Dices size={14} aria-hidden="true" />Or let the table deal a whole brief</>}
        </button>
      ) : null}

      {menu.map(family => (
        <section key={family.key} className="cm-brew-rulepop__family" aria-label={family.label}>
          <p className="cm-brew-rulepop__family-name"><strong>{family.label}</strong><span className="cm-brew-quiet">{family.line}</span></p>
          <div className="cm-brew-rulepop__presets">
            {family.presets.map(one => (
              <button
                key={one.id}
                type="button"
                className="cm-brew-chip"
                aria-pressed={one.on}
                data-cm-brew-rule-preset={one.id}
                title={one.hint || undefined}
                onClick={() => toggle(one)}
              >
                {one.on ? <Check size={12} aria-hidden="true" /> : null}{one.label}
              </button>
            ))}
            {family.key === 'theme' ? (
              <>
                <form className="cm-brew-rulepop__inline" onSubmit={setTribeRule}>
                  <input
                    type="text"
                    className="cm-brew-rulepop__text"
                    placeholder={heldTribe ? `Tribe — now ${heldTribe}` : 'Tribe — e.g. zombie'}
                    aria-label="A creature type for a tribal rule"
                    value={tribe}
                    maxLength={30}
                    onChange={(event) => setTribe(event.target.value)}
                  />
                  <button type="submit" className="cm-brew-btn cm-brew-btn--small" disabled={!typedTribe}>Set tribe</button>
                </form>
                <label className="cm-brew-rulepop__inline">
                  <span className="cm-brew-sr">A theme for the deck</span>
                  <select
                    className="cm-brew-rulepop__text"
                    value={heldTheme}
                    onChange={(event) => {
                      const rule = themeRule(event.target.value);
                      if (rule) controller.setRule(rule);
                      else controller.removeRule('theme');
                    }}
                  >
                    <option value="">A theme — pick one…</option>
                    {themes.map(theme => <option key={theme.key} value={theme.key}>{theme.label}</option>)}
                  </select>
                </label>
              </>
            ) : null}
          </div>
        </section>
      ))}

      {constraints.length > 0 ? (
        <div className="cm-brew-rulepop__foot">
          <span className="cm-brew-rulepop__state" data-tone={probe.tone === 'tight' ? 'over' : undefined} role="status">
            {probe.tone === 'busy' ? <span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span> : null}
            <span>{probe.text || 'Changed the rules? The table can check a deck still fits inside them.'}</span>
          </span>
          <button type="button" className="cm-brew-btn cm-brew-btn--small" disabled={probe.tone === 'busy'} onClick={() => controller.probe()}>
            Check it
          </button>
        </div>
      ) : null}
    </>
  );
}

export default function BriefBar({ brew }) {
  const { room, controller, chips, personas, pendingBrief } = brew;
  const [open, setOpen] = useState(null);   // { what: 'rule', kind, x, y } | { what: 'menu', x, y } | null
  const trigger = useRef(null);

  // One function for the popover's whole life, so its listeners are not
  // re-hung on every line of talk. `back` returns focus to the chip.
  const close = useCallback((back) => {
    setOpen(null);
    if (back) trigger.current?.focus();
  }, []);

  const toggle = (event, what, kind = '') => {
    const button = event.currentTarget;
    trigger.current = button;
    setOpen(now => (now && now.what === what && (now.kind || '') === kind
      ? null
      : { what, kind, ...placeUnder(button, WIDTH[what]) }));
  };

  const ghosts = ghostRules(room);
  const exceptions = exceptionsOf(room);
  const opened = open?.what === 'rule' ? chips.find(chip => chip.kind === open.kind) : null;
  const empty = chips.length === 0 && ghosts.length === 0;

  return (
    <div className="cm-brew-brief" role="group" aria-label="The brief’s rules">
      <div
        className="cm-brew-brief__strip"
        onWheel={(event) => { event.currentTarget.scrollLeft += event.deltaY; }}
        onScroll={() => { if (open) setOpen(null); }}
      >
        {empty ? (
          <span className="cm-brew-quiet cm-brew-brief__empty">
            {pendingBrief
              ? 'A brief is on the table — shake on it, or skip it.'
              : brew.dealing ? 'A brief is being dealt…' : 'No rules yet — build anything, or add one.'}
          </span>
        ) : null}

        {chips.map(chip => {
          const view = chipView(chip);
          const isOpen = open?.what === 'rule' && open.kind === chip.kind;
          return (
            <button
              key={chip.kind}
              type="button"
              className="cm-brew-chip cm-brew-brief__chip"
              data-cm-brew-rule={chip.kind}
              data-cm-brew-pop-trigger=""
              data-tone={view.tone}
              data-state={chip.state}
              aria-haspopup="dialog"
              aria-expanded={isOpen}
              title={view.title}
              onClick={(event) => toggle(event, 'rule', chip.kind)}
            >
              {view.tone === 'over' ? <AlertTriangle size={12} className="cm-brew-brief__warn" aria-hidden="true" /> : null}
              <span>{view.label}</span>
              {view.fill !== null ? (
                <span className="cm-brew-meter cm-brew-brief__meter" data-tone={view.meterTone} style={{ '--fill': view.fill }} aria-hidden="true"><i /></span>
              ) : null}
              {view.short ? <span className="cm-brew-chip__detail">{view.short}</span> : null}
              <span className="cm-brew-sr">, {view.word}</span>
            </button>
          );
        })}

        {ghosts.map(ghost => {
          const persona = personas[ghost.by];
          const who = persona?.short || persona?.name || 'A guest';
          return (
            <span
              key={ghost.offerId}
              className="cm-brew-chip cm-brew-brief__ghost"
              data-tone="ghost"
              data-cm-brew-rule-ghost={ghost.kind}
              title={`${who} proposes: ${ghost.label}${ghost.why ? ` — ${ghost.why}` : ''}`}
              style={persona ? { '--pw-accent': persona.accent } : undefined}
            >
              <GuestDot persona={persona} size={16} title={`${who} proposes a rule`} />
              <span>{ghost.label}?</span>
              <button
                type="button"
                className="cm-brew-brief__answer"
                data-cm-brew-rule-take={ghost.offerId}
                aria-label={`Take ${who}’s rule: ${ghost.label}`}
                title="Take this rule"
                onClick={() => controller.take(ghost.offerId)}
              >
                <Check size={12} strokeWidth={3} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="cm-brew-brief__answer"
                data-cm-brew-rule-pass={ghost.offerId}
                aria-label={`Pass on ${who}’s rule: ${ghost.label}`}
                title="Pass"
                onClick={() => controller.pass(ghost.offerId)}
              >
                <X size={12} strokeWidth={3} aria-hidden="true" />
              </button>
            </span>
          );
        })}

        {exceptions ? (
          <span className="cm-brew-tag cm-brew-brief__exceptions" data-tone="warn" data-cm-brew-exceptions={exceptions.count} title={exceptions.title}>
            {exceptions.label}
          </span>
        ) : null}
      </div>

      <button
        type="button"
        className="cm-brew-btn cm-brew-btn--small cm-brew-brief__add"
        data-cm-brew-rule-add=""
        data-cm-brew-pop-trigger=""
        aria-haspopup="dialog"
        aria-expanded={open?.what === 'menu'}
        onClick={(event) => toggle(event, 'menu')}
      >
        <Plus size={13} aria-hidden="true" />rule
      </button>

      {opened ? (
        <Popover key={opened.kind} at={open} label={`The rule: ${opened.label}`} onClose={close}>
          <RuleEditor chip={opened} personas={personas} controller={controller} onClose={close} />
        </Popover>
      ) : null}
      {open?.what === 'menu' ? (
        <Popover at={open} label="Add a rule to the brief" wide onClose={close}>
          <RuleMenu brew={brew} onClose={close} />
        </Popover>
      ) : null}
    </div>
  );
}
