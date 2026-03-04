/**
 * LaunchDarkly feature flag management
 */

import * as LaunchDarkly from "@launchdarkly/node-server-sdk";
import { config } from "../config.js";

let ldClient = null;
let ldReady = false;

export async function initLaunchDarkly() {
  if (!config.LD_SDK_KEY) {
    console.warn("LD_SDK_KEY is not set; LaunchDarkly kill switch will always use the default (false).");
    return;
  }

  ldClient = LaunchDarkly.init(config.LD_SDK_KEY);
  try {
    await ldClient.waitForInitialization();
    ldReady = true;
    console.log("LaunchDarkly initialized");
  } catch (err) {
    console.error("LaunchDarkly failed to initialize; kill switch will use defaults only.", err);
  }
}

export async function isKillSwitchOn(logger) {
  if (!ldClient || !ldReady) {
    if (logger) {
      logger.warn(
        { hasClient: !!ldClient, ldReady },
        "LaunchDarkly not initialized; using default kill switch value (false)."
      );
    }
    return false;
  }

  const context = {
    kind: "user",
    key: "voice-agent",
  };

  try {
    return await ldClient.variation("voice-agent-kill-switch", context, false);
  } catch (err) {
    if (logger) {
      logger.error({ err }, "LaunchDarkly variation failed; defaulting kill switch to false.");
    }
    return false;
  }
}
