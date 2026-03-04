/**
 * TwiML response generators
 */

export function connectStreamTwiml(streamUrl) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Please wait while we connect you.</Say>
  <Connect>
    <Stream url="${streamUrl}" />
  </Connect>
</Response>`;
}

export function killSwitchTwiml() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>The AI assistant is currently unavailable. Please try again later.</Say>
  <Hangup/>
</Response>`;
}

export function errorTwiml() {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say>We're sorry, something went wrong.</Say><Hangup /></Response>`;
}
