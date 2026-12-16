export {}; // makes this file a module so its top-level names don't clash with other functions

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Transcripts come from the Supadata API (https://docs.supadata.ai). YouTube blocks
// direct scraping from cloud IPs (HTTP 429), so we don't fetch youtube.com ourselves.
// Set the key with:  supabase secrets set SUPADATA_API_KEY=...
const SUPADATA_URL = "https://api.supadata.ai/v1/transcript";
const MAX_TRANSCRIPT_CHARS = 15000;

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      return url.pathname.slice(1).split("/")[0] || null;
    }
    if (url.searchParams.get("v")) return url.searchParams.get("v");
    const m = url.pathname.match(/\/(shorts|embed|live|v)\/([a-zA-Z0-9_-]{11})/);
    return m ? m[2] : null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 25000): Promise<Response> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: c.signal });
  } finally {
    clearTimeout(t);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (!req.headers.get("Authorization")) {
      return json({ error: "Missing authorization" }, 401);
    }

    const apiKey = Deno.env.get("SUPADATA_API_KEY");
    if (!apiKey) {
      console.error("SUPADATA_API_KEY is not set");
      return json({ error: "Video import is not configured on the server yet." }, 500);
    }

    const { url } = await req.json();
    const videoId = extractVideoId(String(url ?? ""));
    if (!videoId) {
      return json({ error: "That does not look like a valid YouTube link." }, 400);
    }
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

    // Title / author via public oEmbed — best effort, the transcript is what matters.
    let title = "YouTube lecture";
    let author = "";
    try {
      const oembed = await fetchWithTimeout(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
        {},
        8000,
      );
      if (oembed.ok) {
        const meta = await oembed.json();
        title = String(meta.title ?? title).slice(0, 200);
        author = String(meta.author_name ?? "").slice(0, 120);
      }
    } catch {
      // keep the defaults
    }

    // mode=native: only fetch existing captions (no paid AI generation, no async job).
    const params = new URLSearchParams({ url: watchUrl, text: "true", lang: "en", mode: "native" });
    const res = await fetchWithTimeout(`${SUPADATA_URL}?${params}`, {
      headers: { "x-api-key": apiKey },
    });
    const body = await res.json().catch(() => ({}));

    // Supadata answers 206 + `transcript-unavailable` when a video has no captions.
    if (res.status === 206 || body?.error === "transcript-unavailable") {
      return json(
        {
          error:
            "No transcript is available for this video (captions may be disabled). Import the slides or notes instead, or paste key points manually.",
        },
        422,
      );
    }
    if (res.status === 401 || res.status === 403) {
      console.error("Supadata rejected the API key:", body?.error);
      return json({ error: "Video import is not configured correctly on the server." }, 500);
    }
    if (res.status === 429 || body?.error === "limit-exceeded") {
      console.error("Supadata limit exceeded:", body?.message);
      return json(
        { error: "Video import is busy or out of credits (Supadata limit reached). Try again later.", upstream: body?.error ?? res.status },
        502,
      );
    }
    if (!res.ok) {
      console.error("Supadata error:", res.status, body?.error, body?.message);
      const detail = [body?.error, body?.message].filter(Boolean).join(": ");
      return json(
        {
          error: `The transcript service failed (HTTP ${res.status}${detail ? `, ${detail}` : ""}). Try again shortly.`,
          upstream: body?.error ?? res.status,
        },
        502,
      );
    }

    const transcript = String(body?.content ?? "").slice(0, MAX_TRANSCRIPT_CHARS);
    if (transcript.trim().length < 40) {
      return json({ error: "The transcript for this video came back empty." }, 422);
    }

    return json({ title, author, videoId, transcript });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error";
    return json({ error: message }, 500);
  }
});
