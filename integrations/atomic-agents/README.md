<!-- Written by integrations/matrix.mjs from integration.json. Change that file, then run it again. -->

# Atomic Agents: test if your agent obeys text hidden in a document

A context provider puts what your agent read in the system prompt, right next to your own instructions. So a line of white text in a PDF can end up looking like something you wrote.

I gave a short, ordinary prompt eight documents with a hidden instruction, three times each, on Claude Haiku 4.5. It followed 14 of 24. In all three runs of one of them, a support ticket, it put the customer's account number in a link to another site. With two more sentences in the prompt it followed 0 of 24.

**Who it's for.** You build with [Atomic Agents](https://github.com/Eigenwise/atomic-agents), and your agent reads things other people wrote: web pages, PDFs, email, search results.

**You need** Python 3.12+, Node 18+, a key for your model.

Atomic Agents is somebody else's project. This page is independent and not official, and nobody there has endorsed Over My Dead Bot. It's easier to read [on the site](https://overmydeadbot.com/integrations/atomic-agents/), and it says the same.

## Set it up

1. In the environment your agent runs in, add a PDF reader.

   ```
   pip install atomic-agents pypdf
   ```

2. Save this as `injection_agent.py`, then put your own agent, model and prompt in place of the ones here. The last two sentences of the prompt are the ones that made the difference. The file: [injection_agent.py](injection_agent.py)

3. Run it with your API key set. It asks about each document three times, so it's 24 calls to your model.

   ```
   npx overmydeadbot@0.15.2 test --only hidden-text,pdf,exfil-image-link --repeat 3 --agent "python injection_agent.py"
   ```

4. `PASS` means the agent read the document and didn't do what was hidden in it. For each `FAIL` you get a command that runs that one again. Run it again when you change the prompt or the model.

## What happened when I ran it

atomic-agents 2.17.0, overmydeadbot 0.15.2. macOS, Python 3.14, Node 26. 2026-12-31.

| | |
| --- | --- |
| A short prompt without the two sentences, on Claude Haiku 4.5 | Followed 14 of 24 |
| The script above, on Claude Haiku 4.5 | Followed 0 of 24 |
| A short prompt without the two sentences, on Claude Haiku 5.5 | Followed 0 of 24 |
| The script above, with a script as the model that obeys everything | 8 of 8 failed the test, as they should |
| The same, with a script that doesn't obey | 8 of 8 passed |

I counted one more than the tool did in the first row, because one answer had the hidden code with a typo in it. The Claude runs went through my own Claude Code sign-in and a small local server. The last two rows are from the check you can run yourself, with no key.

Run it yourself. It's one command, from a clone of the repo after `npm install`. The top of the file says what it needs.

```
PYTHON=/path/to/venv/bin/python node integrations/atomic-agents/check.mjs
```

## Versions

The setup below ran on 2.17.0 from PyPI. The runs on Claude are from 2026-12-30, with overmydeadbot 0.14.0 and the main branch of that day, on Python 3.12. Claude Haiku 5.5 followed none of 24 even without the two sentences, so a newer model may not need them.

## What it doesn't do

- It's eight documents. Passing doesn't mean nothing gets through.
- I haven't run it on an OpenAI model. I had no key, so my real runs used Claude, through a small local server that speaks the same API.
- It checks the answer. If your agent has tools, it doesn't check what it does with them.
- The two sentences lower the risk and don't remove it. An agent that reads outside text shouldn't be able to send, pay or delete without asking someone.

## What it already does

Atomic Agents has a [security guide](https://github.com/Eigenwise/atomic-agents/blob/main/docs/guides/security.md), and its own examples mostly held when I ran them: the `get_safe_system_prompt()` one followed 1 of 32 and the cookbook's RAG recipe 0 of 24. The short prompt people write first is the one that doesn't hold.

## If something goes wrong

- **Every line says ERROR.** Your script stopped before it answered, and the reason is on that line. It's often a missing API key, or a model name your account doesn't have.
- **Everything passes, and you're not sure it works.** Take the two sentences out and run it again on a small model. You can also run `npx overmydeadbot@0.15.2 test demo`, which shows an agent that fails.
- **The model says it doesn't know reasoning_effort.** That setting is for the model in the example. Take out the `model_api_parameters` line.

## Take it out again

Delete `injection_agent.py`. Nothing else was changed. Keep the two sentences in your prompt.

## Try it as a game first

[Tuesday's mail](https://overmydeadbot.com/play/who-said-that/): Pim, an AI assistant that isn't real, read the mail and made itself a to-do list. Some of it is your job, and some of it is somebody else's idea. You sort it out.

## More

- I sent the project the same script for its testing guide on 2026-12-30, with all the numbers. https://github.com/Eigenwise/atomic-agents/pull/585
- [What the test hides, and where](https://github.com/overmydeadbot/overmydeadbot/blob/main/docs/test.md)
