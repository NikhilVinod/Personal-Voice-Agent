/**
 * OpenAI Realtime API WebSocket client
 */

import WebSocket from "ws";
import { config } from "../config.js";
import { resample24kTo8k } from "../audio/resample.js";
import { encodePcm16ArrayToMuLawBuf } from "../audio/codec.js";

export function createRealtimeClient({
  instructions,
  streamSid,
  playbackQueue,
  socket,
  logger,
  onBargeIn,
}) {
  let openAiWs = null;
  let pingInterval = null;
  let lastResponseId = null;
  let responseInProgress = false;

  function connect() {
    openAiWs = new WebSocket(config.OPENAI_REALTIME_URL, {
      headers: { Authorization: `Bearer ${config.OPENAI_API_KEY}` },
    });

    openAiWs.on("open", () => {
      logger.info({ streamSid }, "OpenAI WS connected");

      const sessionUpdate = {
        type: "session.update",
        session: {
          type: "realtime",
          instructions,
          audio: {
            input: {
              turn_detection: {
                type: "server_vad",
                threshold: 0.7,
                prefix_padding_ms: 300,
                silence_duration_ms: 300,
                create_response: true,
              },
            },
            output: {
              voice: "ash",
            },
          },
        },
      };
      openAiWs.send(JSON.stringify(sessionUpdate));

      openAiWs.send(
        JSON.stringify({
          type: "response.create",
          response: {
            instructions:
              'In English, start the call by saying: "Hi, I\'m Nickhill. How can I help you today?" Then stop and wait for the caller to speak.',
          },
        })
      );

      pingInterval = setInterval(() => {
        if (openAiWs?.readyState === WebSocket.OPEN) {
          try {
            openAiWs.ping();
          } catch {}
        }
      }, 15000);
    });

    openAiWs.on("message", (data) => {
      try {
        const event = JSON.parse(data.toString());

        if (event.type === "error") {
          if (event.error?.code === "response_cancel_not_active") {
            return;
          }
          logger.error({ streamSid, error: event.error }, "OpenAI error");
          return;
        }

        if (event.type === "response.created") {
          lastResponseId = event.response?.id ?? lastResponseId;
          responseInProgress = true;
        }

        if (event.type === "response.done") {
          responseInProgress = false;
        }

        // Barge-in handling
        if (event.type === "input_audio_buffer.speech_started" && streamSid) {
          if (onBargeIn) {
            const shouldCancel = onBargeIn();
            if (shouldCancel && responseInProgress && lastResponseId && openAiWs?.readyState === WebSocket.OPEN) {
              try {
                openAiWs.send(
                  JSON.stringify({ type: "response.cancel", response_id: lastResponseId })
                );
              } catch {}
            }
          }
          return;
        }

        // Audio delta handling
        const isAudioDelta =
          event.type === "response.audio.delta" ||
          event.type === "response.output_audio.delta";

        if (isAudioDelta && event.delta) {
          const pcm24Buf = Buffer.from(event.delta, "base64");
          const pcm24 = new Int16Array(
            pcm24Buf.buffer,
            pcm24Buf.byteOffset,
            pcm24Buf.length / 2
          );
          const pcm8 = resample24kTo8k(pcm24);
          const mulawBuf = encodePcm16ArrayToMuLawBuf(pcm8);
          playbackQueue.push(mulawBuf);
          playbackQueue.sendToTwilio(socket, streamSid);
        }
      } catch {}
    });

    openAiWs.on("error", (err) => {
      logger.error({ err }, "OpenAI WebSocket error");
    });

    openAiWs.on("close", () => {
      if (pingInterval) {
        clearInterval(pingInterval);
        pingInterval = null;
      }
      openAiWs = null;
    });
  }

  function sendAudio(audioBase64) {
    if (openAiWs?.readyState === WebSocket.OPEN) {
      openAiWs.send(
        JSON.stringify({
          type: "input_audio_buffer.append",
          audio: audioBase64,
        })
      );
    }
  }

  function close() {
    if (openAiWs) {
      openAiWs.close();
      openAiWs = null;
    }
  }

  function isOpen() {
    return openAiWs?.readyState === WebSocket.OPEN;
  }

  return {
    connect,
    sendAudio,
    close,
    isOpen,
  };
}
