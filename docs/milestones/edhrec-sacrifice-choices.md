# EDHREC sacrifice choices

Grave Pact recognizes “each other player” and resolves the actual death trigger,
using its recorded event instead of treating the enchantment as the creature
that died. Each opponent chooses a sacrifice; the controller does not.

Lotus Field enters tapped and asks its controller to sacrifice two lands, or as
many as are available. The Field itself is eligible. Its three-mana ability
uses the immediate tap flow. Sacrifice pools on both the engine and table use
current card types, including a creature transformed into a land.

Plaguecrafter collects all creature-or-planeswalker choices before sacrificing
them together. Only players unable to sacrifice then discard. Triggers and
state-based actions wait for the complete sequence. The fallback preserves its
seat records through capture and transposition. Single-player sacrifice choices
also have validated capture support.

Validation: 17 behavioral tests, 74 focused capture/choice tests, and real browser
controls for all three cards. The browser restores Lotus Field's choice and
Plaguecrafter's mandatory discard after removing its source in response.
Full suite: 9,450 passing tests plus one expected failure; lint/build pass with
standing warnings. The top-1000 report has 1,522/1,764 served effect rows and
199 cards with gaps. Version remains 0.14.0; completion work continues.
