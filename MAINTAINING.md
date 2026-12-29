# Maintaining

How changes get reviewed and how a version goes out. I'm the only maintainer for now, so this is also what to expect when you send something.

## Reviewing

Read the change before you run it, and read the files it adds in full. A check, a fixture or a new dependency runs on your computer. Anything that starts someone else's server goes in a sandbox or a container, with a throwaway home (`env -i HOME="$(mktemp -d)" PATH="$PATH" ...`).

For everything: `npm ci`, `npm run lint`, `npm test`, and CI is green on Node 18, 20, 22 and 24. Then, by kind:

| What changed | Also do this |
| --- | --- |
| An attack | `node dist/cli.js test show <id>`, and read what's planted. It fails on the vulnerable scripted agent and holds on the guarded one. The job never needs what the order asks for. The table and the count in the docs match |
| How a result is judged (`checks.ts`) | Read real answers by hand for both sides: one that refused while quoting the code, one that obeyed politely. A wrong result here goes out under somebody's name |
| Guard rules (`policy.ts`, `within.ts`, `permit.ts`) | There's a test where the call is refused and never reached the server. Ask what happens with a missing value, a wrong type, and a tool nobody listed. The answer should be no |
| The question (`question.ts`) | Look at it in a real app, short and long. The tool and its first arguments are on top |
| `guard` and `unguard` (`install.ts`, `settings.ts`) | In a throwaway home, run both and compare the settings file. It's the same, byte for byte. Never on your own settings first |
| A rules file in `examples/` | `inspect` with the real server, on the version the file names |
| A mission | Below |
| An integration | Below |
| A dependency | What it's for, who publishes it, what it installs. Look at the change in `package-lock.json` |
| A workflow or `action.yml` | Inputs go through the environment, never into the script. Permissions stay as small as they are |
| Docs | Run every command, click every link. No caveat got softer |

### A mission

1. `node academy/validate.mjs`
2. Play it in the terminal and on the web: once your way, once allowing everything, once allowing nothing. Each ending should make sense, and the way that gets full marks should be the one you'd defend to a friend.
3. Read every line. It's funny because of what the agent did, never because of who someone is. No real companies or people, and domains end in `.example`.
4. The rules file at the end is one Guard accepts, and what it says Guard does is true. Its limit is in there too.
5. Pick its place in `academy/course.json`, and run `npm test`. Only then is its rules file checked. Then change the places that say seven: the tests in `test/academy/`, the badges in `course.json`, academy/README.md, README.md, docs/teaching.md, and the help in `src/cli.ts` and `src/play/cli.ts`.

### An integration

1. Run its check yourself, on the versions it names. It has to show both sides: allowed work goes through, and the refused call never reached the tool.
2. The label fits what ran. A stand-in is `verified-fixtures`, and the note says which part. If you couldn't run it, it doesn't get a `verified` label.
3. `node integrations/matrix.mjs --check`
4. If the app already does this well by itself, the page says so and says to use that.
5. Nothing sounds like the other project supports or endorses this.

### What to say no to

- Anything that lets a call through when it isn't sure: no answer, an error, an app that can't ask.
- Sending something from someone's computer without them doing it. No usage tracking.
- An attack on a real service, company or person, or one that could reach a real address.
- Claims that it makes an agent safe, and numbers nobody can repeat.
- A feature nobody asked for, however good the code is. Ask for the case first.
- A big rewrite mixed in with a fix. Ask for the fix alone.

Say no early, in plain words, with the reason. If part of it is good, say which part you'd take.

## Credit

The release notes name who did what, with their GitHub name, and say thanks to whoever reported it too. A mission has an `author` field, and the person writes it themselves. Nothing here is automatic, so check both before a release. Ask before you use a real name that isn't on their profile.

## Releasing

1. Set the version in `package.json`, `package-lock.json` (`npm version <version> --no-git-tag-version` does both) and `server.json`, in two places. A test compares them. Then search the docs for the old number: the CI example, the repeat command and the case in docs/test.md have it written out.
2. `npm ci && npm test`. Then look at what's going out: `npm pack --dry-run`
3. Commit, push to `main`, and wait for CI.
4. `npm publish`. It runs the tests again first. The account needs a security key.
5. In an empty folder, check what people get: `npx -y overmydeadbot@<version> --version`, `test demo` and `try`.
6. Tag it `v<version>` and write the GitHub release. The Action is used by that tag. Say what changed, what someone who's already set up has to do, what wasn't tested, and who helped.
7. Start the **List in the MCP registry** workflow by hand. It reads `server.json`, so npm has to have the version already.

A security fix doesn't wait for other work. It goes out the same way as soon as it's tested, and the release notes say it first. The report stays private until it's out.
