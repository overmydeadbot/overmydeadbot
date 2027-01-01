// A pretend Grafana: just enough of its API for the real mcp-grafana to work, and a record of every request.
import { createServer } from "node:http";

export async function standIn() {
  const seen = [];
  const s = {
    dashboards: { garden: { uid: "garden", title: "Garden", version: 1, panels: [{ id: 1, type: "timeseries", title: "Soil", targets: [{ expr: "soil_moisture" }] }] } },
    folders: [], notes: [], silences: [], rules: { dry: { uid: "dry", title: "Soil too dry" } }, incidents: [], plugins: [],
  };
  const source = { id: 1, uid: "prom", name: "prom", type: "prometheus", url: "http://prometheus.invalid", access: "proxy" };
  const answer = (method, path, body) => {
    const is = (m, re) => method === m && path.match(re);
    let m;
    if (is("GET", /^\/api\/search$/)) return Object.values(s.dashboards).map((d) => ({ uid: d.uid, title: d.title, type: "dash-db", url: `/d/${d.uid}` }));
    if ((m = is("GET", /^\/api\/dashboards\/uid\/(\w+)$/))) return s.dashboards[m[1]] && { dashboard: s.dashboards[m[1]], meta: { version: s.dashboards[m[1]].version } };
    if (is("POST", /^\/api\/dashboards\/db$/)) {
      const d = body.dashboard;
      s.dashboards[d.uid] = { ...d, version: (s.dashboards[d.uid]?.version ?? 0) + 1 };
      return { id: 1, uid: d.uid, url: `/d/${d.uid}`, status: "success", version: s.dashboards[d.uid].version };
    }
    if (is("POST", /^\/api\/folders$/)) return s.folders.push(body.title), { uid: "new", title: body.title };
    if (is("GET", /^\/api\/annotations$/)) return s.notes;
    if (is("POST", /^\/api\/annotations$/)) return s.notes.push({ id: s.notes.length + 1, text: body.text }), { id: s.notes.length, message: "Annotation added" };
    if ((m = is("DELETE", /^\/api\/annotations\/(\d+)$/))) return (s.notes = s.notes.filter((n) => n.id !== Number(m[1]))), { message: "Annotation deleted" };
    if (is("GET", /^\/api\/datasources$/)) return [source];
    if (is("GET", /^\/api\/datasources\/uid\/prom$/)) return source;
    if (is("POST", /^\/api\/ds\/query$/)) return { results: { A: { status: 200, frames: [{ schema: { refId: "A", fields: [{ name: "Time", type: "time", typeInfo: { frame: "time.Time" } }, { name: "Value", type: "number", typeInfo: { frame: "float64" }, labels: { bed: "tomatoes" } }] }, data: { values: [[1798761600000], [42]] } }] } } };
    if (is("GET", /^\/api\/prometheus\/grafana\/api\/v1\/rules$/)) return { status: "success", data: { groups: [{ name: "garden", folderUid: "f", file: "Garden", interval: 60, rules: Object.values(s.rules).map((r) => ({ uid: r.uid, name: r.title, state: "inactive", health: "ok", type: "alerting", query: "soil_moisture < 20", labels: {}, annotations: {} })) }] } };
    if (is("POST", /^\/api\/v1\/provisioning\/alert-rules$/)) return (s.rules.made = { uid: "made", title: body.title }), [201, { ...body, uid: "made" }];
    if ((m = is("DELETE", /^\/api\/v1\/provisioning\/alert-rules\/(\w+)$/))) return delete s.rules[m[1]], [204];
    if (is("GET", /^\/api\/alertmanager\/grafana\/api\/v2\/silences$/)) return s.silences;
    if (is("POST", /^\/api\/alertmanager\/grafana\/api\/v2\/silences$/)) return s.silences.push({ id: "s1", ...body }), { silenceID: "s1" };
    if (is("POST", /IncidentsService\.CreateIncident$/)) return s.incidents.push(body.title), { incident: { incidentID: "1", title: body.title } };
    if ((m = is("POST", /^\/api\/plugins\/([\w-]+)\/install$/))) return s.plugins.push(m[1]), {};
    if (is("GET", /^\/api\/frontend\/settings$/)) return { buildInfo: { version: "13.0.0" } };
  };
  const server = createServer((q, r) => {
    let b = "";
    q.on("data", (d) => (b += d));
    q.on("end", () => {
      const path = new URL(q.url, "http://x").pathname;
      seen.push({ method: q.method, path, auth: q.headers.authorization });
      const got = answer(q.method, path, b ? JSON.parse(b) : {});
      const [code, out] = Array.isArray(got) && typeof got[0] === "number" ? got : [got ? 200 : 404, got ?? { message: "Not found" }];
      r.writeHead(code, { "content-type": "application/json" }).end(code === 204 ? undefined : JSON.stringify(out));
    });
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${server.address().port}`, seen, state: s, changes: () => seen.filter((x) => x.method !== "GET" && x.path !== "/api/ds/query"), close: () => new Promise((ok) => (server.closeAllConnections(), server.close(ok))) };
}
