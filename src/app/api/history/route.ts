import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Diretório de dados — fica dentro do projeto .data/ (gitignored)
const DATA_DIR = path.join(process.cwd(), ".data");
const HISTORY_FILE = path.join(DATA_DIR, "history.json");

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readHistory(): Promise<unknown[]> {
  try {
    const txt = await fs.readFile(HISTORY_FILE, "utf-8");
    return JSON.parse(txt);
  } catch {
    return [];
  }
}

async function writeHistory(items: unknown[]) {
  await ensureDir();
  // mantém últimos 200 itens
  const trimmed = items.slice(-200);
  await fs.writeFile(HISTORY_FILE, JSON.stringify(trimmed, null, 2), "utf-8");
}

export async function GET() {
  const items = await readHistory();
  return NextResponse.json({ items, count: items.length });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  if (body.action === "add") {
    const items = await readHistory();
    const next = [...items, { ...body.item, _id: crypto.randomUUID(), _savedAt: Date.now() }];
    await writeHistory(next);
    return NextResponse.json({ ok: true, count: next.length });
  }
  if (body.action === "clear") {
    await writeHistory([]);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "remove") {
    const items = await readHistory();
    await writeHistory(items.filter((i: any) => i._id !== body.id));
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "ação inválida" }, { status: 400 });
}
