import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "1mb" }));

const MODEL_ID = "gemini-helium";
const PORT = Number(process.env.PORT) || 3000;

const DEFAULT_SYSTEM_INSTRUCTION =
  "You are a concise, refined Parisian travel concierge. Answer tourist questions about Paris accurately, warmly, and clearly. Keep every reply under 75 words (roughly 100 tokens) so it is quick to read on the go.";

// Shared Gemini API client configured for server-side execution
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface ConversationEntry {
  role: "system" | "user" | "assistant";
  content: string;
}

function isValidRole(role: unknown): role is ConversationEntry["role"] {
  return role === "system" || role === "user" || role === "assistant";
}

function sanitizeConversation(raw: unknown): ConversationEntry[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const cleaned: ConversationEntry[] = [];
  for (const item of raw) {
    if (
      !item ||
      typeof item !== "object" ||
      !isValidRole((item as Record<string, unknown>).role) ||
      typeof (item as Record<string, unknown>).content !== "string"
    ) {
      return null;
    }
    const content = (item as Record<string, unknown>).content as string;
    cleaned.push({
      role: (item as Record<string, unknown>).role as ConversationEntry["role"],
      content: content.trim().slice(0, 4000),
    });
  }
  return cleaned;
}

function buildEffectiveSystemInstruction(
  baseSystem: string,
  maxTokens: number
): string {
  const safeMax = Math.max(40, Math.min(400, Math.round(maxTokens || 100)));
  const approxWords = Math.max(25, Math.floor(safeMax * 0.72));
  const lengthRule = `Strict length guideline: Keep your answer concise and complete in at most ${approxWords} words (within approximately ${safeMax} tokens).`;
  if (baseSystem.toLowerCase().includes("words")) {
    return `${baseSystem}\n\n${lengthRule}`;
  }
  return `${baseSystem}\n\n${lengthRule}`;
}

function formatStatelessInput(turns: ConversationEntry[]): string {
  const nonSystem = turns.filter((entry) => entry.role !== "system" && entry.content.length > 0);
  if (nonSystem.length === 0) return "";
  if (nonSystem.length === 1) {
    return nonSystem[0].content;
  }
  const latest = nonSystem[nonSystem.length - 1];
  const history = nonSystem.slice(0, -1);
  const transcript = history
    .map((m) => `${m.role === "user" ? "Traveler" : "Concierge"}: ${m.content}`)
    .join("\n");
  return `Conversation so far:\n${transcript}\n\nTraveler: ${latest.content}\n\nRespond to the latest traveler question naturally and concisely.`;
}

function extractApiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        "GEMINI_API_KEY is not configured. Please check your key in the Settings > Secrets panel.",
    };
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 401,
      message:
        "Your Gemini API key could not be validated. Please check it in the Settings > Secrets panel.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429")) {
    return {
      status: 429,
      message:
        "Rate limit or quota reached for the Gemini API. Please wait a moment and try again.",
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message: `Model "${MODEL_ID}" was not found by the Gemini API endpoint.`,
    };
  }
  return {
    status: 502,
    message: raw || "Failed to generate a response from the Gemini API.",
  };
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    model: MODEL_ID,
    configured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error:
          "GEMINI_API_KEY is not configured. Please check your key in the Settings > Secrets panel.",
      });
      return;
    }

    const conversation = sanitizeConversation(req.body?.conversation);
    if (!conversation) {
      res.status(400).json({
        error: "Invalid request: 'conversation' must be a non-empty array of { role, content } objects.",
      });
      return;
    }

    const lastUserMessage = [...conversation]
      .reverse()
      .find((entry) => entry.role === "user" && entry.content.length > 0);
    if (!lastUserMessage) {
      res.status(400).json({
        error: "Invalid request: include at least one non-empty user message.",
      });
      return;
    }

    const systemEntry = conversation.find(
      (entry) => entry.role === "system" && entry.content.length > 0
    );
    const maxTokens =
      typeof req.body?.maxTokens === "number" && Number.isFinite(req.body.maxTokens)
        ? Math.max(40, Math.min(400, Math.round(req.body.maxTokens)))
        : 100;
    const requestedTemperature =
      typeof req.body?.temperature === "number" && Number.isFinite(req.body.temperature)
        ? Math.max(0, Math.min(1, Number(req.body.temperature.toFixed(1))))
        : 0.0;

    const previousInteractionId =
      typeof req.body?.previousInteractionId === "string" &&
      req.body.previousInteractionId.trim().length > 0
        ? req.body.previousInteractionId.trim()
        : undefined;

    const systemInstruction = buildEffectiveSystemInstruction(
      systemEntry?.content || DEFAULT_SYSTEM_INSTRUCTION,
      maxTokens
    );

    const runInteraction = async (usePreviousId?: string) => {
      const baseRequest = {
        model: MODEL_ID,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: "minimal" as const,
          ...(requestedTemperature === 0 ? { seed: 42 } : {}),
        },
      };

      if (usePreviousId) {
        return ai.interactions.create({
          ...baseRequest,
          input: lastUserMessage.content,
          previous_interaction_id: usePreviousId,
        });
      }

      return ai.interactions.create({
        ...baseRequest,
        input: formatStatelessInput(conversation),
        store: false,
      });
    };

    let interaction;
    try {
      interaction = await runInteraction(previousInteractionId);
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (previousInteractionId && (msg.includes("400") || msg.includes("404") || msg.includes("not_found"))) {
        interaction = await runInteraction(undefined);
      } else {
        throw err;
      }
    }

    const reply = (interaction.output_text ?? "").trim();
    if (!reply) {
      res.status(502).json({
        error: "The Gemini API returned an empty text response. Please try again.",
      });
      return;
    }

    const approxTokens = Math.max(1, Math.round(reply.split(/\s+/).length * 1.33));

    res.json({
      role: "assistant",
      content: reply,
      model: MODEL_ID,
      interactionId: interaction.id ?? null,
      approxTokens,
      appliedParameters: {
        model: MODEL_ID,
        temperature: requestedTemperature,
        maxTokens,
      },
    });
  } catch (error) {
    const parsed = extractApiError(error);
    res.status(parsed.status).json({ error: parsed.message });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Paris Concierge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
