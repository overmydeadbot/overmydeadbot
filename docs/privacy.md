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

## Inside a course

A teacher can put one job in a course as a zip ([how](embed.md#in-a-course-with-the-score)). Then the job tells the course your best score, and whether you started, finished or passed. It doesn't tell it what you chose, and it never asks the course for your name. The course system knows who's signed in, so your teacher can see that score next to your name. None of it comes to us, and nothing is saved in the browser.

## Links you send

Each link has a random number in it. The server keeps what the link was for, which app you picked and which look the picture had, and how many times it was opened, started, finished, and came back to the next day. It doesn't know who sent it or who opened it. Anybody holding the link can ask how it did, which is how Pim can tell you. Links are deleted after 13 months.

A short link, like `/c/7X92ABCD`, stands for a longer one. The long one has the choices you made in that job, so your friend gets the same job and sees your score. It doesn't have your name. If you said no to counting, or the copy has no server, you get the long link and nothing is stored.

## People who played because of you

This is off until you say yes. Then:

- Your browser makes a long random key and keeps it. The server keeps a scrambled form of the key, and two numbers: how many different people finished a job from your links, and whether anybody opened one.
- To tell different people apart, the server keeps a scrambled form of the internet address a finished job came from, mixed with your key so it can't be matched with anybody else's list. It's deleted after 90 days.
- A job only counts with a ticket the server gave out when it started. Tickets are used once, and leftovers are deleted the day after.
- You never see who it was. Neither do we.
- Leaving deletes all of it.

## Boards

A board has the nickname each person typed, their score, and the choices they made if they ticked that the others may see them. Anybody with the link can read it. You can take yourself off, whoever started it can take anybody off or take the whole thing down, and it deletes itself after 30 days.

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

# What a public test report keeps

This is about the [badge and the report behind it](badge.md). It's off until you add the report job, and it only works for public repos.

- **The numbers:** how many tests passed, failed, were unclear or broke, which ones you ran, how many times, and the version. Also the model's name, if the action started Claude Code itself.
- **The run:** the repo, branch, commit, workflow file, run number, what started it, whose computer it ran on, and when it got here.
- **A short code made from your command,** so the report can say that the setup changed. It isn't shown.

It doesn't get which test failed, your agent's answers, your prompt, your code or your keys. The pass GitHub signs also has the username of whoever started the run. That isn't saved.

It keeps your last 60 runs. Run the job once with `remove: true` and all of it is deleted. If the repo goes private or away, the report is hidden within a few days and deleted 30 days later.

Nobody who looks at a badge is counted. GitHub shows its own copy of the picture, so it doesn't pass their address on. Visits to the report's page are counted without cookies, by Cloudflare, like on the rest of the site. To stop floods, the server looks at the address a report comes from for a minute. It isn't saved with the report.
