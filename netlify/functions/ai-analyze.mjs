// Netlify Serverless Function — AI Weather Analysis
// Calls Anthropic API with web search enabled

export default async (req) => {
  // CORS headers
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });

  const apiKey = Netlify.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY not configured" }), { status: 500, headers });
  }

  try {
    const { prompt, context, siteData, site, horizon } = await req.json();

    const systemPrompt = `Kamu adalah AI Weather Advisor untuk perusahaan pertambangan batubara open pit di Kalimantan Timur (PT Berau Coal).

KONTEKS OPERASIONAL:
${context || "Perusahaan tambang batubara dengan 7 site operasional."}

INSTRUKSI:
- Berikan TEPAT 4-5 rekomendasi operasional spesifik dalam bahasa Indonesia
- Gunakan web search untuk cari info cuaca terkini di Kalimantan Timur/Berau jika relevan
- Balas HANYA dalam format JSON array, tanpa markdown, tanpa backtick
- Format: [{"title":"Judul singkat","desc":"Penjelasan detail 1-2 kalimat."}]
- Fokus: hauling, dewatering, K3/safety, produksi, slope stability
- Spesifik dengan angka dari data forecast yang diberikan
- Jika ada info cuaca terkini dari web, integrasikan ke rekomendasi`;

    const userMessage = `Analisis data forecast berikut untuk site ${site} (horizon: ${horizon}) dan berikan rekomendasi operasional:

Data Forecast:
${JSON.stringify(siteData)}

Berikan rekomendasi operasional dalam format JSON array.`;

    const body = {
      model: "claude-sonnet-4-20250514",
      max_tokens: 1500,
      system: systemPrompt,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
      messages: [{ role: "user", content: userMessage }],
    };

    const resp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });

    const data = await resp.json();

    if (!resp.ok) {
      return new Response(JSON.stringify({ error: data.error?.message || "API error", status: resp.status }), { status: resp.status, headers });
    }

    // Extract text from response (may have multiple content blocks due to web search)
    const textBlocks = (data.content || []).filter(c => c.type === "text").map(c => c.text);
    const fullText = textBlocks.join("\n");

    // Try to parse as JSON array
    let recommendations;
    try {
      const cleaned = fullText.replace(/```json|```/g, "").trim();
      recommendations = JSON.parse(cleaned);
    } catch {
      // If not valid JSON, wrap in a single recommendation
      recommendations = [{ title: "Analisis AI", desc: fullText }];
    }

    return new Response(JSON.stringify({ recommendations, model: data.model, usage: data.usage }), { status: 200, headers });

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers });
  }
};

export const config = { path: "/api/ai-analyze" };
