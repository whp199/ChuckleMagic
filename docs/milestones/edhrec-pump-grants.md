# EDHREC: combat boosts and power thresholds

Craterhoof Behemoth counts its controller's creatures at resolution and gives that group a fixed bonus and trample for the turn. Later arrivals receive neither. Tyvar's Stand and Kessig Wolf Run preserve their chosen X and grant their keywords even at X=0. Goreclaw checks current power when its attack trigger resolves and discounts only qualifying creature spells its controller casts. Characteristic-defining power applies in hand; battlefield anthems do not.

Browser testing found and fixed a shared UI defect: completing battlefield targeting discarded an activated ability's paid X. Single and sequenced targeting now carry that value into the stack item.

Validation: eleven engine regressions, 35 focused tests with adjacent X/static clusters, and real browser payment/targeting at X=0 and positive X, Craterhoof's entry response window, and Goreclaw's reduced casting cost. Full suite: 9,305 passing tests plus one expected failure; production build passes. The refreshed report has 846 executable buckets and 1,505/1,773 served effect rows. These counts remain diagnostics, not a claim of complete EDHREC support.

Rules reference: [Commander Masters release notes](https://magic.wizards.com/en/news/feature/commander-masters-release-notes).
