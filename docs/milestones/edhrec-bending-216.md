# EDHREC cluster 216 — earthbend and airbend

Earthbend (about 36 Commander-legal cards) and airbend (about 13) were unread
keyword actions from the Avatar set.

**Earthbend N.** "Target land you control becomes a 0/0 creature with haste
that's still a land. Put N +1/+1 counters on it. When it dies or is exiled,
return it to the battlefield tapped." The target comes from the reminder text,
so an entry trigger, an activated ability (Ba Sing Se, sorcery speed) or a
spell (Earthbending Lesson) asks for a land its controller controls. The
change has no duration: the land keeps its name, abilities and subtypes, its
type line gains Creature, its base power and toughness are 0/0 with the
counters on top, and it has haste, so a land played this turn can attack. An
older effect that set its power and toughness (an animation this turn) yields
to the later 0/0, and the animation's end-of-turn restore hands back the
earthbent land. When the land dies or is exiled, its return trigger puts the
card back onto the battlefield tapped under its owner's control, as a plain
land. A card that has already moved on from the graveyard or exile is a new
object and stays where it is; a token does not return. Earthbending twice adds
a second return trigger, which finds nothing to do after the first.

"Earthbend X, where X is …" reads the number of Forests you control
(Rockalanche), the experience counters you have (Toph, Earthbending Master)
and a dying creature's power (Beifong's Bounty Hunters). Avatar Kyoshi's
"earthbend 8, then untap that land" untaps the same land.

**Airbend.** "Exile it. While it's exiled, its owner may cast it for {2}
rather than its mana cost." Airbend a target creature or nonland permanent,
another one, one you control or up to one: the target is exiled and its owner
gets a cast permission for {2}, with normal timing and no expiry. The owner's
hand fan shows it as a ghost card labelled "Airbended {2}", the priority scan
counts an airbended instant as a response, model prompts name the {2} cost,
and the practice AI casts it. An airbended token is gone.

The table badges an earthbent land EARTHBENT. Capture and the named scenario
format keep the earthbend and the number of returns it carries. The practice
AI activates earthbend abilities on its own lands and casts earthbend and
airbend spells, aiming airbend at an opponent's permanent.

Not served: two earthbends in one ability (Cracked Earth Technique, Dai Li
Agents), riders that name "that land" after an earthbend (Toph, Hardheaded
Teacher; Earthshape), "the amount of mana spent to cast her" (Toph, Greatest
Earthbender), airbending a spell or several targets (Aang, Swift Savior;
Whirlwind Technique; Appa, Steadfast Guardian), mass airbend (Avatar's Wrath),
"you may airbend that creature" (Monk Gyatso) and "whenever you earthbend"
payoffs.

**Validation.** 22 focused tests cover all four seats: Earthbending Lesson's
4/4 land creature with haste, the return after death and after exile, the
moved-on card that stays, Ba Sing Se's validator and activation, Rockalanche's
count, an engine seat's own-land target, a human seat's target and Kyoshi's
untap, haste on a land played this turn, P/T layering and end-of-turn restore,
capture and the named scenario, the blink reset, airbend's permission and {2}
cast from exile, Aang's "another target", a refused cast without {2}, and the
practice AI's choices. The browser drive casts Earthbending Lesson and
Airbending Lesson with targets chosen on the board, checks the badge, restores
a capture and casts an airbended card from the ghost hand for {2}. A fresh
four-seat Practice game finishes in 68 seconds with zero stalls or validator
refusals.

Coverage has no regressions. Badgermole Cub, Ba Sing Se and Airbender
Ascension gain served rows (top 3,000: 2,659/3,000 and 5,237/5,908); the fixed
top 1,000, the presets and the supplied corpus are unchanged.

This is the third cluster toward 0.46.0. Arbitrary valid Commander deck
support remains in progress.
