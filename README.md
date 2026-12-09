# policyatlas

Published India insurance dataset: policies clause by clause, insurers, law, forms, routes. policyatlas is a local forwarding client for the hosted MCP service at indiainsurances.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`search_policies`** — Find Indian insurance products by words in the name, insurer (slug), type of insurance (category slug from list_categories), line (life, health, general) or status (active, withdrawn).
- **`get_policy`** — Everything about one product by UIN: each fact read from its documents (waiting periods, limits, co-pay, exclusions, claims, renewal rights...) with the verbatim policy para (field `quote`), the clause and page it came from, its check status, and the law behind it; plus its documents, versions, w... Required: `uin`.
- **`search_policy_text`** — Full-text search inside one product's documents (wording, prospectus, CIS) for words like 'cataract', 'air ambulance', 'suicide'. Required: `uin`, `q`.
- **`get_policy_clause`** — The exact text of one clause by clause_id (from get_policy sources or search_policy_text), with its pages and the product it belongs to. Required: `clause_id`.
- **`compare_policies`** — Two to four products side by side on the same fields, with differences flagged and each value sourced. Required: `uins`.
- **`list_categories`** — The types of insurance (health, critical illness, term life, ULIP, motor, home, travel...) with slugs and product counts.
- **`get_insurer`** — An insurer by slug (or all insurers without one): registration, type, claim and complaint record by year with source, claim and grievance contacts, and its products.
- **`search_insurance_law`** — Indian insurance law: the Insurance Act, IRDAI regulations and master circulars, ombudsman rules.
- **`insurer_contacts`** — How to reach an insurer for claims and complaints: claim and cashless desks, customer care, grievance e-mails, the Grievance Redressal Officer, senior citizen desks, escalation, with each value's source page and date. Required: `insurer`.
- **`complaint_path`** — The step-by-step route to resolve a claim or complaint with an insurer: the insurer (reply due in 14 days), its Grievance Redressal Officer, IRDAI Bima Bharosa, the Insurance Ombudsman office for the user's state (free, up to Rs 50 lakh, within a year) and the consumer commission, each with conta... Required: `insurer`.
- **`draft_complaint`** — A complaint letter ready to send, to the insurer (level insurer), its Grievance Redressal Officer (gro) or the Insurance Ombudsman (ombudsman, in the form Rule 14 requires), with to/cc addresses, subject, body and a mailto link. Required: `insurer`.
- **`find_forms`** — An insurer's forms: claim forms, complaint and grievance forms, service requests (nominee, refund, surrender, KYC) and proposal forms, with field counts and the original PDF.
- **`get_form`** — One form, field by field as printed: sections, each field's label, type, whether required and what to write; documents to attach; where to send it; deadlines; and, for fillable PDFs, the PDF's own field names. Required: `id`.
- **`about_dataset`** — What IndiaInsurances holds: counts of insurers, products, products read clause by clause, documents and facts, and the data date.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/policyatlas mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "policyatlas": {
      "command": "npx",
      "args": ["-y", "@reneturcios/policyatlas", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/policyatlas
docker run --rm ghcr.io/cloudcorprecords/policyatlas search_policies '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
policyatlas search_policies '{}'
policyatlas get_policy '{"uin":"test uin"}'
policyatlas --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `UPSTREAM_BASE_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://indiainsurances.com/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so policyatlas sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `policyatlas error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 14 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
