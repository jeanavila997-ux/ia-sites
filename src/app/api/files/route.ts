import { NextRequest, NextResponse } from "next/server";
import { extractFromBuffer } from "@/lib/fileExtract";
import { assertContentLength, errorMessage, LIMITS, readJsonBody, RequestValidationError } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Aceita multipart/form-data com múltiplos arquivos OU JSON {filename, base64}
export async function POST(req: NextRequest) {
  const contentType = req.headers.get("content-type") ?? "";

  try {
    assertContentLength(req, LIMITS.uploadRequestBytes);
    const items: { name: string; buf: Buffer }[] = [];

    if (contentType.startsWith("multipart/form-data")) {
      const fd = await req.formData();
      const files = fd.getAll("files");
      if (files.length === 0 || files.length > LIMITS.maxFiles) {
        throw new RequestValidationError(`Envie entre 1 e ${LIMITS.maxFiles} arquivos.`);
      }
      for (const file of files) {
        if (!(file instanceof File)) {
          throw new RequestValidationError("Todos os itens devem ser arquivos.");
        }
        if (!file.name || file.name.length > 255 || file.size > LIMITS.maxFileBytes) {
          throw new RequestValidationError("Cada arquivo deve ter nome e no máximo 10 MB.");
        }
        items.push({ name: file.name, buf: Buffer.from(await file.arrayBuffer()) });
      }
    } else if (contentType.includes("application/json")) {
      const body = await readJsonBody(req, LIMITS.uploadRequestBytes);
      const list = Array.isArray(body)
        ? body
        : typeof body === "object" && body !== null && Array.isArray((body as { files?: unknown }).files)
          ? (body as { files: unknown[] }).files
          : [];
      if (list.length === 0 || list.length > LIMITS.maxFiles) {
        throw new RequestValidationError(`Envie entre 1 e ${LIMITS.maxFiles} arquivos.`);
      }
      for (const file of list) {
        if (typeof file !== "object" || file === null) {
          throw new RequestValidationError("Arquivo JSON inválido.");
        }
        const { name, base64 } = file as { name?: unknown; base64?: unknown };
        if (
          typeof name !== "string" ||
          !name ||
          name.length > 255 ||
          typeof base64 !== "string" ||
          base64.length % 4 !== 0 ||
          !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)
        ) {
          throw new RequestValidationError("Arquivo JSON inválido.");
        }
        const buf = Buffer.from(base64, "base64");
        if (buf.length > LIMITS.maxFileBytes) {
          throw new RequestValidationError("Cada arquivo deve ter no máximo 10 MB.");
        }
        items.push({ name, buf });
      }
    } else {
      return NextResponse.json({ error: "Content-Type não suportado" }, { status: 415 });
    }

    const results = await Promise.all(items.map((it) => extractFromBuffer(it.name, it.buf)));
    return NextResponse.json({ files: results });
  } catch (error) {
    if (!(error instanceof RequestValidationError)) {
      console.error("Falha ao processar os arquivos.", error);
    }
    return NextResponse.json(
      { error: errorMessage(error, "Não foi possível processar os arquivos.") },
      { status: error instanceof RequestValidationError ? 400 : 500 }
    );
  }
}
