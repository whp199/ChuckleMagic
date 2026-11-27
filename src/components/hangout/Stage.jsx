import { useEffect, useId, useRef, useState } from 'react';
import { Crown, Layers, MessagesSquare, PackageOpen, Search, Telescope } from 'lucide-react';
import { SEARCH_FORM, useCardActions } from './cardActions';
import { ruleZeroOn } from '../../services/hangoutConstraints';
import GuestDot from './GuestDot';
import PackStage from './PackStage';
import { turnedCards } from './packRevealModel';
import PoolView from './PoolView';
import SearchView from './SearchView';
import SpreadView from './SpreadView';
import './Stage.css';

// Brew Night (0.96.0) — the table: the middle of the room, where the cards are.
//
// THE PROBLEM THIS SOLVES. A deck here is built from ANY card. The guests
// deal candidates from everything that fits the brief, the player can search
// the whole game, and packs are opened for the fun of the pull. Put those in
// a row with the packs first and largest and the screen says something else:
// "open packs, then build from what you opened". So the table has four ways
// in, side by side and the same size — Packs, On the table, Opened, Any card
// — and before a commander is crowned it offers three doors of equal weight
// rather than one big button.
//
// What this file owns, and why it is here rather than in the views:
//
//   * WHICH TAB IS SHOWING. Worked out while drawing, never chased with an
//     effect: the tab the player last chose is remembered beside the spread
//     and the pack count it was chosen against, and when either has moved on
//     the newest thing on the table wins. One exception: a pack turned all
//     the way over is dealt to the guests as a spread, and that spread does
//     NOT pull the player off the pack — the cards are already in front of
//     them, with the pull line they just earned.
//   * ONE ANSWER PER CARD. `useCardActions` is called once and handed to all
//     four views, so a refusal the room gave a card in the pool is still on
//     that card in a search.
//   * A PACK BEING SEALED. Opening one can take seconds (its lists are
//     fetched), and a door on another tab can start it — so the wait lives
//     here, above the tabs, and survives a change of tab.
//   * THE ANY-CARD FORM. "Find a commander yourself" is a door on one tab
//     that switches a toggle on another. Its "Outside the format" chip is
//     Rule 0's (0.97.0), and is let go of when the switch goes off — while
//     drawing, as the tab is, so it is not found pressed when Rule 0 next
//     comes on.
//
// The four views stay mounted and draw nothing while they are not showing: a
// search the player ran is still there when they come back from the pool.

const TABS = [
  { key: 'packs', label: 'Packs', Icon: PackageOpen },
  { key: 'spread', label: 'On the table', Icon: MessagesSquare },
  { key: 'pool', label: 'Opened', Icon: Layers },
  { key: 'search', label: 'Any card', Icon: Search }
];

// The view each tab wants the room in: packs wide, the deck wide, or as it is.
const VIEW_FOR = { packs: 'packs', pool: 'build', search: 'build' };

// A room is picked up where it was left: the deck view opens on what the
// guests last dealt, or on the search box; the packs view on the packs.
const firstTab = (room) => {
  if (room.view !== 'build') return 'packs';
  return room.spread?.cards?.length ? 'spread' : 'search';
};

const namesOf = (people) => {
  const names = people.map(persona => persona.short || persona.name);
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
};

// The empty table before a commander: three ways to find one, none of them
// the "main" one. Each is a whole button.
// Under Rule 0 (0.97.0) any card may lead by the table's leave, and the third
// door says so: the search it opens looks at planeswalkers too, and any other
// card can be crowned from an ordinary search.
const FIND_LINE = Object.freeze({
  off: 'Search every card that can lead a deck. The whole game is on the table.',
  on: 'Rule 0 is on: any card but a land can lead, if the table agrees. Search the legends and planeswalkers of the whole game, or crown any card you find.'
});

function Doors({ guests, sealing, rule0 = false, onLegends, onAsk, onFind }) {
  return (
    <div className="cm-brew-ways cm-brew-rise" data-cm-brew-doors>
      <div className="cm-brew-ways__head">
        <p className="cm-brew-eyebrow">No commander yet</p>
        <h3 className="cm-brew-title cm-brew-ways__title">Who leads the deck?</h3>
        <p className="cm-brew-quiet">Three ways to find out. Or just start adding cards — a commander can come later.</p>
      </div>
      <div className="cm-brew-ways__row">
        <button type="button" className="cm-brew-way" data-cm-brew-door="legends" data-cm-brew-pack-open="legends" onClick={onLegends} disabled={sealing}>
          <span className="cm-brew-way__art" data-art="pack" aria-hidden="true"><Crown size={32} /></span>
          <span className="cm-brew-way__name">Open a Legends pack</span>
          <span className="cm-brew-way__line">Five legends that fit the brief. Turn them over and see who wants the job.</span>
        </button>
        <button type="button" className="cm-brew-way" data-cm-brew-door="ask" onClick={onAsk}>
          <span className="cm-brew-way__art" data-art="guests" aria-hidden="true">
            {guests.length ? guests.map(persona => <GuestDot key={persona.id} persona={persona} size={44} />) : <MessagesSquare size={32} />}
          </span>
          <span className="cm-brew-way__name">Ask the table who should lead</span>
          <span className="cm-brew-way__line">
            {guests.length ? `${namesOf(guests)} ${guests.length === 1 ? 'has' : 'have'} opinions. They deal, you choose.` : 'The table deals a few leaders. You choose.'}
          </span>
        </button>
        <button type="button" className="cm-brew-way" data-cm-brew-door="find" onClick={onFind}>
          <span className="cm-brew-way__art" data-art="find" aria-hidden="true"><Telescope size={32} /></span>
          <span className="cm-brew-way__name">Find a commander yourself</span>
          <span className="cm-brew-way__line">{rule0 ? FIND_LINE.on : FIND_LINE.off}</span>
        </button>
      </div>
    </div>
  );
}

export default function Stage({ brew }) {
  const { room, controller, personas } = brew;
  const tile = useCardActions(brew);
  const uid = useId();
  const tabRefs = useRef({});

  const spreadId = room.spread?.id ?? null;
  const packCount = room.packs.length;
  const crowned = Boolean(room.deck.commanderId);

  const [memo, setMemo] = useState(() => ({ tab: firstTab(room), spreadId, packCount, crowned }));
  const [form, setForm] = useState(SEARCH_FORM);
  const rule0 = ruleZeroOn(room);
  const [formRule0, setFormRule0] = useState(rule0);
  // A pack being sealed, or the one that could not be: { kind, by, label, setCode, percent } / { …, error }.
  const [desk, setDesk] = useState({ sealing: null, failure: null });

  // The tab, worked out while drawing. What the player chose stands until the
  // table has something newer on it than when they chose.
  let tab = memo.tab;
  let nextForm = form;
  if (spreadId !== memo.spreadId || packCount !== memo.packCount || crowned !== memo.crowned) {
    if (packCount > memo.packCount) tab = 'packs';
    else if (spreadId && spreadId !== memo.spreadId && room.spread.source !== 'pack') tab = 'spread';
    setMemo({ tab, spreadId, packCount, crowned });
    // The search for a leader is over the moment one is crowned.
    if (crowned && !memo.crowned && form.commander) nextForm = { ...nextForm, commander: false };
  }
  // Rule 0 switched off: "Outside the format" is not a question any more.
  if (rule0 !== formRule0) {
    setFormRule0(rule0);
    if (!rule0 && nextForm.outside) nextForm = { ...nextForm, outside: false };
  }
  if (nextForm !== form) setForm(nextForm);

  // A pack opened from anywhere gets the wide table: it is a moment.
  const packsSeen = useRef(packCount);
  useEffect(() => {
    if (packCount > packsSeen.current && room.view !== 'packs') controller.show('packs');
    packsSeen.current = packCount;
  }, [packCount, room.view, controller]);

  const pick = (next) => {
    setMemo({ tab: next, spreadId, packCount, crowned });
    const view = VIEW_FOR[next];
    if (view && room.view !== view) controller.show(view);
  };

  const openPack = (offer, options = {}) => {
    if (desk.sealing) return;
    const asked = { kind: offer.kind, by: offer.by || null, label: options.label || offer.label, setCode: options.setCode || null };
    setDesk({ sealing: { ...asked, percent: null }, failure: null });
    if (tab !== 'packs') pick('packs');
    controller.openPack(asked.kind, {
      ...(asked.by ? { by: asked.by } : {}),
      ...(asked.setCode ? { setCode: asked.setCode, label: asked.label } : {}),
      onProgress: (percent) => setDesk(now => (now.sealing ? { ...now, sealing: { ...now.sealing, percent } } : now))
    }).then((answer) => {
      // The controller has already said why in its own words; they are shown where the pack would have been.
      setDesk(answer?.ok ? { sealing: null, failure: null } : { sealing: null, failure: { ...asked, error: answer?.error || 'That pack could not be opened.' } });
    });
  };

  const guests = room.guests.map(id => personas[id]).filter(Boolean);
  const doors = crowned ? null : (
    <Doors
      guests={guests}
      sealing={Boolean(desk.sealing)}
      rule0={rule0}
      onLegends={() => openPack({ kind: 'legends', label: 'Legends pack' })}
      onAsk={() => { controller.ask(''); pick('spread'); }}
      onFind={() => { setForm({ ...form, commander: true, within: true }); pick('search'); }}
    />
  );

  // "Opened" counts what has been turned over: a sealed pack's cards are not news yet.
  const counts = { pool: turnedCards(room).length, spread: room.spread?.cards?.length || 0 };

  const onTabKey = (event) => {
    const at = TABS.findIndex(one => one.key === tab);
    const to = event.key === 'ArrowRight' ? (at + 1) % TABS.length
      : event.key === 'ArrowLeft' ? (at + TABS.length - 1) % TABS.length
        : event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : -1;
    if (to < 0) return;
    event.preventDefault();
    pick(TABS[to].key);
    tabRefs.current[TABS[to].key]?.focus();
  };

  const shared = { brew, tile, doors, onGo: pick };

  return (
    <section className="cm-brew-stage" data-cm-brew-stage data-cm-brew-stage-tab={tab} aria-label="The table">
      <div className="cm-brew-stage__tabs" role="tablist" aria-label="Where the cards come from" onKeyDown={onTabKey}>
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            ref={(node) => { tabRefs.current[key] = node; }}
            type="button"
            role="tab"
            id={`${uid}-tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`${uid}-panel-${key}`}
            tabIndex={tab === key ? 0 : -1}
            className="cm-brew-stage__tab"
            data-cm-brew-tab={key}
            onClick={() => pick(key)}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{label}</span>
            {counts[key] ? <span className="cm-brew-stage__count">{counts[key]}</span> : null}
            {/* A guest dealing or choosing is news on whichever tab the player happens to be. */}
            {key === 'spread' && brew.turn && tab !== 'spread' ? <span className="cm-brew-dots cm-brew-stage__busy" aria-hidden="true"><i /><i /><i /></span> : null}
          </button>
        ))}
      </div>

      <div className="cm-brew-stage__panel" role="tabpanel" id={`${uid}-panel-packs`} aria-labelledby={`${uid}-tab-packs`} hidden={tab !== 'packs'}>
        <PackStage {...shared} active={tab === 'packs'} desk={desk} onOpen={openPack} onDismiss={() => setDesk({ sealing: desk.sealing, failure: null })} />
      </div>
      <div className="cm-brew-stage__panel" role="tabpanel" id={`${uid}-panel-spread`} aria-labelledby={`${uid}-tab-spread`} hidden={tab !== 'spread'}>
        <SpreadView {...shared} active={tab === 'spread'} />
      </div>
      <div className="cm-brew-stage__panel" role="tabpanel" id={`${uid}-panel-pool`} aria-labelledby={`${uid}-tab-pool`} hidden={tab !== 'pool'}>
        <PoolView {...shared} active={tab === 'pool'} />
      </div>
      <div className="cm-brew-stage__panel" role="tabpanel" id={`${uid}-panel-search`} aria-labelledby={`${uid}-tab-search`} hidden={tab !== 'search'}>
        <SearchView {...shared} active={tab === 'search'} form={form} onForm={setForm} />
      </div>
    </section>
  );
}
