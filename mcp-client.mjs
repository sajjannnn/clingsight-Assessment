/**
 * Reusable Node MCP client for OpenSEO.
 *
 * This is the integration primitive Content Engine's Node backend will use:
 * connect to the self-hosted OpenSEO MCP endpoint over streamable HTTP,
 * list the available tools, and call them by name with typed arguments.
 *
 * Usage:
 *   import { openSeoMcpClient } from "./mcp-client.mjs";
 *   const { call, listTools, close } = await openSeoMcpClient();
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export const OPENSEO_MCP_URL =
  process.env.OPENSEO_MCP_URL ?? "http://127.0.0.1:3001/mcp";

export async function openSeoMcpClient(url = OPENSEO_MCP_URL) {
  const client = new Client(
    { name: "clinsight-content-engine", version: "0.1.0" },
    { capabilities: {} },
  );
  const transport = new StreamableHTTPClientTransport(new URL(url));
  await client.connect(transport);

  return {
    async listTools() {
      const { tools } = await client.listTools();
      return tools;
    },
    async call(name, args = {}) {
      const result = await client.callTool({ name, arguments: args });
      const text = (result.content ?? [])
        .filter((c) => c.type === "text")
        .map((c) => c.text)
        .join("\n");
      return { text, structured: result.structuredContent ?? null };
    },
    async close() {
      await client.close();
    },
  };
}