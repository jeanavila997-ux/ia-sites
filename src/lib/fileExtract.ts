import { LIMITS } from "@/lib/validation";

// Extração de texto de arquivos uploadados.
// Roda no servidor (Node) usando pdf-parse + mammoth + leitura direta.

export const TEXT_EXTS = new Set([
  "txt", "md", "markdown", "json", "csv", "tsv", "html", "htm", "xml",
  "yaml", "yml", "ini", "toml", "env",
  "ts", "tsx", "js", "jsx", "mjs", "cjs",
  "py", "rb", "go", "rs", "java", "kt", "swift", "c", "cpp", "h", "hpp", "cs",
  "css", "scss", "sass", "less",
  "sh", "bash", "ps1", "sql", "graphql",
]);

export const DOC_EXTS = new Set(["pdf", "docx"]);
export const IMG_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

export type FileKind = "text" | "doc" | "image" | "unknown";

export interface ExtractedFile {
  name: string;
  kind: FileKind;
  ext: string;
  size: number;
  text?: string;       // presente p/ text e doc
  imageDataUrl?: string; // presente p/ image
  truncated?: boolean;
}

const MAX_TEXT_CHARS = LIMITS.maxExtractedTextChars;

export function classifyExt(filename: string): { ext: string; kind: FileKind } {
  const ext = (filename.split(".").pop() ?? "").toLowerCase();
  if (TEXT_EXTS.has(ext)) return { ext, kind: "text" };
  if (DOC_EXTS.has(ext)) return { ext, kind: "doc" };
  if (IMG_EXTS.has(ext)) return { ext, kind: "image" };
  return { ext, kind: "unknown" };
}

export async function extractFromBuffer(
  filename: string,
  buf: Buffer
): Promise<ExtractedFile> {
  const { ext, kind } = classifyExt(filename);
  const base = { name: filename, ext, size: buf.length };

  if (kind === "text") {
    let text = buf.toString("utf-8");
    const truncated = text.length > MAX_TEXT_CHARS;
    if (truncated) text = text.slice(0, MAX_TEXT_CHARS) + "\n\n[... truncado em " + MAX_TEXT_CHARS + " chars]";
    return { ...base, kind, text };
  }

  if (kind === "doc") {
    let text = "";
    if (ext === "pdf") {
      try {
        const { PDFParse } = await import("pdf-parse");
        const parser = new PDFParse({ data: buf });
        try {
          text = (await parser.getText()).text ?? "";
        } finally {
          await parser.destroy();
        }
      } catch (error) {
        console.error("Falha ao extrair PDF.", error);
        text = "[Não foi possível extrair o conteúdo do PDF.]";
      }
    } else if (ext === "docx") {
      try {
        const m = await import("mammoth");
        const r = await m.extractRawText({ buffer: buf });
        text = r.value ?? "";
      } catch (error) {
        console.error("Falha ao extrair DOCX.", error);
        text = "[Não foi possível extrair o conteúdo do DOCX.]";
      }
    }
    const truncated = text.length > MAX_TEXT_CHARS;
    if (truncated) text = text.slice(0, MAX_TEXT_CHARS) + "\n\n[... truncado em " + MAX_TEXT_CHARS + " chars]";
    return { ...base, kind, text };
  }

  if (kind === "image") {
    const mime =
      ext === "jpg" || ext === "jpeg" ? "image/jpeg" :
      ext === "png" ? "image/png" :
      ext === "webp" ? "image/webp" :
      ext === "gif" ? "image/gif" : "application/octet-stream";
    return { ...base, kind, imageDataUrl: `data:${mime};base64,${buf.toString("base64")}` };
  }

  return { ...base, kind: "unknown" };
}
