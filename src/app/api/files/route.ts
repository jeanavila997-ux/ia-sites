import { NextRequest, NextResponse } from "next/server";
import { extractFromBuffer } from "@/lib/fileExtract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Aceita multipart/form-data com múltiplos arquivos OU JSON {filename, base64}
export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") ?? "";

  try {
    const items: { name: string; buf: Buffer }[] = [];

    if (contentType.startsWith("multipart/form-data")) {
      const fd = await req.formData();
      for (const f of fd.getAll("files")) {
        if (f instanceof File) {
          const ab = await f.arrayBuffer();
          items.push({ name: f.name, buf: Buffer.from(ab) });
        }
      }
    } else if (contentType.includes("application/json")) {
      const body = await req.json();
      const list: { name: string; base64: string }[] = Array.isArray(body) ? body : body.files ?? [];
      for (const f of list) {
        const buf = Buffer.from(f.base64, "base64");
        items.push({ name: f.name, buf });
      }
    } else {
      return NextResponse.json({ error: "Content-Type não suportado" }, { status: 415 });
    }

    const results = await Promise.all(items.map((it) => extractFromBuffer(it.name, it.buf)));
    return NextResponse.json({ files: results });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
