<!--
Copy this folder, and change everything in it. From the project root:

  cp -R integrations/_template integrations/your-folder-name
  node integrations/your-folder-name/check.mjs      works before you change anything
  node integrations/matrix.mjs your-folder-name     says what's wrong in integration.json, by field
  node integrations/matrix.mjs                      adds your row to INTEGRATIONS.md

You need `npm install` once first. The whole thing takes about two minutes.

Before you open a pull request:
- Every command in the README is one you ran, and it worked.
- "What it did here" has exact versions and a date, and says what was a stand-in.
- The check shows something allowed that still works, and something refused that never reached the tool.
- No keys, no real names, no real data. Not a word about being official.
- Skip a heading that has nothing true to say. Delete this comment.
-->

# Its name

One sentence on what you get.

## Set it up

```
npx -y overmydeadbot@0.15.2 inspect --config overmydeadbot.yaml -- <its server command>
```

## Try it

Something to copy, paste and see work in under two minutes. From a clone of this repo, after `npm install`:

```
node integrations/_template/check.mjs
```

## What it did here

The date, the versions, and what came out. Say what was a stand-in. A scripted model shows the wiring works, and nothing about how a real model behaves.

## What it already does

Its own approval, permissions or limits, with a link. When that's enough, say so.

## What it doesn't do

- The first thing somebody would wrongly count on.

## If something goes wrong

- **What they see.** What it means and what to do.

## Take it out again

How to put it back.

## Learn it

One exercise, 3 to 6 lines, where they change something and see what happens.

## Make it better

- One real opening for the next person.
