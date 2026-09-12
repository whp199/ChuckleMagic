# Blocker declarations and the damage response window

Completed AI blocker declarations now release their turn-based window. All
defenders must finish declaring before the priority round can advance to damage.
The AI block timer only declares blocks; it no longer deals damage directly.
The combat control confirms owed human blocks, then passes priority. This also
applies when a pod has only two survivors. Sandbox keeps its manual damage action.

Validation: five all-seat/legacy state tests pass. Five real browser scenarios
cover a captured post-block response followed by Fog, an owed human block that
passing cannot skip, creatures attacking two AI seats in one combat, and asynchronous blocker
declarations at an all-AI table without manual passes. The four
combat-Treasure browser scenarios also pass using ordinary priority throughout.
The full suite passes 9,810 tests plus one expected failure across 525 files;
lint has zero errors and two existing warnings, and the production build passes.

The first fresh pod after this change stalled when blockers completed after an
early priority round. The loop now waits for all declarations, subscribes to
block-declaration state changes, and rejects early manual passes too. The fresh
pod then completed in 126 seconds with zero stalls or validator refusals. Its
full 2,122-line log has no unresolved-effect fallbacks.

A fifth scenario pays the first defender’s blocking cost with Treasure. Its
Mirkwood Bats trigger waits while the later defender declares and pays, then
resolves before damage. The block timer therefore continues owed declarations
when a payment has already created a pending trigger.
