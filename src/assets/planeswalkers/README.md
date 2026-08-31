# Planeswalker portraits

One image per opponent id in `src/services/opponents.js`:

    jace  liliana  chandra  nissa  teferi  saheeli  elspeth

`.png`, `.jpg`, `.jpeg` and `.webp` are all picked up automatically by
`src/services/portraits.js` — no import to add, no code to change. Rebuild (or
just let the dev server reload) and the portrait appears everywhere that
opponent is shown: the roster on the home screen, the nameplate above their
battlefield, the phase ribbon, the chat window, and the game-over screen.

Any id with no file falls back to a generated sigil (monogram on the
opponent's accent colour), so a half-filled folder is fine.

**Recommended:** 3:4 portrait, at least 768×1024, head-and-shoulders framing
with the face in the upper half — the tabletop HUD crops to a circle, and the
roster tile crops to 3:4 from the top.

## These are generated art, not scans

The seven committed here are generated images, sized to the recommendation
above. They are not Wizards of the Coast artwork and depict no real person.

Adding an eighth opponent is just a matter of dropping a file named for its id
into this folder — nothing else to change.
