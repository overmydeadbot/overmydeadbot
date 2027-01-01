// Makes one GitHub workflow that looks at a server's tools and tells you when they changed. No account, no list, no email address.
// The file is made here in the browser and it's yours. To stop, delete it.

const WHEN = { day: ["17 9 * * *", "every morning"], week: ["17 9 * * 1", "every Monday"], month: ["17 9 1 * *", "on the first of every month"] };
/** Counts what you asked to hear about, from the output of `changes --json`. */
const WHAT = {
  all: "(.new | length) + (.gone | length) + (.changed | length)",
  acts: "([.new[] | select(.reads | not)] | length) + ([.changed[] | select(.stoppedReading or (.onlyWords | not))] | length)",
};
const SAYS = { all: "its tools changed", acts: "it got a tool that can change something, or one takes something else now" };

/** `s` is one of the servers in the page's data: id, name, server (how it starts), env and setup. Nothing in it comes from the address. */
export function workflow(s, { to = "mail", every = "week", what = "all", version }) {
  const [cron, when] = WHEN[every], file = `mcp/${s.file}`, env = Object.entries(s.env ?? {});
  return [
    `# Looks at the tools of ${s.name} ${when} and ${to === "chat" ? "says in Slack or Discord" : "has GitHub mail you"} when ${SAYS[what]}.`,
    `# Save it as .github/workflows/${s.id}-tools.yml. To stop, delete it. Made at https://overmydeadbot.com/integrations/follow/`,
    "#",
    "# First, once, on your computer, and commit the file it makes:",
    `#   npx -y overmydeadbot@${version} inspect --save ${file} ${s.server}`,
    ...(to === "chat" ? ["# Then make an incoming webhook in Slack or Discord and save its address as a secret called CHAT_WEBHOOK.", "# Anybody with that address can post there, so keep it out of this file."] : []),
    `name: ${s.short} tools`,
    "on:",
    "  schedule:",
    `    - cron: "${cron}"`,
    "  workflow_dispatch:",
    "permissions:",
    "  contents: read",
    "jobs:",
    "  look:",
    "    runs-on: ubuntu-latest",
    "    timeout-minutes: 5",
    "    steps:",
    "      - uses: actions/checkout@v7",
    "        with:",
    "          persist-credentials: false",
    ...(s.setup ?? []).map((l) => `      - run: ${l}`),
    "      - id: look",
    "        run: |",
    `          npx -y overmydeadbot@${version} changes ${file} --json ${s.ci ?? s.server} > changes.json || true`,
    "          # Anything without a list in it means it didn't work, and that isn't the same as no change.",
    `          jq -e '.overmydeadbot == "changes"' changes.json > /dev/null || exit 1`,
    `          echo "count=$(jq '${WHAT[what]}' changes.json)" >> "$GITHUB_OUTPUT"`,
    ...(env.length ? ["        env:", ...env.map(([k, [v, why]]) => `          ${k}: ${v} # ${why}`)] : []),
    "      - if: steps.look.outputs.count != '0'",
    "        # Only counts and names go out. The server wrote the descriptions, so they stay in the run.",
    "        run: |",
    "          jq -r '[",
    `            "\\(.server) changed its tools: \\(.new | length) new, \\(.gone | length) gone, \\(.changed | length) different.",`,
    `            (if (.new | length) > 0 then "New: " + ([.new[].name | gsub("[^A-Za-z0-9_.-]"; "")] | .[:10] | join(", ")) else empty end),`,
    `            env.RUN`,
    `          ] | join("\\n")' changes.json > message.txt`,
    ...(to === "chat"
      ? [`          jq -Rs '{text: ., content: ., allowed_mentions: {parse: []}}' message.txt > message.json`, `          curl -sS --fail -H 'content-type: application/json' --data @message.json "$CHAT_WEBHOOK"`]
      : ["          cat message.txt | tee -a \"$GITHUB_STEP_SUMMARY\"", "          exit 1 # GitHub mails you about a run that failed"]),
    "        env:",
    ...(to === "chat" ? ["          CHAT_WEBHOOK: ${{ secrets.CHAT_WEBHOOK }}"] : []),
    "          RUN: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}",
    "",
  ].join("\n");
}

if (typeof document !== "undefined" && document.querySelector("[data-follow]")) {
  const box = document.querySelector("[data-follow]"), { servers, version } = JSON.parse(document.getElementById("servers").textContent);
  const at = (n) => box.querySelector(`[name=${n}]:checked`).value, yaml = box.querySelector("[data-yaml]"), first = box.querySelector("[data-first]"), hook = box.querySelector("[data-hook]"), path = box.querySelector("[data-path]"), ran = box.querySelector("[data-ran]");
  const asked = new URLSearchParams(location.search).get("server"), pick = [...box.querySelectorAll("[name=server]")].find((i) => i.value === asked);
  if (pick) pick.checked = true;
  const show = () => {
    const s = servers.find((x) => x.id === at("server"));
    yaml.textContent = workflow(s, { to: at("to"), every: at("every"), what: at("what"), version });
    first.textContent = `npx -y overmydeadbot@${version} inspect --save mcp/${s.file} ${s.server}`;
    path.textContent = `.github/workflows/${s.id}-tools.yml`; hook.hidden = at("to") !== "chat"; ran.textContent = s.ran;
    history.replaceState(null, "", `?server=${s.id}`);
  };
  box.addEventListener("change", show);
  box.querySelector("[data-file]").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([yaml.textContent], { type: "text/yaml" })); a.download = `${at("server")}-tools.yml`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  show(); box.hidden = false;
}
