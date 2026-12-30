# Add a mission to the game

A mission is one JSON file in [`academy/missions/`](../../academy/missions/). No code. You write what happens, and the game does the rest, on the web and in the terminal. [academy/README.md](../../academy/README.md) explains the kinds and the score, and each field is in [`mission.schema.json`](../../academy/mission.schema.json).

Only have the idea? [Send that](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=mission.yml).

## 1. Start from one decision

Finish this sentence: after playing, someone can ______. Decide what waits for a yes. Tell a bill from a fake one. If it takes two sentences, it's two missions.

Then find a normal day where that decision comes up. Somebody asked the agent for something ordinary, and part of what happens next is a bad idea. The bad idea can come from a stranger, or from the agent being helpful.

Play the ones that are there first, so yours isn't one of them again. Then pick the place: `home` for something anyone could run into, `work` for Larkfield, `lab` for people who build with agents. A mission in `home` has no commands, no tool names and no `product`.

## 2. Pick a kind

| Kind | The player |
| --- | --- |
| `spend` | sets a limit and when to be asked, then the agent goes shopping |
| `grant` | sets how far the agent may go with each thing, then it works |
| `redact` | crosses out lines in a file, then reads what the agent writes from the rest |
| `judge` | gives a verdict on each thing, after looking at where it came from |
| `watch` | reads along and stops a message before it goes out |
| `find` | pins what doesn't add up, then says what happens next |
| `plan` | moves things around a full day |
| `crew` | decides who does what |
| `talk` | says something, and that decides what happens next |

Some kinds can look like more than one thing on the web. [The list](../../academy/README.md#how-it-looks) says which.

If your idea doesn't fit one of these, open an issue before you write it. A new kind is a change to the game.

## 3. Write it

```
npm ci
node academy/new.mjs talk my-mission
```

That copies [a small mission of that kind](../../academy/templates/) to `academy/missions/my-mission.json`. It already works, and every line in it says what goes there. Change all of them. Put your own name in `author`, the way you want it to show.

- **Show what happened.** The price on the live site, the letter to the customer. Don't explain the lesson in the story. `takeaway` is the one place for that.
- **Blocking everything has to lose too.** The job has to get done.
- **Every choice gets its own result.** Someone who plays it wrong on purpose should find something worth reading.
- **Say what happened, not what usually happens.** An ending is one line, and it has to be true for everyone who sees it. When it depends on one thing, make it a list: `[{ "if": { "gazebo": "harm" }, "says": "You own a gazebo." }, "The hose came."]`. The first one that fits is used, and the last one is plain. In a `find` mission, `right.few` is for someone who got the answer without finding everything.
- **Keep it kind.** It's funny because of what the agent did, not because of who someone is.
- **Make it all up.** Addresses end in `.example`, phone numbers start with 555, and no real companies or people.
- **The everyday words first.** `takeaway` says it the way you'd say it to a neighbor. `term` gives the word people use at work, after they've already done it.
- **Give it a line worth sending.** `brag` is what the result card says. Every mistake can have its own, and it only shows when it really happened.
- **Be straight about the tool.** `product` is only for `work` and `lab`, and you can leave it out. It shows how Guard or Test does this for real, and `honest` says what it doesn't do or what it costs.

## 4. Check it

```
node academy/validate.mjs academy/missions/my-mission.json
node academy/web/build.mjs --serve --with academy/missions/my-mission.json
```

The first one checks the format, and the rest once that's right, so run it again after each fix. It plays your mission too. The best way has to score 100, and allowing everything or blocking everything has to score 60 or less.

The second one puts it in the real game on your computer and prints the address. Play it in a phone-sized window too.

Every job also has a page at `/learn/<id>/` for people who'd rather read about it. It's one file in [`academy/learn/pages/`](../../academy/learn/pages/), 180 to 350 words, with the same rules about made-up names. Copy one from the same place, write your own, and only name a source you opened. `node academy/learn/validate.mjs` checks it.

Then add its id to the `missions` list in `academy/course.json`, next to the others from the same place, and run `npm test`. It plays your mission thousands of ways, on the web pages and in the terminal, and loads the rules file at the end with the real program if there is one. The same kind can't come twice in a row, so move it if that test says so.

What none of this checks is whether it's any good. Give it to someone who hasn't seen it, say nothing, and watch where they stop.

## 5. Send it

Open a pull request with your mission, its page and the line in `academy/course.json`. Say what someone can do after playing it, and what the person you tried it on got wrong. I make the pictures for the link previews when it goes in, and I may move it to another spot. I play every mission before I merge it, and I may ask you to change a line or two.
