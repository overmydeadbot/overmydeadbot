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

## In WordPress

Put the address of a job on a line of its own, like `https://overmydeadbot.com/play/the-bank-calls/`, and WordPress turns it into the job. That works for the job of the week too (`/play/weekly/`). You don't need a plugin, and it's for everybody who can write a post, also people whose HTML gets cleaned up when they save. If you'd rather have a link, put it in a sentence.

WordPress puts its own limits on a frame like that. The job plays, but it can't save a score or open a link. For those, use a Custom HTML block with the code above, if your account may.

## In a course, with the score

A frame doesn't tell your course who played. If you need that, there's a zip for one job that works in systems that take SCORM 1.2. Moodle and Canvas say they do, and so do many of the ones companies use. You need Node 18 or later and a copy of this repo:

```
node academy/web/scorm.mjs the-bank-calls
```

That writes `the-bank-calls-scorm12.zip`, about 105 KB. Add it to your course as a SCORM package, and give it at least 700 pixels of height if it asks. Use `weekly` for this week's job, which then stays that job in your course, or `all` for a zip of every job. With `--pass 61` the course hears passed or failed, and 61 is where the first star is. Without it, playing to the end counts as finished.

**What your course gets to know:** the best score from 0 to 100, and whether the student started, finished, or passed. That's all the job tells it. It doesn't say what they chose or how long it took, and it doesn't ask for their name. Your course system knows who's signed in and keeps its own records, so what it does with a score is up to your school.

We don't get any of it. Everything the job needs is in the zip, and it doesn't load anything from us. The one link in it, at the bottom, opens the full game on our site if somebody presses it. Nothing is saved in the browser either, because students share computers.

## In a newsletter

Mail doesn't run games, so the page also gives you a picture with a link, as HTML and as plain text. Pick the week it goes out, and it uses that week's job.

## What it keeps and what it sends

- The best score on a job and the settings are saved in the reader's own browser. Some browsers don't let a frame save anything, and then it forgets them.
- The frame doesn't send scores or count readers. Only the course zip gives a score to anybody, and that's your course. The files come from overmydeadbot.com, which is hosted by Cloudflare, so their servers see a request like for any website. Nothing loads from anywhere else.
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
| What WordPress reads | `academy/web/oembed.mjs` |
| The zip for a course | `academy/web/scorm.mjs` |
| What the zip tells the course | `academy/web/scorm-api.mjs` |

**Not checked yet:** Safari and Firefox, real phones, a screen reader, and pasting it into WordPress, Ghost, Substack or a course site. The zip was only opened in a stand-in that follows the SCORM 1.2 rules, and the WordPress way was only tried with a copy of what WordPress does to a frame. If you try either one for real, [tell me what happened](https://github.com/overmydeadbot/overmydeadbot/issues/new?template=feedback.yml).
