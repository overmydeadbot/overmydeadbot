# What the game knows about you

The game works with nothing behind it. If you run it from this repo, or with `npx overmydeadbot play`, it sends nothing anywhere. Your scores are in your browser, and erasing them is a button in Settings.

A copy with a server behind it is built with `--api`. This page is about that copy.

## Counting

The browser says that something happened: a job was started, a job was finished, somebody pressed Dare a friend. The server adds one to a number for that day. That's the whole record. There's no visitor number, no address, no device and no list of what one person did. The full list of things that can be counted is `NAMES` in the server's `count.mjs`, and anything else is thrown away.

To know if people come back, a browser has to remember that it was here before. It only does that if you say yes. The date of your first visit stays in your browser, and what gets sent is only the week you started and that you came back.

- Say no in Settings and nothing you do is counted.
- Browsers that send Do Not Track or Global Privacy Control aren't counted, and nobody asks them.
- Nothing is read from your device to tell you apart from other people.
- Daily numbers are kept for 25 months, then deleted.

## Links you send

Each link has a random number in it. The server keeps what the link was for and how many times it was opened, started and finished. It doesn't know who sent it or who opened it. Anybody holding the link can ask how it did, which is how Pim can tell you. Links are deleted after 13 months.

## An account

You don't need one. It's for playing the same game on two devices, and for a page you can show.

- It uses your email address to send you a code. The address isn't stored. What's stored is a scrambled form of it, made with a key only the server has, so the same address finds the same account.
- Nobody will write to you. There's no list to join, and signing up doesn't add you to one.
- The save has your progress and the name you typed.
- Your page is private until you put it up, and shows only what you ticked.
- Download everything, and delete everything, are buttons in the same window. Deleting also takes your checked certificates.

## Checked certificates

The jobs are played again on the server from the choices you made, and the paper is drawn and marked there. The certificate has a page with the name you typed on it, and anybody with the link can open it. You can change the name or take the page down.

## Keeping people from guessing

The server counts how often one place asks for a code or a paper in a day. The address is scrambled with that day's date and deleted the next day.
