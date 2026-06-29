"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Copy, Code2, Eye, FileText, Check, FileArchive, Sparkles, ImageIcon } from "lucide-react";
import { copyToClipboard, cn } from "@/lib/utils";
import { buildSiteZip, downloadBlob } from "@/lib/exporter";
import { toast } from "sonner";

interface Props {
  output: string;
  streaming: boolean;
  mode: "site" | "creative" | "planner";
  title?: string;
  brief?: string;
  model?: string;
  images?: string[];
}

export function OutputPanel({ output, streaming, mode, title = "site", brief, model, images = [] }: Props) {
  const [view, setView] = useState<"preview" | "code">(mode === "site" ? "preview" : "code");
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (view === "preview" && iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(output);
        doc.close();
      }
    }
  }, [output, view]);

  useEffect(() => {
    setView(mode === "site" ? "preview" : "code");
  }, [mode]);

  const handleCopy = async () => {
    await copyToClipboard(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const ext = mode === "site" ? "html" : "md";
    downloadBlob(new Blob([output], { type: "text/plain" }), `${title}.${ext}`);
  };

  const handleZip = async () => {
    setZipping(true);
    try {
      const zip = await buildSiteZip({
        title,
        html: output,
        mode,
        model,
        brief,
        images: images.map((url, i) => ({ name: `extra-${i + 1}.png`, dataUrl: url })),
      });
      downloadBlob(zip, `${title}.zip`);
      toast.success("Projeto exportado!", { description: "ZIP com HTML + assets pronto" });
    } catch (err) {
      toast.error("Erro ao gerar ZIP", { description: (err as Error).message });
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="flex gap-1 p-1 rounded-lg bg-bg-800 border border-white/5">
          {mode === "site" && (
            <button
              onClick={() => setView("preview")}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs transition-colors", view === "preview" ? "bg-accent-500 text-white" : "text-gray-400 hover:text-white")}
            >
              <Eye className="w-3.5 h-3.5" /> Preview
            </button>
          )}
          <button
            onClick={() => setView("code")}
            className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs transition-colors", view === "code" ? "bg-accent-500 text-white" : "text-gray-400 hover:text-white")}
          >
            {mode === "site" ? <Code2 className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
            {mode === "site" ? "Código" : mode === "creative" ? "Markdown" : "Plano"}
          </button>
        </div>

        <div className="flex gap-1 flex-wrap">
          <button onClick={handleCopy} disabled={!output} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-bg-800 hover:bg-bg-700 disabled:opacity-40 text-xs text-gray-300 transition-colors">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
          <button onClick={handleDownload} disabled={!output} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-bg-800 hover:bg-bg-700 disabled:opacity-40 text-xs text-gray-300 transition-colors">
            <Download className="w-3.5 h-3.5" />
            Baixar
          </button>
          {mode === "site" && (
            <button onClick={handleZip} disabled={!output || zipping} className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent-500/20 hover:bg-accent-500/30 disabled:opacity-40 text-xs text-accent-500 border border-accent-500/30 transition-colors">
              {zipping ? <span className="w-3.5 h-3.5 border-2 border-accent-500 border-t-transparent rounded-full animate-spin" /> : <FileArchive className="w-3.5 h-3.5" />}
              {zipping ? "Zipando…" : "ZIP"}
            </button>
          )}
        </div>
      </div>

      {/* imagens geradas (se houver) */}
      {images.length > 0 && (
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {images.map((url, i) => (
            <a
              key={i}
              href={url}
              download={`asset-${i + 1}.png`}
              className="flex-shrink-0 w-14 h-14 rounded-md overflow-hidden border border-white/10 hover:border-accent-500/50 transition-colors"
              title="Baixar imagem"
            >
              <img src={url} alt="" className="w-full h-full object-cover" />
            </a>
          ))}
        </div>
      )}

      <div className="flex-1 rounded-xl border border-white/5 bg-bg-900 overflow-hidden relative min-h-[300px]">
        {!output && !streaming && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-600 text-sm">
            <div className="text-center">
              <Sparkles className="w-10 h-10 mx-auto mb-3 text-accent-500/40" />
              <p>Aguardando seu briefing…</p>
              <p className="text-xs mt-1 text-gray-700">escreva à esquerda e clique em Gerar</p>
            </div>
          </div>
        )}

        {streaming && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-2 px-2.5 py-1 rounded-full bg-bg-800/80 backdrop-blur border border-accent-500/30 text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-accent-500 pulse-glow" />
            gerando…
          </div>
        )}

        {view === "preview" && mode === "site" ? (
          <iframe ref={iframeRef} title="preview" sandbox="allow-scripts allow-same-origin" className="w-full h-full bg-white" />
        ) : (
          <pre className="code-block p-4 h-full overflow-auto whitespace-pre-wrap break-words text-gray-300">
            {output || ""}
            {streaming && <span className="inline-block w-2 h-4 bg-accent-500 ml-1 animate-pulse" />}
          </pre>
        )}
      </div>
    </div>
  );
}
