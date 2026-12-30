export type ChatRole = "system" | "user" | "assistant";

export interface ConversationMessage {
  role: ChatRole;
  content: string;
}

export interface PresetQuestion {
  id: string;
  index: string;
  label: string;
  question: string;
  image: string;
  imageAlt: string;
  caption: string;
  district: string;
}

export const DEFAULT_MODEL = "gemini-helium";
export const DEFAULT_TEMPERATURE = 0.0;
export const DEFAULT_MAX_TOKENS = 100;

export const DEFAULT_SYSTEM_MESSAGE =
  "You are a knowledgeable, concise Parisian tourist guide. Answer traveler questions accurately in plain, welcoming English. Keep every reply brief and practical (under 75 words, within roughly 100 tokens).";

export const HERO_IMAGE = "/src/assets/images/paris_louvre_hero_1798589410084.jpg";

export const PRESET_QUESTIONS: PresetQuestion[] = [
  {
    id: "louvre-eiffel-distance",
    index: "01",
    label: "Driving Distance",
    question:
      "How far away is the Louvre from the Eiffel Tower (in miles) if you are driving?",
    image: "/src/assets/images/paris_eiffel_drive_1798589410420.jpg",
    imageAlt: "View along the River Seine toward the Eiffel Tower in morning light",
    caption: "Fig. 1 — Seine embankment approach from the Louvre toward Champ de Mars.",
    district: "1st to 7th Arrondissement",
  },
  {
    id: "arc-de-triomphe-location",
    index: "02",
    label: "Landmark Location",
    question: "Where is the Arc de Triomphe?",
    image: "/src/assets/images/paris_arc_triomphe_1798589409511.jpg",
    imageAlt: "Arc de Triomphe centered at Place Charles de Gaulle at dawn",
    caption: "Fig. 2 — Place Charles de Gaulle, western anchor of the Axe Historique.",
    district: "8th Arrondissement",
  },
  {
    id: "louvre-artworks",
    index: "03",
    label: "Museum Highlights",
    question: "What are the must-see artworks at the Louvre Museum?",
    image: "/src/assets/images/paris_louvre_gallery_1798589409811.jpg",
    imageAlt: "Sunlit classical painting gallery inside the Louvre Museum",
    caption: "Fig. 3 — Classical European painting galleries beneath the glass skylights.",
    district: "Palais du Louvre",
  },
];

export function buildTypeScriptSnippet(
  systemContent: string,
  temperature: number,
  maxTokens: number
): string {
  const escapedSystem = JSON.stringify(systemContent);
  return `import { GoogleGenAI } from "@google/genai";

// 1. Defining the model and client
const model = "${DEFAULT_MODEL}";
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// 2. Defining the conversation
const questions = [
  "How far away is the Louvre from the Eiffel Tower (in miles) if you are driving?",
  "Where is the Arc de Triomphe?",
  "What are the must-see artworks at the Louvre Museum?",
];

const conversation: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
  {
    role: "system",
    content: ${escapedSystem},
  },
];

// Target configuration: temperature=${temperature.toFixed(1)}, max_tokens=${maxTokens}
// gemini-helium uses minimal thinking & system length control instead of deprecated temperature.
const systemInstruction = \`\${conversation[0].content} Keep replies under \${Math.floor(${maxTokens} * 0.72)} words.\`;

// 3. Creating a conversation loop
for (const question of questions) {
  conversation.push({ role: "user", content: question });

  const interaction = await ai.interactions.create({
    model,
    input: question,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: "minimal",
      ${temperature === 0 ? "seed: 42," : ""}
    },
    store: false,
  });

  conversation.push({
    role: "assistant",
    content: interaction.output_text ?? "",
  });
}

console.log(conversation);`;
}

export function buildPythonSnippet(
  systemContent: string,
  temperature: number,
  maxTokens: number
): string {
  const escapedSystem = JSON.stringify(systemContent);
  return `import os
from google import genai
from google.genai import types

# 1. Defining the model and client
model = "${DEFAULT_MODEL}"
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

# 2. Defining the conversation
questions = [
    "How far away is the Louvre from the Eiffel Tower (in miles) if you are driving?",
    "Where is the Arc de Triomphe?",
    "What are the must-see artworks at the Louvre Museum?",
]

conversation = [
    {
        "role": "system",
        "content": ${escapedSystem},
    }
]

# 3. Creating a conversation loop
for question in questions:
    conversation.append({"role": "user", "content": question})

    response = client.models.generate_content(
        model=model,
        contents=question,
        config=types.GenerateContentConfig(
            system_instruction=conversation[0]["content"],
            temperature=${temperature.toFixed(1)},
            max_output_tokens=${maxTokens},
        ),
    )

    conversation.append({"role": "assistant", "content": response.text})

print(conversation)`;
}
