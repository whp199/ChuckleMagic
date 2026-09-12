# EDHREC conditional board triggers

Guardian Project checks distinct creature names in its controller’s battlefield
and graveyard, excluding tokens. Field of the Dead counts distinct land names
and sees its own entry. Land Tax compares every opponent’s land count. Padeem
accepts a tie for the greatest artifact mana value. Each condition is checked
when triggering and again when resolving, with current types and phased-out
permanents handled consistently.

Validation: 15 behavioral tests and four real browser scenarios, including
responses and optional library searches. Full suite: 9,500 passing tests and
one expected failure; lint/build pass with standing warnings. Fixed top-1000
report: 1,531/1,764 served effect rows, with 190 cards retaining gaps.
