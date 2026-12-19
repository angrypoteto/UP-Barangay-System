import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, rateLimit } from "@/lib/auth";
import { errorMessage } from '@/lib/utils/errors';
import { GEMINI_VISION_MODEL, GROQ_TEXT_MODEL } from "@/lib/ai/models";

// Use admin client for fetching all concerns bypassing RLS
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

/** A single part of a Gemini `contents` entry: either text or inline image data. */
type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

export async function POST(req: Request) {
  try {
    // These endpoints spend third-party AI credits, so they must not be
    // reachable anonymously.
    const auth = await requireUser();
    if ("response" in auth) return auth.response;

    const limit = rateLimit("analyze-concern:" + auth.userId, 8, 60000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const { title, description, images } = await req.json();

    if (!title || !description) {
      return NextResponse.json(
        { error: "Title and description are required" },
        { status: 400 },
      );
    }

    const hasImages = images && images.length > 0;
    const serviceName = hasImages ? "gemini" : "groq";

    // Fetch the last 100 active concerns for duplication checking
    const { data: existingConcerns, error: fetchError } = await supabaseAdmin
      .from('concerns')
      .select('id, title, description, submitter_id, status, user_profiles!concerns_submitter_id_fkey(full_name)')
      .order('created_at', { ascending: false })
      .limit(100);

    if (fetchError) {
      // Not fatal: duplicate detection degrades to "no existing concerns"
      // rather than failing the whole analysis, but it should be visible.
      console.error('Could not load concerns for duplicate check:', fetchError.message);
    }

    const existingListStr = (existingConcerns && existingConcerns.length > 0)
      ? existingConcerns
          .map((c) => {
            // postgrest-js types a to-one embed as an array; PostgREST sends a
            // single object. Accept either rather than asserting one shape.
            const profile = Array.isArray(c.user_profiles) ? c.user_profiles[0] : c.user_profiles;
            const submitter = profile?.full_name || 'Unknown';
            return `[ID: ${c.id}] [Submitter: ${submitter}] Title: ${c.title}\nDesc: ${c.description}`;
          })
          .join('\n\n')
      : "No existing concerns.";

    // Get API Keys. api_keys is service-role only (RLS denies all client
    // access), so this must use the admin client rather than the cookie client.
    const { data: apiKeys, error: keyError } = await supabaseAdmin
      .from("api_keys")
      .select("api_key")
      .eq("service_name", serviceName)
      .order("sort_order", { ascending: true });

    if (keyError || !apiKeys || apiKeys.length === 0) {
      return NextResponse.json(
        { error: `No ${serviceName} API keys found` },
        { status: 500 },
      );
    }

    const systemPrompt = `You are an AI assistant for a Barangay (local community) management system.
Your job is to analyze a citizen's reported concern, categorize it, and prevent duplicate submissions.

Here is a list of existing concerns on the board:
${existingListStr}

A user is trying to submit a NEW concern:
Title: ${title}
Description: ${description}

INSTRUCTIONS:
1. Prevent Duplicates: Analyze if the core idea/problem of the NEW concern is exactly or very similar to any EXISTING concerns.
If the exact same problem has already been reported, YOU MUST set "isDuplicate": true, and "duplicateId": <ID of the existing concern it matched>.
If it is a new or distinct problem, set "isDuplicate": false.
CRITICAL: Do NOT just mention the duplication in the summary. You MUST set the "isDuplicate" boolean field to true!

2. Check Context: If the Description lacks actionable context (e.g., location, specific details), set "needsMoreContext": true and provide a short, polite 1-sentence "contextFeedback" asking for the specific missing details. Otherwise, set "needsMoreContext": false.

3. Check Nonsense: If the Title or Description is gibberish, random keyboard smashing (e.g. "fdgdfgfd"), or clearly nonsensical, set "isNonsense": true. Otherwise, set "isNonsense": false.

4. Categorization: Categorize the concern into ONE of these allowed categories: 'Infrastructure', 'Peace & Order', 'Sanitation', 'Health', 'Social Services', 'Environment', 'Others'.
Priority allowed: 'Low', 'Medium', 'High', 'Urgent'.

5. Summary: Provide a short summary explaining why this category and priority were chosen. If an image is attached, describe how the image factored into your decision. If it is a duplicate, explain that it is a duplicate of the concern submitted by [Submitter's Name], do NOT use the ID number in the summary text.

You must respond ONLY with a valid JSON object in the exact format:
{
  "isDuplicate": boolean,
  "duplicateId"?: number,
  "needsMoreContext": boolean,
  "contextFeedback"?: string,
  "isNonsense": boolean,
  "category": "Chosen Category",
  "priority": "Chosen Priority",
  "summary": "Summary text here"
}

Do not include markdown blocks or any other text. Only the JSON object.`;

    let result = null;
    let lastError = null;

    for (const keyObj of apiKeys) {
      const apiKey = keyObj.api_key;

      try {
        if (!hasImages) {
          // --- GROQ (TEXT ONLY) ---
          const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${apiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: GROQ_TEXT_MODEL,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Title: ${title}\nDescription: ${description}` }
              ],
              temperature: 0,
              response_format: { type: "json_object" }
            })
          });

          if (response.status === 429) {
            console.warn("Groq API rate limit hit on key, trying next...");
            continue;
          }

          if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Groq API Error: ${response.status} ${errText}`);
          }

          const data = await response.json();
          const contentText = data.choices?.[0]?.message?.content;
          
          if (!contentText) throw new Error("No content found in Groq response.");
          
          let parsed = false;
          const raw = contentText.replace(/```json/g, "").replace(/```/g, "").trim();
          try { result = JSON.parse(raw); parsed = true; break; } catch { throw new Error("Failed to parse JSON from Groq. Raw: " + contentText); }

        } else {
          // --- GEMINI (IMAGES) ---
          const model = GEMINI_VISION_MODEL;
          const contents = [];
          const parts: GeminiPart[] = [{ text: `Title: ${title}\nDescription: ${description}` }];

          for (const img of images) {
            const match = img.match(/^data:(image\/\w+);base64,(.+)$/);
            if (match) {
              parts.push({
                inlineData: {
                  mimeType: match[1],
                  data: match[2],
                },
              });
            }
          }

          contents.push({ role: "user", parts: parts });

          const payload = {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: contents,
            generationConfig: { temperature: 0, responseMimeType: "application/json" },
          };

          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            },
          );

          if (response.status === 429) {
            console.warn("Gemini API rate limit hit on key, trying next...");
            continue;
          }

          if (!response.ok) {
            const currentResponseText = await response.text();
            throw new Error(`Gemini API Error: ${response.status} ${currentResponseText}`);
          }

          const data = await response.json();
          const contentText = data.candidates?.[0]?.content?.parts?.[0]?.text;

          if (!contentText) throw new Error("No contentText found in Gemini response");

          let parsed = false;
          const raw = contentText.replace(/```json/g, "").replace(/```/g, "").trim();
          try { result = JSON.parse(raw); parsed = true; break; } catch { throw new Error("Failed to parse JSON from Gemini. Raw: " + contentText); }
        }
      } catch (err) {
        console.error("Error during API request:", errorMessage(err));
        
        // Handle Fallback for Gemini images here if needed
        const isServerError = errorMessage(err).includes("503") || errorMessage(err).includes("500") || errorMessage(err).includes("502") || errorMessage(err).includes("504") || errorMessage(err).includes("429");
        if (hasImages && !isServerError) {
          console.warn("Falling back to text-only analysis on Gemini due to error...");
          try {
            const model = GEMINI_VISION_MODEL;
            const textOnlyPayload = {
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: "user", parts: [{ text: `Title: ${title}\nDescription: ${description}` }] }],
              generationConfig: { temperature: 0, responseMimeType: "application/json" },
            };

            const retryResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(textOnlyPayload) });
            if (!retryResponse.ok) throw new Error(`Gemini Fallback API Error: ${retryResponse.status}`);
            
            const retryData = await retryResponse.json();
            const retryContentText = retryData.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!retryContentText) throw new Error("No content in fallback");
            
            const raw = retryContentText.replace(/```json/g, "").replace(/```/g, "").trim();
            result = JSON.parse(raw);
            break; // Success!
          } catch(fallbackErr) {
             console.error("Fallback failed", fallbackErr);
             lastError = fallbackErr;
             continue;
          }
        }

        lastError = err;
        continue;
      }
    }

    if (!result) {
      return NextResponse.json(
        { error: "Failed to analyze concern", details: errorMessage(lastError) },
        { status: 500 },
      );
    }
    
    // If it's a duplicate, fetch the existing concern details to return to the UI
    if (result.isDuplicate && result.duplicateId) {
      const { data: existingConcern } = await supabaseAdmin
        .from('concerns')
        .select('*, author:user_profiles!concerns_submitter_id_fkey(full_name, avatar_url)')
        .eq('id', result.duplicateId)
        .single();
        
      if (existingConcern) {
        result.existingConcern = existingConcern;
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Error in analyze-concern:", err);
    return NextResponse.json(
      { error: "Internal server error", details: errorMessage(err) },
      { status: 500 },
    );
  }
}
