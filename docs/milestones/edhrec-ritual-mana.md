# EDHREC: rituals and turn-wide mana bonuses

Mana Geyser counts tapped lands controlled by all live opponents. Rite of Flame counts cards with that name already in every graveyard. Cabal Ritual chooses three or five black mana from the graveyard count as it resolves, before it enters the graveyard itself. Its threshold replacement is compiled together with the instruction it modifies.

High Tide adds one blue mana for every Island tapped for mana during the turn, including opponents' Islands, later arrivals, and lands with the Island type gained from another effect. Multiple High Tides add independently. The bonus shares the existing manual-tap and autotapper calculation and is not multiplied as part of the land's own mana production. Named scenarios and saved state retain the effect; the turn boundary clears it.

Validation: fourteen new engine cases, 173 focused tests including count-vocabulary refusal boundaries, and real browser casting for all four cards, the six/seven-card threshold boundary, manual taps, automatic payment, and named save/reload. The fixed top-1000 report has 850 executable buckets and 1,508/1,772 served effect rows, with 221 cards retaining gaps. The denominator decreased by one because Cabal Ritual's two connected lines now form one instruction; this does not hide an unserved line.

Rules reference: [Dominaria Remastered release notes](https://magic.wizards.com/en/news/feature/dominaria-remastered-release-notes).
