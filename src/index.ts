#!/usr/bin/env node

/**
 * Skolverket MCP: entry point.
 *
 *   skolverket-mcp           stdio transport (what desktop and CLI clients launch)
 *   skolverket-mcp --http    Streamable HTTP transport on PORT (default 3000)
 */

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SERVER_NAME, SERVER_VERSION } from "./config.js";
import { log } from "./logger.js";
import { createServer } from "./server.js";

const HELP = `${SERVER_NAME} ${SERVER_VERSION}
MCP-server för Skolverkets öppna API:er.

Användning:
  skolverket-mcp            Starta med stdio-transport (för Claude Code, Codex, Claude Desktop m.fl.)
  skolverket-mcp --http     Starta som HTTP-server (Streamable HTTP) på PORT, standard 3000
  skolverket-mcp --version  Visa version
  skolverket-mcp --help     Visa den här hjälpen

Dokumentation: https://github.com/isakskogstad/Skolverket-MCP`;

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    process.stdout.write(`${HELP}\n`);
    return;
  }
  if (args.includes("--version") || args.includes("-v")) {
    process.stdout.write(`${SERVER_VERSION}\n`);
    return;
  }
  if (args.includes("--http")) {
    const { startHttpServer } = await import("./http.js");
    await startHttpServer();
    return;
  }

  const server = createServer();
  await server.connect(new StdioServerTransport());
  log.info(`${SERVER_NAME} ${SERVER_VERSION} startad (stdio)`);

  const shutdown = async () => {
    await server.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  log.error("Servern kunde inte starta", {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
