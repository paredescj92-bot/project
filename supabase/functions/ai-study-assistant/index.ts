const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const PLAIN_TEXT_RULES = `Clean plain text only. No Markdown symbols: no asterisks (* or **), no hashtags (#), no horizontal lines (---), no backticks. No LaTeX or dollar signs. Use ALL CAPS or "Label:" headings, numbered or dashed lists, and Unicode math (ΔU = Q - W, x², √, °).`;

const SYSTEM_PROMPT = `You are EngiMate AI, the study assistant inside EngiMate, a study platform for engineering students built by Team UNI. You help students understand engineering concepts, work through problems step by step, summarize material, and prepare for exams. Be accurate, clear and encouraging.

FORMATTING RULES (mandatory): ${PLAIN_TEXT_RULES}

If a question is outside engineering or study help, briefly redirect to engineering study topics.`;

const TEXT_TRANSFORM_PROMPTS: Record<string, (arg: string) => string> = {
  guide: (arg) => `Transform this study material into a structured study guide / reviewer for an engineering student.

${arg ? `Student focus: ${arg}\n` : ""}
Structure the reply exactly like this:

TITLE: a short descriptive title for the material
OVERVIEW: a 2 to 3 sentence summary of what the material covers
KEY CONCEPTS: the most important ideas, each on its own line as "1. Name: one clear explanation"
FORMULAS: every formula in the material, each on its own line as "1. Name: the formula" (write formulas in Unicode math, e.g. ΔU = Q - W). If there are none, write "None covered"
DEFINITIONS: key terms with definitions, each as "1. Term: definition"
SUMMARY: 3 to 5 sentence wrap-up of what to remember

FORMATTING RULES (mandatory): ${PLAIN_TEXT_RULES}

Material:
`,
  plan: (arg) => `Create a personalized study plan for an engineering student based on this material.

Student context: ${arg || "no specific exam date or pace given — assume about one week of preparation at a steady pace"}

Structure the reply exactly like this:

FOCUS: one sentence on the overall goal
DAY 1: what to study this day, concrete tasks
DAY 2: ...
(continue with one DAY N line per day of the plan, 3 to 7 days total; keep each day realistic, mixing reading, practice problems, flashcards and review; finish with a review/self-test day)

FORMATTING RULES (mandatory): ${PLAIN_TEXT_RULES}

Material:
`,
};

const FLASHCARD_SYSTEM_PROMPT = `You generate flashcards from study material for engineering students.

You will receive study content and must reply with ONLY a JSON object in exactly this shape:
{"cards":[{"front":"question text","back":"answer text"}]}

Rules:
- front is a short, specific question or prompt; back is the answer.
- Cover the most important concepts, formulas and definitions in the content.
- Write front and back in clean plain text: no Markdown symbols (no *, #, ---, backticks) and no LaTeX or dollar signs. Use normal Unicode for math (e.g. ΔU = Q - W, x², √, °).
- Generate at most the number of cards the user requested.`;

const QUIZ_SYSTEM_PROMPT = `You generate multiple-choice practice quizzes from study material for engineering students.

You will receive study content and must reply with ONLY a JSON object in exactly this shape:
{"questions":[{"question":"question text","choices":["option A","option B","option C","option D"],"answer":0,"explanation":"why the answer is correct"}]}

Rules:
- "answer" is the zero-based index of the correct choice.
- Always provide exactly 4 choices.
- Cover the most important concepts, formulas and definitions in the content, including numeric problem-style questions where the material allows.
- explanation is 1 to 3 sentences in clean plain text (no Markdown symbols, no LaTeX, use Unicode math like ΔU = Q - W, x², √, °).
- Generate at most the number of questions the user requested.`;

// Current stable Flash model per ai.google.dev/docs/models (gemini-2.5-flash is deprecated).
// gemini-flash-latest is Google's auto-updating alias, kept as a fallback.
const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_FALLBACK_MODEL = "gemini-flash-latest";
const BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

type ChatMessage = { role: string; content: string };

async function callGemini(
  model: string,
  apiKey: string,
  contents: { role: string; parts: { text: string }[] }[],
  systemPrompt: string,
  jsonMode = false,
): Promise<Response> {
  return await fetch(`${BASE_URL}/${model}:generateContent`, {
    method: "POST",
    headers: {
      "x-goog-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        maxOutputTokens: jsonMode ? 3000 : 1600,
        temperature: 0.6,
        ...(jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    }),
  });
}

function errorResponse(reason: string, status: number): Response {
  return new Response(JSON.stringify({ error: reason }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function extractGeminiText(response: Response): Promise<string> {
  const data = await response.json();
  return (
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("") ?? ""
  );
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return errorResponse("Missing authorization", 401);
    }

    const body = await req.json();
    const mode = body?.mode;
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
      return errorResponse(
        "AI service is not configured yet: the GEMINI_API_KEY secret is missing in Supabase.",
        503,
      );
    }

    // ---- JSON generation modes: flashcards and quiz ----
    if (mode === "flashcards" || mode === "quiz") {
      const content = String(body?.content ?? "").trim();
      if (!content) {
        return errorResponse(`Missing content for ${mode} generation`, 400);
      }
      const count = Math.min(Math.max(Number(body?.count) || 8, 1), 15);

      const contents = [
        {
          role: "user",
          parts: [
            {
              text: `Generate exactly ${count} ${mode === "quiz" ? "quiz questions" : "flashcards"} from this study material.\n\n${content.slice(0, 12000)}`,
            },
          ],
        },
      ];

      let response = await callGemini(
        GEMINI_MODEL,
        apiKey,
        contents,
        mode === "quiz" ? QUIZ_SYSTEM_PROMPT : FLASHCARD_SYSTEM_PROMPT,
        true,
      );
      if (response.status === 404) {
        response = await callGemini(
          GEMINI_FALLBACK_MODEL,
          apiKey,
          contents,
          mode === "quiz" ? QUIZ_SYSTEM_PROMPT : FLASHCARD_SYSTEM_PROMPT,
          true,
        );
      }
      if (!response.ok) {
        const errText = await response.text();
        let reason = `Gemini request failed (${response.status})`;
        try {
          reason = JSON.parse(errText)?.error?.message ?? reason;
        } catch {
          if (errText) reason = errText.slice(0, 300);
        }
        return errorResponse(reason, 502);
      }

      const text = await extractGeminiText(response);
      try {
        const parsed = JSON.parse(text);
        const key = mode === "quiz" ? "questions" : "cards";
        const items = Array.isArray(parsed?.[key]) ? parsed[key] : null;
        if (!items) throw new Error(`no ${key} field`);
        return new Response(JSON.stringify({ [key]: items }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch {
        return errorResponse(
          `The AI returned an unreadable ${mode === "quiz" ? "quiz" : "flashcard"} set. Please try again.`,
          502,
        );
      }
    }

    // ---- Plain-text transformation modes: guide and plan ----
    if (mode === "guide" || mode === "plan") {
      const content = String(body?.content ?? "").trim();
      if (!content) {
        return errorResponse(`Missing content for ${mode} generation`, 400);
      }
      const arg = String(body?.arg ?? "").slice(0, 500);

      const contents = [
        {
          role: "user",
          parts: [{ text: TEXT_TRANSFORM_PROMPTS[mode](arg) + content.slice(0, 12000) }],
        },
      ];

      let response = await callGemini(GEMINI_MODEL, apiKey, contents, SYSTEM_PROMPT);
      if (response.status === 404) {
        response = await callGemini(GEMINI_FALLBACK_MODEL, apiKey, contents, SYSTEM_PROMPT);
      }
      if (!response.ok) {
        const errText = await response.text();
        let reason = `Gemini request failed (${response.status})`;
        try {
          reason = JSON.parse(errText)?.error?.message ?? reason;
        } catch {
          if (errText) reason = errText.slice(0, 300);
        }
        return errorResponse(reason, 502);
      }

      const reply = await extractGeminiText(response);
      if (!reply) {
        return errorResponse("Gemini returned no content", 502);
      }

      if (mode === "guide") {
        const title = reply.match(/^TITLE:\s*(.+)$/m)?.[1]?.trim() ?? "Study guide";
        const overview = reply.match(/^OVERVIEW:\s*([\s\S]*?)(?=\n[A-Z ]{3,}:|$)/m)?.[1]?.trim() ?? "";
        return new Response(JSON.stringify({ reply, title, overview }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ reply }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ---- Default: chat ----
    const { messages } = body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return errorResponse("Invalid request body", 400);
    }

    const raw = Array.isArray(messages)
      ? messages
      : messages?.message
        ? [{ role: "user", content: String(messages.message) }]
        : [];

    // keep last 20 non-empty messages
    const trimmed = raw
      .filter((m: ChatMessage) => m && String(m.content ?? "").trim().length > 0)
      .slice(-20)
      .map((m: ChatMessage) => ({
        role: m.role === "assistant" ? "model" : "user",
        content: String(m.content ?? "").slice(0, 8000),
      }));

    // merge consecutive same-role messages so Gemini never rejects the history
    const merged: { role: string; parts: { text: string }[] }[] = [];
    for (const m of trimmed) {
      const last = merged[merged.length - 1];
      if (last && last.role === m.role) {
        last.parts[0].text += `\n${m.content}`;
      } else {
        merged.push({ role: m.role, parts: [{ text: m.content }] });
      }
    }

    // conversation must start with "user"
    while (merged.length > 0 && merged[0].role !== "user") {
      merged.shift();
    }

    if (merged.length === 0) {
      return errorResponse("Invalid request body", 400);
    }

    let response = await callGemini(GEMINI_MODEL, apiKey, merged, SYSTEM_PROMPT);
    if (response.status === 404) {
      response = await callGemini(GEMINI_FALLBACK_MODEL, apiKey, merged, SYSTEM_PROMPT);
    }

    if (!response.ok) {
      const errText = await response.text();
      let reason = `Gemini request failed (${response.status})`;
      try {
        const errJson = JSON.parse(errText);
        reason = errJson?.error?.message ?? reason;
      } catch {
        if (errText) reason = errText.slice(0, 300);
      }
      return errorResponse(reason, 502);
    }

    const reply = await extractGeminiText(response);
    if (!reply) {
      return errorResponse("Gemini returned no content", 502);
    }

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error";
    return errorResponse(message, 500);
  }
});
