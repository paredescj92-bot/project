export {}; // makes this file a module so its top-level names don't clash with other functions

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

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

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function parseTimedTextXml(xml: string): string {
  const texts: string[] = [];
  const re = /<text[^>]*>([\s\S]*?)<\/text>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const line = decodeEntities(m[1].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (line) texts.push(line);
  }
  return texts.join(" ");
}

async function fetchWithTimeout(url: string, ms = 10000): Promise<Response> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "en" },
      signal: c.signal,
    });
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

    const { url } = await req.json();
    const videoId = extractVideoId(String(url ?? ""));
    if (!videoId) {
      return json({ error: "That does not look like a valid YouTube link." }, 400);
    }

    // Title / author via public oEmbed — works without any API key.
    let title = "YouTube lecture";
    let author = "";
    const oembed = await fetchWithTimeout(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
    );
    if (oembed.ok) {
      const meta = await oembed.json();
      title = String(meta.title ?? title).slice(0, 200);
      author = String(meta.author_name ?? "").slice(0, 120);
    }

    // Fetch the watch page and pull the caption track list out of ytInitialPlayerResponse.
    const watch = await fetchWithTimeout(`https://www.youtube.com/watch?v=${videoId}&hl=en`);
    if (!watch.ok) {
      return json({ error: `YouTube returned ${watch.status}. Try again shortly.` }, 502);
    }
    const html = await watch.text();

    const crMatch =
      html.match(/"captionTracks":(\[.*?\])/) ??
      html.match(/&quot;captionTracks&quot;:(\[.*?\])&quot;/);
    if (!crMatch) {
      return json(
        {
          error:
            "No transcript is available for this video (captions may be disabled). Import the slides or notes instead, or paste key points manually.",
        },
        422,
      );
    }

    let tracks: { baseUrl?: string; languageCode?: string; kind?: string }[] = [];
    try {
      tracks = JSON.parse(crMatch[1].replace(/&quot;/g, '"').replace(/\\u0026/g, "&"));
    } catch {
      return json({ error: "Could not read the caption data for this video." }, 502);
    }

    const track =
      tracks.find((t) => t.languageCode === "en" && t.kind !== "asr") ??
      tracks.find((t) => t.languageCode === "en") ??
      tracks[0];
    if (!track?.baseUrl) {
      return json({ error: "No usable caption track was found for this video." }, 422);
    }

    const capUrl = track.baseUrl.replace(/\\u0026/g, "&").replace(/&quot;/g, '"');
    const cap = await fetchWithTimeout(capUrl);
    if (!cap.ok) {
      return json({ error: `Transcript download failed (${cap.status}).` }, 502);
    }

    const transcript = parseTimedTextXml(await cap.text()).slice(0, 15000);
    if (transcript.trim().length < 40) {
      return json({ error: "The transcript for this video came back empty." }, 422);
    }

    return json({
      title,
      author,
      videoId,
      transcript,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error";
    return json({ error: message }, 500);
  }
});
