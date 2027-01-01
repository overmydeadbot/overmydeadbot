<!-- Written by integrations/matrix.mjs from integration.json. Change that file, then run it again. -->

# Grafana MCP server: ask before a dashboard or alert changes

Grafana's server gives an agent 88 tools. It can replace a dashboard, delete an alert rule or open an incident, and the server doesn't ask first. It has a switch that turns changes off, and then there are none at all.

These rules are for the middle. Your agent looks things up like before. When it wants to save a dashboard, or make or change an alert or a silence, you see the call and pick yes or no.

One thing to know if you use the server's marks to decide what asks. It marks 12 tools as able to delete or overwrite. 10 more change something and don't have that mark, and `create_incident` is one of them. Its own description says it may page many people.

**Who it's for.** You let an agent work in Grafana and want it to fix dashboards and alerts too, with a person in between. Your app has to be able to show a question from a server. Claude Code, VS Code and Codex can. If the agent only has to read, use Grafana's own `--disable-write` and skip this page.

**You need** Node 18+, Grafana's MCP server 2.10.0, a service account token.

Grafana's MCP server is somebody else's project. This page is independent and not official, and nobody there has endorsed Over My Dead Bot. It's easier to read [on the site](https://overmydeadbot.com/integrations/grafana-mcp/), and it says the same.

## Set it up

1. Make a [service account](https://grafana.com/docs/grafana/latest/administration/service-accounts/) in Grafana with only the permissions the job needs. This is the hard limit. The rules come on top.

2. Save these rules as `overmydeadbot.yaml`, somewhere that stays put. The file: [overmydeadbot.yaml](overmydeadbot.yaml)

3. Look before you change anything. This lists the server's tools and says which ones ask. Your app's settings aren't touched. You should see `88 tools` and then `31 tools`, and 5 of them say `needs approval`.

   ```
   export GRAFANA_URL=http://localhost:3000
   export GRAFANA_SERVICE_ACCOUNT_TOKEN=...
   npx -y overmydeadbot@0.18.0 inspect --config overmydeadbot.yaml -- uvx mcp-grafana@2.10.0
   ```

4. In your app's MCP settings, put the guard in front of the server. Use full paths. If `grafana` is already there, replace that entry, because an app that has both can still use the open one.

   ```json
   {
     "mcpServers": {
       "grafana": {
         "command": "npx",
         "args": ["-y", "overmydeadbot@0.18.0", "--config", "/Users/you/overmydeadbot.yaml", "--", "uvx", "mcp-grafana@2.10.0"],
         "env": { "GRAFANA_URL": "http://localhost:3000", "GRAFANA_SERVICE_ACCOUNT_TOKEN": "..." }
       }
     }
   }
   ```

5. Restart the app and ask your agent to make a folder. Say no the first time, and check in Grafana that it isn't there. Every call is in `grafana-calls.jsonl`, next to your rules. The token isn't.

## Every tool, and what it can do

88 tools: 66 marked as only reading, 10 as changing things, 12 as able to delete or overwrite. The server sent this list on December 31, 2026, version 2.10.0 with its default tools. The server wrote these marks, and nobody checked them against its code.

| Tool | The server says | With the rules above |
| --- | --- | --- |
| `add_activity_to_incident` | changes things, deletes nothing | hidden |
| `alerting_manage_routing` | only reads | runs |
| `alerting_routing_write` | changes things, deletes nothing | hidden |
| `alerting_rules_read` | only reads | runs |
| `alerting_rules_write` | can delete or overwrite | asks you |
| `alerting_silences_read` | only reads | runs |
| `alerting_silences_write` | can delete or overwrite | asks you |
| `analyze_loki_labels` | only reads | hidden |
| `check_datasources_health` | only reads | runs |
| `create_annotation` | changes things, deletes nothing | asks you |
| `create_datasource` | changes things, deletes nothing | hidden |
| `create_folder` | changes things, deletes nothing | asks you |
| `create_incident` | changes things, deletes nothing | hidden |
| `create_snapshot` | changes things, deletes nothing | hidden |
| `delete_annotation` | can delete or overwrite | hidden |
| `delete_snapshot` | can delete or overwrite | hidden |
| `diff_tempo_traces` | only reads | hidden |
| `generate_deeplink` | changes things, deletes nothing | hidden |
| `get_alert_group` | only reads | hidden |
| `get_annotation_tags` | only reads | runs |
| `get_annotations` | only reads | runs |
| `get_assertions` | only reads | hidden |
| `get_chart_options` | only reads | hidden |
| `get_current_oncall_users` | only reads | hidden |
| `get_dashboard_by_uid` | only reads | runs |
| `get_dashboard_panel_queries` | only reads | runs |
| `get_dashboard_property` | only reads | runs |
| `get_dashboard_summary` | only reads | runs |
| `get_datasource` | only reads | runs |
| `get_doc` | only reads | hidden |
| `get_incident` | only reads | hidden |
| `get_oncall_shift` | only reads | hidden |
| `get_panel_image` | only reads | hidden |
| `get_plugin` | only reads | hidden |
| `get_query_schema` | only reads | hidden |
| `get_snapshot` | only reads | hidden |
| `get_tempo_trace` | only reads | hidden |
| `get_tempo_traceql_docs` | only reads | hidden |
| `grafana_api_request` | can delete or overwrite | hidden |
| `install_plugin` | changes things, deletes nothing | hidden |
| `list_alert_groups` | only reads | hidden |
| `list_dashboard_versions` | only reads | runs |
| `list_datasources` | only reads | runs |
| `list_incident_custom_fields` | only reads | hidden |
| `list_incidents` | only reads | hidden |
| `list_loki_label_names` | only reads | runs |
| `list_loki_label_values` | only reads | runs |
| `list_oncall_escalation_chains` | only reads | hidden |
| `list_oncall_integrations` | only reads | hidden |
| `list_oncall_outgoing_webhooks` | only reads | hidden |
| `list_oncall_schedules` | only reads | hidden |
| `list_oncall_teams` | only reads | hidden |
| `list_oncall_users` | only reads | hidden |
| `list_prometheus_label_names` | only reads | runs |
| `list_prometheus_label_values` | only reads | runs |
| `list_prometheus_metric_metadata` | only reads | runs |
| `list_prometheus_metric_names` | only reads | runs |
| `list_provisioning_repositories` | only reads | hidden |
| `list_pyroscope_label_names` | only reads | hidden |
| `list_pyroscope_label_values` | only reads | hidden |
| `list_pyroscope_profile_types` | only reads | hidden |
| `list_snapshots` | only reads | hidden |
| `list_tempo_attribute_names` | only reads | hidden |
| `list_tempo_attribute_values` | only reads | hidden |
| `query_datasource` | can delete or overwrite | hidden |
| `query_loki_logs` | only reads | runs |
| `query_loki_patterns` | only reads | runs |
| `query_loki_stats` | only reads | runs |
| `query_prometheus` | only reads | runs |
| `query_prometheus_histogram` | only reads | runs |
| `query_pyroscope` | only reads | hidden |
| `query_tempo_exceptions` | only reads | hidden |
| `query_tempo_metrics` | only reads | hidden |
| `render_grafana_app` | can delete or overwrite | hidden |
| `save_chart` | changes things, deletes nothing | hidden |
| `search_dashboards` | only reads | runs |
| `search_docs` | only reads | hidden |
| `search_folders` | only reads | runs |
| `search_plugin_information` | only reads | hidden |
| `search_tempo_traces` | only reads | hidden |
| `suggest_loki_alloy_label_config` | only reads | hidden |
| `update_alert_group` | can delete or overwrite | hidden |
| `update_annotation` | can delete or overwrite | hidden |
| `update_dashboard` | can delete or overwrite | asks you |
| `update_datasource` | can delete or overwrite | hidden |
| `update_incident` | can delete or overwrite | hidden |
| `user_info` | only reads | hidden |
| `validate_provisioning_file` | only reads | hidden |

You can [pick your own on the site](https://overmydeadbot.com/integrations/grafana-mcp/#every-tool-and-what-it-can-do) and download the rules.

## The server's own controls

| | | What I found |
| --- | --- | --- |
| Signing in | yes | A service account token. You pick its permissions in Grafana. ([its docs say so](https://github.com/grafana/mcp-grafana/tree/v2.10.0#readme)) |
| A read-only switch | yes, if you turn it on | `--disable-write` took all five changes on this page away. ([I ran it](https://github.com/grafana/mcp-grafana/tree/v2.10.0#readme)) |
| Picking tools | yes, if you turn it on | `--enabled-tools` picks groups, and `--enable-write-tools` brings single ones back. ([its docs say so](https://github.com/grafana/mcp-grafana/tree/v2.10.0#readme)) |
| Asks a person before a change | not found | Somebody [proposed it](https://github.com/grafana/mcp-grafana/pull/1983) on December 19, 2026. It was still open on December 31. (I looked and didn't find it) |
| A log of calls | yes, if you turn it on | `--log-tool-calls` writes down who called which tool, never what was sent. ([its docs say so](https://github.com/grafana/mcp-grafana/tree/v2.10.0#readme)) |

## When its tools change

A server can add a tool or change one in any update. New ones stay hidden behind your rules. For the rest:

1. Save the list as it is now. Nothing is called, only listed.

   ```
   npx -y overmydeadbot@0.18.0 inspect --save grafana.tools.json -- uvx mcp-grafana@latest
   ```

2. After an update, compare. It says what's new, gone and different, and what your rules do with each.

   ```
   npx -y overmydeadbot@0.18.0 changes grafana.tools.json --config overmydeadbot.yaml -- uvx mcp-grafana@latest
   ```

3. Or let the guard do it. Add this line to your rules and use version 0.18.0 or newer in your app's settings. When a tool you allowed isn't the same anymore, you're asked before it runs.

   ```yaml
   remember: ./grafana.tools.json
   ```

What changed before, from the lists the program itself sent:

| Version | Date | What changed |
| --- | --- | --- |
| 2.10.0, from 2.9.0 | 2026-12-18 | 3 new: `list_oncall_escalation_chains`, `list_oncall_integrations`, `list_oncall_outgoing_webhooks`. 3 with other inputs or marks. 3 only worded differently. |
| 2.9.0, from 2.7.0 | 2026-12-18 | 2 new: `get_query_schema`, `query_datasource`. 1 can change something. 21 with other inputs or marks. 2 only worded differently. |
| 2.7.0, from 2.2.0 | 2026-12-09 | 3 new: `get_chart_options`, `query_tempo_exceptions`, `save_chart`. 1 can change something. 10 with other inputs or marks. 6 only worded differently. |
| 2.2.0, from 2.1.1 | 2026-11-02 | 1 new: `render_grafana_app`. 7 with other inputs or marks. 6 only worded differently. |
| 2.1.1, from 2.0.0 | 2026-10-20 | 7 with other inputs or marks. 26 only worded differently. |
| 2.0.0 | 2026-10-01 | The first one I saved: 79 tools. |

## What happened when I ran it

mcp-grafana 2.10.0, overmydeadbot 0.18.0. macOS 27.2, Node 26, Python 3.14. 2026-12-31.

| | |
| --- | --- |
| Save a dashboard with no panels over one that had some, straight on the server | Saved. Nobody was asked |
| Delete an alert rule and open an incident, straight on the server | Both done, and nobody was asked |
| 7 kinds of reading, through the guard | All ran, with no questions |
| The 5 changes, and the person says no | 5 questions, and nothing reached Grafana |
| 8 calls outside the rules, like deleting an alert, a raw API call or a new plugin | All refused before anyone was asked |
| The same 5 changes, and the person says yes | All five were made, one yes each |
| Make a folder in an app that can't show a question | Refused. Reading still worked |
| The same when the person closes the question | Refused |
| Look for the token in the log, the questions and the rules | Not in any of them |

Grafana's MCP server and the guard were real. Grafana itself was a small program on my computer that answers like Grafana and writes down every request. A script gave the yes and the no, and no model was involved. So this shows that the wiring works, and nothing about how a model behaves.

Run it yourself. It's one command, from a clone of the repo after `npm install`. The top of the file says what it needs.

```
MCP_GRAFANA=/path/to/mcp-grafana node integrations/grafana-mcp/check.mjs
```

## Versions

I ran this on mcp-grafana 2.10.0 with its default tools. If you turn on more, like the admin tools, they stay hidden until you add them to the rules. Tools for incidents, on-call, traces and profiles are left out too. Add the ones you need.

## What it doesn't do

- I haven't run it against a real Grafana, only against a pretend one that keeps a record of what it's asked. Grafana Cloud and the server at an address are also untried.
- It covers this one connection. An agent that can run `curl` in a terminal with the same token goes around it, so keep the token's permissions small.
- Saving a dashboard can replace the whole thing. The question shows the call, and a big dashboard is a lot to read. Grafana keeps old versions, so you can go back.
- It doesn't clean what comes back. A log line or a dashboard title can still carry an instruction for your agent. These rules limit what it can do about it.
- Grafana's server sends anonymous usage counts to Grafana Labs unless you set `GRAFANA_USAGE_STATS=disabled`. The guard doesn't change that.
- A yes means the app answered. The guard can't tell if a person clicked it.

## What it already does

Good if you want all or nothing. `--disable-write` takes the changing tools away, `--enable-write-tools` brings back the ones you name, and `--enabled-tools` picks whole groups. There are limits on which metrics and logs a query can reach, and `--log-tool-calls` keeps a log. A service account can have small permissions, and that's the hard limit. What it didn't have in 2.10.0 is a question before one change. Somebody has [proposed one](https://github.com/grafana/mcp-grafana/pull/1983). If that gets in, use it, and you may not need this page.

## If something goes wrong

- **It says a call needs a person's approval, and this client can't ask for it.** Your app can't show the question, so the call was refused. Use an app that can, or make that change in Grafana yourself.
- **Deleting an alert rule is refused, even when you'd say yes.** The rules only let `alerting_rules_write` make and change. Delete it in Grafana, or add `delete` to the list under `limit`, and then it asks.
- **Your agent can't read a database, only Prometheus and Loki.** `query_datasource` sends any query to any data source, and a SQL query can change things. So it's off. Add it under `allow` and under `approve`, and it asks each time.
- **Grafana answers 403 after your yes.** The service account doesn't have that permission. The rules can't give the agent more than the token has.

## Take it out again

Put your old entry back, the one that runs `mcp-grafana` with nothing in front of it, and restart the app. Nothing in Grafana changes. If you made the service account only for this, delete it there.

## Try it as a game first

[3:12 in the morning](https://overmydeadbot.com/play/three-in-the-morning/): An AI assistant that isn't real has been busy while you slept, and your phone is buzzing. You work out what to stop first. It takes a few minutes.

## More

- [Grafana's MCP server](https://github.com/grafana/mcp-grafana)
- [The issue where somebody asked for this](https://github.com/grafana/mcp-grafana/issues/1979)
