# EDHREC cluster 163 — spell and ability copies

**"Copy it."** On a cast trigger, "copy it" is "copy that spell" (Echoes of
Eternity's colorless spells), served by the cast-copy rung with its "you may
choose new targets for the copy" rider.

**Thousand-Year Storm.** "Copy it for each other instant and sorcery spell
you've cast before it this turn" — the cast event now carries the caster's
instant-and-sorcery ordinal (`instantSorceryOrdinal`, as the cast had it,
not as the count grew in response), and the copy count is that minus one;
the first of the turn is no copy. "… for the copies" folds as "… for the
copy" does.

**Jin-Gitaxias, Progress Tyrant.** "Whenever you cast an artifact, instant,
or sorcery spell" — a list of card TYPES the trigger split used to cut at
its first comma, and the matcher gated on its first type word ("artifact"),
refusing every instant (`castTypeListOf`: any of them). Its second trigger,
"Whenever an opponent casts …, counter that spell", reached nobody: the cast
observer read only the first "whenever … cast" clause on a card; it now
reads every one, as the draw observer does. The coverage probe hands a cast
trigger its spell's stack id, which the cast event always carries.

**Twinning Staff.** "If you would copy a spell one or more times, instead
copy it that many times plus an additional time" — one more copy per Staff
its copier controls, once per copy event, in the one COPY_SPELL applier
every copy passes through (which now makes `times` copies).

**Weaver of Harmony.** "Copy target activated or triggered ability you
control from an enchantment source" — the ability's source must be an
enchantment.

**Drive.** `scripts/drive-spell-copies-163.mjs`: beside the human's
Thousand-Year Storm the first Divination is not copied and the second is
(six cards); AI's Jin-Gitaxias counters the human's Divination.

**Not done.** Nalfeshnee's permanent-spell rider, Sword of Wealth and
Power's and Thunderclap Drake's "when you next cast", Rings of
Brighthearth, Wandering Archaic's tax, Commandeer, Unbound Flourishing,
Firebender Ascension, Plumb the Forbidden, Echoes of Eternity's trigger
doubler.
