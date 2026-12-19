import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, rateLimit } from "@/lib/auth";
import { errorMessage } from '@/lib/utils/errors';
import { GROQ_TEXT_MODEL } from "@/lib/ai/models";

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

    const limit = rateLimit("improve-suggestion:" + auth.userId, 10, 60000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const { description } = await req.json();

    if (!description) {
      return NextResponse.json({ error: "Description is required" }, { status: 400 });
    }

    const { data: keysData, error: keysError } = await supabaseAdmin
      .from('api_keys')
      .select('api_key')
      .eq('service_name', 'groq')
      .order('sort_order', { ascending: true });
    
    if (keysError || !keysData || keysData.length === 0) {
      return NextResponse.json({ error: "No active API keys found" }, { status: 500 });
    }

    const apiKeys = keysData;
    
    const systemPrompt = `You are a professional assistant helping citizens write clear, actionable community suggestions.
A user will provide a raw, unstructured, or poorly worded suggestion.
Your job is to rewrite it to be extremely professional, clear, detailed, and actionable for community officials.
DO NOT change the core intent, and do not invent specific locations if none are provided (but you can encourage them to add it).
Output ONLY the rewritten text, nothing else. No introductions or formatting markers.`;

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
              { role: "system", content: systemPrompt },
              { role: "user", content: description }
            ],
            temperature: 0.5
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

        result = contentText.trim();
        break; // Success!

      } catch (err) {
        console.error("Error during API request:", errorMessage(err));
        lastError = err;
        continue;
      }
    }

    if (!result) {
      return NextResponse.json(
        { error: "Failed to improve suggestion", details: errorMessage(lastError) },
        { status: 500 },
      );
    }

    return NextResponse.json({ improvedText: result });

  } catch (err) {
    console.error("Error in improve suggestion API:", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
