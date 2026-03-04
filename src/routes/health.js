/**
 * Health check endpoint
 */

import { config } from "../config.js";

export async function healthRoute(app) {
  app.get("/health", async (request, reply) => {
    return reply.send({ ok: true, streamUrl: `${config.WS_BASE_URL}/media-stream` });
  });
}
