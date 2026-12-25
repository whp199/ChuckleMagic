import { useEffect, useState } from 'react';
import { createHoverGuard } from '../hoverGuard';
import { faceImage, hasTwoFaces, priceLabel, rankLabel, rarityOf, supportMark } from './cardFace';
import './CardFace.css';

// Brew Night (0.96.0) — the card you are pointing at, large enough to read,
// with the facts a brewer wants beside it.
//
// The table has its own hover preview (CardPreview.jsx), and it is a game
// piece's: current power and toughness, counters, what a static grants it
// now. None of that exists for a card in a pack, and a "*/*" creature drew a
// bogus "now 0/1" there. The room wants other things at a glance — what this
// printing costs, how widely the card is played, whether the rules engine
// runs it, the other face of a two-faced card — so it has its own zoom, built
// on the same two pieces the table's uses: the hover setter the screen
// provides through HoverPreviewContext, and hoverGuard.js, which clears the
// zoom when its card goes away under a still pointer (a card taken from a
// spread unmounts on the click that takes it, and gets no mouseleave).
//
// Mount exactly ONE, at the screen's root, outside any transformed ancestor:
// the pack stage uses `perspective`, and a transformed ancestor re-anchors
// `position: fixed` to itself. The picture is drawn undistorted: the shadow
// is on the box around it, not a filter on the image.
const CARD_W = 300;
const CARD_H = 418;
const FACTS_W = 200;
const GAP = 16;

export default function CardZoom({ card, sourceKey = '', setHovered = null, supportOf = null }) {
  const [pos, setPos] = useState(null);

  // Tracked all the time, not only while a card is hovered: a stale position
  // would flash the zoom at the PREVIOUS cursor spot for a frame.
  useEffect(() => {
    const onMove = (e) => setPos({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  useEffect(() => {
    if (!sourceKey || !setHovered) return undefined;
    const guard = createHoverGuard({ key: sourceKey, setHovered, doc: document });
    const onMove = (e) => guard.pointerAt(e.target);
    const onGone = () => guard.release();
    const root = document.documentElement;
    window.addEventListener('mousemove', onMove, true);
    window.addEventListener('blur', onGone);
    root.addEventListener('mouseleave', onGone);
    return () => {
      window.removeEventListener('mousemove', onMove, true);
      window.removeEventListener('blur', onGone);
      root.removeEventListener('mouseleave', onGone);
    };
  }, [sourceKey, setHovered]);
  // After every commit: the card's tile may have unmounted under the pointer.
  useEffect(() => {
    if (sourceKey && setHovered) createHoverGuard({ key: sourceKey, setHovered, doc: document }).afterCommit();
  });

  if (!card || !pos) return null;

  const front = faceImage(card, 'display');
  const back = hasTwoFaces(card) ? faceImage(card, 'display', 'back') : '';
  const faces = front && back ? 2 : 1;
  const width = faces * CARD_W + (faces - 1) * 10 + GAP + FACTS_W;
  const roomRight = window.innerWidth - pos.x;
  const left = roomRight > width + GAP * 2 ? pos.x + GAP : Math.max(GAP, pos.x - width - GAP);
  const top = Math.min(Math.max(GAP, pos.y - CARD_H / 2), Math.max(GAP, window.innerHeight - CARD_H - GAP));

  const rarity = rarityOf(card);
  const rank = rankLabel(card);
  const found = supportOf ? supportOf(card) : null;
  const support = supportOf ? supportMark(found?.level, found?.fault) : null;

  return (
    <div className="cm-brew-zoom" aria-hidden="true" data-cm-brew-zoom={card.name || ''} style={{ left, top }}>
      {front ? (
        <>
          <div className="cm-brew-zoom__card"><img src={front} alt="" width="488" height="680" /></div>
          {back ? <div className="cm-brew-zoom__card"><img src={back} alt="" width="488" height="680" /></div> : null}
        </>
      ) : (
        <div className="cm-brew-zoom__text">
          <strong>{card.name}</strong>
          <em>{[card.manaCost, card.typeLine].filter(Boolean).join(' · ')}</em>
          {card.rulesText}
          {card.backRulesText ? `\n\n— other face —\n${card.backRulesText}` : ''}
        </div>
      )}
      <div className="cm-brew-zoom__facts">
        <dl>
          <dt>Price</dt><dd>{priceLabel(card)}</dd>
          <dt>Played</dt><dd>{rank.text}</dd>
          <dt>Rarity</dt><dd>{rarity.word}</dd>
          {card.setName ? <><dt>Printing</dt><dd>{card.setName}</dd></> : null}
          {support ? <><dt>Engine</dt><dd>{support.word}</dd></> : null}
        </dl>
        <p>{rank.word}.{support ? ` ${support.detail}` : ''}</p>
        <p>Prices are approximate, from Scryfall’s daily data.</p>
      </div>
    </div>
  );
}
