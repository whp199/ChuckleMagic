import { useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudOff, Dices, Fence, Handshake, RefreshCw, Shuffle, Sparkles } from 'lucide-react';
import { dealCards, lockedBut, probeLine, redealLine } from './briefModel';
import './BriefDeal.css';

// Brew Night (0.96.0) — a brief, dealt: three cards on the table before the
// night starts.
//
// THE PROBLEM THIS SOLVES. "Build a deck" is a blank page, and a blank page
// with three planeswalkers watching is worse. A brief is the page with
// something already on it — a boundary, a theme and a twist — and it has to
// arrive as a small event the player can argue with, not as a form: three
// cards turned over one after another, each of which can be put back and
// dealt again on its own while the other two stay.
//
// What it must never do is deal a puzzle with no answer. The room checks
// every deal against the real card pool before showing it (and deals again
// by itself where it must), and that check takes a moment — so the cards lie
// FACE DOWN, saying so, until the answer is in, and the line under them says
// how buildable the brief is in plain numbers. A deal that could not be
// checked says that instead of pretending.
//
// The turn is CSS: a card's inner element is keyed on the part it shows, so
// a new part is a new element and the keyframe plays again; a card being
// dealt again turns back over while the table checks. The readable face is
// the end state of every keyframe, and with reduced motion all three are
// simply face up at once (no stagger — see the stylesheet).
//
// Shown in the table's place while a brief is on the table or being dealt;
// the screen decides when. With no brief yet (`brew.pendingBrief` null) this
// IS the dealing state.

const FAMILY_ICON = { boundary: Fence, theme: Sparkles, twist: Shuffle };
const PROBE_ICON = { ok: CheckCircle2, tight: AlertTriangle, unknown: CloudOff };

export default function BriefDeal({ brew }) {
  const { controller, pendingBrief } = brew;
  // Which card is being dealt again ('boundary' | 'theme' | 'twist' | 'all'),
  // and which deal the cards now face up came from — so three cards arriving
  // together turn one after another and a single card turns at once.
  const [again, setAgain] = useState(null);
  const [last, setLast] = useState('all');

  const waiting = !pendingBrief;
  const busy = waiting || again !== null;
  const cards = dealCards(pendingBrief);
  const probe = probeLine(busy ? { state: 'checking' } : pendingBrief.probe);
  const ProbeIcon = PROBE_ICON[probe.tone] || null;
  const redealt = busy ? '' : redealLine(pendingBrief.redeals, pendingBrief.probe?.state);

  const redeal = async (family) => {
    if (busy) return;
    setAgain(family);
    const before = pendingBrief.parts?.[family]?.key;
    const locked = lockedBut(pendingBrief.parts, family);
    const dealt = await controller.dealBrief({ locked });
    // The dice can land on the very card that was put back. One more roll:
    // "Deal again" that changes nothing reads as a button that is broken.
    if (dealt?.ok && dealt.brief?.parts?.[family]?.key === before) await controller.dealBrief({ locked });
    setLast(family);
    setAgain(null);
  };

  const redealAll = async () => {
    if (busy) return;
    setAgain('all');
    await controller.dealBrief();
    setLast('all');
    setAgain(null);
  };

  return (
    <section className="cm-brew-deal" aria-label="The brief on the table" aria-busy={busy}>
      <header className="cm-brew-deal__head cm-brew-rise">
        <p className="cm-brew-eyebrow">Tonight’s brief</p>
        <h2 className="cm-brew-deal__title">{waiting ? 'Dealing a brief…' : pendingBrief.title}</h2>
        <p className="cm-brew-quiet">
          Three cards make a brief. Keep the ones you like and deal the rest again — it only shapes the deck, and you can change any rule later.
        </p>
      </header>

      <div className="cm-brew-deal__row">
        {cards.map((card, index) => {
          const Icon = FAMILY_ICON[card.family];
          const turningBack = again === 'all' || again === card.family;
          const down = waiting || turningBack || !card.key;
          return (
            <article
              key={card.family}
              className="cm-brew-deal__card"
              data-cm-brew-brief-part={card.family}
              data-face={down ? 'down' : 'up'}
              data-part={card.key || undefined}
            >
              <div
                key={down ? 'down' : card.key}
                className={`cm-brew-deal__flip cm-brew-deal__flip--${down ? (turningBack ? 'back' : 'down') : 'up'}`}
                style={{ '--i': last === 'all' ? index : 0 }}
              >
                <div className="cm-brew-deal__front" aria-hidden={down || undefined}>
                  <Icon className="cm-brew-deal__mark" size={132} strokeWidth={1} aria-hidden="true" />
                  <p className="cm-brew-deal__family"><Icon size={14} aria-hidden="true" /><span className="cm-brew-eyebrow">{card.label}</span></p>
                  <h3 className="cm-brew-deal__name">{card.title}</h3>
                  <ul className="cm-brew-deal__rules">
                    {card.rules.map(rule => <li key={rule} className="cm-brew-chip cm-brew-deal__rule">{rule}</li>)}
                  </ul>
                  <p className="cm-brew-deal__blurb">{card.blurb}</p>
                  <button
                    type="button"
                    className="cm-brew-btn cm-brew-btn--small cm-brew-deal__again"
                    data-cm-brew-brief-redeal={card.family}
                    disabled={busy}
                    tabIndex={down ? -1 : undefined}
                    aria-label={`Deal the ${card.label.toLowerCase()} again`}
                    onClick={() => redeal(card.family)}
                  >
                    <RefreshCw size={12} aria-hidden="true" />Deal again
                  </button>
                </div>
                <div className="cm-brew-deal__back" aria-hidden={down ? undefined : true}>
                  <span className="cm-brew-deal__sigil"><Icon size={30} strokeWidth={1.5} aria-hidden="true" /></span>
                  <span className="cm-brew-eyebrow">{card.label}</span>
                  <span className="cm-brew-quiet cm-brew-deal__line">{card.line}</span>
                  {down ? <span className="cm-brew-dots cm-brew-deal__dots" aria-hidden="true"><i /><i /><i /></span> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <p className="cm-brew-deal__probe" data-tone={probe.tone} data-cm-brew-brief-probe={probe.tone} role="status">
        {probe.tone === 'busy' ? <span className="cm-brew-dots" aria-hidden="true"><i /><i /><i /></span> : null}
        {ProbeIcon ? <ProbeIcon size={15} aria-hidden="true" /> : null}
        <span>{probe.text}</span>
        {redealt ? <span className="cm-brew-quiet">{redealt}</span> : null}
      </p>

      <div className="cm-brew-deal__acts">
        <button type="button" className="cm-brew-btn cm-brew-btn--primary cm-brew-deal__shake" data-cm-brew-brief-accept disabled={busy} onClick={() => controller.acceptBrief()}>
          <Handshake size={16} aria-hidden="true" />Shake on it
        </button>
        <button type="button" className="cm-brew-btn" data-cm-brew-brief-redeal="all" disabled={busy} onClick={redealAll}>
          <Dices size={14} aria-hidden="true" />Deal all three again
        </button>
        {/* Not while a deal is in the air: it would land after the skip and be back on the table. */}
        <button type="button" className="cm-brew-btn cm-brew-btn--ghost" data-cm-brew-brief-skip disabled={busy} onClick={() => controller.skipBrief()}>
          Skip the brief
        </button>
      </div>
    </section>
  );
}
