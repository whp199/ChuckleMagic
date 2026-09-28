# EDHREC cluster 192 — numeric annihilator grants

Eldrazi Conscription now gives its enchanted creature a working annihilator 2
ability alongside +10/+10 and trample. The creature controls the trigger even
when another player controls the Aura. Multiple grants and printed annihilator
remain separate instances, and trigger doublers add separate stack items.

The defending player sacrifices before blockers. The trigger retains its
amount and defender if its source or the Aura leaves. A human chooses exactly
the available number of permanents, capped at the printed amount; the existing
countering and eliminated-player rules apply. Ability loss, timestamps and
phasing govern whether a grant triggers. Card previews and AI prompts now show
the numeric grants. Both named scenarios and full captures retain them.

The official [Ultimate Masters release notes](https://magic.wizards.com/en/news/feature/ultimate-masters-release-notes-2018-11-29)
confirm annihilator's timing and separate instances.

**Validation.** 12,952 tests pass, plus one expected failure, across 719 files.
Eleven new cases cover each controller seat, independent instances, foreign
Auras, trigger removal, human choices, capture/restore and seat mirroring.
The browser drive casts and attaches Conscription, captures its attack trigger,
and verifies the third opponent's sacrifices before blockers. A second real
attack exercises the human sacrifice picker. Lint has zero errors and two
existing hook warnings; build and precon checks pass.

All four coverage comparisons have zero card or ability regressions. The fixed
audit remains 981/1,000 executable buckets and 1,793/1,823 served rows. The top
3,000 gains Conscription's bucket and remaining row, reaching 2,647/3,000 and
5,213/5,917. The supplied corpus remains 298/310 and 545/584; the seven presets
are unchanged and included precons retain zero classified gaps across 353 cards.

A fresh four-seat Practice game reaches game over after 72 seconds with zero
stalls and zero validator refusals; its table-talk audit passes.

This is the fourth cluster toward 0.41.0. Arbitrary valid Commander deck support
remains in progress.
