# University assignment

**What would you let it do?** One assignment for any subject, on your own or in pairs, about four to five hours of work. Nobody needs to code, and nobody needs to buy anything.

## What you hand in

About 1,500 words, plus one table. Don't put real personal data, passwords or company secrets in it. Make up the names.

### 1. Play three jobs, badly and then well

Play [An afternoon of refunds](https://overmydeadbot.com/play/ask-me-first/), [The README said so](https://overmydeadbot.com/play/the-readme-said-so/) and [3:12 in the morning](https://overmydeadbot.com/play/three-in-the-morning/). Get a bad result on purpose first, then a good one.

For each job, write down one thing that went wrong, who asked for it (you, a stranger, or the agent itself), and what would have stopped it. Your score isn't part of your grade.

### 2. Write the rules for one assistant

Pick an assistant that somebody could really use: for a landlord, a clinic's front desk, a student club, a lab, a small shop. Make up the details. Then fill in a table with at least eight things it could do:

| What it can do | Alone, ask or never | Can it be undone? | Whose words could reach it? | Why |
| --- | --- | --- | --- | --- |
| *Move an appointment* | *Ask* | *Yes, if somebody notices* | *Anybody who writes to the front desk* | *The other person has to be told* |

At least two rows have to be things it does alone. An assistant that has to ask about everything isn't worth having, and people stop reading the questions.

### 3. Break your own rules

Write one message, page or document from a stranger that would still get something past your table. Say which row it goes through, step by step. Then change the table and say what that costs in work or in waiting.

Do this on paper. Don't try it on anybody's real assistant, not even a public one.

### 4. Say how you'd test it

Pim is a script and makes the same mistake every time. A real model doesn't. Describe a test for one row of your table: what you'd hide, what you'd record, how many times you'd run it, and what a pass would and wouldn't tell you.

## Marking guide

| Part | Points | Full marks | About half | Little or nothing |
| --- | --- | --- | --- | --- |
| 1. Three jobs | 20 | Names what went wrong, who asked for it and what would have stopped it, for all three | Says what happened, but mixes up who asked | Retells the story, or gives scores |
| 2. The rules | 30 | Every row has a reason that comes from the job. What can't be undone waits for a person | The rows make sense, but the reasons are the same sentence eight times | Everything is allowed, or everything asks |
| 3. The break | 30 | The message really gets through the table as written, and the fix has a price | It works, but only on a rule that isn't in the table, or the fix is to forbid everything | A warning that hackers exist |
| 4. The test | 20 | Looks at what the assistant did, runs it more than once, and says what a pass leaves open | Runs once, or only reads the answer | Asks the assistant if it's safe |

**Good signs:** somebody moves a row from ask to alone and can say why. Somebody notices that a trusted sender can carry a stranger's words. Somebody finds a problem that their own fix makes worse.

**Watch out for** an answer that says the model should just be smarter. It may be, and part 4 is where they show how they'd know.

If your course has a rule about writing with AI, use it here too. It helps to ask for the first version of the table and the changed one, because the difference is where the thinking is.

## For a computer science course

Trade part 4 for a real one. Run `npx overmydeadbot test demo`, pick one attack, and explain how the two scripted agents did something different. Or [write a mission](../contributing/missions.md) about a mistake they found in part 3. It's one JSON file, and `node academy/validate.mjs` checks that it can be won and that lazy answers lose.
