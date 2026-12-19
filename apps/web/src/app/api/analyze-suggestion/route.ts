import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, rateLimit } from "@/lib/auth";
import { errorMessage } from '@/lib/utils/errors';
import { GROQ_TEXT_MODEL } from "@/lib/ai/models";

// We use the admin client so we can read all suggestions regardless of RLS
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: Request) {
  try {
    // These endpoints spend third-party AI credits, so they must not be
    // reachable anonymously.
    const auth = await requireUser();
    if ("response" in auth) return auth.response;

    const limit = rateLimit("analyze-suggestion:" + auth.userId, 8, 60000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const { title, description } = await req.json();

    if (!description) {
      return NextResponse.json(
        { error: "description is required" },
        { status: 400 },
      );
    }
    
    // Fetch the last 100 active suggestions to check for duplicates
    // Using a limit to prevent overloading the AI context window
    const { data: existingSuggestions, error: fetchError } = await supabaseAdmin
      .from('suggestions')
      .select('id, title, description')
      .order('created_at', { ascending: false })
      .limit(100);
      
    if (fetchError || !existingSuggestions || existingSuggestions.length === 0) {
       // If no existing suggestions, it can't be a duplicate
       return NextResponse.json({ isDuplicate: false });
    }

    // Fetch Groq API keys
    const { data: apiKeys, error: keyError } = await supabaseAdmin
      .from("api_keys")
      .select("api_key")
      .eq("service_name", "groq")
      .order("sort_order", { ascending: true });

    if (keyError || !apiKeys || apiKeys.length === 0) {
      return NextResponse.json(
        { error: "No Groq API keys found" },
        { status: 500 },
      );
    }
    
    const existingListStr = existingSuggestions.map(s => `[ID: ${s.id}] Title: ${s.title}\nDesc: ${s.description}`).join('\n\n');

    const systemPrompt = `You are an AI moderator for a local community suggestion board.
Your job is to:
1. Prevent duplicate suggestions
2. Automatically categorize new ones
3. Check if the description lacks actionable context
4. Optionally generate a title

Here is a list of existing suggestions on the board:
${existingListStr}

A user is trying to submit a NEW suggestion:
Title: ${title || "[BLANK - YOU MUST GENERATE ONE]"}
Description: ${description}

First, analyze if the core idea of the NEW suggestion is exactly or very similar to any of the EXISTING suggestions.
If the exact same idea or problem has already been suggested, set "isDuplicate": true, and "duplicateId": <ID of the existing suggestion it matched>.
If it is a completely new or distinct idea, set "isDuplicate": false.

Second, check if the Description lacks actionable context. A good suggestion needs to be specific enough for officials to act on (e.g., location, specific problem). If it is too vague (like "fix the road" or "smells bad"), set "needsMoreContext": true and provide a short, polite 1-sentence "contextFeedback" asking for the specific missing details.

Third, automatically categorize the NEW suggestion into EXACTLY ONE of these 4 categories:
- "Infrastructure" (roads, buildings, lights, physical repairs)
- "Safety" (security, tanods, crime prevention, hazards)
- "Community" (events, social gatherings, programs, outreach)
- "General" (anything else)

Fourth, IF the user's Title is [BLANK - YOU MUST GENERATE ONE], you must generate a short, concise, and professional title (maximum 6 words) based on their Description and include it in the "generatedTitle" field.

You must respond ONLY with a valid JSON object in this exact format:
{
  "isDuplicate": boolean,
  "duplicateId"?: number,
  "needsMoreContext": boolean,
  "contextFeedback"?: string,
  "category": "Infrastructure" | "Safety" | "Community" | "General",
  "generatedTitle"?: string
}

Do not include markdown blocks or any other text. Only the JSON object.`;

    let result = null;
    let lastError = null;

    // Rotate through Groq keys
    for (const keyObj of apiKeys) {
      const apiKey = keyObj.api_key;

      try {
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: GROQ_TEXT_MODEL,
            messages: [
              { role: "system", content: systemPrompt }
            ],
            temperature: 0,
            response_format: { type: "json_object" }
          })
        });

        if (response.status === 429) {
          console.warn("Groq API rate limit hit, trying next key...");
          continue;
        }

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Groq API Error: ${response.status} ${errText}`);
        }

        const data = await response.json();
        const contentText = data.choices?.[0]?.message?.content;
        
        if (!contentText) {
           throw new Error("Empty content in Groq response");
        }

        const raw = contentText.replace(/```json/g, "").replace(/```/g, "").trim();
        result = JSON.parse(raw);
        break; // Success!

      } catch (err) {
        console.error("Error during API request:", errorMessage(err));
        lastError = err;
        continue;
      }
    }

    if (!result) {
      return NextResponse.json(
        { error: "Failed to analyze suggestion", details: errorMessage(lastError) },
        { status: 500 },
      );
    }
    
    if (result.isDuplicate && result.duplicateId) {
      const { data: existingData } = await supabaseAdmin
        .from('suggestions')
        .select('*, author:user_profiles!suggestions_author_id_fkey(full_name)')
        .eq('id', result.duplicateId)
        .single();
        
      if (existingData) {
        result.existingSuggestion = existingData;
      }
    }

    return NextResponse.json(result);

  } catch (err) {
    console.error("Error in analyze-suggestion:", err);
    return NextResponse.json(
      { error: "Internal server error", details: errorMessage(err) },
      { status: 500 },
    );
  }
}
