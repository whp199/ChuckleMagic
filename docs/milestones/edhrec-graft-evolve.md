# EDHREC Graft and Evolve

Plaxcaster Frogling enters with the printed Graft counters and offers a counter
transfer when another creature enters, including opposing creatures and tokens.
The transfer is optional and does not target. It checks both battlefield visits
and the source’s remaining counters, then removes and adds in one instruction
through ordinary counter replacements. A saved human choice resumes correctly.
Its activated shroud ability requires a +1/+1 counter at announcement and again
at resolution.

Gyre Sage’s Evolve checks power or toughness both when triggering and when
resolving. The comparison includes current modifiers and counters; a departed
entering creature supplies its last battlefield stats. A returning source cannot
receive the old ability’s counter. The counter then increases Sage’s mana output.

Validation: 17 behavioral tests, four real browser cases, and 9,467 passing tests
plus one expected failure. Lint/build pass with standing warnings. The fixed
top-1000 audit has 1,523/1,764 served effect rows and 198 cards retaining gaps.
Plaxcaster Frogling also fixes a fallback observed in the four-seat playtest.
Version remains 0.14.0.

Rules references: [Modern Masters release notes](https://magic.wizards.com/en/news/feature/modern-masters-2015-edition-release-notes-2015-05-12)
explain Graft’s conditions and transfer; [Ravnica Remastered release notes](https://magic.wizards.com/en/news/feature/ravnica-remastered-release-notes)
explain Evolve’s repeated comparison and last known stats.
