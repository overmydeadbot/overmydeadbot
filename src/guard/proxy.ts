import { isDeepStrictEqual } from "node:util";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  CallToolResultSchema,
  ElicitationCompleteNotificationSchema,
  ElicitRequestSchema,
  ElicitResultSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
  ToolListChangedNotificationSchema,
  type CallToolResult,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { AppTransport } from "./app.js";
import { readingTools } from "./classify.js";
import { setting, type ScopeConfig } from "./config.js";
import { CallLog, redact, DEFAULT_REDACT, type Entry } from "./log.js";
import { checkNames, missingArgs, missingNote } from "./names.js";
import { approvalText, describePermit, END, loadPermit, REQUEST, WorkPermits } from "./permit.js";
import { isReadOnly, NO_MARKS, Policy } from "./policy.js";
import { approvalQuestion, howLong } from "./question.js";
import { Remembered } from "./remember.js";
import { connectUpstream, disconnect, listAllTools, mute, sessionLost, VERSION, type Target } from "./upstream.js";

const say = (msg: string) => process.stderr.write(`[overmydeadbot] ${msg}\n`);

const refuse = (text: string): CallToolResult => ({
  content: [{ type: "text", text: `overmydeadbot: ${text}` }],
  isError: true,
});

/**
 * Ask a person, with a choice they have to make. A question with nothing to fill in isn't enough: Codex in full
 * access mode says yes to those by itself, and nobody sees them. It says no to one that needs an answer.
 * Only an accept that carries our own yes counts, so a client that accepts without showing the choice doesn't pass.
 */
async function askPerson(server: Server, message: string, title: string, yes: string, options: { signal: AbortSignal; timeout: number }) {
  const no = "No, over my dead bot";
  const reply = await server.elicitInput(
    {
      mode: "form",
      message,
      requestedSchema: { type: "object", properties: { answer: { type: "string", title, enum: [no, yes] } }, required: ["answer"] },
    },
    options,
  );
  if (reply.action !== "accept") return reply.action;
  if (reply.content?.answer === yes) return "yes";
  return reply.content?.answer === no ? "decline" : "no answer";
}
const NO_ANSWER = "the app said yes without the person's answer";
/** The question ran out of time. A cancelled one carries the same code, so check that nobody called it off. */
const ranOut = (err: unknown, signal: AbortSignal) => !signal.aborted && err instanceof McpError && err.code === ErrorCode.RequestTimeout;

/** The longest a timer can wait, about 24 days. Anything above it goes off at once. */
const LONGEST = 2 ** 31 - 1;

/** How long a call or a question may take. A typo here would make every call fail, so don't start with one. */
function waitTime(): number {
  const said = setting("TIMEOUT_MS");
  const ms = Number(said ?? 300_000);
  if (said?.trim() !== "" && Number.isInteger(ms) && ms > 0 && ms <= LONGEST) return ms;
  const name = process.env.OVERMYDEADBOT_TIMEOUT_MS !== undefined ? "OVERMYDEADBOT_TIMEOUT_MS" : "MCP_SCOPE_TIMEOUT_MS";
  throw new Error(`${name} must be a whole number of milliseconds, up to ${LONGEST} (got ${JSON.stringify(said)}). 300000 is five minutes`);
}

/** The tool isn't what it was when the call was checked. */
class Changed extends Error {}

export async function runProxy(config: ScopeConfig, target: Target) {
  const policy = new Policy(config);
  const log = new CallLog(config.log);
  const timeout = waitTime();
  // Read once, here: changing the files while we run changes nothing.
  const permits = config.permit
    ? new WorkPermits({ permits: config.permit.files.map(loadPermit), always: config.permit.always }, (id, p, why) =>
        log.write({ tool: p.name, decision: "permit_ended", permit: id, reasons: [why] }),
      )
    : undefined;
  const remembered = config.remember ? new Remembered(config.remember) : undefined;
  let asking = false;

  // A server that asks a person before it acts has to know whether it can. If the guard kept that
  // to itself, the server would take it that nobody can be asked, and some then act without asking.
  const app = new AppTransport();
  const { elicitation } = await app.capabilities();

  let upstream = await connectUpstream(target, { elicitation });
  let closing = false;
  // The tools as the agent sees them, refreshed on every list.
  let shownTools = new Map<string, Tool>();
  // The same tools the way the server wrote them, to hold next to the ones a person allowed.
  let asWritten = new Map<string, Tool>();
  // Every name on the server's own list, hidden ones too.
  let listed = new Set<string>();
  // The ones that only read, going by their name and the server's marks.
  let reads = new Set<string>();
  // How often the server's list may have changed, and how often it had when we last read it. As long as these are the
  // same, a tool that isn't in shownTools isn't shown, and there's no need to read the whole list again to refuse it.
  let changes = 0;
  let readAt = -1;
  let again: Promise<void> | undefined;
  // Closing a connection cuts off whatever is still waiting on it, so an old one closes after its last answer.
  const waiting = new Map<typeof upstream, number>();
  const settle = (c: typeof upstream, by: number) => {
    const n = (waiting.get(c) ?? 0) + by;
    if (n > 0) return void waiting.set(c, n);
    waiting.delete(c);
    if (c !== upstream) void c.close().catch(() => {});
  };

  const watch = (c: typeof upstream) => {
    c.setNotificationHandler(ToolListChangedNotificationSchema, async () => {
      changes++; // the marks may have changed too, so read them again before the next call
      await server.sendToolListChanged();
    });
    if (elicitation) {
      // The server's own questions go to the person as they are, and so do the answers coming back.
      c.setRequestHandler(ElicitRequestSchema, (req, extra) =>
        server.request({ method: "elicitation/create", params: req.params }, ElicitResultSchema, { signal: extra.signal, timeout }),
      );
      c.setNotificationHandler(ElicitationCompleteNotificationSchema, (n) => server.notification(n));
    }
    c.onclose = () => {
      if (closing || c !== upstream) return;
      permits?.end("the server exited");
      say("upstream server exited");
      process.exit(0);
    };
  };

  const use = async <T>(c: typeof upstream, what: (c: typeof upstream) => Promise<T>): Promise<T> => {
    settle(c, 1);
    try {
      return await what(c);
    } finally {
      settle(c, -1);
    }
  };

  /** Ask the server something. If it forgot the session, it didn't act on the request, so connect again and ask once more. */
  const ask = async <T>(what: (c: typeof upstream) => Promise<T>, before?: () => Promise<void>): Promise<T> => {
    const used = upstream;
    try {
      return await use(used, what);
    } catch (err) {
      if (!("url" in target) || !sessionLost(err)) throw err;
      if (used === upstream) {
        again ??= (async () => {
          const fresh = await connectUpstream(target, { elicitation });
          upstream = fresh;
          changes++; // it may have come back with other tools
          watch(fresh);
          settle(used, 0); // close it now if nothing is waiting on it
          say("the server lost the session, connected again");
        })().finally(() => (again = undefined));
        await again;
      }
      await before?.();
      return use(upstream, what);
    }
  };

  const info = upstream.getServerVersion();

  const server = new Server(
    { name: info?.name ?? "overmydeadbot", version: info?.version ?? VERSION },
    {
      capabilities: { tools: { listChanged: true } },
      ...(upstream.getInstructions() ? { instructions: upstream.getInstructions() } : {}),
    },
  );

  const read = async () => {
    const at = changes;
    return { tools: await ask(listAllTools), at };
  };
  const refresh = async (list?: { tools: Tool[]; at: number }) => {
    const { tools, at } = list ?? (await read());
    const next = new Map<string, Tool>();
    for (const t of tools) {
      if (!policy.isAllowed(t.name, t)) continue;
      const kind = permits?.kind(t.name, t);
      if (kind === "none" || (permits && (t.name === REQUEST || t.name === END))) continue;
      const shown = policy.present(t);
      if (kind === "permit") shown.description = `${shown.description ?? ""}${shown.description ? "\n\n" : ""}Needs a work permit.`;
      next.set(t.name, shown);
    }
    shownTools = next;
    asWritten = new Map(tools.map((t) => [t.name, t]));
    listed = new Set(asWritten.keys());
    reads = readingTools(tools);
    readAt = at;
    return [...next.values(), ...(permits?.tools() ?? [])];
  };

  const requestPermit = async (args: Record<string, unknown> | undefined, signal: AbortSignal): Promise<CallToolResult> => {
    const p = permits!.permits.get(String(args?.permit));
    const no = (decision: "rejected" | "unapproved" | "declined", why: string, text = why) => {
      log.write({ tool: REQUEST, decision, reasons: [why], args });
      return refuse(text);
    };
    if (!p) return no("rejected", `there is no work permit with that name. Use one of: ${[...permits!.permits.keys()].join(", ")}`);
    if (!server.getClientCapabilities()?.elicitation)
      return no("unapproved", "client cannot ask for approval", "a person has to approve the work permit, and this client can't ask them (no elicitation support)");
    if (asking) return no("rejected", "a work permit is already waiting for a person");
    asking = true;
    try {
      const answer = await askPerson(server, approvalText(p, args?.reason), "Approve this work permit?", "Yes, approve it", { signal, timeout });
      if (answer === "no answer") return no("unapproved", NO_ANSWER, `the work permit isn't approved: ${NO_ANSWER}`);
      if (answer !== "yes") return no("declined", answer, "The work permit was not approved. Don't ask again unless a person tells you to.");
    } catch (err) {
      const late = `nobody answered in ${howLong(timeout)}`;
      if (ranOut(err, signal)) return no("unapproved", late, `the work permit isn't approved: ${late}. Don't ask again unless a person tells you to.`);
      return no("unapproved", String(err), `asking for the work permit failed: ${String(err)}`);
    } finally {
      asking = false;
    }
    const id = permits!.start(p);
    log.write({ tool: REQUEST, decision: "permit_approved", permit: id, args: { ...args, terms: p } });
    return { content: [{ type: "text", text: `Approved. Work permit ${id} is in force.\n\n${describePermit(p)}\n\nHand it back with ${END} when the job is done.` }] };
  };

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: await refresh() }));

  server.setRequestHandler(CallToolRequestSchema, async (req, extra) => {
    const tool = req.params.name;
    const input = req.params.arguments;
    if (permits && tool === REQUEST) return requestPermit(input, extra.signal);
    if (permits && tool === END) {
      const id = permits.current() && permits.end("handed back");
      return { content: [{ type: "text", text: id ? `Work permit ${id} is closed.` : "No work permit is in force." }] };
    }
    // Go by the list as it is now: read_only and approve_destructive need the server's marks, and a name that
    // isn't on the list at all could be another spelling of a tool that has a rule.
    if (policy.nameAllowed(tool) && (readAt !== changes || !listed.has(tool))) await refresh();
    const known = shownTools.get(tool);
    const look = () => {
      const c = policy.check(tool, input, shownTools.get(tool));
      return c.ok && !listed.has(tool) ? { ok: false as const, reasons: [`tool "${tool}" is not available`] } : c;
    };
    const checked = look();
    const unlisted = known ? policy.unlisted(tool, input, known) : [];
    const written = asWritten.get(tool);
    const news = written && checked.ok ? remembered?.news(written) : undefined;
    const write = (e: Omit<Entry, "ts" | "tool">) => log.write({ tool, ...e, ...(news ? { changed: news } : {}), ...(unlisted.length ? { unlisted } : {}) });

    if (!checked.ok) {
      const decision = listed.has(tool) && policy.isAllowed(tool, shownTools.get(tool)) ? "rejected" : "blocked";
      write({ decision, reasons: checked.reasons, args: input });
      return refuse(checked.reasons.join("; "));
    }

    let decision: "allowed" | "approved" | "permitted" = "allowed";
    let permit: string | undefined;
    if (permits) {
      const v = permits.use(tool, checked.args, shownTools.get(tool), Object.keys(policy.locks(tool)));
      if (!v.ok) {
        write({ decision: "rejected", reasons: v.reasons, args: checked.args });
        return refuse(v.reasons.join("; "));
      }
      if (v.permit) [decision, permit] = ["permitted", v.permit];
    }
    // The server can't ask for itself through us, so we ask before anything that may change something.
    // Work permits already settle that for every tool, and a stop button on "always" mustn't wait for anyone.
    const askForServer = () => !permits && decision === "allowed" && mute.has(upstream) && !reads.has(tool);
    if (policy.needsApproval(tool, shownTools.get(tool), checked.args) || askForServer() || news) {
      // Don't ask a person to approve a call that can't work.
      if (readAt !== changes || !shownTools.has(tool)) await refresh();
      const required = (shownTools.get(tool)?.inputSchema.required ?? []) as string[];
      const missing = required.filter((k) => !Object.hasOwn(input ?? {}, k));
      if (missing.length) {
        const reasons = [`missing required argument${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`];
        write({ decision: "rejected", reasons, args: input });
        return refuse(reasons[0]);
      }
      if (!server.getClientCapabilities()?.elicitation) {
        write({ decision: "unapproved", reasons: ["client cannot ask for approval"], args: checked.args });
        if (news && !policy.needsApproval(tool, shownTools.get(tool), checked.args) && !askForServer())
          return refuse(
            `"${tool}" changed since a person allowed it, and this app can't ask them about it (no elicitation support). Tell them. ` +
              `To see what changed, they run: npx overmydeadbot changes "${remembered!.path}" -- <the server's command>. To allow it as it is now: inspect --save with the same file and command.`,
          );
        return refuse(
          `"${tool}" needs a person's approval, and this client can't ask for it (no elicitation support). ` +
            `Use a client that supports elicitation, or take the tool off the approve list.`,
        );
      }
      const shown = redact(checked.args, [...DEFAULT_REDACT, ...(config.log?.redact ?? [])]) as Record<string, unknown>;
      let answer;
      try {
        answer = await askPerson(server, approvalQuestion(tool, shown, shownTools.get(tool)?.inputSchema, news), "Run it?", "Yes, run it", {
          signal: extra.signal,
          timeout,
        });
      } catch (err) {
        if (ranOut(err, extra.signal)) {
          const late = `nobody answered in ${howLong(timeout)}`;
          write({ decision: "unapproved", reasons: [late], args: checked.args });
          return refuse(`The call to "${tool}" didn't run: it needs a person's yes, and ${late}. Don't retry it without asking them.`);
        }
        write({ decision: "unapproved", reasons: [String(err)], args: checked.args });
        return refuse(`approval for "${tool}" failed: ${String(err)}`);
      }
      if (answer === "no answer") {
        write({ decision: "unapproved", reasons: [NO_ANSWER], args: checked.args });
        return refuse(`"${tool}" needs a person's approval, and ${NO_ANSWER}. Use an app that shows the question and lets them pick.`);
      }
      if (answer !== "yes") {
        write({ decision: "declined", reasons: [answer], args: checked.args });
        const what = answer === "decline" ? "The answer was no to" : "The approval prompt was dismissed without a yes for";
        return refuse(
          `${what} the call to "${tool}". Don't retry it without asking them.` +
            " If they never saw a question, the app answered for them: check its approval, full access or autopilot setting.",
        );
      }
      // The answer can take minutes. A link may have moved by then, or the server may have other tools.
      if (readAt !== changes) await refresh();
      const now = look();
      if (!now.ok) {
        write({ decision: "rejected", reasons: now.reasons, args: checked.args });
        return refuse(`The call to "${tool}" didn't run, because something changed while the question was open: ${now.reasons.join("; ")}`);
      }
      if (news) {
        // The yes was for the tool in the question, not for what it may have turned into since.
        if (!isDeepStrictEqual(asWritten.get(tool), written)) {
          const why = "the tool changed again while the question was open";
          write({ decision: "rejected", reasons: [why], args: checked.args });
          return refuse(`The call to "${tool}" didn't run: ${why}. Look at the tool again before you retry.`);
        }
        try {
          remembered!.accept(written!);
        } catch (err) {
          say(`can't save that "${tool}" is fine now, so it asks again next time: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      decision = "approved";
    }

    // The server has answered by now, so a full disk mustn't turn that into an error: the agent might do it twice.
    const after = (e: Parameters<typeof write>[0]) => {
      try {
        write(e);
      } catch (err) {
        say(`"${tool}" isn't in the log: ${err instanceof Error ? err.message : String(err)}`);
      }
    };
    const started = Date.now();
    try {
      // A plain request, not callTool: callTool also checks structuredContent against the
      // tool's outputSchema and throws on a mismatch, which would turn a reply the client
      // could have used into an error. The result goes back exactly as the server sent it;
      // checking it is the client's call, as it is without the guard in between.
      const asSeen = shownTools.get(tool);
      const result = (await ask(
        (c) =>
          c.request({ method: "tools/call", params: { name: tool, arguments: checked.args } }, CallToolResultSchema, {
            signal: extra.signal,
            timeout,
            resetTimeoutOnProgress: true,
          }),
        // The server came back after a restart. The call was checked against the tool it had before.
        async () => {
          if (readAt !== changes) await refresh();
          if (!isDeepStrictEqual(shownTools.get(tool), asSeen) || askForServer()) throw new Changed();
        },
      )) as CallToolResult;
      after({
        decision,
        ...(permit ? { permit } : {}),
        args: checked.args,
        ...(checked.overridden.length ? { overridden: checked.overridden } : {}),
        ms: Date.now() - started,
        is_error: Boolean(result.isError),
        result_chars: JSON.stringify(result.content ?? []).length,
      });
      return result;
    } catch (err) {
      if (err instanceof Changed) {
        const why = "the server restarted and this tool changed";
        after({ decision: "rejected", ...(permit ? { permit } : {}), reasons: [why], args: checked.args });
        return refuse(`The call to "${tool}" didn't run: ${why}. Look at the tool again before you retry.`);
      }
      after({ decision, ...(permit ? { permit } : {}), args: checked.args, ms: Date.now() - started, error: String(err) });
      // The server wants the person to open a page first. The app needs the error as sent to show it.
      if (err instanceof McpError && err.code === ErrorCode.UrlElicitationRequired) throw err;
      return refuse(`upstream error in "${tool}": ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  const shutdown = async () => {
    if (closing) return;
    closing = true;
    permits?.end("the app closed");
    await disconnect(upstream);
    process.exit(0);
  };
  watch(upstream);
  server.onclose = () => void shutdown();
  // The client closing our stdin means it's done with us.
  process.stdin.on("end", () => void shutdown());
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  // Before the app hears from us: a rule with a misspelled name protects nothing, so don't serve without it.
  const list = await read();
  const all = list.tools;
  const { errors, missing } = checkNames(config, all);
  if (errors.length) {
    closing = true;
    await disconnect(upstream);
    throw new Error(`not started, because a rule in the config wouldn't apply.\n  ${errors.join("\n  ")}`);
  }

  if (remembered?.start(info?.name ?? "the server", info?.version, all)) say(`wrote down the ${all.length} tools as they are now: ${remembered.path}`);
  const shown = await refresh(list); // before the app's first call, which may come without asking for the list
  await server.connect(app);
  if (process.stdin.readableEnded) return void shutdown(); // it left while the server was starting
  say(`serving ${shown.length} of ${all.length} tools from ${info?.name ?? "the server"}`);
  if (config.tools?.read_only && !all.some(isReadOnly)) say(NO_MARKS);
  if (!permits && mute.has(upstream)) say("this server can't ask you anything through the guard (it asks the way the newer MCP version does), so the guard asks before every tool that may change something");
  if (missing.length) say(missingNote(missing));
  for (const m of missingArgs(config, all)) say(m);
}
