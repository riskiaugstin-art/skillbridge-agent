
import {AsyncLocalStorage} from "node:async_hooks";
import {reserveAI} from "../security/ai-budget";
const actor=new AsyncLocalStorage<string>();
export type ProviderName = "gemini" | "groq" | "openrouter";

export type InlineVisualImage = {
  pageNumber: number;
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  base64: string;
};

export type MultiProviderInput = {
  actorId:string;
  prompt: string;
  interactive?: boolean;
  extractedText?: string;
  inlineImages?: InlineVisualImage[];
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
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "llama-3.3-70b-versatile",
];

const OPENROUTER_FALLBACK_MODELS = [
  "openrouter/free",
];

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
    .map((model) => model.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);

  return Array.from(new Set([...custom, ...defaults]));
}

/**
 * Menyatukan instruksi dan seluruh materi.
 * Tidak memotong teks berdasarkan jumlah karakter.
 */
function buildCompleteTextPrompt(
  input: MultiProviderInput
): string {
  const prompt = input.prompt.trim();
  const extractedText = input.extractedText?.trim();

  if (!extractedText) {
    return prompt;
  }

  return [
    prompt,
    "Berikut adalah seluruh teks materi hasil ekstraksi dokumen.",
    "Gunakan seluruh isi teks ini sebagai sumber analisis.",
    "Jangan mengabaikan bagian akhir atau bagian tertentu dari materi.",
    "Jangan mengarang isi yang tidak tersedia dalam teks.",
    "--- MULAI ISI MATERI ---",
    extractedText,
    "--- AKHIR ISI MATERI ---",
  ].join("\n\n");
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
    if(!reserveAI(actor.getStore()??""))throw Error("Kuota AI tidak tersedia");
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

function isTemporaryHttpError(status: number): boolean {
  return [
    408,
    425,
    429,
    500,
    502,
    503,
    504,
  ].includes(status);
}

/**
 * Mengambil teks dari respons Gemini.
 */
function extractGeminiText(
  data: Record<string, unknown>
): string | null {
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
 * Provider Gemini dengan dukungan teks dan gambar halaman PDF.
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

  const completePrompt = buildCompleteTextPrompt(input);
  const inlineImages = input.inlineImages || [];

  /**
   * Gemini Interactions API menerima array input multimodal.
   * Setiap gambar diberi keterangan nomor halaman agar
   * informasi visual tetap terhubung dengan sumbernya.
   */
  const payloadInput: unknown = [
    {
      type: "text",
      text: completePrompt,
    },
    ...inlineImages.flatMap((image) => [
      {
        type: "text",
        text: `Gambar sumber materi halaman ${image.pageNumber}. Analisis gambar ini sebagai bagian dari halaman tersebut.`,
      },
      {
        type: "image",
        mime_type: image.mimeType,
        data: image.base64,
      },
    ]),
  ];

  if (inlineImages.length > 0) {
    console.info(
      `[Gemini] Mengirim ${inlineImages.length} gambar halaman untuk analisis multimodal.`
    );
  }

  for (const model of input.interactive ? models.slice(0,1) : models) {
    for (let attempt = 1; attempt <= (input.interactive ? 1 : 2); attempt++) {
      try {
        console.info(
          `[Gemini:${model}] memulai permintaan (percobaan ${attempt}/2)...`
        );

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
          input.interactive ? 11000 : 90000
        );

        if (!response.ok) {
          console.warn(
            `[Gemini:${model}] gagal (${response.status}):`,
            body.slice(0, 500)
          );

          if (
            isTemporaryHttpError(response.status) &&
            attempt === 1
          ) {
            await wait(1500);
            continue;
          }

          break;
        }

        let data: Record<string, unknown>;

        try {
          data = JSON.parse(body) as Record<string, unknown>;
        } catch {
          console.warn(
            `[Gemini:${model}] respons bukan JSON valid.`
          );
          break;
        }

        const text = extractGeminiText(data);

        if (text) {
          console.info(`[Gemini:${model}] berhasil.`);
          return text;
        }

        console.warn(
          `[Gemini:${model}] tidak menghasilkan teks respons.`
        );

        break;
      } catch (error) {
        console.warn(
          `[Gemini:${model}] error/timeout:`,
          error
        );

        if (attempt === 1) {
          await wait(1500);
          continue;
        }

        break;
      }
    }
  }

  console.warn("[Gemini] Semua model Gemini gagal.");

  return null;
}

/**
 * Provider OpenAI-compatible.
 * Fallback ini tetap memakai teks hasil ekstraksi.
 * Gambar halaman PDF tidak dikirim ke Groq/OpenRouter.
 */
async function tryOpenAiCompatible(params: {
  provider: "groq" | "openrouter";
  url: string;
  apiKey: string;
  models: string[];
  input: MultiProviderInput;
  extraHeaders?: Record<string, string>;
  timeoutMs: number;
}): Promise<string | null> {
  if (!params.apiKey) {
    console.warn(
      `[${params.provider}] API key belum dikonfigurasi.`
    );

    return null;
  }

  if ((params.input.inlineImages || []).length > 0) {
    console.warn(
      `[${params.provider}] fallback berjalan menggunakan teks hasil ekstraksi. Gambar halaman hanya dianalisis oleh Gemini.`
    );
  }

  const { inlineFile } = params.input;

  const isImage = Boolean(
    inlineFile?.mimeType.startsWith("image/")
  );

  if (
    inlineFile?.mimeType === "application/pdf" &&
    (!params.input.extractedText ||
      params.input.extractedText.trim().length < 20)
  ) {
    console.warn(
      `[${params.provider}] dilewati karena PDF belum memiliki teks hasil ekstraksi.`
    );

    return null;
  }

  const textPrompt = buildCompleteTextPrompt(params.input);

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

  for (const model of params.input.interactive ? params.models.slice(0,1) : params.models) {
    for (let attempt = 1; attempt <= (params.input.interactive ? 1 : 2); attempt++) {
      try {
        console.info(
          `[${params.provider}:${model}] memulai permintaan (percobaan ${attempt}/2)...`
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
                    "Kamu adalah asisten belajar SUMUHUN. Jawab selalu dalam format JSON valid yang rapi dan sesuai seluruh isi materi.",
                },
                {
                  role: "user",
                  content: userContent,
                },
              ],
            }),
          },
          params.input.interactive ? 11000 : params.timeoutMs
        );

        if (!response.ok) {
          console.warn(
            `[${params.provider}:${model}] gagal (${response.status}):`,
            body.slice(0, 500)
          );

          if (
            isTemporaryHttpError(response.status) &&
            attempt === 1
          ) {
            await wait(1500);
            continue;
          }

          break;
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
          break;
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

        break;
      } catch (error) {
        console.warn(
          `[${params.provider}:${model}] error/timeout:`,
          error
        );

        if (attempt === 1) {
          await wait(1500);
          continue;
        }

        break;
      }
    }
  }

  console.warn(
    `[${params.provider}] semua model gagal.`
  );

  return null;
}

/**
 * Fungsi utama analisis multi-provider.
 */
export async function runMultiProviderAnalysis(
  input: MultiProviderInput
): Promise<MultiProviderResult | null> {
  if(process.env.ALLOW_PAID_AI!=="true"||!input.actorId)return null;
  return actor.run(input.actorId,()=>analyze(input));
}
async function analyze(input:MultiProviderInput):Promise<MultiProviderResult|null>{
  // 1. Gemini multimodal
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

  // 2. Groq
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
    timeoutMs: 90000,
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

  // 3. OpenRouter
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
    timeoutMs: 120000,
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
