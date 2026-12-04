import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { buildSystemPrompt } from "../config/domains.js";

let client;

function getClient() {
  if (!env.geminiKey) {
    throw new Error("GEMINI_API_KEY is missing in the backend .env file");
  }
  client ??= new GoogleGenAI({ apiKey: env.geminiKey });
  return client;
}

// When Gemini uses Google Search it reports where the facts came from. We turn those into a short list.
function collectSources(chunk, sources) {
  const found = chunk?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(found)) return;

  for (const item of found) {
    const uri = item?.web?.uri;
    if (uri && !sources.has(uri)) {
      const title = String(item.web.title || uri).replace(/[[\]]/g, "");
      sources.set(uri, title);
    }
  }
}

function formatSources(sources) {
  if (sources.size === 0) return "";
  const lines = [...sources].slice(0, 5).map(([uri, title]) => `- [${title}](${uri})`);
  return `\n\n**Sources**\n${lines.join("\n")}`;
}

/**
 * Stream a reply from Gemini, piece by piece (an async generator of strings).
 * @param {object} domain   one entry from DOMAINS
 * @param {object} style    one entry from STYLES
 * @param {Array}  history  earlier messages: [{ role: "user" | "model", content }]
 * @param {string} message  the new user message
 */
export async function* streamReply({ domain, style, history, message }) {
  const ai = getClient();

  const contents = [
    ...history.map((m) => ({ role: m.role, parts: [{ text: m.content }] })),
    { role: "user", parts: [{ text: message }] },
  ];

  const config = {
    systemInstruction: buildSystemPrompt(domain, style),
    temperature: domain.temperature ?? 0.7,
  };

  const open = (extra = {}) =>
    ai.models.generateContentStream({ model: env.geminiModel, contents, config: { ...config, ...extra } });

  let stream;
  if (domain.useSearch) {
    // News, finance and film need fresh information, so let Gemini use Google Search.
    // If search is unavailable for your key or model, fall back to a normal answer.
    try {
      stream = await open({ tools: [{ googleSearch: {} }] });
    } catch (err) {
      console.warn(`Search grounding failed (${err.message}). Retrying without search.`);
      stream = await open();
    }
  } else {
    stream = await open();
  }

  const sources = new Map();
  let producedText = false;

  for await (const chunk of stream) {
    collectSources(chunk, sources);
    const text = chunk.text;
    if (text) {
      producedText = true;
      yield text;
    }
  }

  if (!producedText) {
    throw Object.assign(new Error("Gemini returned an empty response"), { code: "AI_EMPTY" });
  }

  const sourceText = formatSources(sources);
  if (sourceText) yield sourceText;
}
