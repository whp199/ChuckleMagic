# Equipment entry attachments

Mithril Coat, Hammer of Nazahn and Sigarda's Aid now announce legal attachment
targets before anyone responds. Hammer sees itself and Equipment entering
alongside it; Aid watches its controller's Equipment. Mithril Coat requires a
legendary creature. Optional attachment remains a choice on resolution and
survives capture/restore.

The target must remain legal and the Equipment must still be the same object.
An Equipment changing controller can still attach, and removing an observer
does not erase its trigger. Protection checks distinguish the ability's source
from the Equipment being attached. The battlefield target picker now enforces
“you control.” These behaviors follow the [Commander Masters notes](https://media.wizards.com/2023/downloads/CMM_Release_Notes/EN_MTGCMM_ReleaseNotes_20230616.pdf)
and [Lord of the Rings notes](https://media.wizards.com/2023/downloads/LTR_Release_Notes/EN_MTGLTR_ReleaseNotes_20230508.pdf).

The removal-response browser check exposed a separate targeting bug: Nature's
Claim accepted artifacts but rejected enchantments. The shared removal filter
now accepts either type in an “or” list while preserving conjunctions such as
“artifact creature” and numerical restrictions.

Validation: 15 Equipment tests and five removal-filter regressions, plus four
browser scenarios using paid casts, saved choices, an opponent-turn flash cast,
declining attachment and removing Aid in response. The full suite passes
9,739 tests plus one expected failure across 521 files; lint/build pass with
standing warnings. The fixed top-1000 audit has 885 executable card buckets,
1,556/1,764 served effect rows and 168 cards retaining gaps. Version remains
0.14.0.
