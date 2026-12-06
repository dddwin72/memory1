#!/usr/bin/env node
/**
 * MCP server for a local-store content agency (블로그·플레이스·인스타 대행).
 * Keeps clients and content in a local JSON file (CONTENT_AGENCY_DATA) and serves over stdio.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { DATA_FILE } from "./store.js";
import { registerClientTools } from "./tools/clients.js";
import { registerContentTools } from "./tools/contents.js";
import { registerReportTools } from "./tools/reports.js";

function createServer(): McpServer {
  const server = new McpServer({ name: "content-agency-mcp-server", version: "1.0.0" });
  registerClientTools(server);
  registerContentTools(server);
  registerReportTools(server);
  return server;
}

serveStdio(createServer);
console.error(`content-agency-mcp-server running on stdio (data: ${DATA_FILE})`);
