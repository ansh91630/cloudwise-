import { NextResponse } from "next/server";
import { validateWorkloadInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT = `Convert the user's plain-English cloud workload description into STRICT JSON with ONLY these keys:
- "name": short string (<= 60 chars)
- "users": positive integer
- "hourlyRps": array of exactly 24 non-negative numbers (index 0 = 00:00, index 23 = 23:00)
- "storageGb": non-negative number
- "dataOutGb": non-negative number
- "needsOsControl": boolean
- "dataMustStayOnCampus": boolean
- "sharedWithOtherColleges": boolean
Respond with raw JSON only (no markdown fences, no commentary). Make sensible defaults for unspecified details.`;

/**
 * BONUS: POST /api/parse-workload
 * Converts plain English into validated CloudWise form fields server-side
 * using a free, card-free API (Groq or Google AI Studio Gemini).
 * Manual entry always works even when no API key is configured.
 */
export async function POST(request: Request) {
  let description = "";
  try {
    const body = (await request.json()) as { description?: unknown };
    if (typeof body?.description === "string") {
      description = body.description.trim();
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (description.length < 5 || description.length > 1000) {
    return NextResponse.json(
      { error: "Describe your workload in 5 to 1000 characters." },
      { status: 400 }
    );
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (!groqKey && !geminiKey) {
    return NextResponse.json(
      {
        error:
          "Optional AI helper is not configured (set GROQ_API_KEY or GEMINI_API_KEY in .env.local). Manual entry below works normally.",
        code: "AI_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    let rawText = "";

    if (groqKey) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          temperature: 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: description },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`Groq API returned ${res.status}`);
      }
      const json = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      rawText = json.choices?.[0]?.message?.content ?? "";
    } else if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              { parts: [{ text: `${SYSTEM_PROMPT}\n\nWorkload: ${description}` }] },
            ],
            generationConfig: {
              temperature: 0,
              responseMimeType: "application/json",
            },
          }),
        }
      );
      if (!res.ok) {
        throw new Error(`Gemini API returned ${res.status}`);
      }
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    }

    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/, "")
      .trim();

    const parsed = JSON.parse(cleaned) as unknown;
    const validation = validateWorkloadInput(parsed);
    if (!validation.ok) {
      return NextResponse.json(
        {
          error: `AI output did not pass validation (${validation.error}). Please enter fields manually.`,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ workload: validation.data }, { status: 200 });
  } catch (err) {
    console.error("POST /api/parse-workload failed:", err);
    return NextResponse.json(
      {
        error:
          "Could not reach the optional AI parser right now. Manual entry below still works normally.",
      },
      { status: 502 }
    );
  }
}
