# EDHREC clusters 79–80 — echo and life-paid ward

Echo with a printed mana cost now creates an independent upkeep payment.
The shared entry and control-change paths record which upkeep had begun
when the permanent came under its current controller's control. Extra
upkeeps count separately. Losing abilities or phasing out during that first
upkeep does not postpone echo indefinitely. Countering the trigger consumes
that upkeep opportunity; gaining control again creates another one.

Humans can pay or decline; Practice pays affordable echo. Nonpayment
sacrifices only the same permanent still under that controller's control.
It does not sacrifice a returned new object or another player's permanent.
The payment uses the existing mana solver, and echo's history and pending
choice survive exact capture and ordinary Resume. Roaming Throne produces
separate payment triggers. Nonmana echo costs remain outside this reader.
The control-history behavior follows Wizards' [Time Spiral Remastered
release notes](https://magic.wizards.com/en/news/feature/time-spiral-remastered-release-notes-2021-03-23).

Ward paid with life now creates a distinct counterable trigger for each
printed or granted instance. Hexing Squelcher grants ward to its other
creatures, with continuous-effect timestamps determining whether a later
ability-removal effect removes that grant. Two grants require two payments.
Only opposing spells or abilities becoming a target trigger ward; copies
and later retargeting use the existing target-event observer.

The human can pay the life or decline. Payment respects the available life
total and effects that lock it, and is revalidated on the answer. A human
may explicitly pay their final life; Practice declines a lethal payment.
Declining counters the original stack object through the existing counter
path, preserving its casting costs and respecting uncounterable spells.
Life-ward choices now use the serializable resolution-choice surface.
Mana ward keeps its existing behavior. Other nonmana ward costs and Terror
of the Peaks' additional casting cost remain separate gaps.

Karmic Guide and Hexing Squelcher are now fully classified as served. The
fixed set has **947 executable buckets, 1,717/1,833 served rows and 90 cards
with gaps**. Full-card execution is still not implied by a coverage bucket.

Validation: 11,050 passing tests plus one expected failure across 594
files. The new suites add 17 echo and 12 life-ward cases. Four browser
scenarios verify paying, declining, capture, and echo's ordinary Resume and
nonrecurrence, bringing this work's browser scenarios to nineteen. Lint and
production build pass with existing warnings.

The updated four-seat Practice pod finishes in 154 seconds with zero stalls
and validator refusals. The fixed ranking, all seven presets and merged
supplied decks have no measured regressions; all five included precons
retain zero classified gaps across 353 unique cards.

Harnesses: `scripts/drive-echo.mjs`, `scripts/drive-life-ward.mjs`,
`src/engine/__tests__/edhrec-echo.test.js`, and
`src/engine/__tests__/edhrec-life-ward.test.js`.
