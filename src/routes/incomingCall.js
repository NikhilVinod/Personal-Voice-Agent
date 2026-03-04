/**
 * Twilio incoming call webhook handler
 */

import { config } from "../config.js";
import { isKillSwitchOn } from "../flags/launchdarkly.js";
import { connectStreamTwiml, killSwitchTwiml, errorTwiml } from "../twilio/twiml.js";

export async function incomingCallRoute(app) {
  app.post("/incoming-call", async (request, reply) => {
    try {
      const killSwitch = await isKillSwitchOn(app.log);

      if (killSwitch === true) {
        return reply
          .header("Content-Type", "application/xml; charset=utf-8")
          .send(killSwitchTwiml());
      }

      let streamUrl = `${config.WS_BASE_URL}/media-stream`;
      if (config.TWILIO_STREAM_TOKEN) {
        streamUrl += `?token=${encodeURIComponent(config.TWILIO_STREAM_TOKEN)}`;
      }

      return reply
        .header("Content-Type", "application/xml; charset=utf-8")
        .send(connectStreamTwiml(streamUrl));
    } catch (err) {
      app.log.error({ err }, "Error in /incoming-call");
      return reply
        .header("Content-Type", "application/xml; charset=utf-8")
        .status(200)
        .send(errorTwiml());
    }
  });
}
