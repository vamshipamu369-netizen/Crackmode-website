// Deploy with: supabase functions deploy crackmode-study-assistant
// Set secret: supabase secrets set OPENAI_API_KEY=...
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const auth = request.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const client = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: auth } } });
  const { data: userData, error: authError } = await client.auth.getUser(token);
  if (authError || !userData.user) return Response.json({ error: "Sign in required." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const question = String(body.question || "").trim().slice(0, 3000);
  if (!question) return Response.json({ error: "Enter a study question." }, { status: 400 });
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return Response.json({ error: "AI provider key is not configured." }, { status: 503 });
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("OPENAI_MODEL") || "gpt-4.1-mini",
      messages: [
        { role: "system", content: "You are CrackMode's exam-preparation tutor. Explain accurately in clear, student-friendly language. If a fact may be current or uncertain, say so. For practice questions, include an answer key and short explanations. For study plans, make a realistic schedule and ask for missing exam/date constraints when essential." },
        { role: "user", content: question }
      ],
      temperature: 0.4,
      max_tokens: 1400
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) return Response.json({ error: "AI provider request failed." }, { status: 502 });
  return Response.json({ answer: result.choices?.[0]?.message?.content || "No answer was generated." });
});
