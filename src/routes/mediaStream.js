/**
 * Twilio Media Stream WebSocket handler
 */

import WebSocket from "ws";
import { config } from "../config.js";
import { createPlaybackQueue } from "../audio/chunker.js";
import { decodeMuLaw8kToPcm16Array } from "../audio/codec.js";
import { resample8kTo24k } from "../audio/resample.js";
import { loadResumeContext } from "../context/resume.js";
import { buildInstructions } from "../context/instructions.js";
import { createRealtimeClient } from "../openai/realtimeClient.js";

export async function mediaStreamRoute(app) {
  app.get("/media-stream", { websocket: true }, (socket, request) => {
    // Token authentication
    if (config.TWILIO_STREAM_TOKEN) {
      let token = null;
      try {
        const url = new URL(request.raw.url, "http://localhost");
        token = url.searchParams.get("token");
      } catch {}
      if (!token || token !== config.TWILIO_STREAM_TOKEN) {
        try {
          socket.close(4401, "unauthorized");
        } catch {}
        return;
      }
    }

    let streamSid = null;
    let lastTwilioMediaAtMs = 0;
    let openAiClient = null;

    const playbackQueue = createPlaybackQueue();
    const instructions = buildInstructions(loadResumeContext());

    function handleBargeIn() {
      const now = Date.now();
      const sinceLastMedia = lastTwilioMediaAtMs ? now - lastTwilioMediaAtMs : Infinity;
      if (sinceLastMedia > 1000) {
        return false;
      }
      playbackQueue.clear();
      socket.send(JSON.stringify({ event: "clear", streamSid }));
      return true;
    }

    socket.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.event === "connected") {
        return;
      }

      if (msg.event === "start" && msg.start) {
        streamSid = msg.start.streamSid ?? msg.streamSid;
        app.log.info({ streamSid }, "Twilio stream started");

        if (!config.OPENAI_API_KEY) {
          app.log.warn("OPENAI_API_KEY not set");
          return;
        }

        openAiClient = createRealtimeClient({
          instructions,
          streamSid,
          playbackQueue,
          socket,
          logger: app.log,
          onBargeIn: handleBargeIn,
        });
        openAiClient.connect();
        return;
      }

      if (
        msg.event === "media" &&
        msg.media?.payload &&
        msg.media.track === "inbound" &&
        openAiClient?.isOpen()
      ) {
        lastTwilioMediaAtMs = Date.now();
        const mulawBuf = Buffer.from(msg.media.payload, "base64");
        const pcm8 = decodeMuLaw8kToPcm16Array(mulawBuf);
        const pcm24 = resample8kTo24k(pcm8);
        const pcm24Buf = Buffer.alloc(pcm24.length * 2);
        for (let i = 0; i < pcm24.length; i++) {
          pcm24Buf.writeInt16LE(pcm24[i], i * 2);
        }
        openAiClient.sendAudio(pcm24Buf.toString("base64"));
      }

      if (msg.event === "stop") {
        if (openAiClient) {
          openAiClient.close();
          openAiClient = null;
        }
      }
    });

    socket.on("close", () => {
      if (openAiClient) {
        openAiClient.close();
        openAiClient = null;
      }
    });
  });
}
