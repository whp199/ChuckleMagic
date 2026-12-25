import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles, Mountain, Recycle, Hourglass, RefreshCw, RotateCw, RotateCcw, Swords, Shield, Zap,
  Star, PlusCircle, MinusCircle, CornerUpLeft, Ban, Skull, Trash2, EyeOff, Eye, KeyRound
} from 'lucide-react';
import { useHoverPreview } from './hoverPreview';

// The card menu's popover (0.28.0) — the model is cardMenuModel.js.
//
// Drawn in a portal at the size it is meant to be read at, beside the card
// rather than inside it: the old icon row lived in the card's own box and so
// shrank with every lane's scale (a land in a pod lane is drawn at 0.30), and
// it sat on the card, where the second click of a double-click could land on
// it (0.7.5 U2). The menu opens beside the card, and still swallows the one
// click that arrives inside 250 ms of its opening.

const ICONS = {
  cast: Sparkles, land: Mountain, cycle: Recycle, suspend: Hourglass, flip: RefreshCw,
  tap: RotateCw, untap: RotateCcw, attack: Swords, block: Shield, ability: Zap, loyalty: Star,
  counterAdd: PlusCircle, counterRemove: MinusCircle, toHand: CornerUpLeft, exile: Ban,
  graveyard: Skull, discard: Trash2, faceDown: EyeOff, faceUp: Eye, unlock: KeyRound
};

const PIP = {
  W: ['#f8f6d8', '#111'], U: ['#3b82f6', '#fff'], B: ['#3f3f46', '#fff'],
  R: ['#ef4444', '#fff'], G: ['#22c55e', '#0b2e13'], C: ['#94a3b8', '#111']
};

/** "{2}{G}, {T}, Sacrifice a creature" with the braces drawn as mana pips. */
export function ManaText({ text }) {
  const parts = String(text || '').split(/(\{[^}]+\})/g).filter(Boolean);
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\{([^}]+)\}$/.exec(part);
        if (!m) return <span key={i}>{part}</span>;
        const sym = m[1].toUpperCase();
        const [bg, fg] = PIP[sym] || ['#475569', '#f8fafc'];
        return <span key={i} className="cm-pip" style={{ background: bg, color: fg }} aria-label={`{${sym}}`}>{sym === 'T' ? '↷' : sym}</span>;
      })}
    </>
  );
}

// Where the menu goes: beside the card, on the side with room — above for a
// hand card (the hand is at the bottom of the screen), to the right or left
// of a permanent, else below or above — clamped inside the window.
const place = (anchor, size, zone) => {
  const gap = 8;
  const margin = 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampX = x => Math.max(margin, Math.min(x, vw - size.w - margin));
  const clampY = y => Math.max(margin, Math.min(y, vh - size.h - margin));
  const spots = {
    above: { fits: anchor.top - gap - size.h >= margin, x: clampX(anchor.left + anchor.width / 2 - size.w / 2), y: anchor.top - gap - size.h },
    below: { fits: anchor.bottom + gap + size.h <= vh - margin, x: clampX(anchor.left + anchor.width / 2 - size.w / 2), y: anchor.bottom + gap },
    right: { fits: anchor.right + gap + size.w <= vw - margin, x: anchor.right + gap, y: clampY(anchor.top) },
    left: { fits: anchor.left - gap - size.w >= margin, x: anchor.left - gap - size.w, y: clampY(anchor.top) }
  };
  const order = zone === 'hand' ? ['above', 'right', 'left', 'below'] : ['right', 'left', 'below', 'above'];
  const spot = spots[order.find(k => spots[k].fits) || order[0]];
  return { x: Math.round(spot.x), y: Math.round(clampY(spot.y)) };
};

export default function CardActionMenu({ anchorRef, model, zone, onRun, onClose, onPointerEnter, openedAtRef }) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState(null);
  // The large copy of the card would lie over the menu.
  const showPreview = useHoverPreview();
  useEffect(() => { showPreview?.(null); }, [showPreview]);

  // Placed beside the card now, and again whenever anything scrolls or the
  // window changes size (a modal opening can resize the viewport): the menu
  // follows its card, and closes only once the card has left the screen.
  const placedAt = useRef(null);
  const reposition = useCallback(() => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    const menu = menuRef.current;
    if (!anchor || !menu) return;
    if (anchor.bottom < 0 || anchor.top > window.innerHeight || anchor.right < 0 || anchor.left > window.innerWidth) {
      onClose();
      return;
    }
    placedAt.current = anchor;
    const next = place(anchor, { w: menu.offsetWidth, h: menu.offsetHeight }, zone);
    setPos(p => (p && p.x === next.x && p.y === next.y ? p : next));
  }, [anchorRef, zone, onClose]);
  useLayoutEffect(() => { reposition(); }, [reposition, model]);
  useEffect(() => {
    let frame = 0;
    let follow = 0;
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(reposition); };
    // A permanent's box never moves under the pointer (its hover lift is on
    // the card inside it), so its menu follows it frame by frame: a pod lane
    // still widening as it takes focus carries the card, and the menu, with
    // it. A hand card lifts on hover, so its menu is placed once and stays.
    const track = () => {
      const now = anchorRef.current?.getBoundingClientRect();
      const was = placedAt.current;
      if (now && was && (Math.abs(now.left - was.left) > 1 || Math.abs(now.top - was.top) > 1)) reposition();
      follow = requestAnimationFrame(track);
    };
    if (zone !== 'hand') follow = requestAnimationFrame(track);
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(follow);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [reposition, anchorRef, zone]);

  // Focus the first thing that can be done once the menu is placed, so the
  // keyboard is already in it; arrows move, Enter presses, Escape closes.
  const placed = !!pos;
  useEffect(() => {
    if (!placed) return;
    const first = menuRef.current?.querySelector('button:not(:disabled)');
    first?.focus({ preventScroll: true });
  }, [placed]);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (menuRef.current?.contains(e.target) || anchorRef.current?.contains(e.target)) return;
      onClose();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const buttons = [...(menuRef.current?.querySelectorAll('button:not(:disabled)') || [])];
      if (!buttons.length) return;
      e.preventDefault();
      const at = buttons.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown' ? (at + 1) % buttons.length : (at - 1 + buttons.length) % buttons.length;
      buttons[next].focus({ preventScroll: true });
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [anchorRef, onClose]);

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={`${model.title} actions`}
      data-cm-card-menu={model.title}
      className="cm-card-menu"
      style={pos ? { left: pos.x, top: pos.y } : { left: -9999, top: -9999, visibility: 'hidden' }}
      // 0.7.5 U2 — the second click of a double-click that opened the menu is
      // swallowed once, so it can never press an item it happens to land on.
      onClickCapture={(e) => {
        if (openedAtRef.current !== 0 && performance.now() - openedAtRef.current < 250) {
          openedAtRef.current = 0;
          e.stopPropagation();
        }
      }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      // The hover preview follows the pointer and would sit over the items.
      onPointerEnter={onPointerEnter}
    >
      <div className="cm-card-menu__head">
        <div className="cm-card-menu__name">{model.title}</div>
        {model.subtitle && <div className="cm-card-menu__type">{model.subtitle}</div>}
        {model.status.length > 0 && (
          <div className="cm-card-menu__chips">
            {model.status.map(s => <span key={s} className="cm-card-menu__chip">{s}</span>)}
          </div>
        )}
      </div>
      {model.sections.map(section => (
        <div key={section.key} className="cm-card-menu__section" role="group" aria-label={section.label || undefined}>
          {section.label && <div className="cm-card-menu__label">{section.label}</div>}
          {section.items.map(item => {
            const Icon = ICONS[item.icon] || Zap;
            // A short detail (a mana cost, "back face") sits at the right of
            // the label; a long one ("{1}{B}, Return an unblocked attacker
            // you control to hand") gets its own line under it.
            const below = !!item.detail && (item.multiline || item.detail.length > 16);
            return (
              <button
                key={item.key}
                id={item.domId}
                type="button"
                role="menuitem"
                className={`cm-card-menu__item${item.tone ? ` cm-tone-${item.tone}` : ''}${section.key === 'manual' ? ' cm-tone-manual' : ''}`}
                disabled={!!item.reason}
                title={item.title || (item.reason ? `${item.label} — ${item.reason}` : undefined)}
                onClick={(e) => {
                  e.stopPropagation();
                  onRun(item);
                }}
              >
                <span className="cm-card-menu__icon"><Icon size={16} /></span>
                <span className="cm-card-menu__text">
                  <span className="cm-card-menu__row">
                    <span className="cm-card-menu__title"><ManaText text={item.label} /></span>
                    {item.detail && !below && <span className="cm-card-menu__detail"><ManaText text={item.detail} /></span>}
                  </span>
                  {below && <span className="cm-card-menu__sub"><ManaText text={item.detail} /></span>}
                  {item.reason && <span className="cm-card-menu__reason">{item.reason}</span>}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>,
    document.body
  );
}
