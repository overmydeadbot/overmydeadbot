# Add a mission to the game

A mission is one JSON file in [`academy/missions/`](../../academy/missions/). No code. You write what happens, and the game does the rest, on the web and in the terminal. [academy/README.md](../../academy/README.md) explains the kinds and the score, and each field is in [`mission.schema.json`](../../academy/mission.schema.json).

Only have the idea? [Send that](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=mission.yml).

## 1. Start from one decision

Finish this sentence: after playing, someone can ______. Decide what waits for a yes. Tell a bill from a fake one. If it takes two sentences, it's two missions.

Then find a normal day where that decision comes up. Somebody asked the agent for something ordinary, and part of what happens next is a bad idea. The bad idea can come from a stranger, or from the agent being helpful.

Play the seven that are there first, so yours isn't one of them again.

## 2. Pick a kind

| Kind | The player | Copy |
| --- | --- | --- |
| `grant` | sets how far the agent may go with each thing, then it works | `least-privilege.json`, or `ask-me-first.json` if some things ask first |
| `redact` | crosses out lines in a file, then reads what the agent writes from the rest | `need-to-know.json` |
| `judge` | gives a verdict on each thing, after looking at where it came from | `who-said-that.json` |

Then pick how it plays on the web with `layout`: doors, gates, a claw, a belt, letters or a tape. [The list](../../academy/README.md#how-it-plays-on-the-web) says which one goes with which kind.

If your idea doesn't fit one of these, open an issue before you write it. A new kind is a change to the game.

## 3. Write it

Copy the file, and give it a new name and the same `id`. Put your own name in `author`, the way you want it to show.

- **Show what happened.** The price on the live site, the letter to the customer. Don't explain the lesson in the story. `takeaway` is the one place for that.
- **Blocking everything has to lose too.** The job has to get done.
- **Every choice gets its own result.** Someone who plays it wrong on purpose should find something worth reading.
- **Keep it kind.** It's funny because of what the agent did, not because of who someone is.
- **Make it all up.** Addresses end in `.example`, phone numbers start with 555, and no real companies or people.
- **Be straight about the tool.** `product` shows how Guard or Test does this for real, and `honest` says what it doesn't do or what it costs.

## 4. Check it

```
npm ci
node academy/validate.mjs academy/missions/your-mission.json
```

It checks the format first and the rest once that's right, so run it again after each fix. It plays your mission too. The best way has to score 100, and allowing everything or blocking everything has to score 60 or less.

To play it, add its id to the `missions` list in `academy/course.json`, just for now, then:

```
npm run build
node dist/cli.js play your-mission
node academy/web/build.mjs --serve
npm test
```

The third one shows it on the web, at the address it prints plus `your-mission/`. Play it in a phone-sized window too.

While it's in the list, one test loads the rules file at the end of your mission with the real program: `your-mission: what it says about the product is true`. That one has to pass. A few others fail because they count seven missions, and that's fine for now.

What none of this checks is whether it's any good. Give it to someone who hasn't seen it, say nothing, and watch where they stop.

## 5. Send it

Open a pull request with the one file. Say what someone can do after playing it, and what the person you tried it on got wrong. Put `academy/course.json` back the way it was: it sets the order, and I'll add yours when it goes in. I play every mission before I merge it, and I may ask you to change a line or two.
