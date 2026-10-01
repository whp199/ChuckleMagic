import { useHoverPreview } from './hoverPreview';
import { hoverSourceProps } from './hoverGuard';

// 0.51.0 — hover zoom for anything that shows a card but is not a CardWidget:
// a card's name in a dialog header, a mana source button, a damage-order
// row, a mode that IS a card (a cascade hit, a Leyline in the opening hand),
// a stack item's tile, a pile's top card.
//
// It reads the table's hover setter from HoverPreviewContext (hoverPreview.js)
// and carries the hoverGuard.js tag, so the preview clears when the pointer
// leaves AND when the element goes away under a still pointer — a dialog that
// closes on the click that answers it. With no card, or outside a table, it
// is a plain element: no handlers armed, no tag.
//
// `as` picks the element (a button stays a button: its attributes, ids and
// data-* hooks pass straight through). Children default to the card's name.
export default function CardHover({ card, as: Tag = 'span', children, onMouseEnter, onMouseLeave, ...rest }) {
  const show = useHoverPreview();
  const armed = !!(show && card);
  return (
    <Tag
      {...rest}
      {...(armed ? hoverSourceProps(card) : null)}
      onMouseEnter={(e) => { onMouseEnter?.(e); if (armed) show(card); }}
      onMouseLeave={(e) => { onMouseLeave?.(e); if (armed) show(null); }}
    >
      {children === undefined ? card?.name : children}
    </Tag>
  );
}
