
export type ProviderName = "gemini" | "groq" | "openrouter";

export type MultiProviderInput = {
  prompt: string;
  extractedText?: string;
  inlineFile?: {
    mimeType: string;
    base64: string;
    fileName: string;
  };
};

export type MultiProviderResult = {
  provider: ProviderName;
  rawText: string;
};

const GEMINI_FALLBACK_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
];

const GROQ_FALLBACK_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
];

const OPENROUTER_FALLBACK_MODELS = [
  "openrouter/free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "google/gemma-3-27b-it:free",
];

// Model berikut tidak digunakan melalui jalur API Google AI Studio
// yang memakai generativelanguage.googleapis.com.
const UNSUPPORTED_AI_STUDIO_MODELS = new Set([
  "gemini-4-hydrogen",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
]);

function uniqueModels(
  envValue: string | undefined,
  defaults: string[]
): string[] {
  const custom = (envValue || "")
    .split(",")
    .map((model) => model.trim())
    .filter(Boolean);

  return Array.from(new Set([...custom, ...defaults]));
}

/**
 * Melakukan fetch dengan timeout yang tetap aktif
 * sampai seluruh response body selesai dibaca.
 */
async function fetchTextWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<{
  response: Response;
  body: string;
}> {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
    });

    const body = await response.text();

    return {
      response,
      body,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Mengambil teks dari berbagai format respons Gemini Interactions API.
 */
function extractGeminiText(
  data: Record<string, unknown>
): string | null {
  // Format Interactions API terbaru.
  const steps = Array.isArray(data.steps)
    ? data.steps
    : [];

  const stepTexts: string[] = [];

  for (const step of steps) {
    if (!step || typeof step !== "object") continue;

    const record = step as Record<string, unknown>;

    if (record.type !== "model_output") continue;

    const content = Array.isArray(record.content)
      ? record.content
      : [];

    for (const item of content) {
      if (!item || typeof item !== "object") continue;

      const part = item as Record<string, unknown>;

      if (
        part.type === "text" &&
        typeof part.text === "string"
      ) {
        stepTexts.push(part.text);
      }
    }
  }

  if (stepTexts.length > 0) {
    const result = stepTexts.join("").trim();

    if (result) return result;
  }

  // Format respons Interactions API versi sebelumnya.
  const outputs = Array.isArray(data.outputs)
    ? data.outputs
    : [];

  for (let i = outputs.length - 1; i >= 0; i--) {
    const item = outputs[i];

    if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;

      if (
        typeof record.text === "string" &&
        record.text.trim()
      ) {
        return record.text.trim();
      }
    }
  }

  if (
    typeof data.output === "string" &&
    data.output.trim()
  ) {
    return data.output.trim();
  }

  // Format GenerateContent API.
  const candidates = Array.isArray(data.candidates)
    ? data.candidates
    : [];

  const firstCandidate = candidates[0];

  const content =
    firstCandidate && typeof firstCandidate === "object"
      ? (firstCandidate as Record<string, unknown>).content
      : null;

  const parts =
    content && typeof content === "object"
      ? (content as Record<string, unknown>).parts
      : [];

  if (Array.isArray(parts)) {
    const joined = parts
      .map((part) => {
        if (!part || typeof part !== "object") return "";

        const record = part as Record<string, unknown>;

        return typeof record.text === "string"
          ? record.text
          : "";
      })
      .join("")
      .trim();

    if (joined) return joined;
  }

  return null;
}

/**
 * Provider 1: Gemini melalui Google AI Studio.
 */
async function tryGemini(
  input: MultiProviderInput
): Promise<string | null> {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    ""
  ).trim();

  if (!apiKey) {
    console.warn("[Gemini] API key belum dikonfigurasi.");
    return null;
  }

  const configuredModels = uniqueModels(
    process.env.GEMINI_MODEL,
    GEMINI_FALLBACK_MODELS
  );

  const models = configuredModels.filter((model) => {
    if (UNSUPPORTED_AI_STUDIO_MODELS.has(model)) {
      console.warn(
        `[Gemini:${model}] dilewati karena tidak digunakan melalui endpoint Google AI Studio ini.`
      );

      return false;
    }

    return true;
  });

  if (models.length === 0) {
    console.warn("[Gemini] Tidak ada model yang dapat dicoba.");
    return null;
  }

  const attachmentType = input.inlineFile?.mimeType.startsWith(
    "image/"
  )
    ? "image"
    : "document";

  const payloadInput: unknown = input.inlineFile
    ? [
        {
          type: "text",
          text: input.prompt,
        },
        {
          type: attachmentType,
          mime_type: input.inlineFile.mimeType,
          data: input.inlineFile.base64,
        },
      ]
    : input.prompt;

  for (const model of models) {
    try {
      console.info(`[Gemini:${model}] memulai permintaan...`);

      const { response, body } = await fetchTextWithTimeout(
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            model,
            input: payloadInput,
          }),
        },
        60000
      );

      if (!response.ok) {
        console.warn(
          `[Gemini:${model}] gagal (${response.status}):`,
          body.slice(0, 500)
        );

        continue;
      }

      let data: Record<string, unknown>;

      try {
        data = JSON.parse(body) as Record<string, unknown>;
      } catch {
        console.warn(
          `[Gemini:${model}] respons bukan JSON valid.`
        );

        continue;
      }

      const text = extractGeminiText(data);

      if (text) {
        console.info(`[Gemini:${model}] berhasil.`);
        return text;
      }

      console.warn(
        `[Gemini:${model}] tidak menghasilkan teks respons.`
      );
    } catch (error) {
      console.warn(
        `[Gemini:${model}] error/timeout:`,
        error
      );
    }
  }

  console.warn("[Gemini] Semua model Gemini gagal.");

  return null;
}

/**
 * Provider Groq dan OpenRouter.
 */
async function tryOpenAiCompatible(params: {
  provider: "groq" | "openrouter";
  url: string;
  apiKey: string;
  models: string[];
  input: MultiProviderInput;
  extraHeaders?: Record<string, string>;
}): Promise<string | null> {
  if (!params.apiKey) {
    console.warn(
      `[${params.provider}] API key belum dikonfigurasi.`
    );

    return null;
  }

  const {
    prompt,
    extractedText,
    inlineFile,
  } = params.input;

  const isImage = Boolean(
    inlineFile?.mimeType.startsWith("image/")
  );

  // Groq dan OpenRouter tidak menerima PDF langsung
  // melalui alur kompatibilitas OpenAI ini.
  if (
    inlineFile?.mimeType === "application/pdf" &&
    (!extractedText || extractedText.trim().length < 20)
  ) {
    console.warn(
      `[${params.provider}] dilewati karena PDF belum memiliki teks hasil ekstraksi.`
    );

    return null;
  }

  const textPrompt = extractedText
    ? `${prompt}\n\nTeks Materi:\n${extractedText.slice(0, 14000)}`
    : prompt;

  const userContent: unknown =
    isImage && inlineFile
      ? [
          {
            type: "text",
            text: textPrompt,
          },
          {
            type: "image_url",
            image_url: {
              url: `data:${inlineFile.mimeType};base64,${inlineFile.base64}`,
            },
          },
        ]
      : textPrompt;

  for (const model of params.models) {
    try {
      console.info(
        `[${params.provider}:${model}] memulai permintaan...`
      );

      const { response, body } = await fetchTextWithTimeout(
        params.url,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${params.apiKey}`,
            ...(params.extraHeaders || {}),
          },
          body: JSON.stringify({
            model,
            temperature: 0.25,
            messages: [
              {
                role: "system",
                content:
                  "Kamu adalah asisten belajar SUMUHUN. Jawab selalu dalam format JSON valid yang rapi dan sesuai isi materi.",
              },
              {
                role: "user",
                content: userContent,
              },
            ],
          }),
        },
        30000
      );

      if (!response.ok) {
        console.warn(
          `[${params.provider}:${model}] gagal (${response.status}):`,
          body.slice(0, 500)
        );

        continue;
      }

      let data: {
        choices?: Array<{
          message?: {
            content?: string;
          };
        }>;
      };

      try {
        data = JSON.parse(body);
      } catch {
        console.warn(
          `[${params.provider}:${model}] respons bukan JSON valid.`
        );

        continue;
      }

      const content = data?.choices?.[0]?.message?.content;

      if (typeof content === "string" && content.trim()) {
        console.info(
          `[${params.provider}:${model}] berhasil.`
        );

        return content.trim();
      }

      console.warn(
        `[${params.provider}:${model}] respons tidak memiliki teks.`
      );
    } catch (error) {
      console.warn(
        `[${params.provider}:${model}] error/timeout:`,
        error
      );
    }
  }

  console.warn(
    `[${params.provider}] semua model gagal.`
  );

  return null;
}

/**
 * Sistem Multi-Provider AI SUMUHUN.
 *
 * Urutan:
 * 1. Gemini
 * 2. Groq
 * 3. OpenRouter
 */
export async function runMultiProviderAnalysis(
  input: MultiProviderInput
): Promise<MultiProviderResult | null> {
  // Provider 1: Gemini.
  const geminiText = await tryGemini(input);

  if (geminiText) {
    return {
      provider: "gemini",
      rawText: geminiText,
    };
  }

  console.warn(
    "[MultiProvider] Gemini gagal. Beralih ke Groq..."
  );

  // Provider 2: Groq.
  const groqKey = (
    process.env.GROQ_API_KEY || ""
  ).trim();

  const groqText = await tryOpenAiCompatible({
    provider: "groq",
    url: "https://api.groq.com/openai/v1/chat/completions",
    apiKey: groqKey,
    models: uniqueModels(
      process.env.GROQ_MODEL,
      GROQ_FALLBACK_MODELS
    ),
    input,
  });

  if (groqText) {
    return {
      provider: "groq",
      rawText: groqText,
    };
  }

  console.warn(
    "[MultiProvider] Groq gagal. Beralih ke OpenRouter..."
  );

  // Provider 3: OpenRouter.
  const openRouterKey = (
    process.env.OPENROUTER_API_KEY || ""
  ).trim();

  const openRouterText = await tryOpenAiCompatible({
    provider: "openrouter",
    url: "https://openrouter.ai/api/v1/chat/completions",
    apiKey: openRouterKey,
    models: uniqueModels(
      process.env.OPENROUTER_MODEL,
      OPENROUTER_FALLBACK_MODELS
    ),
    input,
    extraHeaders: {
      "X-Title": "SUMUHUN Learning Platform",
    },
  });

  if (openRouterText) {
    return {
      provider: "openrouter",
      rawText: openRouterText,
    };
  }

  console.error(
    "[MultiProvider] Semua provider AI gagal memberikan respons."
  );

  return null;
}
