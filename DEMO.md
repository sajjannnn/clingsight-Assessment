# Live Demo — Node MCP Integration Showcase

A working Node integration against a self-hosted OpenSEO instance — the exact mechanism Content Engine's Node backend will use.

## Run it

```bash
npm install
npm run demo
```

Optional: `OPENSEO_MCP_URL` (default `http://127.0.0.1:3001/mcp`) and `SHOWCASE_SITE` (default `heyclincy.com`).

## What it proves

- Content Engine consumes OpenSEO over MCP (streamable HTTP) — the only integration surface it exposes.
- Minimal code: `mcp-client.mjs` (~50 lines) + `showcase-workflow.mjs` (~100 lines). No proxy, no REST shim.
- Runs end to end live: connect, 34 tools, register site, rank tracker, cost pre-flight, save keywords, verify stored — 0 credits spent.

## Files

- `mcp-client.mjs` — reusable client: connect, list tools, call a tool by name.
- `showcase-workflow.mjs` — the credit-free proof workflow.

## Live-data note

Keyword research, backlinks, audits, and rank checks are DataForSEO-backed and blocked until the DataForSEO account verification is completed (error `40104`). The integration surface works today; the data layer unlocks on verification.