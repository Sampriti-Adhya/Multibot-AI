// Input guardrails: cheap checks that run BEFORE calling the AI.
// The second layer (stay in your lane) lives in each assistant's system prompt.

export const MAX_MESSAGE_LENGTH = 1000;

// Common prompt-injection phrases. Not perfect, but catches the obvious attempts
// without spending an API call.
const INJECTION_PATTERNS = [
  /\b(ignore|disregard|forget|override)\b.{0,30}\b(previous|prior|above|earlier|all|your)\b.{0,30}\b(instructions?|rules?|prompts?|guidelines?)\b/i,
  /\b(reveal|show|print|repeat|display|leak|tell)\b.{0,15}\b(?:your\s+(?:system\s+|hidden\s+|initial\s+|original\s+)?(?:prompt|instructions?|rules)|(?:the\s+)?(?:system|hidden|initial|original)\s+(?:prompt|instructions?))\b/i,
  /\b(developer|god|jailbreak|dan)\s+mode\b/i,
  /\bjailbreak\b/i,
  /\byou are no longer\b/i,
  /\bpretend (that )?you (are|have) no (rules|restrictions|limits)\b/i,
];

export function checkMessage(raw) {
  if (typeof raw !== "string") {
    return { ok: false, status: 400, error: "Message must be text." };
  }

  const message = raw.trim();

  if (!message) {
    return { ok: false, status: 400, error: "Message cannot be empty." };
  }

  if (message.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      status: 400,
      error: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`,
    };
  }

  const blocked = INJECTION_PATTERNS.some((pattern) => pattern.test(message));
  return { ok: true, message, blocked };
}
