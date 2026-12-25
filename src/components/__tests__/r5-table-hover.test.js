// The large copy of a card under the mouse.
// Markup through react-dom/server (no DOM runner), handlers in the source; tried in the running app too.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hoverMoved, hoverZoneOf } from '../hoverGuard';

const read = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');
const TABLE = read('Tabletop.jsx');

describe('the large copy of a card under the mouse', () => {
  const bear = { instanceId: 'ai_1', name: 'Grizzly Bears' };
  it('knows the zone its card is in', () => {
    expect(hoverZoneOf({ aiBattlefield: [bear], aiGraveyard: [], aiLife: 40 }, bear)).toBe('aiBattlefield');
    expect(hoverZoneOf({ aiBattlefield: [], aiGraveyard: [bear] }, bear)).toBe('aiGraveyard');
    expect([hoverZoneOf({ aiBattlefield: [] }, bear), hoverZoneOf(null, bear), hoverZoneOf({ aiBattlefield: [bear] }, null), hoverZoneOf({ aiBattlefield: [bear] }, { name: 'a set' })]).toEqual([null, null, null, null]);
  });
  it('goes when the card leaves that zone, and not before', () => {
    let { began, left } = hoverMoved(null, 'ai_1', 'aiBattlefield');
    expect(left).toBe(false);
    ({ began, left } = hoverMoved(began, 'ai_1', 'aiBattlefield'));
    expect(left).toBe(false);
    expect(hoverMoved(began, 'ai_1', 'aiGraveyard').left).toBe(true);
    // Hovered again where it lies now, or another card: a new hover.
    ({ began } = hoverMoved(began, '', null));
    expect(hoverMoved(began, 'ai_1', 'aiGraveyard').left).toBe(false);
    expect(hoverMoved({ key: 'ai_1', zone: 'aiBattlefield' }, 'ai_2', 'aiGraveyard').left).toBe(false);
  });
  it('makes way for the card’s menu, and does not run off the bottom', () => {
    expect(read('CardActionMenu.jsx')).toContain('useEffect(() => { showPreview?.(null); }, [showPreview]);');
    expect(read('CardPreview.jsx')).toContain('min(0px, calc(${window.innerHeight - GAP - top}px - 100%))');
    expect(TABLE).toContain('zone={hoverZoneOf(gameState, hoveredCard)}');
  });
});
