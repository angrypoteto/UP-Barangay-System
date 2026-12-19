import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser, rateLimit } from "@/lib/auth";
import { errorMessage } from '@/lib/utils/errors';
import { GROQ_TEXT_MODEL } from "@/lib/ai/models";

const AI_USER_ID = "27346da2-2ea7-4ada-a8c4-5b25fab35b8e";

export async function POST(req: Request) {
  try {
    // These endpoints spend third-party AI credits, so they must not be
    // reachable anonymously.
    const auth = await requireUser();
    if ("response" in auth) return auth.response;

    const limit = rateLimit("moderate-post:" + auth.userId, 15, 60000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const { postId, content } = await req.json();

    if (!postId || !content) {
      return NextResponse.json(
        { error: "postId and content are required" },
        { status: 400 },
      );
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    
    // Fetch Groq API keys via the admin client -- api_keys is service-role only.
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

    const systemPrompt = `You are an automated AI moderator for a local community (Barangay) forum.
Your job is to read a community post and determine if the user is actually trying to report an official "Concern" or "Issue" (e.g., broken streetlights, crime, garbage issues, noise complaints, hazards). 

If the post is just casual conversation, an announcement, a question, or a general community update, return {"isConcern": false}.
If the post is clearly a complaint or report of a local issue that the Barangay officials need to address, return {"isConcern": true}.

You must respond ONLY with a valid JSON object in this exact format:
{
  "isConcern": boolean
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
              { role: "system", content: systemPrompt },
              { role: "user", content: `Post Content: ${content}` }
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
        { error: "Failed to analyze post", details: errorMessage(lastError) },
        { status: 500 },
      );
    }

    // If it is a concern, automatically add a comment!
    if (result.isConcern === true) {
      const aiComment = "Hello! It looks like you are reporting a community issue or concern. To ensure our Barangay officials can officially track and resolve this for you, please submit this on the dedicated **Concerns** page instead of the general community feed. Thank you!";
      
      const { error: insertError } = await supabaseAdmin.from('post_comments').insert({
        post_id: postId,
        author_id: AI_USER_ID,
        content: aiComment
      });

      if (insertError) {
         console.error("Failed to insert AI comment:", insertError);
         return NextResponse.json({ error: "Failed to insert comment" }, { status: 500 });
      }

      // Fetch the author of the post so we can notify them
      const { data: postData } = await supabaseAdmin.from('posts').select('author_id').eq('id', postId).single();
      if (postData && postData.author_id) {
        await supabaseAdmin.from('notifications').insert({
          user_id: postData.author_id,
          title: 'Kuya UP',
          message: 'Kuya UP commented on your post.',
          type: 'alert',
          link: '/user_dashboard'
        });
      }

      return NextResponse.json({ action: "comment_added", isConcern: true });
    }

    return NextResponse.json({ action: "ignored", isConcern: false });

  } catch (err) {
    console.error("Error in moderate-post:", err);
    return NextResponse.json(
      { error: "Internal server error", details: errorMessage(err) },
      { status: 500 },
    );
  }
}
