import CardHover from '../CardHover';
import { ManaText } from '../CardActionMenu';
import { rarityOf, faceImage, hasTwoFaces, priceLabel, rankLabel, supportMark, frameTint, cornerStat } from './cardFace';
import './CardFace.css';

// Brew Night (0.96.0) — one card, as the room shows it: in a pack's fan, in a
// spread a planeswalker is choosing from, held up as an offer, in the pool.
//
// THE PROBLEM THIS SOLVES. The table's CardWidget is a game piece — a fixed
// 130×182, six hooks and a dozen engine predicates a render, a tilt on hover,
// a menu of game actions. An evening in the room draws hundreds of cards that
// are none of that: they are looked at, priced and taken or passed. So this
// is a tile, not a permanent: hook-free, sized by one custom property, and
// carrying the three facts a brewer reads at a glance (rarity, price, how
// widely it is played) plus whether this app's rules engine runs it.
//
// THE PICTURE IS NEVER TOUCHED. Scryfall's image policy forbids cropping,
// distorting, blurring or colour-shifting a card image, so everything the
// room wants to say about a card is said AROUND the picture: rarity is the
// colour of the mat it sits in and a letter beside it, a card that does not
// fit the brief gets a hatched mat and a word, a card in the deck gets a tick.
// The <img> carries a class and nothing else — no inline style, no filter, no
// opacity, not even to dim it (card-face-source.test.js holds that line).
//
// A card with no picture (offline, or any test fixture) is drawn as text in
// the same box, so a grid never shifts when art fails to arrive.
export default function CardFace({
  card,
  width = null,        // px; when absent the tile takes --face-w from its container (a grid sizes its own tiles)
  size = 'grid',       // which picture to load: 'thumb' | 'grid' | 'display'
  state = null,        // 'in' (in the deck) | 'out' (does not fit the brief) | 'held' (on offer) | null
  stateNote = '',      // the few words that go with the state: "in the deck", "over budget"
  noteTitle = '',      // the longer sentence behind those words (0.97.0): a Rule 0 card's reasons, or that Rule 0 would let a barred card in
  fresh = false,       // dealt as one of the deep cuts beside the solid picks
  support = null,      // { level } from the engine index, or null to say nothing
  facts = true,        // draw the row of tags under the picture
  actions = [],        // [{ key, label, icon, onClick, primary, disabled, title }]
  badge = null,        // a small node pinned to the corner: the guest holding it up
  onActivate = null,   // click or Enter on the card itself
  activateLabel = '',
  className = '',
  ...rest
}) {
  if (!card) return null;
  const rarity = rarityOf(card);
  const image = faceImage(card, size);
  const rank = rankLabel(card);
  const engine = support ? supportMark(support.level, support.fault) : null;
  const price = priceLabel(card);
  const twoFaced = hasTwoFaces(card);
  const label = [card.name, rarity.word, price, rank.word, engine?.word, stateNote, noteTitle].filter(Boolean).join(', ');
  const Mat = onActivate ? 'button' : 'div';
  const matProps = onActivate
    ? { type: 'button', onClick: onActivate, 'aria-label': activateLabel ? `${activateLabel}: ${label}` : label }
    : { role: 'img', 'aria-label': label };

  return (
    <article
      {...rest}
      className={`cm-brew-face${className ? ` ${className}` : ''}`}
      data-cm-brew-card={card.name}
      data-rarity={rarity.key}
      data-state={state || undefined}
      data-fresh={fresh ? 'true' : undefined}
      style={width ? { '--face-w': `${width}px` } : undefined}
    >
      <CardHover as={Mat} card={card} className="cm-brew-face__mat" {...matProps}>
        {image ? (
          <img className="cm-brew-face__img" src={image} alt="" width="488" height="680" loading="lazy" decoding="async" draggable={false} />
        ) : (
          <span className="cm-brew-face__frame" data-tint={frameTint(card)}>
            <span className="cm-brew-face__name">{card.frontName || card.name}</span>
            {card.manaCost ? <span className="cm-brew-face__cost"><ManaText text={card.manaCost} /></span> : null}
            <span className="cm-brew-face__type">{card.typeLine}</span>
            <span className="cm-brew-face__text">{card.rulesText}</span>
            {cornerStat(card) ? <span className="cm-brew-face__stat">{cornerStat(card)}</span> : null}
          </span>
        )}
      </CardHover>

      {facts ? (
        <div className="cm-brew-face__facts">
          <span className="cm-brew-tag cm-brew-face__rarity" title={rarity.word}>{rarity.letter}</span>
          <span className="cm-brew-tag" data-tone={price === '$?' ? 'quiet' : undefined} title="Approximate, from Scryfall's daily data">{price}</span>
          <span className="cm-brew-tag" data-tone={rank.tone} title={rank.word}>{fresh ? 'deep cut' : rank.text}</span>
          {/* Only the exceptions are marked: most cards are engine-run, and a
              tick on every tile would be noise where a "½" or a "!" is news.
              The zoom and the tile's label say "Engine-run" in words. */}
          {engine && support.level !== 'full' ? <span className="cm-brew-tag" data-tone={engine.tone} title={`${engine.word}. ${engine.detail}`}>{engine.letter}</span> : null}
          {twoFaced ? <span className="cm-brew-tag" data-tone="quiet" title="Two-faced: hover to see both">2f</span> : null}
        </div>
      ) : null}

      {/* Who is holding the card up sits BESIDE what they said about it, under
          the picture — never on it: a badge on the corner of the mat covered
          the card's own mana cost. */}
      {stateNote || badge ? (
        // The title comes first so the note line's own markup is what it always was.
        <div title={noteTitle || undefined} className="cm-brew-face__note">
          {badge ? <span className="cm-brew-face__badge">{badge}</span> : null}
          {stateNote ? <span>{stateNote}</span> : null}
        </div>
      ) : null}

      {actions.length > 0 ? (
        <div className="cm-brew-face__acts">
          {actions.map(({ key, label: text, icon: Icon, onClick, primary, disabled, title }) => (
            <button
              key={key}
              type="button"
              className={`cm-brew-btn cm-brew-btn--small${primary ? ' cm-brew-btn--primary' : ''}`}
              data-cm-brew-act={key}
              onClick={onClick}
              disabled={disabled}
              title={title || undefined}
              aria-label={`${text} ${card.name}`}
            >
              {Icon ? <Icon size={12} aria-hidden="true" /> : null}{text}
            </button>
          ))}
        </div>
      ) : null}
    </article>
  );
}

// The room's own card back — drawn, not borrowed: a lantern in a ring, in the
// theme's accent. No published card back is copied or shipped.
export function CardBack({ width = null, className = '', ...rest }) {
  return (
    <span {...rest} className={`cm-brew-back${className ? ` ${className}` : ''}`} style={width ? { '--face-w': `${width}px` } : undefined} aria-hidden="true">
      <svg viewBox="0 0 48 48" className="cm-brew-back__sigil" focusable="false">
        <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" opacity="0.55" />
        <path d="M24 9v4M18 14h12l2 6v10l-3 5H19l-3-5V20z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M24 21c2.4 2.6 3.2 4.4 3.2 6a3.2 3.2 0 0 1-6.4 0c0-1.6.8-3.4 3.2-6z" fill="currentColor" opacity="0.9" />
      </svg>
    </span>
  );
}
