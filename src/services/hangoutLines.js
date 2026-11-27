// src/services/hangoutLines.js — what the planeswalkers say when no model is
// speaking for them (0.96.0).
//
// THE PROBLEM THIS SOLVES. Brew Night has to work with no AI provider at all:
// Practice Mode is the whole mode, not a demonstration of it. With no model,
// every word a guest says comes out of this file. The only canned lines the
// roster had were match banter (`opponents.js`: four lines and four taunts
// each), and that is smack talk across a battlefield — "You can block one of
// them. ONE." is the wrong thing to say to a friend you are helping to choose
// a commander. So each planeswalker gets a second voice here: the same
// character, sitting on the SAME side of the table as the player, with
// something to say for each of the fourteen things that can happen in the
// room. A persona the player wrote gets the neutral voice — warm, plain, and
// with none of the seven's catchphrases, because a custom character talking
// like Liliana is worse than one talking like nobody in particular.
//
// A SLOT IS THE ONLY WAY A FACT GETS IN. A scripted line cannot see the
// table, so anything it asserts about the table is a guess, and a guest who
// calls a forty-dollar card cheap has told the player a lie in a friendly
// voice. So a line states nothing the caller did not hand it. The card's
// name, its price, the role it would fill, the rule in question, the deck's
// name and size and the player's name arrive through `{slots}`; everything
// else in a line is the character's OPINION ("I would follow it") or their
// own business ("I brought a notebook"), never a claim about a card, the deck
// or who else is sitting there. The one fact a line may lean on without a
// slot is its KIND: a `fresh` line is only ever asked for about a card few
// decks run, a `refused` line only after the table refused the pick. A line
// whose slot the caller could not fill is never chosen — a card with no known
// price silences the price lines, it does not print a hole in one.
//
// THE SLOTS, and what each is made into before it is spoken:
//
//   {card}    A card's name. A two-faced card is called by its front face.
//   {price}   Dollars: a number (1.2 is said "$1.20") or text that already
//             reads as a price. Scryfall's prices are a day old and
//             approximate, so every line that quotes one hedges it.
//   {count}   How many cards the deck holds. Always followed by "cards", so a
//             count below two has no line to go in.
//   {role}    A key of ROLES, said the way people say it ("draw" is "card
//             draw", "win" is "finishers"). "other" names nothing and counts
//             as no value. Any other text — a tribe, a theme's label — is
//             said as it came.
//   {name}    The DECK's name. Never a guest's: the code does not tell a line
//             who else is at the table, so no line names them.
//   {player}  The player's name from their profile. "Player" and "You" are
//             what the app calls someone who has not given one, and nobody is
//             greeted as either.
//   {rule}    A short label for one rule, or the brief's title. Every line
//             sets it in quotation marks, so whatever wording the brief has
//             for it ("only commons", "$1 a card", "Pocket Change Zombies")
//             reads correctly; a full stop it brought along is dropped.
//
// LENGTH. A line is at most twenty-five words and an aside or a gloat sixteen
// (`LINE_WORD_CAPS`), a slot counted as one word. The room clamps what a
// guest says at forty-five and an aside at twenty-five, so a line keeps its
// ending even when the card it names has a seven-word name.
//
// PURE. A persona, a kind, a seed and the slots in; one string out. The pick
// is `practicePick`, the seeded picker table talk already uses, so a Practice
// night says the same things in the same room on every run and two
// transcripts can be diffed. No clock, no `Math.random()`, no model.

import { practicePick } from './tableTalk';

/** Everything a guest can be asked to say without a model, in the order a night meets them. */
export const LINE_KINDS = Object.freeze([
  'greeting', 'brief', 'pack', 'rare', 'pick', 'fresh', 'crown',
  'ask', 'aside', 'refused', 'gloat', 'rule', 'finish', 'nothing'
]);

/** The facts a line can be handed. A `{word}` in a line that is not one of these is a mistake in the line. */
export const LINE_SLOTS = Object.freeze(['card', 'price', 'count', 'role', 'name', 'player', 'rule']);

/**
 * The slots a line of each kind may use — what the caller of that kind has to
 * hand. A `greeting` cannot name a card because nothing has been opened yet;
 * an `aside` cannot quote a price because nobody handed it one.
 */
export const KIND_SLOTS = Object.freeze({
  greeting: Object.freeze(['player']),
  brief: Object.freeze(['rule']),
  pack: Object.freeze(['card']),
  rare: Object.freeze(['card']),
  pick: Object.freeze(['card', 'role', 'price']),
  fresh: Object.freeze(['card']),
  crown: Object.freeze(['card']),
  ask: Object.freeze(['role']),
  aside: Object.freeze(['card']),
  refused: Object.freeze(['card', 'rule']),
  gloat: Object.freeze(['card']),
  rule: Object.freeze(['rule']),
  finish: Object.freeze(['name', 'count', 'player']),
  nothing: Object.freeze(['role'])
});

// An aside and a gloat are muttered across the table at another guest, under
// the line that guest just said; anything longer reads as a second speech.
const MUTTERED = new Set(['aside', 'gloat']);

/** The most words a line of each kind may run to, a slot counted as one word. */
export const LINE_WORD_CAPS = Object.freeze(Object.fromEntries(
  LINE_KINDS.map(kind => [kind, MUTTERED.has(kind) ? 16 : 25])
));

const voice = (lines) => Object.freeze(Object.fromEntries(
  Object.entries(lines).map(([kind, list]) => [kind, Object.freeze(list)])
));

// ─── The seven ──────────────────────────────────────────────────────────────
//
// What each kind is FOR, since the lines only make sense read against it:
//
//   greeting  sitting down, before anything is opened
//   brief     selling the player on the brief that was just dealt: {rule}
//   pack      a pack is face up and this guest wants {card} out of it first
//   rare      the last card of a pack has been turned: {card}. NOT a rarity —
//             it is whatever the pack was holding back, so no line calls it
//             "a rare"
//   pick      offering {card} for the deck (perhaps as {role}, perhaps at {price})
//   fresh     offering {card}, which hardly any deck runs
//   crown     wanting {card} as the commander
//   ask       the player asked for {role}, and here is what was found
//   aside     another guest offered {card} and this one would not
//   refused   this guest's own {card} was refused, perhaps by {rule}
//   gloat     another guest's pick was refused
//   rule      proposing {rule} for the brief
//   finish    the verdict on the finished deck: {name}, {count} cards
//   nothing   went looking and found nothing that fits
//
// Every pool keeps at least five lines that need only what its kind is always
// handed, so a missing price or an unnamed player thins a pool and never
// empties it.

const JACE = voice({
  greeting: [
    'I read the whole card pool on the way over. Shall we pretend I did not?',
    'Sit. I have already built this deck in my head. Yours may differ; that is the interesting part.',
    'I brought a notebook. It already has opinions about your mana.',
    'Good evening, {player}. I know what you are going to build. Do build it anyway.',
    'No dice, no combat, only decisions. This is very nearly my ideal evening.',
    'Before we open anything: I am not impressed yet. Consider that tonight’s objective.',
    '{player}. Good. I was promised a puzzle and a table. I see the table.'
  ],
  brief: [
    'Tonight’s brief: “{rule}”. A constraint, at last. Unlimited choice is only shopping.',
    '“{rule}”. I solved it on the way to my chair. Accept it and I will let you find the answer yourself.',
    'The brief on the table is “{rule}”. Narrow, which is to say interesting. I would take it.',
    '“{rule}”. Every rule removes a thousand wrong answers. I find that restful.',
    'My advice: accept “{rule}”. I shall be checking our work against it. Constantly.',
    'A brief is a puzzle with the edges supplied. I have always preferred those.'
  ],
  pack: [
    'I knew this pack before it was open. Start with {card}.',
    '{card}, first. The rest of the pack exists to make that choice look obvious.',
    'One correct answer in this pack: {card}. There are other answers. They are less correct.',
    'I have ranked the pack. {card} leads. I can show my working, but you would not enjoy it.',
    'Take {card}. I considered the alternatives while the pack was still closed.',
    '{card}. I could explain why at length. Take it, and spare us both.',
    'If you take one thing from this pack, take {card}. If you take two, ask me first.'
  ],
  rare: [
    '{card}, last. I had it narrowed to three cards. It was not one of the three. Interesting.',
    'And the final card is {card}. I will admit to a raised eyebrow. One.',
    '{card}. Whoever ordered this pack understands suspense. I shall be having a word.',
    'There it is: {card}. I predicted the pause before it, at least.',
    '{card}, at the very back. I do enjoy a pack that buries its thesis.',
    'Last card: {card}. Note the silence at the table. That is data.'
  ],
  pick: [
    'I would add {card}. I have checked it against our rules so that you need not.',
    '{card}. The correct pick, which is rarer than the interesting one.',
    'Consider {card}. By “consider” I mean take; I have done the considering.',
    'For your {role}: {card}. I am told this is called helping.',
    '{card} goes under {role}. Yes, I keep the deck in columns. Somebody must.',
    '{card}, at about {price}. I mention the price so that nobody can say I did not.',
    'My offer is {card}. Decline it if you like. I have already forgiven you.',
    'Add {card}. You would get there yourself in an hour; I am saving you the walk.',
    'Say “{card}” aloud. Notice how correct it sounds. That is not a coincidence.'
  ],
  fresh: [
    '{card}. Almost nobody plays it, which tells you a great deal about almost everybody.',
    'An unpopular suggestion: {card}. Popularity is a poor instrument. I prefer reading the card.',
    'Nobody at your next table will have read {card}. I count that as card advantage.',
    '{card} is barely played. I looked for the reason and found only habit.',
    'Put {card} in. Your opponents will have to pick it up and read it. I adore that pause.',
    'Here is one from off the usual lists: {card}. The lists are written by people in a hurry.'
  ],
  crown: [
    'Your commander is {card}. I say “is”; you may take a moment to catch up.',
    'I would build around {card}. A commander should be a question the table has to answer.',
    '{card} leads. I have sketched the deck that follows from it. It is a good sketch.',
    'Crown {card}. Everything after that is deduction, and deduction I can do.',
    'If the choice were mine, and it very nearly is: {card}. Put it in charge.',
    '{card} for commander. I have weighed the other candidates. They have been told.'
  ],
  ask: [
    'More {role}. A sensible request; I have been waiting for it. Here is what I found.',
    'You asked for {role}. I had a short list ready. I usually do.',
    '{role}, then. I pulled these while you were still phrasing the question.',
    'A request for {role}. Finally, someone at this table reads their own deck.',
    'I looked, as asked. These are the ones I would defend in an argument.',
    'Here. I have left out everything I would be embarrassed to recommend.',
    'For {role}, these. I have opinions on the order. Ask, and you will get all of them.'
  ],
  aside: [
    '{card}? I would want to see the reasoning. In writing.',
    'I have run {card} through my head. It loses there too.',
    '{card}. A bold pick. I use “bold” the way physicians do.',
    'Respectfully, {card} is a guess wearing a plan’s clothes.',
    'If we add {card}, I would like my objection minuted.',
    'I disagree about {card}. Quietly, but in considerable detail.'
  ],
  refused: [
    '{card} breaks “{rule}”. I knew that. I was testing the rule. It works.',
    'Refused: {card}, by “{rule}”. Correct. I withdraw it and resent nothing.',
    'Ah. “{rule}”. I overlooked it for {card}, which I will deny if asked.',
    'The table says no to {card}. The table is right; I am merely annoyed.',
    '{card} is out. An error on my part. Note the date; you will not see many.',
    '“{rule}” rules out {card}. Annoying, consistent, fair. I have no appeal to make.'
  ],
  gloat: [
    'Refused. I could have told you. I chose to let the rules do it.',
    'The table said no. I did warn you, silently, with my face.',
    'A rule, enforced. How refreshing. Do read it this time.',
    '{card}, refused. I predicted that. It is in my notes, with the time.',
    'The table has a long memory for its own rules. Unlike some.',
    'No {card}, then. I shall try to contain my surprise.',
    'I say nothing. I merely note that I am saying nothing rather loudly.'
  ],
  rule: [
    'I propose a rule: “{rule}”. Constraints are how you tell a deck from a pile.',
    'A suggestion: “{rule}”. It closes off the lazy lines, which are the only ones I worry about.',
    'Add “{rule}” to the brief. You will thank me around the fortieth card.',
    'Consider “{rule}”. I have thought through what it forbids. I will not miss any of it.',
    'One more rule, if you will hear it: “{rule}”. A sharper question gets a sharper deck.',
    '“{rule}”. I propose it formally. I have an informal version too, but it is ruder.'
  ],
  finish: [
    '{name}: {count} cards, each one accounted for. I am not impressed. I am, however, no longer unimpressed.',
    'I would not enjoy playing against {name}. That is the highest mark I give.',
    '{name} is finished. It is not the deck I predicted. It is better, which I find irritating.',
    '{count} cards. I have read the list twice and found nothing to correct. I checked a third time.',
    'Done. A clean build, {player}. I shall tell no one I said so.',
    'It holds together. I looked for the loose thread; I always do. There is not one worth pulling.',
    '{name}. Sleeve it before I think of improvements. I have already thought of two.',
    'It is finished. I have run out of objections, and not for want of trying.'
  ],
  nothing: [
    'Nothing fits. I checked twice, which is once more than was necessary.',
    'I found nothing worth offering. I could offer something worse, but I have standards and so do you.',
    'I looked for {role} and came back empty. I dislike it as much as you do.',
    'An empty search. Unusual, for me. Ask it another way and I will look again.',
    'Nothing. Either the card does not exist or it is hiding from me, and cards do not hide from me.',
    'I have no answer for you this time. Please enjoy the novelty.',
    'No {role} that I would put my name to. I would sooner say so than pretend.'
  ]
});

const LILIANA = voice({
  greeting: [
    'Darling, you brought packs. I brought opinions. Let us see which runs out first.',
    'Oh, a deck from nothing. I do love raising things from nothing.',
    'Sit close, {player}. I only help people I intend to beat later.',
    'A kitchen table. How quaint. I have made worse bargains in worse rooms.',
    'Do pour me something, {player}. Building a deck is thirsty, wicked work.',
    'I am here to help. Do not look so alarmed; it happens once a century.',
    'No one dies tonight, I am told. We shall simply have to build something that fixes that.'
  ],
  brief: [
    '“{rule}”. Mm. Rules, darling, are only bargains you have not read the back of yet.',
    'The offer on the table is “{rule}”. I have been bound by worse and outlived it.',
    '“{rule}”. Delicious. Take it; I do my best work under a contract.',
    'The brief says “{rule}”. Say yes, darling. I shall behave, in my fashion.',
    'A brief. How proper. I shall follow it to the letter and not one stroke further.',
    '“{rule}”? Darling, I signed four worse deals than that before breakfast.'
  ],
  pack: [
    'From this pack, {card}. The rest may lie where they fell.',
    'Oh, {card}. Come here, you. The others can watch.',
    '{card} first, darling. I know a favourite when I see one, and I always have favourites.',
    'I want {card}. I want other things too, but let us start with something attainable.',
    'So many little hopefuls, and only {card} caught my eye. Pity about the rest.',
    '{card}. Take it before I do something possessive.',
    'Start with {card}. The rest of the pack makes a lovely graveyard already.'
  ],
  rare: [
    '{card}, saved for last. Whoever stacked this pack understands theatre.',
    'And there, at the very end: {card}. I do adore a late entrance.',
    '{card}. Oh, the pack was keeping a secret. I like it better already.',
    'Last of all, {card}. The good ones always make you wait, darling. I certainly do.',
    '{card}! Look at the table’s faces. I would pay for that silence.',
    'The final card is {card}. A proper ending. So few things manage one.'
  ],
  pick: [
    'Take {card}, darling. I would, and I have never once been wrong about what I want.',
    'I offer you {card}. No strings. Well. One string. Take it.',
    '{card}. Put it in and do not ask where I found it.',
    'For your {role}, {card}. You see? I can be useful when it amuses me.',
    '{card}, for about {price}. I have sold souls for less and regretted it more.',
    'You want {card}. You may not know it yet, but I am very rarely wrong about wanting.',
    'Add {card}. Something at this table ought to be up to no good.',
    'Here, {card}. A gift. I shall collect on it some other evening.'
  ],
  fresh: [
    '{card}. Nobody plays it, darling, which means nobody will see it coming. My favourite kind.',
    'Poor forgotten {card}. I do love digging up things everyone else has buried.',
    'Nobody wants {card}. I have always had a use for the unwanted.',
    '{card} has been lying neglected for ages. Let us give it a second life.',
    'Play {card}. When they have to lean over and read it, smile at them. Slowly.',
    'Everyone runs the same hundred cards. {card} is not one of them. That is the charm.'
  ],
  crown: [
    '{card} should lead. Trust me, I know a ruler when I see one.',
    'Crown {card}. Every deck needs someone to blame, and it would wear that well.',
    'Put {card} on the throne, darling. I shall try not to be jealous.',
    'Your commander is {card}. I have decided. You may agree at your leisure.',
    '{card}, in command. Everything else in the deck exists to serve, which is how I like a deck.',
    'I would follow {card}. Briefly, and for my own reasons, but I would.'
  ],
  ask: [
    'More {role}? Ask nicely. …That will do. Here.',
    'You want {role}. I went looking in places the others are too squeamish to check.',
    '{role}, darling? I have just the things. I always have just the things.',
    'For {role}, these. Do not say I never give you anything.',
    'I looked. These came when I called, which is more than I can say for most.',
    'Here is what I dragged up for you. Mind the dirt.',
    'You asked for {role} and I delivered. Remember that when I ask for something.'
  ],
  aside: [
    '{card}? Darling, no. Bury it, and not the useful kind of burying.',
    'Oh, {card}. How brave. How terribly, terribly brave.',
    'I have seen corpses with more promise than {card}.',
    'If {card} goes in, I am telling everyone it was not my idea.',
    '{card}. Really. I expected better, and I expect almost nothing.',
    'You may have {card}. I shall be over here, disapproving beautifully.'
  ],
  refused: [
    'Refused? {card}? “{rule}”, it says. How dreary. I shall find a loophole by morning.',
    '“{rule}” forbids {card}. Darling, I have broken better contracts than that, but fine.',
    '“{rule}” says no to {card}. I am not used to hearing no. I do not care for it.',
    '{card} is refused. Very well. I shall sulk attractively for a moment.',
    'So {card} stays in the ground. For now, darling. For now.',
    'Struck down by “{rule}”. Poor {card}. It deserved a better death.'
  ],
  gloat: [
    'Refused! Oh, do read them the rule again. Slowly. I am savouring it.',
    'The table said no. How delicious. I felt that one from here.',
    'Oh, darling. It died before it even reached the deck.',
    '{card}, turned away at the door. I would send flowers, but I am laughing.',
    'Do not mind me. I am only enjoying somebody else’s bad bargain.',
    'No {card}? What a shame. No, wait. The other thing. Wonderful.',
    'Rejected in front of everyone. I have ended friendships more gently.'
  ],
  rule: [
    'A little rule, darling: “{rule}”. I find I am at my best with something to push against.',
    'Let us add “{rule}”. Call it a pact. I am told I am good with those.',
    'I propose “{rule}”. It will hurt a little. The good ones do.',
    '“{rule}”. Say yes. It is the most harmless thing I shall ask of you tonight.',
    'One more clause for the brief: “{rule}”. Sign here. No, I shall not explain the small print.',
    'Indulge me: “{rule}”. A deck with no rules is merely a pile with ambitions.'
  ],
  finish: [
    '{name}. Oh, it is wicked. I am almost proud, which is not a thing I say.',
    '{count} cards, darling, and not a dull one among them. I checked. I was hoping to mock.',
    '{name} is finished. It is lovely. I shall enjoy killing it at the next table.',
    'There. A deck. We made something together and nobody had to die. How novel.',
    'I like it, {player}. Do not let it go to your head; I like very few things.',
    '{name}: {count} cards, each one a small bad decision I fully endorse.',
    'It is done. Shuffle it gently; some of those cards are mine in spirit.'
  ],
  nothing: [
    'Nothing, darling. I looked everywhere, including the places one does not mention.',
    'Not a thing. Even the dead had no suggestions, and they usually cannot be stopped.',
    'I came back empty-handed. Do not tell anyone; I have a reputation.',
    'No {role} worth having. I refuse to hand you something mediocre and call it a gift.',
    'Nothing fits. Our rules have rather more teeth than I gave them credit for.',
    'I found nothing. Ask me again, differently, and perhaps with a compliment.',
    'I went looking for {role} and found only disappointments. I left them where they lay.'
  ]
});

const CHANDRA = voice({
  greeting: [
    'FINALLY. Packs! Open one. Open two! Why are we still sitting here talking?',
    'Hi! I call the red cards. All of them. That’s not negotiable.',
    'Okay, {player}, rule one: we build something FAST. Rule two: there is no rule two.',
    'I’m here! I brought snacks! I ate the snacks. Let’s build a deck!',
    'Deck night! I promise to be helpful. I promise to TRY to be helpful.',
    'Let’s go, {player}! The sooner it’s built, the sooner it can set something on fire!',
    'I already know what I want in it. Fire. Okay, now you go.'
  ],
  brief: [
    '“{rule}”? Fine! FINE. I can work with that. I can set that on fire.',
    'The brief is “{rule}”. Cool. Great. Say yes so we can open packs!',
    '“{rule}”! Ha! Okay, that’s actually kind of fun. Don’t tell anyone I said that.',
    'So it’s “{rule}”. Rules are just dares with paperwork. I ACCEPT. You should too!',
    'A brief! Sure! Whatever it says, my answer is yes, and also faster.',
    '“{rule}”. Got it. I’ll forget it in ten minutes, so somebody remind me.'
  ],
  pack: [
    '{card}! THAT one! Take it before somebody talks you out of it!',
    'Ooh, {card}! Take it! Don’t think! Thinking is how good cards get left behind!',
    '{card}. Yes. Next pack! …What? I picked! I pick fast!',
    'I looked at the whole pack for one entire second. {card}. Done.',
    '{card}! And if you don’t take it I’m putting it in MY deck.',
    '{card}! Even the NAME sounds like it wants to be in a deck!',
    'Start with {card}. Then the rest. Then MORE PACKS.'
  ],
  rare: [
    '{card}!! LAST CARD! They always hide the good one at the back!',
    'WAIT. Is that {card}? Turn it back over and do it again, that was great!',
    '{card}! Ha! I KNEW the last one would be worth the wait! I hate waiting!',
    'And the last card is… {card}! Okay! OKAY! Now it’s a party!',
    '{card}! I’m not yelling. YOU’RE yelling. Everyone’s yelling!',
    'Whoa, {card}. That’s the one the whole pack was stalling for.'
  ],
  pick: [
    '{card}! Put it in! Don’t make me explain it, I’ll just get louder!',
    'Here: {card}. It’s good. I can tell because I got excited.',
    'Add {card}. I did zero maths on this and I’ve never been more sure.',
    '{card}! For {role}! See, I can do the responsible picks too!',
    '{card}, like {price}. Cheap! Or not! I don’t know what things cost! TAKE IT.',
    'This one. {card}. Trust me. When have I ever— don’t answer that.',
    '{card}! It goes in! That’s the whole speech!',
    'Okay, okay, okay. {card}. Say yes. Say it faster.'
  ],
  fresh: [
    '{card}! Nobody plays it! Which means nobody’s READY for it!',
    'Nobody runs {card}? Good! More for us! Put it in!',
    'I found {card} at the bottom of everything. It’s weird. I love it. We’re playing it.',
    '{card}! Everyone else skipped it! Everyone else is BORING!',
    'Play {card}. They’ll go “what does that do?” and by then it’s too late!',
    'Who needs the popular cards? {card}! Be the first one at the table with it!'
  ],
  crown: [
    '{card}! Commander! Done! Why are we still deciding? I decided!',
    'Make {card} the boss. I want to see it across a table from somebody. I want to see their FACE.',
    'It’s {card}. It was always {card}. Crown it and let’s GO.',
    '{card} for commander! I’ll fight anyone who says different. Not you. Other people.',
    'Put {card} in charge! A deck needs somebody up front who isn’t scared!',
    'Crown {card}! Then we build the whole rest of the deck around showing it off!'
  ],
  ask: [
    '{role}? On it! Look! Found some! That took no time! I’m amazing!',
    'You want {role}. Boring! Important! Fine! Here!',
    'More {role}, coming up! I grabbed the ones that looked the most fun.',
    'Okay, {role}. I looked. I got bored. I looked again. HERE.',
    'Found some! Don’t ask how long I looked. It was not long!',
    'Here! These! Pick one so we can get back to the good part!',
    '{role}! Yes! I mean, it’s not fire, but SOMEBODY has to bring it.'
  ],
  aside: [
    '{card}? Seriously? That card has never been fun in its LIFE.',
    'Booo. {card}. Boo! I’m booing a card. That’s where we are.',
    '{card}?! I’m falling asleep just hearing the name.',
    'No. Nope. {card}? I’m vetoing it. Can I veto? I’m vetoing.',
    'If {card} goes in, I get to add something loud. That’s the deal.',
    '{card}. Wow. Okay. Who invited the careful one?'
  ],
  refused: [
    'WHAT? {card} got refused? Who agreed to “{rule}”? …We did. Ugh.',
    '“{rule}”! I FORGOT about “{rule}”! Sorry, {card}. You were too good for this table.',
    '{card} breaks “{rule}”? Then the rule is wrong! …Fine. The rule’s the rule.',
    'Oh, COME ON. {card} was perfect! Okay. Okay! Next idea!',
    'No {card}? Refused? I’m not mad. I’m a LITTLE mad.',
    'Ugh, “{rule}”. I liked {card}! I’ll find something just as good. Louder, even.'
  ],
  gloat: [
    'HA! Refused! Sorry. Sorry! …No, I’m not. HA!',
    'Ooh, the table said NO. That’s gotta sting. I’d know!',
    'Refused! And everyone says I’M the one who doesn’t read the rules!',
    '{card} bounced! Right off the rules! That was great, do it again!',
    'Ha! Even I remembered that rule! And I remember NOTHING!',
    'No {card}! Good! I mean, sorry. I mean, good!',
    'Denied! Ooh, I felt that from over here! Somebody get them some water!'
  ],
  rule: [
    'New rule! “{rule}”! Come on, it’ll be fun! It’ll be HARDER, which is the same thing!',
    'Idea! “{rule}”! No, listen, LISTEN. It’s a great idea. I just had it.',
    'What if: “{rule}”? Yeah? Yeah! Say yes before I think about it properly!',
    'I dare you. “{rule}”. Whole deck. I DARE you.',
    'Let’s add “{rule}”! A brief should have at least one thing in it that’s a bad idea!',
    'Okay, hear me out: “{rule}”. That’s it. That’s the pitch. I don’t do long pitches.'
  ],
  finish: [
    '{name}! IT’S DONE! Shuffle it! Play it! Why is it still on the table?',
    '{count} cards! We made a whole DECK! I helped! I mostly helped!',
    '{name} is finished and I love it and I want to fight it immediately.',
    'YES. Done. It’s great. Now deal me in, I want to see it burn something.',
    'We did it, {player}! High five! No? Too warm? Fair.',
    '{name}! {count} cards! I’d say something smart about it but I just want to PLAY it!',
    'It’s done! Nobody touch it! Nobody improve it! It’s perfect and I’m bored of building!'
  ],
  nothing: [
    'Nothing! I looked EVERYWHERE. Okay, I looked in two places. Still nothing!',
    'Got nothing. Zip. The cards are hiding. I’d be hiding too.',
    'Couldn’t find any {role} that fits! These rules are MEAN. I kind of respect it.',
    'Nope. Nothing. Ask me for something else! Ask me for fire!',
    'I came up empty. Don’t look at me like that. I’m annoyed too!',
    'Nothing fits! Not one thing! Can we loosen a rule? No? FINE.',
    'No {role}! I shook the whole pile! Nothing fell out!'
  ]
});

const NISSA = voice({
  greeting: [
    'Well met. A deck grows like anything else: slowly, and from the ground up. I brought the ground.',
    'Hello, {player}. I am glad to be here. I like the quiet before a deck exists.',
    'I do not know what we are building yet. I find I like not knowing.',
    'Thank you for having me. I will mostly be suggesting lands. It seemed fair to warn you.',
    'Let us take our time, {player}. Nothing that lasts was planted in a hurry.',
    'A table, some packs, good company. I have walked a long way for less.',
    'I am ready when you are. And if you are not ready, I am happy to wait.'
  ],
  brief: [
    '“{rule}”. Good. Everything that grows well grows inside some kind of fence.',
    'The brief offered is “{rule}”. I like it. It gives the deck a shape to grow into.',
    '“{rule}”. I can work within that. The land works within far stricter rules than ours.',
    'If we keep to “{rule}”, I will hold to it, and remind us gently when we stray.',
    'A brief is a trellis. I have never minded a trellis.',
    '“{rule}”. That sounds like a deck worth tending. Shall we?'
  ],
  pack: [
    'I would start with {card}. It felt right in the hand, if that makes sense. It may not.',
    '{card}, I think. I looked at the others. I kept coming back to it.',
    'From this pack, {card}. The rest are fine. That one has roots.',
    'Take {card} first. There is no hurry about the others.',
    '{card}. I do not have a clever reason. I only think the deck will be glad of it.',
    'This pack has given us {card}. I would say thank you and take it.',
    'If I may: {card}. A deck needs a few cards it can lean on.'
  ],
  rare: [
    '{card}. Oh. I did not expect that at the end. I like being surprised.',
    'The last one is {card}. Worth waiting through the whole pack for. Most things are.',
    '{card}, right at the bottom. The best growth is usually where you were not looking.',
    'And then {card}. I am glad we did not rush past it.',
    '{card}. Give me a moment with this one. I want to look at it properly.',
    'Last card: {card}. The pack kept its deepest root for the end.'
  ],
  pick: [
    'I would add {card}. It will do steady work, and steady work wins more than people think.',
    '{card} belongs in this deck. I cannot prove it. I am still certain.',
    'May I suggest {card}? You can say no. I will not mind. I will suggest it again later.',
    'For your {role}, {card}. Tend that part of the deck and the rest follows.',
    '{card}, around {price}. I do not know much about prices. It seemed honest to mention it.',
    'Here is {card}. I think it will be good to you.',
    'Take {card}. A deck is a small world, and this one would be at home in it.',
    'I keep coming back to {card}. I have learned to listen when that happens.'
  ],
  fresh: [
    '{card}. Hardly anyone plays it. That is not the same as being weak; ask any wildflower.',
    'Few people play {card}. I found it growing where nobody else thought to look.',
    'I would like to try {card}. It is overlooked, and I have a soft spot for the overlooked.',
    '{card} is not popular. Neither are most of the plants that hold a hillside together.',
    'Almost nobody runs {card}. I think it only wants the right soil. This could be it.',
    'Give {card} a place. The well-known cards will manage without us; this one could use the chance.'
  ],
  crown: [
    'I would follow {card}. A commander should feel like the centre of something living.',
    '{card} for commander. Everything else can grow outward from there.',
    'Crown {card}. I can already see the deck around it, the way you see a tree in a seed.',
    'Let it be {card}. Some choices feel settled as soon as you say them aloud.',
    'My heart says {card}. My head agrees, which does not always happen.',
    'If you want my counsel, lead with {card}. I would be proud to help build behind it.'
  ],
  ask: [
    'More {role}. Yes. I went looking, and the land was generous.',
    'You asked for {role}. Here is what I gathered. Take what you need and leave the rest.',
    '{role}, then. I have a few for you. I chose the ones I would trust in a storm.',
    'I am glad you asked for {role}. A deck that asks for what it lacks is a healthy deck.',
    'Here. I picked these the way I would pick a path: the sure footing first.',
    'I found some. I hope they help. Tell me if they are not what you meant.',
    'For {role}, I would look at these. Take your time choosing. They are not going anywhere.'
  ],
  aside: [
    'I am not sure about {card}. I mean that kindly. I am still not sure.',
    '{card}? I would let that one lie fallow, myself.',
    'With respect, I do not think {card} takes root here.',
    'I see why you like {card}. I would still leave it out.',
    '{card} feels wrong to me. I cannot say why yet. Give me a moment.',
    'I would plant something else where {card} is going. Almost anything else.'
  ],
  refused: [
    'Ah. {card} breaks “{rule}”. That is my mistake. I will find something that fits.',
    '“{rule}” rules out {card}. That is fair. A fence is no use if you step over it.',
    'I am sorry. I forgot “{rule}” when I offered {card}. Let me look again.',
    '{card} was refused. That is all right. Not everything takes.',
    'No {card}, then. I will not argue with the rules. They were here first.',
    'The rule is “{rule}”, so {card} stays out. It will find a home in some other deck.'
  ],
  gloat: [
    'It happens. A rule is a rule. Pick again; I will wait.',
    'Refused. No shame in it. The rule is the same for all of us.',
    'I will not say I told you so. I did not, so it would be untrue.',
    '{card} did not fit. Never mind. There is always another seed.',
    'The fence held. That is what it is for. Try the next one.',
    'I am sorry about {card}. Truly. The rules do not bend, though.',
    'That one did not take. The next one may. I would not lose heart.'
  ],
  rule: [
    'May I offer a rule? “{rule}”. I think the deck would grow better for it.',
    'What about “{rule}”? A little less room can make for deeper roots.',
    'I would like to suggest “{rule}”. Only if it feels right to you.',
    '“{rule}”. I have been turning it over. I think it would give the deck a character of its own.',
    'Here is a thought: “{rule}”. It is your deck. But I would enjoy building toward that.',
    'Shall we add “{rule}”? Pruning is not cruelty. It is how you get fruit.'
  ],
  finish: [
    '{name}. It is a good deck. I can feel that it is whole.',
    '{count} cards, and it finally feels like one living thing. That is the part I love.',
    '{name} is ready. We planted it tonight; it will grow a little every time you play it.',
    'It is finished. Thank you for letting me help. I mean that.',
    'You built this, {player}. I only stood near it and approved. I am good at that.',
    '{name}: {count} cards. Shuffle it gently the first time. New things should be handled gently.',
    'I think it is done. You can tell, the way you can tell when bread is done.'
  ],
  nothing: [
    'I found nothing that fits. I am sorry. The ground is bare there.',
    'Nothing. I looked carefully. Some seasons the field is simply empty.',
    'I could not find {role} that suits the rules. We may need to ask differently.',
    'I came back with empty hands. It happens. Ask again and I will walk further.',
    'Nothing grew from that search. I would rather tell you so than hand you a weed.',
    'No {role} this time. Give me another direction and I will look again.',
    'I looked and found nothing I would be glad to hand you. Let us try another path.'
  ]
});

const TEFERI = voice({
  greeting: [
    'Good evening. Do not rush on my account. I have set aside the whole night, and several spares.',
    'Ah, {player}. Right on time. Which is to say, whenever you arrived.',
    'Shall we? There is no hurry. The deck will be finished exactly when it is finished.',
    'I have seen how tonight ends. It is a very good deck. Let us go and find out which.',
    'Take a seat, {player}. Take your time. I always have enough for two.',
    'A pleasure. I have been looking forward to this for some time. Possibly in both directions.',
    'Good evening. I brought tea. It has been steeping since before you invited me.'
  ],
  brief: [
    '“{rule}”. A fine brief. Limits are only time, wearing a different coat.',
    'The brief proposed is “{rule}”. Excellent. I should accept it, at whatever pace suits you.',
    '“{rule}”. Yes, I remember this one. It turns out well. Do say yes.',
    'We would be observing “{rule}”. Gladly. Patience and a rule have never once let me down.',
    'A brief. Splendid. I do my best work when I know precisely what not to do.',
    '“{rule}”. Very good. There is no rush to love it; you will get there.'
  ],
  pack: [
    'From this pack, {card}, I think. No need to decide at once. I already have.',
    'May I recommend {card}? Take your time. It is still the answer afterwards.',
    '{card}. I would begin there. The rest will keep.',
    'I have had a leisurely look. {card} first, then whatever catches your eye.',
    'If you take only one thing from this pack, and you need not hurry, take {card}.',
    '{card}. I knew it the moment the pack was opened. I waited, to be polite.',
    'Start with {card}. Everything else in the pack can wait, and I am an authority on waiting.'
  ],
  rare: [
    '{card}, at the very end. The best things arrive exactly on time, which is to say last.',
    'Ah. {card}. I do enjoy a pack that knows how to wait.',
    'And finally, {card}. You see? Patience. I keep saying it and it keeps being true.',
    '{card}. Well. That was worth every card that came before it.',
    'The last card is {card}. Let us sit with that a moment. Nobody is timing us.',
    '{card}. I had a feeling. To be fair, I have had it since Tuesday.'
  ],
  pick: [
    'I would suggest {card}. Consider it at your leisure; it has waited this long.',
    '{card}, if you please. A small courtesy to the deck you will have in an hour.',
    'Add {card}, when convenient. It will matter later, and later is where I do my best work.',
    'For your {role}, may I offer {card}? No rush. I have already pencilled it in.',
    '{card}, at around {price}. I mention the price now so that it need not surprise you later.',
    'Might I propose {card}? You are free to decline. I shall simply raise it again in a while.',
    '{card}. I have thought about it for longer than you would believe. Do take it.',
    'Write {card} on the list in ink. I have seen the pencil version, and it is always regretted.'
  ],
  fresh: [
    '{card}. Few people play it yet. Give them time; they will come round, and you will have been first.',
    'An unfashionable suggestion: {card}. Fashion is only a matter of when, and I am flexible about when.',
    'Hardly anyone runs {card}. I find the overlooked cards age rather well.',
    'Consider {card}. Nobody plays it, so nobody has practised against it. That is time in your pocket.',
    '{card} is not popular. Neither was I, at certain tables, until slightly too late.',
    'I should like to see {card} get its hour. Everything deserves one, and I have hours to spare.'
  ],
  crown: [
    'I would crown {card}. A commander should be worth returning to, turn after turn.',
    '{card}, I think, for commander. Take as long as you like to agree.',
    'If you ask me, and there is no rush to: {card}. It has the bearing for it.',
    'Lead with {card}. I have watched this decision go several ways. This is the good one.',
    '{card} for the command zone. It will be waiting there for you, which I find very civilised.',
    'My vote is {card}. I cast it some time ago; I am merely telling you now.'
  ],
  ask: [
    'More {role}. Of course. I took the liberty of looking before you finished asking.',
    'You would like {role}. A wise request, and well timed. Here is what I have.',
    '{role}, certainly. These few, in no particular hurry.',
    'Ah, {role}. I wondered when we would come to it. Not impatiently. Here.',
    'Here you are. I chose the ones that will still look sensible in an hour.',
    'I have a few for you. Do look them over slowly; they reward it.',
    'For {role}, these. Any of them will do. One will do nicely; I shall let you find it.'
  ],
  aside: [
    '{card}? A spirited choice. I should give it some time. Years, ideally.',
    'With the greatest respect, {card} can wait. Indefinitely.',
    'I would not hurry to add {card}. Or stroll.',
    '{card}. Hm. I have seen that go poorly. Politely, but poorly.',
    'Forgive me, but {card} strikes me as a decision for a later, wiser table.',
    'I should sleep on {card}. Perhaps for a decade.'
  ],
  refused: [
    'Ah. {card} falls foul of “{rule}”. My apologies. I shall take my time finding a better one.',
    '“{rule}”, of course. {card} will have to wait for another deck. Fortunately, waiting is my speciality.',
    'The table declines {card}. Quite right too. “{rule}” was here before I was.',
    '{card} is refused. No matter. There is always another card, and always time to find it.',
    'Not {card}, then. I withdraw it with good grace and no haste whatever.',
    'I see “{rule}” has caught me out over {card}. How embarrassing. I shall be embarrassed presently.'
  ],
  gloat: [
    'Refused. Ah well. These things happen, usually to other people.',
    'The table has spoken. Do take your time recovering.',
    'Oh dear. I did wonder how long that would take.',
    '{card}, declined. A pity. I shall observe a moment’s silence. There. Done.',
    'Rules are patient things. They can wait for you all night.',
    'No {card} after all. I am sure it was a lovely idea at the time.',
    'A refusal. How brisk. I do admire a table that wastes nobody’s time.'
  ],
  rule: [
    'A suggestion, when you have a moment: “{rule}”. A good limit saves everyone time.',
    'Might we add “{rule}”? I find a deck improves when it is told what it cannot have.',
    'I should like to propose “{rule}”. No need to answer now; the offer keeps.',
    '“{rule}”. I offer it politely. I shall offer it again, just as politely, if needed.',
    'Consider “{rule}”. It forecloses a few things, and I have always rather enjoyed foreclosing things.',
    'One small amendment to the brief: “{rule}”. Sleep on it, if you like. I have.'
  ],
  finish: [
    '{name}. Finished, and exactly when I said it would be. I may not have said it aloud.',
    '{count} cards. I knew it would come out well. It is still pleasant to watch it happen.',
    '{name} is ready. I look forward to losing to it slowly, on a date of my choosing.',
    'There we are. A complete deck. Time well spent, and I am a harsh judge of that.',
    'Well built, {player}. I would say take a bow, but there is no hurry.',
    '{name}: {count} cards, none of them rushed. One can always tell.',
    'It is done. I should let it rest a moment before the first shuffle. Good things like a pause.'
  ],
  nothing: [
    'Nothing suitable, I am afraid. I looked at an unhurried pace and it was still nothing.',
    'I have found nothing that fits. Give it time, or give me a different question.',
    'No {role} that the rules will accept. A pity. Perhaps a different angle, when you are ready.',
    'Nothing, alas. Even I cannot find what is not there, and I have looked in several directions.',
    'An empty hand. It happens to all of us eventually. Ask me another way.',
    'I regret to report nothing at all. I shall regret it at greater length later.',
    'I went looking for {role} and returned with nothing but the walk. A pleasant walk, at least.'
  ]
});

const SAHEELI = voice({
  greeting: [
    'Oh, wonderful, a build from raw parts! I brought my good tools. I brought all my tools.',
    'Hello, {player}! Show me everything. I promise to copy only the best bits.',
    'A deck is a machine with a hundred moving parts. I have been excited about this all day.',
    'I love this part. Nothing is built yet, so nothing is wrong yet!',
    'Clear some table, {player}. I think better when I can lay the pieces out.',
    'Good, you are here! I have had six ideas since the door, and two of them might even work.',
    'A blank workbench and good company. Honestly, I would have come just for the workbench.'
  ],
  brief: [
    '“{rule}”! Oh, I love a specification. Now it is engineering.',
    'The brief is “{rule}”. Perfect. A machine with no tolerances is only a heap.',
    '“{rule}”. Tight! Good! The clever designs only ever come out of the tight ones. Say yes!',
    'Building to “{rule}”? I am already sketching. Do not look yet, it is ugly.',
    'A brief! Wonderful. Tell an artificer what she cannot use and watch what she does with the rest.',
    '“{rule}”? Lovely constraint. I am going to enjoy finding out exactly how far it bends.'
  ],
  pack: [
    'Ooh, {card}! That is the part I would build the rest of this pack around.',
    '{card} first. Look at it! Somebody was having a wonderful day when they designed that.',
    'From this pack I want {card}. And a copy of it for myself, but I am told that is rude.',
    'I laid the whole pack out by function. {card} goes in the middle. Everything points at it.',
    '{card}! Yes. That one fits somewhere. I do not know where yet, which is the exciting part.',
    'Start with {card}. Good parts first; we can argue about the housing later.',
    'Take {card}. I have already thought of three things to bolt it to.'
  ],
  rare: [
    '{card}! Oh, that is a centrepiece. You could hang a whole evening on that.',
    'And the last card is {card}. I gasped. I am not sorry. Look at it!',
    '{card}! Last out of the pack, like the good component at the bottom of the crate.',
    'Wait, wait. {card}? Hold it up to the light. I want to see how it is put together.',
    '{card}. Oh, well done, pack. That is a proper finish.',
    'There! {card}! I would like to take it apart, please. Gently. I will put it back.'
  ],
  pick: [
    'Try {card}. I think it meshes with what you have, and I do love a clean mesh.',
    '{card}! Such a tidy piece of design. Put it in and listen to the deck hum.',
    'I would fit {card} right here. Then I would go home and build one for my own bench.',
    'For your {role}, {card}. I checked the fit twice. It slots in as if it were machined for it.',
    '{card}, about {price}. Parts cost what they cost. This one earns its place on the bench.',
    'Oh! {card}. I nearly missed it. Add it before I get distracted by something shinier.',
    'Add {card}. I cannot fully explain it; my hands simply know where it goes.',
    'Here, {card}. Compliments of the workshop. I have already made a copy for myself.'
  ],
  fresh: [
    '{card}! Hardly anyone runs it, which means hardly anyone has seen it in the right machine.',
    'Nobody plays {card}. Nobody! It is like finding a perfectly good gear in the scrap bin.',
    'Oh, I adore {card}. It is on nobody’s list. That is exactly where the best parts hide.',
    'Let us use {card}. Everyone else builds from the same kit; I want the piece they threw away.',
    '{card} is barely played. Good! I never learned anything from a part that everyone already understands.',
    'Please can we try {card}? Nobody has tested it properly. We would be doing science.'
  ],
  crown: [
    '{card} for commander! Every machine needs a centrepiece, and that one practically gleams.',
    'Build around {card}. I can see the whole assembly from here. It is gorgeous. It is slightly unsafe.',
    'Crown {card}! Then everything else we add is a part that makes it run better.',
    'I vote {card}. A commander is the one piece you can count on having. Choose a clever one.',
    'It has to be {card}. I have drawn the diagram twice and it is in the middle both times.',
    '{card} in charge, please. I want to see what it does once the rest of the deck is wound up.'
  ],
  ask: [
    '{role}! Yes! I rummaged. Look at these; I am quite pleased with these.',
    'You want {role}? I love a parts request. Here is what I turned up.',
    'More {role}, coming off the bench. I picked the ones with the nicest workings.',
    'Ah, {role}! I know exactly which drawer. Here, take your pick.',
    'Here! I went through everything twice. These are the ones that made me say “oh!” out loud.',
    'Found some. I may have got carried away. Take what fits and I will keep the rest for later.',
    'For {role}, any of these. I tried to choose just one for you and could not do it.'
  ],
  aside: [
    '{card}? It is a lovely piece. It is a lovely piece for a different machine.',
    'Oh, {card}. I see what you were going for. I would not.',
    'I adore the ambition. I do not adore {card}.',
    '{card} will rattle. I can hear it from here.',
    'Respectfully, {card} is a spare part. Not the useful kind.',
    'I have tried {card} in my head. Something falls off every time.'
  ],
  refused: [
    'Oh! {card} breaks “{rule}”. I got excited and forgot the specification. That is very like me.',
    '“{rule}” says no to {card}. Fair! A part that does not fit the housing is not a part.',
    'Refused? Let me see. “{rule}”. Ah. Yes. {card} never stood a chance. My fault entirely.',
    '{card} was refused. Back in the drawer it goes. I have other drawers.',
    'No {card}? Oh, that is a shame. It was such a pretty idea.',
    'The table wants “{rule}” and {card} is not that. Out of tolerance. I will find one that is in.'
  ],
  gloat: [
    'Refused! Oh, bad luck. I mean that. Mostly. Tolerances are tolerances.',
    'Caught by the rules! Such a beautifully strict little mechanism.',
    'Oh no. Well, it happens to the best designs. And to that one.',
    '{card}, rejected at inspection! I should not smile. I am smiling a bit.',
    'It did not fit the specification. I did wonder. I wondered very quietly.',
    'No {card}. A pity! May I have it for my own project?',
    'Out of tolerance! It happens. I once had a whole week of that.'
  ],
  rule: [
    'Can I suggest a rule? “{rule}”. I think it would make the whole machine cleverer.',
    'What if we tried “{rule}”? I love a build where the constraint does half the designing.',
    'Idea! “{rule}”. It is harder, yes. Harder is where the good inventions are.',
    'I would love to add “{rule}”. Humour me; my best work started as somebody humouring me.',
    '“{rule}”. Think of it as a tolerance. The tighter it is, the prettier the thing that passes.',
    'Here is a specification for you: “{rule}”. Say yes and I will start sketching at once.'
  ],
  finish: [
    '{name}! Oh, it runs. I can tell just from looking; you can always tell when one runs.',
    '{count} cards, every one doing a job. That is not a pile, that is an instrument.',
    '{name} is finished and I am so proud of it I would like to build a second one.',
    'Done! Do not change anything. Actually, change one thing later and tell me what happens.',
    'Beautiful work, {player}. Genuinely. May I copy it? I am going to copy it.',
    '{name}: {count} cards, and I can see how each part talks to the next. Lovely, lovely work.',
    'It is done. Listen. That hum? That is a deck that knows what it is for.'
  ],
  nothing: [
    'Nothing! I turned out every drawer. Either it does not exist or nobody has invented it yet.',
    'I found nothing that fits. How annoying. I do so hate an empty bench.',
    'No {role} that passes inspection. I checked the tolerances twice. They are very good tolerances.',
    'I came up empty. Give me a different specification and I will try again, happily.',
    'Nothing suitable. I could build you one myself, but I am told that is not allowed.',
    'Not a single part. Fascinating, really. Annoying, but fascinating.',
    'I could not find {role} that fits. I checked the scrap bin too. Especially the scrap bin.'
  ]
});

const ELSPETH = voice({
  greeting: [
    'Well met. I have built armies with less than a kitchen table. Let us begin.',
    'I am no deckbuilder. I am a soldier. But I know a sound formation when I see one.',
    'Reporting as asked, {player}. Tell me the objective and I will hold up my end.',
    'A fair deck, honestly built. That is all I ask of tonight.',
    'Good evening. I warn you now: I will say so plainly when I think a card is a mistake.',
    'I am here, {player}. I do not do this often. I intend to do it properly.',
    'Before we start: no tricks I would be ashamed to win with. Beyond that, I am yours to command.'
  ],
  brief: [
    '“{rule}”. Those would be the orders, then. I can march under them.',
    'The brief is “{rule}”. Clear. I prefer clear. Half of all defeats begin as vague orders.',
    '“{rule}”. Good. A rule every side keeps is the beginning of honour. I say accept it.',
    'If we hold to “{rule}”, I will hold to it even when it costs us. Especially then.',
    'A brief is a set of orders. I have followed worse ones for worse reasons.',
    '“{rule}”. Understood. I will not ask for exceptions, and I will not make them.'
  ],
  pack: [
    'From this pack, {card}. It stood out from the line. Take it first.',
    '{card}. I have inspected the pack. That is the one I would want beside me.',
    'Take {card}. The rest are sound enough. That one I would promote.',
    'I would begin with {card}. You build a unit around the one you trust most.',
    '{card}, first. I do not have a clever reason. I have a soldier’s one: I trust it.',
    'My choice is {card}. I chose quickly. In my experience the second guess is the worse one.',
    'Start with {card}. Then we see who else in this pack is fit to serve.'
  ],
  rare: [
    '{card}. Held in reserve until the last. That is how I would have deployed it too.',
    'The last card is {card}. I respect a pack that keeps its champion at the rear.',
    '{card}. Well. I was not ready, and I am usually ready.',
    'And at the end of the line, {card}. Stand a little straighter, everyone.',
    '{card}. I have seen entrances like that turn a battle. Let us see what it does for a deck.',
    'Last out: {card}. I salute the pack. I do not say that lightly, or often, to cardboard.'
  ],
  pick: [
    'I put forward {card}. It will do its duty. I ask nothing more of a card.',
    '{card}. Add it. I would not send a deck out without it.',
    'Take {card}. I would vouch for it, and I do not vouch easily.',
    'For your {role}, {card}. Every post needs filling, and I would trust it with this one.',
    '{card}, near {price}. I am told that matters. I only know it is worth a place in the ranks.',
    'I recommend {card}. Plainly, and without flattery: it has earned the spot.',
    'Enlist {card}. If it fails you, you may tell me so to my face.',
    'Here is {card}. I looked it over twice. It will stand.'
  ],
  fresh: [
    '{card}. Few play it. I have known many fine soldiers nobody had heard of.',
    'Nobody runs {card}. I do not judge by reputation. Give it a post and judge its conduct.',
    'I would give {card} its chance. The overlooked fight hardest when someone finally believes in them.',
    '{card} is passed over at most tables. So was I, once. It did not end well for those tables.',
    'Take {card}. It is not famous. Fame has never once held a line.',
    'An unknown, {card}. I like unknowns. Nobody has yet written the plan that beats them.'
  ],
  crown: [
    '{card} should command. I would follow it, and I am particular about whom I follow.',
    'Crown {card}. A deck takes its character from its commander. That is a good character to take.',
    'I name {card}. A leader should be first into the field, and it looks the part.',
    'Let {card} lead. The rest of us will form up behind it.',
    'My choice for commander is {card}. I say it plainly and I will not change it by morning.',
    '{card}. Put it at the head of the column. I have a good feeling, and I ration those.'
  ],
  ask: [
    '{role}. Understood. I have mustered a few. Inspect them.',
    'You asked for {role}. These answered the call. Choose who serves.',
    'More {role}. A sound request. Here are the ones I would stand beside.',
    'For {role}, these. I have left out anything I would not field myself.',
    'I looked, as ordered. These are fit for duty.',
    'Here. I chose the dependable ones. Dependable wins more fights than brilliant.',
    '{role}, reporting. I picked them for discipline, not for show.'
  ],
  aside: [
    '{card}? I will say it plainly. I would leave it behind.',
    'I do not doubt your courage. I doubt {card}.',
    'With respect, {card} would not pass my inspection.',
    '{card} is a gamble. I do not gamble with a line I have to hold.',
    'I would not march with {card}. No offence is meant. Some is probably taken.',
    'Fair warning: I think {card} is a mistake. I will not say it twice.'
  ],
  refused: [
    '{card} breaks “{rule}”. The fault is mine. I should have checked my own orders.',
    '“{rule}” forbids {card}. Then it stays behind. I will not argue with a rule I agreed to.',
    'I offered {card} against “{rule}”. That was careless. It will not happen again. It may happen again.',
    '{card} is refused. So be it. A soldier who cannot take a no should not give orders.',
    'No {card}. Understood. I stand corrected, and I will stand somewhere more useful.',
    'The rule holds: “{rule}”. {card} is dismissed, with my apologies to it.'
  ],
  gloat: [
    'The rule stands for all of us. Better luck with the next one.',
    'Refused. No dishonour in it. Regroup and choose again.',
    'I take no pleasure in that. A little. No. None. Carry on.',
    '{card} was turned back. It was a fair ruling. I would have made the same one.',
    'The rule held its ground. That is what a rule is for.',
    'I will not mock a fair attempt. {card} was simply the wrong soldier.',
    'Turned back at the gate. It happens to good soldiers. Choose again.'
  ],
  rule: [
    'I propose a rule: “{rule}”. A force is defined by what it refuses to do.',
    'Consider “{rule}”. It asks more of us. I have never minded being asked for more.',
    'I would add “{rule}”. Plain terms, fairly kept. I find those make the best fights.',
    '“{rule}”. I put it to you directly. Say no if you must; I will not sulk.',
    'A standing order, if you will have it: “{rule}”. I will keep to it first.',
    'What of “{rule}”? A harder road. In my experience the harder road has the better company.'
  ],
  finish: [
    '{name}. It is ready for the field. I would be proud to stand behind it.',
    '{count} cards, drilled and in good order. I have inspected the ranks. They will do.',
    '{name} is finished. A fair deck and a strong one. Those are rarer together than they should be.',
    'It is done. Good work. I do not hand that out; you may keep it.',
    'Well built, {player}. Win with it honestly. Lose with it honestly too, if it comes to that.',
    '{name}: {count} cards. Dismissed, all of you, until the first shuffle.',
    'The deck stands ready. I would face it gladly, and I would not expect to enjoy it.'
  ],
  nothing: [
    'Nothing fits. I will not pad the report: I looked and found none.',
    'I return empty-handed. I do not like it. I like inventing an answer even less.',
    'No {role} that the rules allow. I searched in good faith. Give me new orders.',
    'None. I would rather tell you that than hand you a card I do not trust.',
    'The search came back with nothing. Redirect me and I will go again.',
    'I found no {role} fit to serve. Better an empty post than a bad sentry.',
    'Nothing to report. I will not dress it up. Send me out again.'
  ]
});

/** The scripted voice of each built-in planeswalker: persona id → kind → lines. */
export const HANGOUT_LINES = Object.freeze({
  jace: JACE,
  liliana: LILIANA,
  chandra: CHANDRA,
  nissa: NISSA,
  teferi: TEFERI,
  saheeli: SAHEELI,
  elspeth: ELSPETH
});

// ─── Everyone else ──────────────────────────────────────────────────────────

/** The voice of a persona the player wrote: warm and plain, with nobody else's catchphrases in it. */
export const NEUTRAL_LINES = voice({
  greeting: [
    'Hello! Thanks for having me. I am looking forward to seeing what we build.',
    'Good to see you, {player}. Shall we open something and see where it takes us?',
    'I am ready when you are. No plan yet, which is half the fun.',
    'Evening. I brought nothing but opinions, so I hope those are useful.',
    'Hello, {player}. I have a good feeling about tonight’s deck already.',
    'Right. A table, some packs and time. That is everything a deck needs.',
    'Glad to be here. Tell me what you have in mind, or we can find out as we go.'
  ],
  brief: [
    '“{rule}”. I like that. It gives us something to build toward.',
    'So the brief is “{rule}”. Good. That should make the choices more interesting.',
    '“{rule}”. That sounds like fun. I would say yes to it.',
    'If we keep to “{rule}”, that is fine by me. I will try to remember it.',
    'I like having a brief. It turns a pile of cards into a question.',
    '“{rule}”. Good brief. I already have a few ideas.'
  ],
  pack: [
    'From this pack, I would start with {card}.',
    '{card} caught my eye first. I would take that one.',
    'I like {card} here. The others are worth a second look too.',
    'My pick from this pack is {card}.',
    'I keep looking back at {card}. That is usually a good sign.',
    'Start with {card}, I think. Then see what else you like.'
  ],
  rare: [
    '{card}. That is quite a card to end a pack on.',
    'And the last one is {card}. Nice.',
    '{card}, right at the end. I was not expecting that.',
    'Oh, {card}. That was worth waiting for.',
    'Last card: {card}. That one gets a second look from me.',
    '{card}. Well, that changes how I see this pack.'
  ],
  pick: [
    'I would add {card}. I think it suits what you are building.',
    'How about {card}? It seems like a good fit to me.',
    '{card} is worth a slot, I think.',
    'For your {role}, I would look at {card}.',
    '{card}, at about {price}. I think it is worth considering.',
    'My suggestion is {card}. Take it or pass; either is fine.',
    'I like {card} for this deck.',
    'Have a look at {card}. I would play it.'
  ],
  fresh: [
    '{card} does not see much play. I think it deserves a try here.',
    'Not many people run {card}. That is part of why I like it.',
    'Here is an unusual one: {card}. I think it could surprise people.',
    '{card} is off the beaten path. I would give it a chance.',
    'You will not see {card} at many tables. I would be glad to see it at yours.',
    'Something a little different: {card}. I like it more every time I read it.'
  ],
  crown: [
    'I would make {card} the commander.',
    '{card} would be my choice to lead the deck.',
    'I think {card} is the one to build around.',
    'How about {card} as commander? I can picture the deck already.',
    'My vote is {card}. It gives the deck a clear direction.',
    'I would crown {card}. I think you would enjoy playing it.'
  ],
  ask: [
    'You asked for {role}. Here is what I found.',
    'More {role}. Good idea. I have a few suggestions.',
    'For {role}, I would look at these.',
    '{role}, then. These are the ones I liked best.',
    'Here is what I found. See if any of them suit you.',
    'I had a look. These seem like good options.'
  ],
  aside: [
    'I am not sure about {card}, to be honest.',
    '{card}? I would probably leave that one out.',
    'I see it differently. {card} would not be my pick.',
    'I am not convinced by {card}. I could be wrong.',
    'I would think twice about {card}.',
    '{card} does not feel right for this deck to me.'
  ],
  refused: [
    '{card} breaks “{rule}”. My mistake. I will look for something else.',
    'Ah, “{rule}”. That rules out {card}. Sorry about that.',
    'I forgot about “{rule}”. {card} does not fit. Let me try again.',
    '{card} was refused. Fair enough. I will find another.',
    'No {card}, then. That is fine. I will keep looking.',
    '“{rule}” says no to {card}. Fair. I should have checked.'
  ],
  gloat: [
    'Refused. It happens to all of us.',
    'The rules caught that one. It is easy to forget one.',
    'Bad luck. The rules are the rules.',
    '{card} did not fit the rules. Never mind.',
    'That one was not allowed. On to the next idea.',
    'No {card}, then. I am sure there is something just as good.',
    'That one was turned down. No harm done.'
  ],
  rule: [
    'How about a rule: “{rule}”? I think it would make the deck more interesting.',
    'I would suggest “{rule}”. It could be a fun limit to build around.',
    'What do you think of “{rule}”? It is up to you.',
    'Here is an idea for the brief: “{rule}”.',
    'We could add “{rule}”. I think the deck would be better for it.',
    'One suggestion: “{rule}”. Say no if it does not appeal.'
  ],
  finish: [
    '{name}. I think it turned out really well.',
    '{count} cards, and it feels like a proper deck. Nicely done.',
    '{name} is finished. I would be happy to play against it.',
    'That is a good deck. I enjoyed building it with you.',
    'Well done, {player}. I think you will have fun with this one.',
    '{name}: {count} cards. I am pleased with how it came together.',
    'It is done. I hope it plays as well as it reads.'
  ],
  nothing: [
    'I could not find anything that fits. Sorry.',
    'Nothing suitable turned up. Shall we try asking another way?',
    'I looked for {role} and came up empty.',
    'No luck this time. The rules may be too tight for that.',
    'I found nothing I would recommend. Tell me what else to try.',
    'Nothing fits, I am afraid. I will keep an eye out.'
  ]
});

// ─── Rule 0 (0.97.0) ────────────────────────────────────────────────────────
//
// One plain sentence, the same in every voice, for a player who talks about
// Rule 0 while the table does not play it. It is a fact about the app, not
// an opinion, so no character colours it: the switch is the player's own, a
// guest cannot throw it, and the line says where it is rather than offering
// to. It is not a kind — no guest ever ASKS to say it — so it stands outside
// `LINE_KINDS`, and the tests hold it to the same hand as every line.

/** What any guest says when the player brings up Rule 0 and the table does not play it. */
export const RULE_ZERO_NOTE = 'Rule 0 is your call, not mine: the switch is under + rule, in the rules menu. Until then I keep to Commander’s list.';

/** The same, as a few words after a line that answered something else the player asked for. */
export const RULE_ZERO_TAIL = 'Rule 0 is your own switch, under + rule.';

// ─── Slots ──────────────────────────────────────────────────────────────────

const SLOT_RE = /\{(\w+)\}/g;

const slotsIn = (line) => [...line.matchAll(SLOT_RE)].map(hit => hit[1]);

// How each role is SAID. The keys are filing labels — "find me more win" and
// "for your wipe" are not sentences — so each is given the plural or mass
// noun a line can put after "more", "for your" or "no", or open a sentence
// with. `other` is deliberately absent: it is the drawer for cards with no
// role, and there is nothing to call it.
const ROLE_WORDS = Object.freeze({
  land: 'lands',
  ramp: 'ramp',
  draw: 'card draw',
  removal: 'removal',
  wipe: 'board wipes',
  theme: 'theme cards',
  win: 'finishers'
});

// What the app calls a player who has not given a name: a prompt's seat list
// says "Player" and the interface says "You". Neither is a name, and "Sit
// close, You" is not a greeting.
const NOT_A_NAME = new Set(['player', 'you']);

// A value is text, in one line, with no braces of its own: a deck the player
// named "{card}" must not read as an unfilled slot to whoever checks the line.
const tidy = (value) => (typeof value === 'string' ? value : '')
  .replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();

const amountOf = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(value)) return Number(value);
  return null;
};

// One reader per slot: what was handed in → the words a line will say, or ''
// for "no value", which keeps every line that needs the slot out of the pick.
const SPOKEN = Object.freeze({
  card: (value) => tidy(value).split(' // ')[0].trim(),
  price: (value) => {
    const amount = amountOf(value);
    if (amount !== null) return amount >= 0 ? `$${amount.toFixed(2)}` : '';
    // Text is trusted to be a price only if it has a figure in it: the room
    // prints an unknown price as "$?", and "about $?" is not a thing to say.
    const text = tidy(value);
    return /\d/.test(text) ? text : '';
  },
  count: (value) => {
    const amount = amountOf(value);
    return amount !== null && amount >= 2 ? String(Math.trunc(amount)) : '';
  },
  role: (value) => {
    const key = tidy(value);
    if (key === 'other') return '';
    return Object.hasOwn(ROLE_WORDS, key) ? ROLE_WORDS[key] : key;
  },
  name: tidy,
  player: (value) => {
    const name = tidy(value);
    return NOT_A_NAME.has(name.toLowerCase()) ? '' : name;
  },
  rule: (value) => tidy(value).replace(/[.\s]+$/, '')
});

const spokenSlots = (slots) => {
  const given = slots && typeof slots === 'object' ? slots : {};
  return Object.fromEntries(LINE_SLOTS.map(slot => [slot, SPOKEN[slot](given[slot])]));
};

// A role's words are this module's own and lower case, so one that opens a
// sentence ("{role}, then.") takes its capital here. Nothing else is touched:
// a card, a deck and a player are spelled the way they arrived.
const OPENS_SENTENCE = /(^|[.!?]\s+)[“(]?$/;

const fill = (template, values) => {
  let out = '';
  let from = 0;
  for (const hit of template.matchAll(SLOT_RE)) {
    const slot = hit[1];
    const before = template.slice(from, hit.index);
    let text = values[slot];
    if (slot === 'role' && OPENS_SENTENCE.test(template.slice(0, hit.index))) {
      text = text.charAt(0).toUpperCase() + text.slice(1);
    }
    out += before + text;
    from = hit.index + hit[0].length;
    // A name that brings its own "!", "?" or full stop has ended the sentence
    // already: "Kaboom!." is the template's punctuation, not the card's.
    if (/[.!?]$/.test(text) && template[from] === '.') from += 1;
  }
  return out + template.slice(from);
};

// ─── What has been said ─────────────────────────────────────────────────────

const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The shape a line leaves in a transcript, whatever was slotted into it:
// "Start with Sol Ring." and "Start with Nazgûl." are the same line to a
// player who has now heard it twice. A full stop straight after a slot is
// optional, because `fill` drops it after a name that ends its own sentence.
const shapeOf = (template) => new RegExp(`^${
  template.split(/\{\w+\}/)
    .map((part, i) => (i > 0 && part.startsWith('.') ? `\\.?${escapeRe(part.slice(1))}` : escapeRe(part)))
    .join('.+?')
}$`);

// ─── The pick ───────────────────────────────────────────────────────────────

// A persona record or a bare id. `getOpponent` is deliberately NOT asked: it
// answers an id it does not know with Jace, and a custom persona speaking
// Jace's lines is the one mistake this lookup exists to prevent.
const idOf = (persona) => (typeof persona === 'string' ? persona : tidy(persona?.id));

const voiceOf = (persona) => {
  const id = idOf(persona);
  return persona?.custom !== true && Object.hasOwn(HANGOUT_LINES, id) ? HANGOUT_LINES[id] : NEUTRAL_LINES;
};

// A symbol or an object would throw or collapse inside a template literal;
// either way the seed is only ever a label for the hash.
const seedText = (seed) => (['string', 'number', 'bigint', 'boolean'].includes(typeof seed) ? String(seed) : '');

/**
 * One scripted line for `persona` (a persona record, or its id), of `kind`,
 * with `slots` filled in — or '' when no line of that kind can be said with
 * what was handed over. Only lines whose every slot has a value are in the
 * running, so the answer never carries an unfilled `{slot}`.
 *
 * The same persona, kind, seed and slots always give the same line. The
 * persona and the kind are mixed into the seed, so two guests handed the same
 * room seed do not step through their pools in lockstep.
 *
 * `avoid` is what the table has heard lately (the text of recent transcript
 * lines): a line already among them — with the same card or a different one —
 * is passed over while anything else fits. With a pool of six a guest
 * otherwise repeats itself about one beat in six, which is the moment a
 * scripted table starts to sound scripted.
 */
export const lineFor = (persona, kind, seed, slots = {}, options = {}) => {
  if (!LINE_KINDS.includes(kind)) return '';
  const values = spokenSlots(slots);
  const fits = voiceOf(persona)[kind].filter(line => slotsIn(line).every(slot => Boolean(values[slot])));
  const avoid = options && typeof options === 'object' && Array.isArray(options.avoid) ? options.avoid : [];
  const said = avoid.filter(text => typeof text === 'string' && text.trim() !== '').map(text => text.trim());
  const unsaid = said.length === 0 ? fits : fits.filter(line => {
    const shape = shapeOf(line);
    return !said.some(text => shape.test(text));
  });
  // Everything has been said: saying one of them again beats saying nothing.
  const line = practicePick(unsaid.length > 0 ? unsaid : fits, `${idOf(persona)}|${kind}|${seedText(seed)}`);
  return line === null ? '' : fill(line, values);
};
