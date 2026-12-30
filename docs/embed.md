# Put a job on your page

You can put one job from [Can You Trust Your AI Agent?](https://overmydeadbot.com/play) inside an article, a course page or a blog post. It's free and nobody needs an account. Pick a job and copy the code at [overmydeadbot.com/embed](https://overmydeadbot.com/embed/), or start from this one:

```html
<iframe src="https://overmydeadbot.com/embed/weekly/" title="Job of the week | Can You Trust Your AI Agent?" width="100%" height="720" style="display:block;border:0;max-width:720px;margin:0 auto" loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" allow=""><a href="https://overmydeadbot.com/play/weekly/">Job of the week: play it on overmydeadbot.com</a></iframe>
```

## Which one

| Address | What your readers get |
| --- | --- |
| `/embed/weekly/` | The job of the week. Everybody has the same one, and it changes on Monday at 00:00 UTC. You don't have to touch the code again |
| `/embed/home/`, `/embed/work/`, `/embed/lab/` | The same idea, but only everyday jobs, office jobs, or jobs for people who build with AI |
| `/embed/today/` | The job of the day |
| `/embed/random/` | A different one each time |
| `/embed/<name>/` | One job that stays. The name is the one in its address, like `the-bank-calls` |

Add `?look=light` to the address for a light bar.

The job of the week goes through 26 jobs before one comes back. The other five are left out because they need the jobs before them, or because they're for people who build with agents. They still have an address of their own.

## In a newsletter

Mail doesn't run games, so the page also gives you a picture with a link, as HTML and as plain text. Pick the week it goes out, and it uses that week's job.

## What it keeps and what it sends

- The best score on a job and the settings are saved in the reader's own browser. Some browsers don't let a frame save anything, and then it forgets them.
- It doesn't send scores or count readers. The files come from overmydeadbot.com, which is hosted by Cloudflare, so their servers see a request like for any website. Nothing loads from anywhere else.
- It doesn't read your page, your address or messages from your page.
- It tells your page one thing, which height suits its width: `{ type: "overmydeadbot:height", height: 720 }`. That number doesn't change with what the reader does. You can ignore it, or use the few lines on the page to set the height with it.
- Sound is off until the reader turns it on, on every visit.

What the frame may do is in `sandbox`. It runs scripts because it's a game, it keeps its own address so a score can be saved, and links open in a new tab. `allow` is empty because it doesn't need anything in that list. If your site only lets scripts through, the job still works, but it can't save a score or open a link.

## If you run your own copy

`node academy/web/build.mjs <folder>` writes the frames to `embed/`. They have their own copy of the files they need, so other sites can be let into that folder and nothing else. On Cloudflare that goes in `_headers`:

```
/*
  Content-Security-Policy: frame-ancestors 'self'
/embed/*
  ! Content-Security-Policy
  Access-Control-Allow-Origin: *
```

Cloudflare applies every rule that fits, in the order of their letters, and joins a header that's set twice. That's why `/embed/*` takes the first policy off. The page builder tells you if the file is missing this.

To see it on a page that isn't ours, `node academy/web/embed-demo.mjs` starts two websites on your computer: the game, and an article with the game in it.

| What | Where |
| --- | --- |
| Which job comes up in which week | `academy/engine/weekly.mjs` |
| The code people copy | `academy/web/embed-code.mjs` |
| The game in a frame | `academy/web/embed.mjs` |
| The pages and the policy | `academy/web/embed-pages.mjs` |

**Not checked yet:** Safari and Firefox, real phones, a screen reader, and pasting it into WordPress, Ghost, Substack or a course site.
