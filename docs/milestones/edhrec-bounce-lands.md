# EDHREC cluster 34 — bounce-land return triggers

The ten guild bounce lands now announce a triggered ability after entering
instead of returning a land immediately. Their tapped entry remains separate.
Players can respond or counter the return trigger. The land to return is chosen
only at resolution, from the trigger controller's current lands, including the
entering land itself. A first-land bounce land must therefore return itself.

The choice is mandatory and untargeted. Phased-out lands are unavailable;
hexproof and protection do not prevent choosing a land. A borrowed land goes to
its owner's hand, and a modal land resumes its front characteristics. Returning
uses the common zone-change path, so leave triggers fire. The ability survives
its source leaving or changing control, and land-entry trigger doublers create
independent returns. Captures preserve both the pending trigger and its choice.

The same audit found the event scanner ignoring the request to put registered
landfall abilities on the stack. That path now respects the request: Tatyova's
life gain and draw wait for resolution alongside the return trigger, and happen
once. The report measures the return through its actual resolution path rather
than crediting all bounce text to the tapped-entry helper.

Validation: 24 focused tests plus three real browser scenarios. The browser
saves the trigger and mandatory choice, returns a borrowed modal land to its
owner, and casts Crop Rotation in response. Rotation sacrifices the entering
land and finds Forest; the original return trigger then makes the player return
that newly found Forest. The land drop is never refunded. Browser logs have no
unresolved-effect fallbacks. Full suite: 9,950 passing tests plus one expected
failure across 531 files; lint/build pass with standing warnings.

The fixed audit remains 890 executable card buckets and 1,626/1,836 served
ability/access rows, with 159 cards carrying listed gaps. This cluster corrects
behavior that the prior report already credited; unchanged totals are expected.
Temple and surveil-land entry shortcuts, general scry/surveil choices, and the
other reported mechanisms remain to be completed before release.

Harnesses: `src/engine/__tests__/edhrec-bounce-lands.test.js` and
`scripts/drive-bounce-lands.mjs`. Audit output: `tmp/edhrec-bounce-lands.json`
and `.md`.
