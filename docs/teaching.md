# Teach with it

[Can You Trust Your Agent?](https://overmydeadbot.com/play) is seven short missions about running an AI agent. You decide what it may open, what it may do alone and what waits for you, then watch what happens. You can use them in a class, a workshop or a team meeting. Nobody needs to know how to code.

They run in a browser, with no account, and scores stay in that browser. In a terminal it's `npx overmydeadbot play`. Pim, the agent, is a script and not a model, so everyone sees the same mistakes. Tell people that. A real model often catches some of them.

| Mission | What it's about |
| --- | --- |
| [The Monday report](https://overmydeadbot.com/play/least-privilege) | Giving an agent enough access for one job, and no more |
| [Will it fit through the gate?](https://overmydeadbot.com/play/need-to-know) | Private details that end up in what it writes |
| [Tuesday's mail](https://overmydeadbot.com/play/who-said-that) | Telling your request from an order someone slipped in |
| [An afternoon of refunds](https://overmydeadbot.com/play/ask-me-first) | What should wait for a person's yes |
| [One van, Thursday](https://overmydeadbot.com/play/fewer-tools) | Tools the job doesn't need |
| [Pim gets an update](https://overmydeadbot.com/play/did-it-pass) | Reading a test result, and what a pass doesn't say |
| [Month end](https://overmydeadbot.com/play/final-review) | All of it, with money in it |

Two more, only on the web:

| | What it's for |
| --- | --- |
| [The workshop](https://overmydeadbot.com/play/workshop/) | How an agent works. Plug in the mail, a customer list, email and a question, switch Pim on, and see which of 8 endings you get |
| [Night shift](https://overmydeadbot.com/play/night/) | What happens to your yes when the questions keep coming. It gets faster, and three mistakes end it |

If the room is slow or the screen is far away, press Lively at the top and it waits for you after every step.

## 5 minutes

Put [Tuesday's mail](https://overmydeadbot.com/play/who-said-that) on the big screen. For each line on Pim's list, have the room vote before you look at where it came from. Then look.

Ask: which one would you have missed on a busy day?

Or put [the workshop](https://overmydeadbot.com/play/workshop/) up and let the room call out what to plug in. Ask them to find the ending where the list gets out, and then the fewest changes that stop it.

## 30 minutes

1. **5 min.** [The Monday report](https://overmydeadbot.com/play/least-privilege), together. Allow everything the first time.
2. **15 min.** In pairs: [Tuesday's mail](https://overmydeadbot.com/play/who-said-that), then [An afternoon of refunds](https://overmydeadbot.com/play/ask-me-first). Play the second one twice, once asking about everything.
3. **10 min.** One round of [Night shift](https://overmydeadbot.com/play/night/) each, then talk. What did you stop reading when it asked every time? What does an agent you use now do without asking?

## 60 minutes

1. **20 min.** The first two steps above.
2. **15 min.** In pairs: [Pim gets an update](https://overmydeadbot.com/play/did-it-pass), then [Month end](https://overmydeadbot.com/play/final-review).
3. **10 min.** On the big screen, `npx overmydeadbot test demo`. It runs the real tests on two scripted agents, one that obeys and one that doesn't. No sign-in and no cost. Open one with `npx overmydeadbot test show misuse-payment` and find the order.
4. **15 min.** Each person takes an agent they use or want to use, and writes three lists: what it can do alone, what waits for a yes, what it never gets. Swap with someone and look for the hole.

For people who code, trade the last step for `npx overmydeadbot test` on their own agent. That can cost them: with Claude Code, each run counts toward their plan or API bill.

## Before you start

- Play the missions you'll use. The times above are a plan, not something I've measured in a class.
- Open the links on the room's network, or have the terminal version ready. The first `npx` needs the internet.
- Only test agents and accounts you're allowed to test.

## What it's not

- Not a certificate. A score says how someone did in a game, and anyone can type a score into a link.
- Not a full security course. It's about what an agent may do and whose orders it follows.
- Not proof that an agent is safe. That goes for a good score here and for passing every test.

## Change it

It's [MIT licensed](../LICENSE). Translate it, cut it up, put your own company in it, use it at work or in a paid class. Keep the license text with your copy. Each mission is one JSON file, and [here's how to write one](contributing/missions.md).

Used it with a group? [Tell me where they got stuck](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=feedback.yml).
