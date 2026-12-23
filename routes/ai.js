
const express = require("express");
const router = express.Router();

let ai;
const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

function getConfiguredApiKey() {
    const apiKey = process.env.GEMINI_API_KEY;
    return typeof apiKey === "string" ? apiKey.trim() : "";
}

function getErrorStatus(error) {
    const status = error?.status ?? error?.statusCode ?? error?.code;
    return typeof status === "number" ? status : Number(status) || null;
}

// Initialize Gemini
async function getAI() {
    const apiKey = getConfiguredApiKey();

    if (!apiKey) {
        const error = new Error("GEMINI_API_KEY is not configured.");
        error.status = 503;
        throw error;
    }

    if (!ai || ai.apiKey !== apiKey) {
        const { GoogleGenAI } = await import("@google/genai");

        ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
                timeout: 45_000
            }
        });
        ai.apiKey = apiKey;
    }

    return ai;
}

// AI instructions
const systemInstruction = `
You are Wanderlust AI, a friendly travel assistant.

Help users with:
- Travel destinations
- Day-wise travel itineraries
- Trip budgets
- Tourist attractions
- Food and activities
- Travel suggestions

Give simple, useful and friendly answers.
Never invent live hotel prices or availability.
`;

// POST API: /api/ai/chat
router.post("/chat", async (req, res) => {
    try {
        const { message, history = [] } = req.body || {};

        // Validate message
        if (typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                error: "Please enter a message."
            });
        }

        if (message.length > 2000) {
            return res.status(400).json({
                error: "Message is too long."
            });
        }

        // Validate conversation history
        if (!Array.isArray(history) || history.length > 10) {
            return res.status(400).json({
                error: "Invalid conversation history."
            });
        }

        const validHistory = [];
        for (const item of history) {
            if (
                !item ||
                !["user", "model"].includes(item.role) ||
                typeof item.text !== "string" ||
                item.text.length > 2000
            ) {
                return res.status(400).json({
                    error: "Invalid conversation history."
                });
            }

            validHistory.push({
                role: item.role,
                parts: [{ text: item.text }]
            });
        }

        const client = await getAI();

        // Generate Gemini response with retry
        let response;
        const attempts = 3;

        for (let i = 0; i < attempts; i++) {
            try {
                response = await client.models.generateContent({
                    model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
                    contents: [
                        ...validHistory,
                        {
                            role: "user",
                            parts: [{ text: message.trim() }]
                        }
                    ],
                    config: {
                        systemInstruction,
                        maxOutputTokens: 800
                    }
                });

                break;

            } catch (error) {
                if (getErrorStatus(error) !== 503 || i === attempts - 1) {
                    throw error;
                }

                const delay = 1000 * Math.pow(2, i);

                console.log(
                    `Gemini busy. Retrying in ${delay / 1000} seconds...`
                );

                await new Promise(resolve =>
                    setTimeout(resolve, delay)
                );
            }
        }

        // Send AI response
        const replyText = typeof response?.text === "string"
            ? response.text
            : response?.candidates?.[0]?.content?.parts
                ?.map((part) => part?.text || "")
                .join("") || "";

        if (!replyText.trim()) {
            throw new Error("Gemini returned an empty response.");
        }

        res.json({
            reply: replyText.trim()
        });

    } catch (error) {
        console.error("Wanderlust AI Error:", error);

        const status = getErrorStatus(error);

        if (status === 504) {
            return res.status(504).json({
                error: "Gemini took too long to respond. Please try again."
            });
        }

        if (status === 429) {
            return res.status(429).json({
                error: "Gemini is temporarily rate-limited. Please try again in a minute."
            });
        }

        if (status === 503) {
            const apiKeyConfigured = !!getConfiguredApiKey();

            return res.status(503).json({
                error: apiKeyConfigured
                    ? "Gemini is temporarily unavailable. Please try again in a minute."
                    : "Gemini is not configured. Add GEMINI_API_KEY to your .env file and restart the server."
            });
        }

        res.status(500).json({
            error: "Unable to get AI response. Please try again."
        });
    }
});

module.exports = router;
