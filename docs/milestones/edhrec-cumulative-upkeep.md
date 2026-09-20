# EDHREC cluster 104 — cumulative upkeep

Mystic Remora (rank 93) prints "Cumulative upkeep {1}" and the engine never
read it: the line compiled as an unparsed spell clause, the coverage report
credited it to the registry entry that serves the card's tax trigger, and a
four-seat game showed the consequence — a seat kept its Remora for free, every
turn, with no age counter and no bill. This cluster serves the keyword on the
upkeep-payment rung echo already uses.

The keyword line, reminder text stripped, is read in two forms: a mana cost
("Cumulative upkeep {1}") and a life payment (Glacial Chasm's "Cumulative
upkeep—Pay 2 life"). A sacrifice cost (Phyrexian Soulgorger's "Sacrifice a
creature") stays unparsed rather than priced as free. The line compiles to an
exact triggered ability at the beginning of its controller's upkeep, stacked by
the same scan that stacks echo. At resolution the age counter goes on the same
object the trigger came from — a Remora that was bounced and recast is a new
object, gets no counter and pays nothing for the old trigger, and a source that
left, phased out or changed controller is logged and skipped — and the bill is
the line's cost times the counters: {1} three times is {3}, {W}{U} twice is
{W}{W}{U}{U}, 2 life at three counters is 6 life. The priced bill is stamped on
the stack item so the choice, the capture and the settle read one number.

A human is asked "Pay {2}" or "Do not pay — sacrifice it" through the ordinary
resolution choice, with the counter count in the note; an unaffordable bill is
not asked, the counter goes on and the permanent is sacrificed. The choice
survives capture and Resume, and the capture check refuses altered terms: a
different age, a different priced cost, a different line cost, a different
object. A seat the engine answers for pays while the bill is small — a Remora
is worth {1} and {2}, at {3} it goes; a life payment is kept while it is at most
6 and leaves the seat at 15 or more — and sacrifices otherwise. A countered
trigger adds no counter and keeps the permanent.

Twenty-one tests cover the keyword forms and the arithmetic, every seat
paying then letting go, another seat's upkeep, an unpayable bill, the policy,
the four ways a source stops being the same object, a countered trigger, the
human's priced choice through capture and both arms, the tampered capture, and
the life form for the engine seat and the human. Driven in the dev browser: the
human's Remora at its first upkeep opened the "Cumulative upkeep" choice
("Mystic Remora has 1 age counter. Pay {1} or sacrifice it."), paying tapped
one Island and left the counter on; a practice seat's Remora paid {1} on its
own upkeep with the same two log lines.

The fixed audit is unchanged at 958 executable buckets, 1,745/1,830 served
rows and 65 gap cards: the report had already credited the line to the
registry, so the gain here is behaviour, not a row.

Fixed in the same checkpoint, from the same play report: the manual tap of a
multi-colour land in the packaged app. The colour choice was a `window.prompt`,
which Electron does not implement, so every dual land's tap died in its click
handler; it now goes through the mana-colour modal the "add one mana of any
color" activations use, and the `chooseColor` dev verb answers it.

Harnesses: `src/engine/__tests__/edhrec-cumulative-upkeep.test.js`,
`src/components/__tests__/manual-tap-colour-source.test.js`.
