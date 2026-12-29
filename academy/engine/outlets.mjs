// Every place a picture can go, and what's true about each of them. Checked against their own help pages on 2026-12-29:
// see docs/sharing.md. No web page can put a picture in a post for you, so each place says what's left for you to do.
//   size     which picture fits        type   png or jpg      max    how many letters it takes
//   words    opens the site with your words in it              open   opens the site and nothing else
//   linky    the link goes in the words. Otherwise it's named in the last step
const e = encodeURIComponent;
export const OUTLETS = [
  { id: "LinkedIn", size: "post", type: "png", max: 3000, linky: true, open: "https://www.linkedin.com/feed/?shareActive=true", last: "Add the picture first, then paste your words. With only a link, LinkedIn shows a small picture." },
  { id: "Instagram", size: "post", type: "jpg", max: 2200, open: "https://www.instagram.com/", last: "Start a post, choose the picture, and paste your words. Links in a caption can't be pressed, so put it in your bio if you want one." },
  { id: "Instagram story", size: "tall", type: "jpg", open: "https://www.instagram.com/", only: "link", last: "Start a story, choose the picture, and add a link sticker with your link." },
  { id: "TikTok", size: "tall", type: "jpg", max: 4000, open: "https://www.tiktok.com/upload", last: "Choose the picture or the moving one, and paste your words." },
  { id: "Facebook", size: "post", type: "png", linky: true, open: "https://www.facebook.com/", last: "Start a post, add the picture, and paste your words." },
  { id: "X", size: "wide", type: "png", max: 280, link: 24, linky: true, words: (t, u) => `https://x.com/intent/tweet?text=${e(t)}&url=${e(u)}`, last: "Your words are in it. Add the picture before you post." },
  { id: "Threads", size: "post", type: "jpg", max: 500, linky: true, words: (t, u) => `https://www.threads.com/intent/post?text=${e(t)}&url=${e(u)}`, last: "Your words are in it. Add the picture before you post." },
  { id: "Bluesky", size: "square", type: "png", max: 300, linky: true, words: (t, u) => `https://bsky.app/intent/compose?text=${e(`${t} ${u}`)}`, last: "Your words are in it. Add the picture before you post." },
  { id: "WhatsApp", size: "square", type: "jpg", linky: true, words: (t, u) => `https://wa.me/?text=${e(`${t} ${u}`)}`, last: "Pick who gets it. To send the picture too, add it in the chat." },
  { id: "Discord", size: "wide", type: "png", max: 2000, linky: true, open: "https://discord.com/channels/@me", last: "Paste the picture in a channel, then the words." },
  { id: "Reddit", size: "square", type: "png", max: 300, open: "https://www.reddit.com/submit?type=IMAGE", last: "Choose a community that wants this, add the picture, and paste the words as the title. Read its rules first." },
  { id: "GitHub", size: "wide", type: "png", linky: true, md: true, last: "Drop the picture into a README, an issue or your profile, and paste the words under it." },
];
/** The few that only need words and a link. */
export const PLAIN = [
  { id: "Email", words: (t, u) => `mailto:?subject=${e("Your turn")}&body=${e(`${t} ${u}`)}` }, { id: "Text message", touch: true, words: (t, u) => `sms:?&body=${e(`${t} ${u}`)}` },
  { id: "Telegram", words: (t, u) => `https://t.me/share/url?url=${e(u)}&text=${e(t)}` }, { id: "Mastodon", words: (t, u) => `https://share.joinmastodon.org/#text=${e(`${t} ${u}`)}` }, { id: "Teams", words: (t, u) => `https://teams.microsoft.com/share?href=${e(u)}&msgText=${e(t)}` },
];
/** How many letters are left for your words once the link is in. */
export const room = (o, url) => (o.max ? o.max - (o.linky ? (o.link ?? url.length + 1) : 0) : Infinity);
