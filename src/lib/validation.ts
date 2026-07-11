import { MODELS } from "@/lib/models";
import type { ImageBackend } from "@/lib/imageGen";

const MEBIBYTE = 1024 * 1024;

export const LIMITS = {
  chatRequestBytes: 115 * MEBIBYTE,
  historyRequestBytes: 2 * MEBIBYTE,
  imageRequestBytes: 16 * 1024,
  uploadRequestBytes: 81 * MEBIBYTE,
  maxFiles: 8,
  maxFileBytes: 10 * MEBIBYTE,
  maxExtractedTextChars: 50_000,
  maxMessages: 10,
  maxMessageChars: 500_000,
  maxImageBytes: 10 * MEBIBYTE,
  maxHistoryItems: 200,
  maxHistoryTitleChars: 120,
  maxHistoryBriefChars: 50_000,
  maxHistoryOutputChars: 1_000_000,
  maxPromptChars: 2_000,
  maxNegativePromptChars: 2_000,
} as const;

const VALID_ROLES = new Set(["system", "user", "assistant"]);
const DATA_IMAGE_PATTERN = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/i;

export class RequestValidationError extends Error {}

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  images?: string[];
};

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function contentLength(req: Request): number | undefined {
  const header = req.headers.get("content-length");
  if (!header) return undefined;

  const value = Number(header);
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RequestValidationError("Content-Length inválido.");
  }
  return value;
}

export function assertContentLength(req: Request, maxBytes: number) {
  const value = contentLength(req);
  if (value !== undefined && value > maxBytes) {
    throw new RequestValidationError("A requisição excede o limite permitido.");
  }
}

export async function readJsonBody(req: Request, maxBytes: number): Promise<unknown> {
  const contentType = req.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    throw new RequestValidationError("Content-Type deve ser application/json.");
  }

  assertContentLength(req, maxBytes);
  const body = await req.arrayBuffer();
  if (body.byteLength > maxBytes) {
    throw new RequestValidationError("A requisição excede o limite permitido.");
  }

  try {
    return JSON.parse(new TextDecoder().decode(body));
  } catch {
    throw new RequestValidationError("JSON inválido.");
  }
}

function requiredString(value: unknown, field: string, maxChars: number): string {
  if (typeof value !== "string") {
    throw new RequestValidationError(`${field} deve ser texto.`);
  }

  const normalized = value.trim();
  if (!normalized) {
    throw new RequestValidationError(`${field} é obrigatório.`);
  }
  if (normalized.length > maxChars) {
    throw new RequestValidationError(`${field} excede o limite de caracteres.`);
  }
  return normalized;
}

function optionalString(value: unknown, field: string, maxChars: number): string | undefined {
  if (value === undefined) return undefined;
  return requiredString(value, field, maxChars);
}

function base64ByteLength(value: string): number {
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  return (value.length * 3) / 4 - padding;
}

function parseDataImage(value: unknown): { dataUrl: string; bytes: number } {
  if (typeof value !== "string") {
    throw new RequestValidationError("Cada imagem deve ser uma data URL.");
  }

  const match = DATA_IMAGE_PATTERN.exec(value);
  if (!match) {
    throw new RequestValidationError("Imagem inválida. Use PNG, JPEG, WebP ou GIF em base64.");
  }

  const bytes = base64ByteLength(match[2]);
  if (bytes > LIMITS.maxImageBytes) {
    throw new RequestValidationError("Uma imagem excede o limite de 10 MB.");
  }
  return { dataUrl: value, bytes };
}

export function parseChatRequest(value: unknown): {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
} {
  if (!isRecord(value)) {
    throw new RequestValidationError("O payload deve ser um objeto JSON.");
  }

  const model = requiredString(value.model, "model", 120);
  if (!MODELS.some((item) => item.id === model)) {
    throw new RequestValidationError("Modelo não permitido.");
  }
  if (!Array.isArray(value.messages) || value.messages.length === 0 || value.messages.length > LIMITS.maxMessages) {
    throw new RequestValidationError(`messages deve conter entre 1 e ${LIMITS.maxMessages} itens.`);
  }

  let totalChars = 0;
  let totalImageBytes = 0;
  let totalImages = 0;
  const messages = value.messages.map((message, index) => {
    if (!isRecord(message)) {
      throw new RequestValidationError(`messages[${index}] é inválida.`);
    }
    if (typeof message.role !== "string" || !VALID_ROLES.has(message.role)) {
      throw new RequestValidationError(`messages[${index}].role é inválido.`);
    }

    const content = requiredString(message.content, `messages[${index}].content`, LIMITS.maxMessageChars);
    totalChars += content.length;

    let images: string[] | undefined;
    if (message.images !== undefined) {
      if (message.role !== "user" || !Array.isArray(message.images)) {
        throw new RequestValidationError(`messages[${index}].images é inválido.`);
      }
      images = message.images.map((image) => {
        const parsed = parseDataImage(image);
        totalImageBytes += parsed.bytes;
        totalImages += 1;
        return parsed.dataUrl;
      });
    }

    return { role: message.role as ChatMessage["role"], content, ...(images?.length ? { images } : {}) };
  });

  if (totalChars > LIMITS.maxMessageChars) {
    throw new RequestValidationError("O total de texto das mensagens excede o limite permitido.");
  }
  if (totalImages > LIMITS.maxFiles || totalImageBytes > LIMITS.maxFiles * LIMITS.maxImageBytes) {
    throw new RequestValidationError("As imagens excedem o limite permitido.");
  }

  if (value.temperature !== undefined && (typeof value.temperature !== "number" || !Number.isFinite(value.temperature) || value.temperature < 0 || value.temperature > 2)) {
    throw new RequestValidationError("temperature deve estar entre 0 e 2.");
  }

  return {
    model,
    messages,
    ...(typeof value.temperature === "number" ? { temperature: value.temperature } : {}),
  };
}

function normalizeInteger(value: unknown, field: string, fallback: number, min: number, max: number, step = 1): number {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RequestValidationError(`${field} deve ser numérico.`);
  }

  const clamped = Math.min(Math.max(Math.round(value), min), max);
  return Math.round(clamped / step) * step;
}

export function parseImageRequest(value: unknown) {
  if (!isRecord(value)) {
    throw new RequestValidationError("O payload deve ser um objeto JSON.");
  }

  let backend: ImageBackend | undefined;
  if (value.backend !== undefined) {
    if (value.backend !== "comfyui" && value.backend !== "a1111") {
      throw new RequestValidationError("Backend de imagem inválido.");
    }
    backend = value.backend;
  }

  return {
    prompt: requiredString(value.prompt, "prompt", LIMITS.maxPromptChars),
    negative: optionalString(value.negative, "negative", LIMITS.maxNegativePromptChars),
    width: normalizeInteger(value.width, "width", 1024, 256, 2048, 8),
    height: normalizeInteger(value.height, "height", 576, 256, 2048, 8),
    steps: normalizeInteger(value.steps, "steps", 25, 1, 100),
    ...(backend ? { backend } : {}),
  };
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof RequestValidationError ? error.message : fallback;
}
