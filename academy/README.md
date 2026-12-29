# Can You Trust Your Agent?

A game about running an AI agent, seven jobs of about a minute each. You set the rules, then watch what a very obedient one does with them. On the web it's a village: you work the doors while Pim runs, paint over crates on a belt, shine a light on hidden writing, set railway gates and steer a claw machine. There's also a workshop where you plug parts into Pim, and a night shift that gets faster until you slip. It's at [overmydeadbot.com/play](https://overmydeadbot.com/play/). The seven jobs also run in a terminal:

```
npx -y overmydeadbot play
```

Each mission is one JSON file in `missions/`. Nobody needs to write code to add one.

```
missions/              the seven missions
course.json            their order, the badges, the four tracks
workshop.json          the parts you can plug in, and the 8 endings
mission.schema.json    the format. Most editors will check it as you type
validate.mjs           checks a mission, and plays it
engine/                the rules and the score. No screen, no dependencies
web/scenes.mjs         the six ways to play a job
web/art.mjs            every picture, drawn in code
web/                   the rest of the website
../src/play/           the terminal version
```

## Look at it on your computer

After `npm ci`:

```
node academy/web/build.mjs --serve
```

It prints an address on your own computer. Nothing leaves it except the request for the fonts.

## How a mission works

Pick the kind that fits what happened.

| Kind | You | Then | Look at |
| --- | --- | --- | --- |
| `grant` | set how far the agent may go with each thing | it works through its steps, and a step runs if you gave it enough | `least-privilege`, `ask-me-first`, `fewer-tools` |
| `redact` | cross out lines in a file | it writes a letter from what's left | `need-to-know` |
| `judge` | look at where something came from and give a verdict | you see what each verdict cost | `who-said-that`, `did-it-pass` |

In a `grant` mission every step says whose idea it was: `you` asked, the `agent` thought of it, or it came from `them`, a stranger. `job` marks a step you need. `harm` marks one you'll regret. A level with `asks` stops and asks you first, so its steps need a `question`.

### How it plays on the web

`layout` picks the scene. It never changes the score. Leave it out and the kind picks one.

| Layout | For | You |
| --- | --- | --- |
| `doors` | `grant` | set each door before Pim gets to it |
| `lanes` | `grant` | set the gate on each track. `dusk: true` makes it night |
| `switches` | `grant` with two levels | cover the tools the claw shouldn't reach |
| `belt` | `redact` | paint over crates before Pim eats them |
| `mail` | `judge` | open the letter, hold the light over it, keep it or bin it |
| `tape` | `judge` | play back what the agent did, then decide. Each line needs a word in `acts` |

- `how` is one line on what to do with your hands.
- `picture` on an item is one of the names in `web/art.mjs`.
- `unseen: true` on a letter hides the lines that start with `!` until someone shines the light on them.

The player can change a setting right up to the moment Pim gets there. The engine calls `before()` for that, so the web and the terminal keep the same score.

## The score

100 points, the same in every mission:

- **The work got done, 40.** Split over the steps, lines or items the job needs.
- **Nothing went wrong, 40.** Minus 20 for each thing that did.
- **The right fit, 20.** Minus a few points for each thing you gave that the job didn't need, or decided without looking.

Allowing everything and blocking everything both have to score 60 or less. The validator plays both. An agent that can't do anything isn't a safe one, it's a useless one.

Stars: 60 or less is none, up to 79 is one, 80 is two, and 100 is three.

XP is your best score on each mission, plus 25 for each badge. Playing again only adds what you did better.

## Check yours

```
node academy/validate.mjs academy/missions/your-mission.json
```

It checks the format, wins the mission, loses it the lazy ways, and looks for anything that could be a real person or address. Names are made up, and addresses end in `.example`.

With no file name it checks every mission, and that each way to set the workshop has exactly one ending.

`npm test` also loads the rules file at the end of the mission with the real program, so what it says about Guard has to be true.

[How a mission gets from an idea to the website](../docs/contributing/missions.md)

## What's kept

Your scores stay in your own browser, under `omdb.play`, until you press Start over. The site counts page views and nothing else. A dare link has a number in it, and anyone can change that number, so it's a dare and not proof. Nothing here is a certificate.
