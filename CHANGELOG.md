# Changelog

## 0.1.0 (2026-12-08)

- First release: a forwarding client for the hosted com.indiainsurances/mcp MCP server (vunknown). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `search_policies`, `get_policy`, `search_policy_text`, `get_policy_clause`, `compare_policies`, `list_categories`, `get_insurer`, `search_insurance_law`, `insurer_contacts`, `complaint_path`, `draft_complaint`, `find_forms`, `get_form`, `about_dataset` — the full captured surface, 14 of 14 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `policyatlas error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
