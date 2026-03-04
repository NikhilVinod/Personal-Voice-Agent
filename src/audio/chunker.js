/**
 * Audio chunker for sending 160-byte (20ms) frames to Twilio
 */

import WebSocket from "ws";

export function createPlaybackQueue() {
  const queue = [];
  let length = 0;

  return {
    push(buffer) {
      queue.push(buffer);
      length += buffer.length;
    },
    clear() {
      queue.length = 0;
      length = 0;
    },
    get length() {
      return length;
    },
    sendToTwilio(socket, streamSid) {
      while (length >= 160 && socket.readyState === WebSocket.OPEN && streamSid) {
        const chunk = Buffer.alloc(160);
        let offset = 0;
        let need = 160;
        while (need > 0 && queue.length) {
          const buf = queue[0];
          const take = Math.min(buf.length, need);
          buf.copy(chunk, offset, 0, take);
          offset += take;
          need -= take;
          if (take >= buf.length) {
            queue.shift();
          } else {
            queue[0] = buf.subarray(take);
          }
          length -= take;
        }
        if (offset === 160) {
          socket.send(
            JSON.stringify({
              event: "media",
              streamSid,
              media: { payload: chunk.toString("base64") },
            })
          );
        }
      }
    },
  };
}
