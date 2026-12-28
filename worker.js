// AI Animation Continuity Prompt Builder — Detect API worker.
// Separate from CREATOR3 hosting; the tool page calls POST /detect cross-origin.
// POST { "image": "data:image/jpeg;base64,..." } -> { text, usage }
// Nothing is stored. Image size and output length are capped to protect the
// free Workers AI quota (~46 Neurons/detect, 10,000 free Neurons/day).

const MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";
const MAX_IMAGE_CHARS = 2_800_000; // ~2 MB binary after base64
const PER_IP_DAILY_LIMIT = 20; // soft limit, best effort (see below)

const ALLOWED_ORIGINS = [
  "https://creator3-genesis.pages.dev",
];

const PROMPT = `Analyse this animated picture for scene continuity. Reply ONLY in this exact format, short lines, no extra explanation. Every character line MUST use the pipe format exactly like this example line:
CHARACTERS:
- Name: Tri | Look: angular triangle head, black spiky hair, pale skin, grinning | Costume: red and blue jumpsuit, red boots | Colours: red, blue, orange | Height: Tallest | Props: blue triangle device | Position: Left
Do not write prose paragraphs per character. Do not write "1. TRI: Tall, angular head..." style lines. One pipe-format line per character, with the labels Name, Look, Costume, Colours, Height, Props and Position in that order, separated by " | ".
Rules for CHARACTERS:
- One line for EVERY character separately. Never merge characters, never invent extra characters.
- Characters are different people — never copy one character's look, costume or colours onto another. Compare them side by side and state their real differences in every line.
- Look must describe that character's own head/body shape, hair, face, skin or fur colour AND expression — never expression alone (not just "Angry" or "Smiling").
- Costume and Colours must be that character's exact outfit and its exact colours, checked against the picture for that character only.
- Read name labels written under or beside characters if present and use those names. If no name is readable, use Character 1, Character 2, etc.
- Height means height compared with the other characters. Position means left/centre/right.
PLACE: ...
STYLE: ...
LIGHTING: ...
START FRAME: ...
END FRAME: ...`;

const RETRY_INSTRUCTION = "\nYour previous answer copied the same description onto multiple characters. Look again and describe each character separately with their real differences: head/body shape, hair, face, skin or fur colour, exact costume and exact colours for each character. Read name labels under the characters if present. Keep the exact pipe format: - Name: ... | Look: ... | Costume: ... | Colours: ... | Height: ... | Props: ... | Position: ... — no prose paragraphs per character.";

/* === DUPLICATE GUARD START (pure, node-testable) === */
// Count character lines whose Look+Costume exactly repeats an earlier line
// (case-insensitive). The model sometimes copies one character onto all.
function duplicateCharacterCount(text) {
  if (!text || typeof text !== "string") return 0;
  const seen = new Set();
  let duplicates = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\*\*/g, "");
    if (!line.includes("|")) continue;
    const look = (line.match(/Look\s*:\s*([^|]+)/i) || [])[1] || "";
    const costume = (line.match(/Costume\s*:\s*([^|]+)/i) || [])[1] || "";
    const key = (look.trim().toLowerCase().replace(/\s+/g, " ") + "|" +
                 costume.trim().toLowerCase().replace(/\s+/g, " "));
    if (key === "|") continue;
    if (seen.has(key)) duplicates++;
    else seen.add(key);
  }
  return duplicates;
}
/* === DUPLICATE GUARD END === */

function mergeUsage(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  const out = Object.assign({}, a, b);
  for (const k of ["prompt_tokens", "completion_tokens", "total_tokens", "neurons"]) {
    if (typeof a[k] === "number" && typeof b[k] === "number") out[k] = a[k] + b[k];
  }
  return out;
}

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
  };
}

function json(request, body, status = 200) {
  return Response.json(body, { status, headers: corsHeaders(request) });
}

// Per-IP daily soft limit using the Cache API. Best effort only: cache entries
// are per-datacentre and can be evicted, so this slows abuse but is not a hard
// guarantee. The hard backstop is the free Workers AI quota itself — on the
// Workers Free plan requests fail when the daily Neurons run out instead of
// billing overage, and the page shows a plain "resets tomorrow" message.
async function overDailyLimit(request) {
  try {
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const day = new Date().toISOString().slice(0, 10);
    const key = new Request(`https://detect-limit.invalid/${day}/${encodeURIComponent(ip)}`);
    const cache = caches.default;
    const hit = await cache.match(key);
    const count = hit ? parseInt(await hit.text(), 10) || 0 : 0;
    if (count >= PER_IP_DAILY_LIMIT) return true;
    await cache.put(key, new Response(String(count + 1), {
      headers: { "Cache-Control": "max-age=90000" }, // ~25h
    }));
    return false;
  } catch {
    return false; // never break Detect because the limiter failed
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (request.method === "GET" && url.pathname === "/") {
      return new Response(
        "<!doctype html><meta charset=\"utf-8\"><title>Detect API</title>" +
        "<p>AI Animation Continuity Prompt Builder — Detect API. " +
        "Use the tool page; this address only answers detection requests.</p>",
        { headers: { "content-type": "text/html;charset=utf-8", ...corsHeaders(request) } }
      );
    }
    if (request.method === "POST" && url.pathname === "/detect") {
      let body;
      try { body = await request.json(); }
      catch { return json(request, { error: "bad json" }, 400); }

      const image = body && body.image;
      if (typeof image !== "string" || !image.startsWith("data:image/")) {
        return json(request, { error: "image data URL required" }, 400);
      }
      if (image.length > MAX_IMAGE_CHARS) {
        return json(request, { error: "image too large" }, 413);
      }
      if (await overDailyLimit(request)) {
        return json(request, {
          error: "daily limit reached for this connection; Detect resets tomorrow",
        }, 429);
      }

      const run = (prompt) => env.AI.run(MODEL, {
        messages: [{ role: "user", content: prompt || PROMPT }],
        image,
        max_tokens: 700,
        temperature: 0.2,
      });

      try {
        let result;
        try {
          result = await run();
        } catch (err) {
          // One-time Meta licence step (error 5016): Cloudflare's docs say to
          // send an initial request with prompt "agree", then use as normal.
          // The agree call itself may throw 5016 with a thank-you message —
          // that still registers the agreement, so retry either way.
          if (!String((err && err.message) || err).includes("5016")) throw err;
          try { await env.AI.run(MODEL, { prompt: "agree" }); } catch { /* registered */ }
          result = await run();
        }
        let text = (result && (result.response || result.text)) || "";
        if (!text) return json(request, { error: "empty model reply" }, 502);
        let usage = result.usage || null;
        // Duplicate guard: only spend a second call when the model copied
        // one character's Look+Costume onto another. Keep whichever reply
        // has fewer duplicates; a failed retry keeps the original.
        const duplicates = duplicateCharacterCount(text);
        if (duplicates > 0) {
          try {
            const retry = await run(PROMPT + RETRY_INSTRUCTION);
            const retryText = (retry && (retry.response || retry.text)) || "";
            usage = mergeUsage(usage, retry && retry.usage);
            if (retryText && duplicateCharacterCount(retryText) < duplicates) {
              text = retryText;
            }
          } catch { /* keep original reply */ }
        }
        return json(request, { text, usage });
      } catch (err) {
        const msg = String((err && err.message) || err);
        const quota = /quota|neuron|limit|capacity/i.test(msg);
        return json(request, {
          error: quota
            ? "free Detect quota used up for today; resets tomorrow"
            : "detection failed: " + msg,
        }, quota ? 429 : 502);
      }
    }
    return json(request, { error: "not found" }, 404);
  },
};
