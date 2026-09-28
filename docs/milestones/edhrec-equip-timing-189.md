# EDHREC cluster 189 — instant-speed equip

Forge Anew now allows equip during its controller's turn at instant timing.
Leonin Shikari grants the same permission on every player's turn. The live
statics map carries the permission into the compiled equip ability, so the
card menu, activation picker, human and AI payment paths, model's ability
list and response detection use the same timing. Priority, activation locks,
costs and target restrictions still apply. Reconfigure remains sorcery speed.

The [official Lord of the Rings release notes](https://media.wizards.com/2023/downloads/LTR_Release_Notes/EN_MTGLTR_ReleaseNotes_20230508.pdf)
confirm that Forge Anew's timing and free-equip permissions do not apply to
reconfigure. Losing the permission's source affects new activations, without
countering an equip already on the stack.

**Validation.** 12,896 passing tests plus one expected failure across 715
files. Tests cover all four seats, responses, the human menu, payment,
permission loss, control changes, phased sources, priority, prohibitions,
reconfigure and capture/resume. `scripts/drive-equip-timing-189.mjs` equips
in combat and responds with another equip, charging mana only for the second.
Lint passes with two existing hook warnings; the build passes. Coverage
comparisons show no card or ability regressions in the fixed top 1,000, top
3,000, supplied corpus or seven presets. The top 3,000 gains Forge Anew's
timing row: 2,641/3,000 executable buckets and 5,203/5,916 served rows.
The included-precon check retains zero classified gaps across 353 cards.
A fresh four-seat Practice pod reaches game over with zero stalls and zero
validator refusals; its table-talk audit passes.

This is the first cluster toward 0.41.0. Arbitrary valid Commander deck
support remains in progress.
