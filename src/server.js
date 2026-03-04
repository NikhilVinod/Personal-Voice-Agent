/**
 * Digital Twin Voice Agent
 * Fastify + Twilio Media Streams + OpenAI Realtime API (default voice).
 * Flow: Caller -> Twilio (μ-law 8k) -> Server (PCM16 24k) -> OpenAI;
 *       OpenAI (PCM16 24k audio) -> Server (μ-law 8k) -> Twilio -> Caller.
 *
 * Real-time: audio is sent to Twilio in 160-byte chunks as soon as each chunk is ready (event-driven,
 * no setInterval). Twilio expects 20ms/160-byte frames for smooth playback. silence_duration_ms 300
 * so the AI responds quickly after the user stops.
 */

import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import { config } from "./config.js";
import { initLaunchDarkly } from "./flags/launchdarkly.js";
import { healthRoute } from "./routes/health.js";
import { incomingCallRoute } from "./routes/incomingCall.js";
import { mediaStreamRoute } from "./routes/mediaStream.js";

export async function createServer() {
  const app = Fastify({ logger: true });

  // Bypass ngrok browser warning
  app.addHook("preHandler", async (request, reply) => {
    reply.header("ngrok-skip-browser-warning", "true");
  });

  // Register WebSocket support
  await app.register(fastifyWebsocket, { options: { clientTracking: true } });

  // Accept any content type (Twilio sends application/x-www-form-urlencoded)
  app.addContentTypeParser("*", { parseAs: "buffer" }, (request, body, done) => {
    done(null, body);
  });

  // Register routes
  await healthRoute(app);
  await incomingCallRoute(app);
  await mediaStreamRoute(app);

  return app;
}

export async function startServer() {
  // Initialize LaunchDarkly (non-blocking)
  initLaunchDarkly();

  if (!config.OPENAI_API_KEY) {
    console.warn("OPENAI_API_KEY is not set.");
  }

  const app = await createServer();

  try {
    await app.listen({ port: config.PORT, host: "0.0.0.0" });
    const httpsUrl = config.WS_BASE_URL.replace(/^wss:\/\//i, "https://");
    console.log(`Server listening on port ${config.PORT}`);
    console.log("Twilio webhook:", httpsUrl + "/incoming-call");
    console.log("Stream URL:", config.WS_BASE_URL + "/media-stream");
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }

  return app;
}
