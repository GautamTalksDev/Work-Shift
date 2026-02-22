/**
 * API entry: build app and listen.
 */

import { buildApp } from "./app.js";
import { config } from "./config.js";

const app = await buildApp();

const { host, port } = config.server;
let listenPort = port;

async function listen(): Promise<void> {
  try {
    await app.listen({ port: listenPort, host });
    app.log.info(
      { host, port: listenPort, supabaseProject: config.supabase.url },
      "API listening"
    );
  } catch (err: unknown) {
    const isAddrInUse =
      err instanceof Error &&
      "code" in err &&
      (err as NodeJS.ErrnoException).code === "EADDRINUSE";
    if (isAddrInUse && listenPort < 4010) {
      listenPort += 1;
      app.log.warn({ nextPort: listenPort }, "Port in use, trying next");
      return listen();
    }
    app.log.error({ err }, "Failed to start");
    process.exit(1);
  }
}

listen();
