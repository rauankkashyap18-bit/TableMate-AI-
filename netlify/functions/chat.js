
export const handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Method not allowed" })
    };
  }

  try {
    const API_KEY = process.env.GEMINI_API_KEY;

    if (!API_KEY) {
      throw new Error("GEMINI_API_KEY is missing in Netlify");
    }

    const data = JSON.parse(event.body || "{}");

    let contents = [];

    if (Array.isArray(data.messages)) {
      contents = data.messages
        .filter(m => ["user", "model"].includes(m.role))
        .map(m => ({
          role: m.role,
          parts: [{
            text: String(m.text || m.content || "")
          }]
        }))
        .filter(m => m.parts[0].text.trim());
    } else if (data.message) {
      contents = [{
        role: "user",
        parts: [{ text: String(data.message) }]
      }];
    }

    if (!contents.length) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Message required" })
      };
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + API_KEY,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are TableMate AI, a friendly and helpful restaurant assistant for Royal Bites. Help customers with menu, food recommendations, restaurant information and table booking requests. Be polite, concise and helpful. Never claim a booking is confirmed unless the restaurant confirms it."
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 800
          }
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return {
        statusCode: 502,
        headers,
        body: JSON.stringify({
          error: result.error?.message || "Gemini API request failed"
        })
      };
    }

    const reply = result.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!reply) {
      throw new Error("AI returned an empty response");
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ reply })
    };

  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: error.message || "Internal server error"
      })
    };
  }
};
