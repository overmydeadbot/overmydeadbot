# Sharing

Finish something in the game and there's a button to show it to people. This page says what happens when you press it, and what each app does with it.

## What you get

- **A picture of what you did.** Five looks: Professional, Humorous, Competitive, Personality and Minimalist. Four sizes: 1080 by 1080, 1080 by 1350, 1200 by 630, and 1080 by 1920 for stories. The achievement is the picture. Our address is in small print at the bottom.
- **Words to go with it**, in six tones. They come from your real result and you can change every one.
- **A link.** It opens the front page of the game with your result on a card, and a button that plays the same job.

A certificate can be printed, and saved as a PDF. A medal can be saved as an SVG badge. Every picture can be saved moving, as a short MP4 where the browser can make one, or a WebM where it can't.

## What the game never does

- It doesn't post anything. It opens the app, and you press the button there.
- It doesn't say that something was posted, because it can't know. A web page can't put a picture into a post on LinkedIn, Instagram or X either, so the steps say what's left for you to do.
- It doesn't unlock anything for sharing. Every job, medal and certificate is there if you never share.
- Your name isn't in the link. It's on the picture only if you typed one.

## What each app does

Read on the companies' own help pages on December 29, 2026. These things change.

| Where | Picture | Your words |
| --- | --- | --- |
| LinkedIn | You add it. With only a link, LinkedIn shows a small picture | You paste them |
| X | You add it | Already in the post |
| Threads | You add it | Already in the post |
| Bluesky | You add it. 2 MB at most | Already in the post |
| Facebook | You add it | You paste them |
| Instagram | You choose it. JPEG | You paste them. Links in a caption can't be pressed |
| Instagram story | You choose it. JPEG | Your link goes on a link sticker |
| TikTok | You choose it, still or moving | You paste them |
| WhatsApp | You add it in the chat | Already in the message |
| Discord | You paste it in a channel | You paste them |
| Reddit | You add it | They're the title. Read the community's rules first |
| GitHub | You drop it into a README or an issue | You paste them |

On a phone, Share opens the phone's own list, with the picture in it where the browser allows that. Firefox doesn't. What an app does with words that arrive together with a picture is up to the app, and some drop them.

**Not checked yet:** the real apps on real phones, and what the link preview looks like on each site once it's live.

## People who played because of you

If a copy has a server behind it, you can ask Pim to count the people who finished a job from your links. Pim gets something to wear for it. It's looks only: no points, nothing on a certificate, no money, and no rank.

It counts different people who finished a job. Pressing Share a hundred times adds nothing, and neither does opening your own link. More than 15 in one day waits for a person to look, because a class with one link and a script with one link look the same from here. So does the last one, at a hundred people.

A class or an office behind one internet address counts as one person. That's the price of not looking at anybody's device.

[What gets stored for this](privacy.md#people-who-played-because-of-you)

## Changing it

| What | Where |
| --- | --- |
| The words | `academy/engine/captions.mjs` |
| The apps and their limits | `academy/engine/outlets.mjs` |
| The pictures | `academy/web/posters.mjs` |
| What goes in a picture | `academy/web/deeds.mjs` |
| The card a friend sees | `academy/web/invite.mjs` |
| What Pim can wear | `academy/engine/club.mjs` |

`test/academy/sharing.test.mjs` checks that no words have gaps in them, that they fit on X, and that a bad day never sounds like a good one.
