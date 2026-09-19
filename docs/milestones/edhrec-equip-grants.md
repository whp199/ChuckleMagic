# EDHREC cluster 97 — equip and attachment type grants

Puresteel Paladin grants a separate equip {0} ability while its controller has
metalcraft. Equipment retain their printed equip costs. The ability picker
identifies the granting source; stale grants fail before payment, while an
already activated equip ability survives loss of the grant. Legendary equip
costs on Brotherhood Regalia and Blackblade Reforged are now executable and
require an actual legendary creature at announcement and resolution.

Attachment creature-type additions now apply in layer four with attachment
timestamps. Tribal consumers see Regalia’s Assassin and Demonic Embrace’s
Demon grants. Later subtype-setting effects replace earlier grants; moving an
Equipment onto a different host supplies a new timestamp. Equipping the same
host again does not. Printed card data remain unchanged. The browser check
also exposed that CardPreview omitted continuous stat bonuses; its “now” value
now reads the same statics record as the engine.

Fifteen focused tests cover all four seats, real payment, stale abilities,
target restrictions, timing, shroud, metalcraft, ability loss, tribal bonuses,
Lignify, reattachment, control, phasing, removal and exact persistence. Two
browser scenarios use the visible ability picker, target selection and payment,
restore the stacked free equip, and verify Regalia’s Coat of Arms bonus in the
hover preview.

Full suite: 11,243 passing tests plus one expected failure across 611 files.
Forty-four browser scenarios pass across this development session. Fixed audit:
955 executable buckets, 1,738/1,830 served rows, 71 gap cards; no measured
regressions. Supplied decks improve to 288/310 buckets and 518/586 rows.
The seven preset reports remain unchanged; all five included precons retain
zero classified gaps. Lint/build pass with the standing warnings.

Harnesses: `scripts/drive-equip-grants.mjs` and
`src/engine/__tests__/edhrec-equip-grants.test.js`.

A fresh four-seat Practice pod passes in 120 seconds with zero stalls and
zero validator refusals. Capture: `tmp/drives/2026-09-19T20-29-41Z/latest.json`.
