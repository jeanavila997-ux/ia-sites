import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { errorMessage, LIMITS, readJsonBody, RequestValidationError } from "@/lib/validation";
import { MODELS } from "@/lib/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Diretório de dados — fica dentro do projeto .data/ (gitignored)
const DATA_DIR = path.join(process.cwd(), ".data");
const HISTORY_FILE = path.join(DATA_DIR, "history.json");

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

type HistoryItem = {
  _id: string;
  mode: "site" | "creative" | "planner";
  title: string;
  brief: string;
  model: string;
  output: string;
  _savedAt: number;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MODES = new Set<HistoryItem["mode"]>(["site", "creative", "planner"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string") {
    throw new RequestValidationError(`${field} deve ser texto.`);
  }
  const normalized = value.trim();
  if (!normalized) {
    throw new RequestValidationError(`${field} é obrigatório.`);
  }
  if (normalized.length > maxLength) {
    throw new RequestValidationError(`${field} excede o limite de caracteres.`);
  }
  return normalized;
}

function parseHistoryItem(value: unknown, savedAt = Date.now()): HistoryItem {
  if (!isRecord(value)) {
    throw new RequestValidationError("item deve ser um objeto.");
  }

  const id = value.id ?? value._id;
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) {
    throw new RequestValidationError("id inválido.");
  }
  if (typeof value.mode !== "string" || !MODES.has(value.mode as HistoryItem["mode"])) {
    throw new RequestValidationError("mode inválido.");
  }

  const model = asString(value.model, "model", 120);
  if (!MODELS.some((item) => item.id === model)) {
    throw new RequestValidationError("model não permitido.");
  }

  return {
    _id: id,
    mode: value.mode as HistoryItem["mode"],
    title: asString(value.title, "title", LIMITS.maxHistoryTitleChars),
    brief: asString(value.brief, "brief", LIMITS.maxHistoryBriefChars),
    model,
    output: asString(value.output, "output", LIMITS.maxHistoryOutputChars),
    _savedAt: savedAt,
  };
}

function isErrno(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

async function readHistory(): Promise<HistoryItem[]> {
  try {
    const txt = await fs.readFile(HISTORY_FILE, "utf-8");
    const data: unknown = JSON.parse(txt);
    if (!Array.isArray(data)) {
      throw new Error("O histórico não contém uma lista.");
    }
    return data.flatMap((item) => {
      try {
        return [parseHistoryItem(item, typeof (item as { _savedAt?: unknown })._savedAt === "number" ? (item as { _savedAt: number })._savedAt : Date.now())];
      } catch {
        return [];
      }
    });
  } catch (error) {
    if (!isErrno(error) || error.code !== "ENOENT") {
      console.error("Falha ao ler o histórico.", error);
    }
    return [];
  }
}

async function writeHistory(items: HistoryItem[]) {
  await ensureDir();
  const trimmed = items.slice(-LIMITS.maxHistoryItems);
  await fs.writeFile(HISTORY_FILE, JSON.stringify(trimmed, null, 2), "utf-8");
}

export async function GET() {
  const items = await readHistory();
  return NextResponse.json({ items, count: items.length });
}

export async function POST(req: NextRequest) {
  try {
    const body = await readJsonBody(req, LIMITS.historyRequestBytes);
    if (!isRecord(body) || typeof body.action !== "string") {
      throw new RequestValidationError("ação inválida.");
    }

    if (body.action === "add") {
      const items = await readHistory();
      const next = [...items, parseHistoryItem(body.item)];
      await writeHistory(next);
      return NextResponse.json({ ok: true, count: next.length });
    }
    if (body.action === "clear") {
      await writeHistory([]);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "remove") {
      if (typeof body.id !== "string" || !UUID_PATTERN.test(body.id)) {
        throw new RequestValidationError("id inválido.");
      }
      const items = await readHistory();
      const next = items.filter((item) => item._id !== body.id);
      await writeHistory(next);
      return NextResponse.json({ ok: true, count: next.length });
    }
    throw new RequestValidationError("ação inválida.");
  } catch (error) {
    if (!(error instanceof RequestValidationError)) {
      console.error("Falha ao atualizar o histórico.", error);
    }
    return NextResponse.json(
      { error: errorMessage(error, "Não foi possível atualizar o histórico.") },
      { status: error instanceof RequestValidationError ? 400 : 500 }
    );
  }
}
