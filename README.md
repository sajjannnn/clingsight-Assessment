# Clinsight Content Engine x OpenSEO — Decision Memo

## Executive Summary

- OpenSEO is an open-source (MIT) SEO data platform that runs on Cloudflare and exposes 34 tools over MCP. It is not a UI over DataForSEO. It adds its own crawler, rank scheduler, analysis layers, and agent interface on top of DataForSEO's raw data.
- It fits Content Engine. Overlap is minimal: OpenSEO is a data layer (keywords, backlinks, rankings, audits, local SEO). Content Engine is an operations layer (generate, edit, publish, distribute). Only AI visibility collides, and both read the same DataForSEO mentions data with different analysis.
- Content Engine is team-operated. The Clinsight team runs everything behind it: content generation, editing, and posting across client blogs, LinkedIn, and Reddit. Clients never touch the engine. Their only interaction is booking and consultation; the heavy lifting stays in-house.
- Self-host, not SaaS. The $10/mo SaaS tier adds a 28% markup on every data request plus a credit-metering layer. Self-hosting on Cloudflare's free plan costs $0 in infrastructure.
- DataForSEO is the underlying data vendor: pay-per-query, $1 trial credit, $50 minimum top-up. Prices rose ~20% in July 2026. At Clinsight's 12-site scale: ~$45/mo.
- Recommended path: integrate OpenSEO into Content Engine via its MCP server. No rebuild and no proxy code. Agents call MCP tools directly; data lands in the team's Content Engine dashboards.
- Effort: 4-6 hours to deploy self-hosted OpenSEO, 2-4 hours per integration workflow, full roll-out across the 12-site network in one month.
- Cost impact: $0 infra/mo plus ~$45/mo of DataForSEO data at full scale. This avoids building a crawler, rank scheduler, local rank grid, and analysis layers ourselves.
- Biggest immediate gaps OpenSEO closes for clinic clients: local SEO (Google Business Profile, reviews, Maps rankings) and backlink risk, which Content Engine cannot see today.
- Open blocker: DataForSEO account verification (error 40104). API access is pending until verification is completed in the DataForSEO panel.

## Final Recommendation

**Decision:** Integrate OpenSEO into Content Engine as a self-hosted data layer on Cloudflare, accessed over MCP. Do not replace Content Engine. Do not use the SaaS tier. Do not integrate DataForSEO directly.

**Reason:** Content Engine's value is the operations pipeline — content, distribution, client service — run in-house by the team. OpenSEO adds the data blind spots (backlinks, rank tracking, keyword demand, site audits, local SEO) without touching that pipeline. Self-hosting removes the 28% SaaS markup. Going to DataForSEO directly means rebuilding what OpenSEO already ships.

**Expected Effort:** One month to full roll-out. Phase 1 deploy takes about a week; workflow wiring takes weeks 2-3; pilots and the 12-site roll-out finish by end of month 1. First-time deploy is 4-6 hours.

**Expected Cost:** $0 infra/mo on Cloudflare free plan. ~$45/mo in DataForSEO data at 12-site scale, behind a $50 one-time top-up. No seat fees.

**Risks:** pre-1.0 software (pin versions), DataForSEO vendor dependency, Cloudflare Access 50-user free cap, D1 5GB free ceiling, DataForSEO verification still pending.

## Comparison Table

| | OpenSEO SaaS | OpenSEO Self-hosted | Direct DataForSEO |
|---|---|---|---|
| Cost | $10/mo base + 28% markup on all data requests | $0 infra + data at cost (~$45/mo at scale) | $0 infra + same data cost + 2-3 months engineering |
| Setup Time | Minutes | 4-6 hrs first deploy | Weeks to months |
| Maintenance | None, vendor handles it | Own upgrades (pre-1.0, pin versions) | Own everything |
| Flexibility | Limited to shipped features | Full; MIT fork, custom endpoints possible | Maximum |
| Control | Low; third party sits in the middle of agent workflows | High; own MCP endpoint, shared workspace | Highest |
| Scalability | Usage-based, fine at any size | Cloudflare free caps (100k req/day, 50 users); $5/mo paid path | Scales with our infra |
| Risk | Low, but cost and control overhead | Pre-1.0 software + DataForSEO dependency | Highest; we own every failure |

## Technical Findings

- Architecture: OpenSEO is a Cloudflare Workers app. The MCP server ships inside every self-hosted deploy. Site audits run on its own crawler — URL frontier, sitemap support, robots.txt-aware same-origin crawl, internal-link graph — on Cloudflare Workflows and Durable Objects, writing to a SQLite scratchpad and Postgres/D1.
- Dependencies: DataForSEO supplies all SEO raw data. GSC and GA4 connect through OpenSEO's own OAuth and never touch data credits. OpenRouter is optional (SAM agent). Hosting is Cloudflare.
- APIs: MCP is the only public integration surface, with 34 typed tools: keyword research, SERP, domain overview, backlinks, rank tracker, site audit, GSC, GA4, and local SEO. There is no public REST API; the MIT fork allows adding routes. Raw DataForSEO endpoints used: dataforseo_labs, serp/google/organic, backlinks, business_data, ai_optimization (llm_mentions, llm_responses), and on_page/lighthouse.
- Hosting requirements: Cloudflare free plan (Worker, D1 5GB, KV 2x1GB, R2 10GB with a card on file, Access up to 50 users, built-in observability). Docker self-hosting was also validated locally as a fallback. Deploy requires Node 22.6+ and pnpm.

## Integration Approach

How OpenSEO plugs into Content Engine, and how each feature maps to a module.

**Integration surface**

- OpenSEO has no REST API. MCP is the only interface — 34 typed tools, validated with a live probe (connected to `/mcp` over streamable HTTP, discovered all tools, executed calls: `whoami`, project creation, rank-tracker setup, keyword save).
- Content Engine's Node backend connects to the MCP endpoint over streamable HTTP using the `@modelcontextprotocol/sdk` — the same pattern as the validated probe, in Node. No REST shim, no proxy code.
- OpenSEO self-hosts on Cloudflare behind the Access gate (team emails only, OAuth). Content Engine's agents call MCP tools directly and data lands in the team's dashboards.
- Caching is free: OpenSEO's R2 cache absorbs repeat reads. We never call DataForSEO directly — that bypasses the cache and pays full price every time.
- Isolation: OpenSEO version is pinned; all MCP calls sit in one module so the dependency stays swappable.

**Architecture**

```mermaid
flowchart LR
    CE[Content Engine<br/>Node backend] -->|MCP · streamable HTTP| MCP1[OpenSEO MCP<br/>34 typed tools]
    MCP1 -->|OAuth · Cloudflare Access| OS[OpenSEO<br/>Cloudflare Worker]
    OS -->|pay-per-query| DFS[(DataForSEO)]
    OS -->|free · own OAuth| GSC[(Google Search Console)]
    OS -->|free · own OAuth| GA[(GA4)]
```

**Wiring map (feature to module)**

| OpenSEO capability | Content Engine module | What changes |
|---|---|---|
| Keyword research | Topics, Keywords | Volume/KD/intent on Reddit topics + GSC keywords → prioritized backlog |
| Rank tracking | Keywords | Weekly position snapshots, winners/losers detected |
| Backlinks | Sites, Health | Link profiles, PBN-risk flags |
| Domain overview | Topics | Competitor gap analysis → content briefs |
| Site audit | Health | Crawl issues with fix instructions |
| Local SEO | Sites | GBP, reviews, Maps ranks per clinic |

**Scheduling**

- New job types in the existing Cron Runs: keyword refresh, rank checks, backlink scans, audit runs, local checks.
- Per-client cost metering on every run; failure alerts (token expiry, API errors) to the team.

**Effort**

- Per workflow: 2-4 hours of wiring. First three workflows (keyword research, backlinks, GSC reads) land in Phase 2 of the roadmap; rank tracking, audits, and local SEO in Phase 3. Full roll-out: one month.
- If REST is ever needed (server-to-server report sync), fork OpenSEO — MIT — and add routes. Not needed now.

## Cost Analysis

One-time engineering cost
- Deploy: 4-6 hrs. Per workflow: 2-4 hrs. No rebuild.
- The alternatives — replacing the engine or building a direct DataForSEO integration — carry 2-3 months of engineering instead.

Monthly infrastructure cost
- $0 on the Cloudflare free plan.
- Optional $5/mo Workers paid tier removes the request and user caps.

Monthly API cost
- $1 trial credit; $50 minimum top-up (a balance, not a fee).
- Light (1 site): ~$5-6. Moderate (3-5 sites): ~$15. Heavy (12-site network): ~$45.
- Reference prices: keyword search ~$0.02-0.05, backlink profile ~$0.03, SERP check $0.0006, Lighthouse ~$0.003/URL, AI brand check ~$0.85.
- SaaS comparison: $10/mo base plus a 28% markup on data. The markup alone exceeds the entire self-host infrastructure cost.

## Risks and Unknowns

- OpenSEO is pre-1.0 (v0.1.x, fast-moving). Mitigation: pin versions and deploy on release tags.
- DataForSEO is a dependency. Prices moved +20% in July 2026, and there is vendor lock at the data layer.
- Cloudflare Access caps at 50 free users; beyond that, Zero Trust is paid.
- D1 has a 5GB free ceiling. Postgres via Hyperdrive is the documented scale path if ever needed.
- DataForSEO account verification is pending (error 40104). Until resolved, live keyword, backlink, and audit data cannot be validated end-to-end.

Assumptions
- Cost estimates assume a clinic and local-SEO usage profile.
- The Cloudflare deploy path is documented but not yet executed. The Docker path was validated locally.
- The one-month roll-out assumes engineering availability.
- Pricing reflects July 2026 DataForSEO rates.

## Implementation Roadmap

Phase 1 (Week 1)
- Verify the DataForSEO account and run live keyword and backlink tests on a real network site.
- Deploy self-hosted OpenSEO on Cloudflare.
- Validate sign-in, /api/health, and a first project.
- Confirm MCP connectivity from the Content Engine environment.

Phase 2 (Weeks 2-3)
- Wire the first workflows into Content Engine: keyword research, backlinks, GSC reads.
- Map tool outputs into the existing dashboards.
- Add per-client cost metering and failure alerts.

Phase 3 (Weeks 3-4)
- Roll out rank tracking, site audits, and local SEO for two or three pilot clients.
- Validate results, then roll out across the full 12-site network.
- Finish team onboarding by end of month 1.

## Appendix

### A. Capability comparison (Content Engine vs OpenSEO)

How Content Engine works today (from the product walkthrough):
- When a client site is added, the pipeline scrapes the site with Exa (a search-engine API) and stores the content in the database for future blog generation.
- The pipeline generates blogs from that scraped content, with sources and client mentions, internal blog links for interlinking, and Gemini-generated images.
- Keywords come from Google Search Console plus the internal scraped database. Topics come from Reddit — each site is configured with subreddits, and conversations are fetched to generate topics.
- LinkedIn posts are generated from published blogs for the sales team to publish. The Reddit section finds conversations from the configured subreddits, generates replies, and links to the live threads.
- Search Console data is shown directly. Citations shows which bots crawled each site and how often.

| Capability | Content Engine | OpenSEO (self-hosted 0.1.5) | Overlap |
|---|---|---|---|
| AI article generation and publishing | Core; pipeline generates blogs from Exa-scraped content, Gemini images, internal interlinking; 12-site network | None | No |
| Site network management | Core; multi-site health | Single projects only | No |
| LinkedIn distribution | Core; generates posts from published blogs, sales team publishes | None | No |
| Reddit distribution | Core; subreddit-configured conversations, topics, reply generation, live thread links | None | No |
| AI bot crawl tracking / Citations | Core; per-bot crawl counts across all sites | Partial (audit bot accessibility) | Partial |
| AI visibility (LLM mentions) | Core; own prompts | DataForSEO ai_optimization + own analysis | Competing, same data |
| Search Console | Integrated; keyword + impression data shown directly | Integrated, free OAuth | Same |
| Topics | Core; scraped from configured subreddits | None | No |
| Keyword research | Partial; GSC keywords + internal DB-derived keywords, no volume/KD/intent | Full, DataForSEO-backed | Gap |
| Rank tracking beyond GSC | Missing | Full rank tracker | Gap |
| Backlinks and referring domains | Missing | Full profile | Gap |
| Domain overview (competitor intel) | Partial; Exa content scraping, no SEO domain analytics | Domain analytics | Gap |
| Site audits | Health + citations only, no crawl issues | Crawl, issues, how_to_fix | Gap |
| Local SEO (GBP, reviews, Maps) | Missing | 8 local tools | Gap |
| Agent/API access | Not exposed | MCP server, 34 tools | Gap |
| Client workspaces (team-operated) | Core; team manages clients, clients never see the engine | None | No |
| Scheduling and automation | Core (Cron Runs) | Trackers on schedules | Partial |

Positioning: OpenSEO is a data layer. It answers what is true about a site, a keyword, a link profile, or a competitor. Content Engine is an operations layer, run in-house by the Clinsight team. It answers what we publish, where, when, and what it earns — the pipeline generates blogs and posts from Exa-scraped content, Reddit topics, and GSC keywords. Clients never see the engine; their only touchpoint is booking and consultation. They do not compete; OpenSEO fills the blind spots.

Observations
- Overlap is minimal. The one collision is AI visibility, and Content Engine's version is built around the team's own publishing workflow. Keep Content Engine's.
- Keyword research is partial, not missing: we already have GSC and internal keywords, but no demand validation (volume, difficulty, intent) to prioritize what we write. That is exactly what OpenSEO adds.
- Local SEO tools are the biggest surprise for this business. Clients are clinics; local search is their lifeblood, and Content Engine has nothing there.
- Replacement does not survive contact with reality. OpenSEO cannot generate content, post to social channels, or run the team's client workflows.

### B. What OpenSEO actually is

Layer 1, raw data (DataForSEO, pay-per-query):
- Keyword research: dataforseo_labs related, suggestions, ideas, keyword_overview, Google Ads volume.
- Rank tracking: serp/google/organic live and task queue.
- Domain overview: labs domain_rank_overview, ranked keywords, relevant pages.
- Backlinks: summary, backlinks, referring_domains, history, domain_pages_summary.
- Local SEO: business_data listings, my_business_info, reviews, questions_and_answers.
- AI visibility: ai_optimization llm_mentions search, aggregated_metrics, top_pages, llm_responses.
- Lighthouse: on_page/lighthouse.

Layer 2, OpenSEO's own engineering:
- Own site-audit crawler (frontier, sitemap, same-origin boundary, internal-link graph). DataForSEO OnPage is used only for Lighthouse, not crawling.
- Rank-tracking scheduler with cost estimation, run guards, history, retries.
- AI-visibility analysis: brand shaping, cited sources, share of voice, prompt explorer.
- Local rank grid: geo-grid Maps search around a coordinate.
- Typed DataForSEO client with normalization, error mapping, filters, and per-call credit metering.

Layer 3, product infrastructure:
- MCP server (34 typed tools, Zod schemas, project auth), SAM agent (Cloudflare Think + OpenRouter), GSC and GA4 OAuth, credit metering, projects and org model, saved keywords, onboarding, GDPR erasure.

Why it matters: going direct to DataForSEO gets the same raw data but forces us to rebuild the crawler, rank scheduler, local rank grid, and analysis layers. That is the boilerplate OpenSEO saves.

### C. Validation performed

- Self-hosted OpenSEO 0.1.5 via Docker. Health check green, UI live on port 3001. Production target is Cloudflare free plan.
- MCP probe client connected to /mcp via the official mcp Python SDK (streamable HTTP). Discovered 34 tools and executed live calls: whoami, list-projects, create-project for heyclincy.com.
- Tool inventory captured: keyword research, SERP, domain overview, backlinks, rank tracker, site audit, GSC, GA4, and 8 local-SEO tools (GBP, reviews, updates, questions, local rank grid, local SERP, business search, categories).
- DataForSEO provisioning gap confirmed: key format accepted, config reports OK, but live calls return 40104, "Please verify your account before using the API". The blocker applies to Live and Sandbox and is pending.

### D. Setup and operations (Cloudflare)

- Prereqs: Node 22.6+, pnpm, Cloudflare account with R2 enabled (card on file), DataForSEO key.
- Clone the repo, install deps, log in to Cloudflare, bootstrap the Alchemy state Worker.
- Copy .env.selfhost.example to .env.selfhost; set DATAFORSEO_API_KEY (base64 of email:password) and ACCESS_ALLOWED_EMAILS.
- Run pnpm deploy:selfhost. It provisions D1, KV, R2, the Worker, and the Access gate in one command.
- Validate with sign-in and /api/health.
- Update: git pull, pnpm install, pnpm deploy:selfhost. Teardown via pnpm alchemy destroy.
- Telemetry is on by default; disable with OPENSEO_TELEMETRY_DISABLED=1.
- Optional GSC: own Google OAuth client via GOOGLE_CLIENT_ID/SECRET plus BETTER_AUTH_SECRET (32+ chars).

### E. Time to production (first-timer, doubled for safety)

| Step | Time |
|---|---|
| Accounts: Cloudflare + R2, DataForSEO key | 60-90 min |
| Install Node 22 + pnpm | 20-30 min |
| Clone + install deps | 20-40 min |
| Configure Cloudflare (Alchemy, Access scopes) | 20-30 min |
| Deploy (single command) | 20-40 min |
| Validate sign-in, health, first project | 30-60 min |
| Optional GSC connect | 60-90 min |
| Total, first time | 4-6 hrs |
| Repeat deploys and updates | 30-60 min |
| Agent + MCP proof workflow | 2-4 hrs |

### F. What we integrate and why

The six features we wire into Content Engine, and what each one does for the team versus what the client actually feels. Clients never see the engine, dashboards, or tools. They see rankings improve, calls come in, and their site shows up on Maps and in AI answers.

| Feature | What it does |
|---|---|
| Keyword research | Volume, difficulty, intent for any topic |
| Rank tracking | Positions for keywords beyond GSC's view |
| Backlinks | Who links to a site, referring domains, link quality |
| Domain overview | Competitor traffic, top pages, ranking keywords |
| Site audit | Crawl plus technical issues with fix instructions |
| Local SEO (GBP, reviews, Maps) | Business profile data, review monitoring, local rankings |

Keyword research
- Team: we already have GSC keywords and internal database keywords, but no demand data. Volume, difficulty, and intent turn topics from Reddit into a prioritized backlog — we publish what patients actually search and can win.
- Client: content that matches real search intent drives site visits and bookings.

Rank tracking
- Team: weekly position snapshots per site, winners and losers detected automatically, feeds the update loop.
- Client: the site climbs for local, high-intent searches. That is the outcome they paid for.

Backlinks
- Team: link quality becomes visible. PBN-style link-seller domains are a penalty risk we cannot see today; this gives early warning and a client story.
- Client: protection from a Google penalty that would tank traffic, and measurable authority growth.

Domain overview
- Team: we scrape content with Exa, but we cannot see competitor rankings or traffic. OpenSEO adds the SEO analytics layer: which clinics outrank ours and what they publish. The gap becomes a content brief.
- Client: we can promise and deliver "we beat the clinic down the street," which is how clinics think.

Site audit
- Team: we see bot crawl counts (Citations), but not technical issues. OpenSEO surfaces broken pages, indexation problems, and how-to-fix instructions. Health becomes actionable instead of a score.
- Client: a faster, fully indexable site with zero work from them.

Local SEO
- Team: Google Business Profile data, review monitoring, and Maps rankings per client. The highest-value gap we fill.
- Client: more calls from Maps, answered reviews, visible for "dentist near me" on a phone. This drives bookings directly.

Impact ranking for a clinic client base
1. Local SEO (Maps and reviews) — drives calls directly.
2. Keyword research — stops wasted content effort.
3. Backlinks — protects from penalties, builds authority.
4. Rank tracking — closes the feedback loop.
5. Domain overview — competitive wins we can promise.
6. Site audit — quiet technical insurance.