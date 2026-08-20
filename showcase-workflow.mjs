/**
 * No-credit proof workflow against a self-hosted OpenSEO instance.
 *
 * Every tool used here is credit-free (verified from the live tool inventory):
 *   whoami, create_project, create_rank_tracker, estimate_rank_tracker_cost,
 *   save_keywords, list_saved_keywords.
 *
 * The workflow mirrors what Content Engine's automation will do per client site:
 *   register site -> configure tracking -> pre-flight cost estimate -> save
 *   target keywords -> confirm they are stored.
 *
 * Run:
 *   node showcase-workflow.mjs
 */
import { openSeoMcpClient } from "./mcp-client.mjs";

const SITE = process.env.SHOWCASE_SITE ?? "heyclincy.com";

const TARGET_KEYWORDS = [
  "dentist near me",
  "best dentist in town",
  "teeth whitening cost",
  "emergency dentist",
  "dental implants near me",
];

async function main() {
  const mcp = await openSeoMcpClient();
  let projectId = null;

  try {
    console.log("== 1. Connection ==");
    const tools = await mcp.listTools();
    console.log(`Connected to OpenSEO MCP. ${tools.length} tools exposed.`);
    console.log(
      "Tool groups:",
      [...new Set(tools.map((t) => t.name.split("_").slice(0, 2).join("_")))].join(", "),
    );

    console.log("\n== 2. whoami ==");
    const who = await mcp.call("whoami", {});
    console.log(who.text.split("\n").slice(0, 4).join("\n"));

    console.log(`\n== 3. Register site: ${SITE} ==`);
    const created = await mcp.call("create_project", {
      name: `Clinsight Showcase - ${SITE}`,
      domain: SITE,
    });
    console.log(created.text);
    projectId = created.text.match(
      /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/,
    )?.[1];
    if (!projectId) throw new Error("could not read project id from response");
    console.log(`projectId: ${projectId}`);

    console.log("\n== 4. Create rank tracker (empty, manual - no credits) ==");
    const tracker = await mcp.call("create_rank_tracker", {
      projectId,
      domain: SITE,
      scheduleInterval: "manual",
      devices: "mobile",
      serpDepth: 40,
    });
    console.log(tracker.text);
    const trackerId = tracker.text.match(
      /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/,
    )?.[1];
    if (!trackerId) throw new Error("could not read tracker id from response");

    console.log("\n== 5. Pre-flight cost estimate (no credits spent) ==");
    const estimate = await mcp.call("estimate_rank_tracker_cost", {
      projectId,
      trackerId,
      additionalKeywordCount: TARGET_KEYWORDS.length,
    });
    console.log(estimate.text);

    console.log("\n== 6. Save target keywords ==");
    const saved = await mcp.call("save_keywords", {
      projectId,
      keywords: TARGET_KEYWORDS,
      tags: ["clinic-showcase"],
    });
    console.log(saved.text);

    console.log("\n== 7. Confirm stored ==");
    const stored = await mcp.call("list_saved_keywords", { projectId });
    console.log(stored.text.split("\n").slice(0, 10).join("\n"));

    console.log("\n== Summary ==");
    console.log(
      JSON.stringify(
        {
          site: SITE,
          projectId,
          trackerId,
          toolsExposed: tools.length,
          keywordsQueued: TARGET_KEYWORDS.length,
          creditsSpent: 0,
          note: "All steps above are credit-free; rank check and keyword research data require the DataForSEO account verification (error 40104) to be completed.",
        },
        null,
        2,
      ),
    );
  } finally {
    await mcp.close().catch(() => {});
  }
}

main().catch((err) => {
  console.error("[FAIL]", err);
  process.exit(1);
});