// A small stand-in for the part of a school's system that a SCORM 1.2 job talks to. It's as strict as the standard:
// nothing works before LMSInitialize or after LMSFinish, and a wrong name or a wrong kind of value is refused and written down.
// It's one function with nothing around it, so a page in a browser can have it too. `had` is what the course knew already.
export function scormHost(had = {}) {
  const number = (v) => /^-?\d{1,3}(\.\d+)?$/.test(v) && Number(v) >= 0 && Number(v) <= 100, word = (...some) => (v) => some.includes(v);
  const TAKES = { "cmi.core.score.raw": number, "cmi.core.score.min": number, "cmi.core.score.max": number, "cmi.core.lesson_status": word("passed", "completed", "failed", "incomplete", "browsed"), "cmi.core.exit": word("", "suspend", "logout", "time-out"), "cmi.core.session_time": (v) => /^\d{2,4}:\d\d:\d\d(\.\d{1,2})?$/.test(v), "cmi.suspend_data": (v) => v.length <= 4096 };
  const READS = ["cmi.core.student_id", "cmi.core.student_name", "cmi.core.credit", "cmi.core.entry", "cmi.core.total_time", "cmi.core.lesson_mode"];
  const now = { "cmi.core.lesson_status": "not attempted", "cmi.core.score.raw": "", "cmi.core.student_id": "s-1", "cmi.core.student_name": "Student, Made Up", ...had };
  const host = { calls: [], refused: [], now, saved: { ...now }, state: "new" };
  let err = 0;
  const no = (code, call) => { err = code; host.refused.push(`${code} ${call}`); return false; };
  const say = (name, args, does) => { host.calls.push([name, ...args]); err = 0; if (args.some((a) => typeof a !== "string")) return no(201, name) || "false"; return does(...args); };
  const running = (call) => host.state === "running" || no(301, call);
  host.API = {
    LMSInitialize: (...a) => say("LMSInitialize", a, (x) => (x !== "" ? no(201, "LMSInitialize") || "false" : host.state !== "new" ? no(101, "LMSInitialize") || "false" : ((host.state = "running"), "true"))),
    LMSFinish: (...a) => say("LMSFinish", a, (x) => (x !== "" || !running("LMSFinish") ? "false" : (Object.assign(host.saved, now), (host.state = "finished"), "true"))),
    LMSCommit: (...a) => say("LMSCommit", a, (x) => (x !== "" || !running("LMSCommit") ? "false" : (Object.assign(host.saved, now), "true"))),
    LMSGetValue: (...a) => say("LMSGetValue", a, (k) => (!running(`get ${k}`) ? "" : k in TAKES || READS.includes(k) ? (now[k] ?? "") : no(401, `get ${k}`) || "")),
    LMSSetValue: (...a) => say("LMSSetValue", a, (k, v) => (!running(`set ${k}`) ? "false" : READS.includes(k) ? no(403, k) || "false" : !(k in TAKES) ? no(401, k) || "false" : !TAKES[k](v) ? no(405, `${k}=${v}`) || "false" : ((now[k] = v), "true"))),
    LMSGetLastError: () => String(err), LMSGetErrorString: (c) => `Error ${c}`, LMSGetDiagnostic: (c) => `Error ${c}`,
  };
  return host;
}
