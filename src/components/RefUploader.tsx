"use client";
import { useRef, useState } from "react";
import { FileText, Image as ImgIcon, Upload, X, Loader2, AlertCircle } from "lucide-react";
import { useGen, type ReferenceFile } from "@/store/generation";
import { cn } from "@/lib/utils";

const ACCEPT = [
  ".txt", ".md", ".json", ".csv", ".html",
  ".ts", ".tsx", ".js", ".jsx", ".py", ".css", ".yaml", ".yml", ".sql",
  ".pdf", ".docx",
  ".png", ".jpg", ".jpeg", ".webp", ".gif",
].join(",");

const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_FILES = 8;

function formatSize(b: number) {
  if (b < 1024) return b + " B";
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
  return (b / 1024 / 1024).toFixed(2) + " MB";
}

function fileToBase64(f: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res((r.result as string).split(",")[1] ?? "");
    r.onerror = rej;
    r.readAsDataURL(f);
  });
}

export function RefUploader() {
  const { refs, addRef, removeRef } = useGen();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const processFiles = async (files: FileList | File[]) => {
    setErr(null);
    const list = Array.from(files);
    if (refs.length + list.length > MAX_FILES) {
      setErr(`Máximo ${MAX_FILES} arquivos. Você tem ${refs.length}.`);
      return;
    }
    const oversized = list.filter((f) => f.size > MAX_SIZE);
    if (oversized.length) {
      setErr(`Arquivo(s) acima de 10MB: ${oversized.map((f) => f.name).join(", ")}`);
      return;
    }
    setBusy(true);
    try {
      // envia via FormData (suporta múltiplos)
      const fd = new FormData();
      list.forEach((f) => fd.append("files", f));
      const r = await fetch("/api/files", { method: "POST", body: fd });
      if (!r.ok) {
        const e = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        throw new Error(e.error);
      }
      const { files } = (await r.json()) as { files: ReferenceFile[] };
      files.forEach((f) => addRef({ ...f, id: crypto.randomUUID() }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) processFiles(e.dataTransfer.files);
  };

  return (
    <div className="mb-3">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => e.target.files && processFiles(e.target.files)}
      />

      {/* lista de refs já adicionados */}
      {refs.length > 0 && (
        <div className="mb-2 space-y-1">
          {refs.map((r) => {
            const Icon = r.kind === "image" ? ImgIcon : FileText;
            return (
              <div
                key={r.id}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-bg-800/70 border border-white/5 text-xs group"
              >
                {r.kind === "image" && r.imageDataUrl ? (
                  <img src={r.imageDataUrl} alt="" className="w-6 h-6 rounded object-cover" />
                ) : (
                  <Icon className="w-3.5 h-3.5 text-accent-500 flex-shrink-0" />
                )}
                <span className="flex-1 truncate text-gray-300">{r.name}</span>
                <span className="text-gray-600 text-[10px]">{formatSize(r.size)}</span>
                <button
                  onClick={() => removeRef(r.id)}
                  className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                  title="Remover"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex items-center justify-center gap-2 py-2 rounded-md border border-dashed cursor-pointer transition-colors text-xs",
          dragging
            ? "border-accent-500 bg-accent-500/10 text-accent-500"
            : "border-white/10 text-gray-500 hover:border-white/20 hover:text-gray-300"
        )}
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
        {busy ? "Processando…" : "Anexar arquivos (txt, md, pdf, docx, código, imagens)"}
      </div>

      {err && (
        <div className="mt-1 flex items-start gap-1.5 text-[11px] text-red-400">
          <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
          <span>{err}</span>
        </div>
      )}
    </div>
  );
}
