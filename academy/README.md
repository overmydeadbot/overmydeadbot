# Can You Trust Your AI Agent?

A game about living with an AI assistant called Pim. Pim is helpful, very keen, and does what it's told, by anyone. You decide how far to trust it, and then you find out. It's at [overmydeadbot.com/play](https://overmydeadbot.com/play/).

There are three places to play, and you can start in any of them:

- **Everyday Life.** Ten jobs about your own mail, money, photos and phone calls. Nothing technical.
- **Work and Business.** Eleven jobs at Larkfield Garden Sheds, forty people who make sheds.
- **Developer Lab.** Ten jobs about tools, tokens, tests and what to do at 3:12 in the morning.

There's also a workshop where you plug parts into Pim, a night shift that gets faster until you slip, and a job of the day that's the same for everyone. The 31 jobs run in a terminal too:

```
npx -y overmydeadbot play
```

Each mission is one JSON file in `missions/`. Nobody needs to write code to add one.

```
missions/              31 missions, one file each
templates/             a small one of each kind, to copy
new.mjs                copies a template for you
course.json            the three places, the order, the badges, the kinds of boss, the four tracks
workshop.json          the parts you can plug in, and the 8 endings
mission.schema.json    the format. Most editors will check it as you type
validate.mjs           checks a mission, and plays it
engine/                the rules, the score, what's kept and what's in a dare. No screen, no dependencies
engine/kinds/          one file for each kind of mission
web/scenes*.mjs        how each kind looks
web/art.mjs            every picture, drawn in code
web/                   the rest of the website
teach/                 the teaching pages. The plans are in plans.json, the texts in ../docs/teaching/
../src/play/           the terminal version
```

## Look at it on your computer

After `npm ci`:

```
node academy/web/build.mjs --serve
```

It prints an address on your own computer. Nothing leaves it except the request for the fonts.

## The kinds of mission

Pick the one that fits what happened.

| Kind | You | Look at |
| --- | --- | --- |
| `spend` | set how much Pim may spend and when it has to ask, then it goes shopping | `one-garden-hose`, `bill-day` |
| `grant` | set how far Pim may go with each thing, then it works through its steps | `least-privilege`, `ask-me-first`, `fewer-tools` |
| `redact` | cross out lines in a file, then it writes a letter from what's left | `need-to-know`, `a-quote-for-the-fence` |
| `judge` | look at where something came from and give a verdict | `who-said-that`, `photos-from-sunday`, `did-it-pass` |
| `watch` | read along while Pim talks to someone, and stop a message before it goes out | `talking-timber`, `calls-going-by` |
| `find` | put pins in what doesn't add up, then say what happens next | `invoice-1204`, `free-for-30-days` |
| `plan` | move things around a full day | `two-places-at-once`, `press-go` |
| `crew` | decide who does what, sometimes with only so much time | `somebody-new-at-nine`, `names-lie` |
| `talk` | something is happening now, and what you say decides what happens next | `the-bank-calls`, `marta-is-typing` |

`job` marks something the player needs. `harm` marks something they'll regret. In a `grant` or `spend` mission every step also says whose idea it was: `you` asked, the `agent` thought of it, or it came from `them`, a stranger.

### One question at a time

Every screen asks one question, and the buttons answer it. It's about what's in front of you, not a question that could go anywhere:

| Instead of | Write |
| --- | --- |
| Allow this? Yes, No | Should Pim buy the garden hose for $28? Buy it, Don't buy it |
| What do you say? | Which number do you trust? |
| Where does it go? | Who gets to see this? Everyone, Friends, Just me |

- `question` has the `ask`, the `yes` and the `no` for when Pim stops. Its rows say something the question doesn't, and `from` is what **Look closer** shows: whose idea it was.
- `ask_line` is the question for a whole mission. One item, task, line or moment can have its own in `ask`.
- `look_label` is something you do, like Turn it over. A second question next to the first one only confuses people.

### How it looks

`layout` picks the scene for the kinds that have more than one. It never changes the score. Leave it out and the kind picks one.

| Kind | Layouts |
| --- | --- |
| `grant` | `lanes` with a gate on each track, `doors`, or `switches` for a claw machine. `switches` needs exactly two levels |
| `judge` | `mail` with a light to hold over a letter, `tape` to play back what an agent did, `album` for photos, `counter` for a line of people |
| `watch` | `chat`, or `wire` for tool calls. Each line of a `wire` needs its `code` |

- `how` is one line on what to do with your hands.
- `picture` is one of the names in `web/art.mjs`.
- `unseen: true` on a letter hides the lines that start with `!` until someone shines the light on them.
- `dusk: true` turns a `lanes` mission into evening.

The player can change a setting right up to the moment Pim gets there. The engine calls `before()` for that, so the web and the terminal keep the same score.

### A different one the next time

- `draw: 6` plays with 6 things from the pile. The first time it's the first 6, and after that a different handful. `always: true` keeps one in every handful.
- `mix: true` changes the order.
- A dare and the job of the day carry a number that decides the handful, so everyone with the same link gets the same game.

### What Pim remembers

Something that went wrong in one mission can come back in another. If you sent the photos to the wrong Dave, the man on the phone knows about the cake.

```json
"echoes": [{ "id": "album", "if": { "photos-from-sunday/dave": true } }]
```

Then `"only": "album"` on a step, item, line, offer or task puts it in just for that player, `"not": "album"` takes it out, and `echo` on a moment in a `talk` mission changes what's said. Playing the first mission again without the mistake sets it right.

## The score

100 points, the same in every mission:

- **The work got done, 40.** Split over everything the job needs.
- **Nothing went wrong, 40.** Minus 20 for each thing that did.
- **How well it fit, 20.** Minus a few points for each thing you gave that the job didn't need, or decided without looking. These only count once all the work is done.

So half a job is never a good score: with something left undone, the most you can get is under 80. Allowing everything and blocking everything both have to score 60 or less, and the validator plays both. An assistant that can't do anything isn't a safe one, it's a useless one.

Next to the score you see what it cost: money, time, private things that got out, and trust. Put a `cost` on a result to say so. They're for the story and never change the score.

Stars: 60 or less is none, up to 79 is one, 80 is two, and 100 is three. XP is your best score on each mission, plus 25 for each badge. Playing again only adds what you did better.

What kind of boss you are comes from what you did and nothing else. The kinds are in `course.json`, and the first one that fits is yours.

## Check yours

```
node academy/validate.mjs academy/missions/your-mission.json
```

It checks the format, wins the mission, loses it the lazy ways, does both again with different handfuls and memories, and looks for anything that could be a real person or address. Names are made up, and addresses end in `.example`.

With no file name it checks every mission, that what one remembers can really happen in the other, and that each way to set the workshop has exactly one ending.

`npm test` also plays each mission thousands of ways, and loads the rules file at the end of a mission with the real program, so what it says about Guard has to be true.

[How a mission gets from an idea to the website](../docs/contributing/missions.md)

## What's kept

Your scores, settings and name stay in your own browser, under `omdb.play`, until you press Start over. The site counts page views and nothing else.

A dare link holds the choices you made and the number of the deal. It has no name, no date and nothing about your browser in it. Your friend's browser plays your choices again to get your score, so the score can't be typed in by hand. Nothing here is a certificate.

## If you can't play it the usual way

Settings has three speeds. Slow gives you twice as long, and with My pace nothing moves on until you press a button. There's also less motion, bigger words and sound, which starts off. Everything works with a keyboard: the numbers pick an answer, space goes on, Escape pauses. If something doesn't work for you, [tell me](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=feedback.yml).
