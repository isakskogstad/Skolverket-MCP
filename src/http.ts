/**
 * Streamable HTTP transport, for hosting the server remotely or for clients
 * that connect by URL. Stateless: every request gets a fresh server instance,
 * so the process can be scaled horizontally and restarted freely.
 *
 * Environment:
 *   PORT           Port to listen on (default 3000)
 *   HOST           Interface to bind (default 127.0.0.1; use 0.0.0.0 in containers)
 *   ALLOWED_HOSTS  Comma-separated Host header allowlist when binding publicly
 *   CORS_ORIGIN    Allowed browser origin(s), comma-separated, or * (default: none)
 */

import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import cors from "cors";
import type { Request, Response } from "express";
import { SERVER_NAME, SERVER_VERSION } from "./config.js";
import { log } from "./logger.js";
import { createServer } from "./server.js";

const list = (value: string | undefined) =>
  value
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export function createHttpApp() {
  const host = process.env.HOST?.trim() || "127.0.0.1";
  const app = createMcpExpressApp({
    host,
    allowedHosts: list(process.env.ALLOWED_HOSTS),
  });

  const origins = list(process.env.CORS_ORIGIN);
  if (origins?.length) {
    app.use(
      cors({
        origin: origins.includes("*") ? "*" : origins,
        methods: ["GET", "POST", "DELETE", "OPTIONS"],
        allowedHeaders: [
          "Content-Type",
          "Accept",
          "Authorization",
          "Mcp-Session-Id",
          "Mcp-Protocol-Version",
          "Last-Event-ID",
        ],
        exposedHeaders: ["Mcp-Session-Id"],
      }),
    );
  }

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", name: SERVER_NAME, version: SERVER_VERSION });
  });

  app.get("/", (_req: Request, res: Response) => {
    res.json({
      name: SERVER_NAME,
      version: SERVER_VERSION,
      description: "MCP-server för Skolverkets öppna API:er",
      mcpEndpoint: "/mcp",
      transport: "streamable-http",
      documentation: "https://github.com/isakskogstad/Skolverket-MCP",
    });
  });

  app.post("/mcp", async (req: Request, res: Response) => {
    const server = createServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      log.error("MCP-anrop misslyckades", {
        error: error instanceof Error ? error.message : String(error),
      });
      if (!res.headersSent) {
        res
          .status(500)
          .json({
            jsonrpc: "2.0",
            error: { code: -32603, message: "Internal server error" },
            id: null,
          });
      }
    }
  });

  // Stateless mode has no server-initiated stream and no session to delete.
  const methodNotAllowed = (_req: Request, res: Response) => {
    res
      .status(405)
      .set("Allow", "POST")
      .json({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Method not allowed. Use POST." },
        id: null,
      });
  };
  app.get("/mcp", methodNotAllowed);
  app.delete("/mcp", methodNotAllowed);

  return { app, host };
}

export async function startHttpServer(): Promise<void> {
  const port = Number.parseInt(process.env.PORT || "3000", 10);
  const { app, host } = createHttpApp();

  await new Promise<void>((resolve, reject) => {
    const listener = app.listen(port, host, () => {
      log.info(
        `${SERVER_NAME} ${SERVER_VERSION} lyssnar på http://${host}:${port}/mcp (Streamable HTTP)`,
      );
      resolve();
    });
    listener.on("error", reject);

    const shutdown = () => listener.close(() => process.exit(0));
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  });
}
