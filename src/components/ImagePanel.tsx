"use client";
import { useEffect, useState } from "react";
import { Image as ImageIcon, Loader2, Download, Sparkles, RefreshCw, Server } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface BackendInfo {
  backend: "comfyui" | "a1111" | "none";
  info: string;
  ckpts?: string[];
}

export function ImagePanel() {
  const [backend, setBackend] = useState<BackendInfo>({ backend: "none", info: "verificando…" });
  const [prompt, setPrompt] = useState("");
  const [negative, setNegative] = useState("lowres, bad anatomy, blurry");
  const [size, setSize] = useState<"1024x576" | "768x768" | "576x1024">("1024x576");
  const [generating, setGenerating] = useState(false);
  const [images, setImages] = useState<{ url: string; meta: Record<string, unknown> }[]>([]);

  const checkBackend = async () => {
    try {
      const r = await fetch("/api/image");
      const j = await r.json();
      setBackend(j);
    } catch {
      setBackend({ backend: "none", info: "erro ao detectar" });
    }
  };

  // detecta se algum checkpoint Gemma 4 está disponível (multimodal nativo)
  const hasGemma4 = (backend.ckpts ?? []).some((c) => /gemma4/i.test(c));

  useEffect(() => { checkBackend(); }, []);

  const generate = async () => {
    if (!prompt.trim()) return;
    setGenerating(true);
    try {
      const [w, h] = size.split("x").map(Number);
      const r = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, negative, width: w, height: h, steps: 25 }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        throw new Error(err.error);
      }
      const j = await r.json();
      const newImgs = j.images.map((url: string) => ({ url, meta: j.meta }));
      setImages((prev) => [...newImgs, ...prev].slice(0, 12));
      toast.success(`${newImgs.length} imagem(ns) gerada(s)!`);
    } catch (err) {
      toast.error("Erro ao gerar imagem", { description: (err as Error).message });
    } finally {
      setGenerating(false);
    }
  };

  const downloadImg = (url: string, idx: number) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = `ia-sites-${Date.now()}-${idx}.png`;
    a.click();
  };

  const PRESETS = [
    "Hero illustration de SaaS moderno, cores roxo/azul, minimalista, gradient background",
    "Mockup de celular com app de finanças em tela, glassmorphism, fundo escuro com glow",
    "Paisagem abstrata de montanhas estilizadas, paleta pastel, low poly",
    "Foto de café em mesa de madeira, luz natural da manhã, mood acolhedor",
    "Workspace minimalista com laptop e planta, estética clean, tons neutros",
  ];

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <ImageIcon className="w-4 h-4 text-accent-500" />
          <span>Geração de Imagens</span>
        </div>
        <button onClick={checkBackend} className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-300">
          <Server className={cn("w-3 h-3", backend.backend !== "none" ? "text-emerald-400" : "text-gray-500")} />
          {backend.backend !== "none" ? backend.info : "sem backend"}
          <RefreshCw className="w-3 h-3 ml-1" />
        </button>
      </div>

      {backend.backend === "none" && (
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-300">
          <strong>Backend offline.</strong> Inicie ComfyUI (porta 8188) ou A1111 (porta 7860).
          <br />
          <code className="text-[10px] text-amber-400/70">cd ComfyUI && python main.py</code>
        </div>
      )}

      {hasGemma4 && (
        <div className="rounded-lg bg-violet-500/10 border border-violet-500/20 p-2 text-[11px] text-violet-300 flex items-center gap-2">
          <Sparkles className="w-3 h-3" />
          Gemma 4 detectado — geração multimodal nativa (texto + imagem).
        </div>
      )}

      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Descreva a imagem que quer gerar..."
        className="w-full p-3 rounded-lg bg-bg-900 border border-white/5 focus:border-accent-500/50 focus:outline-none resize-none text-sm"
        rows={2}
      />

      <div className="flex gap-2">
        <input
          value={negative}
          onChange={(e) => setNegative(e.target.value)}
          placeholder="Negative prompt"
          className="flex-1 px-3 py-2 rounded-lg bg-bg-900 border border-white/5 focus:border-accent-500/50 focus:outline-none text-xs"
        />
        <select
          value={size}
          onChange={(e) => {
            const nextSize = e.target.value;
            if (nextSize === "1024x576" || nextSize === "768x768" || nextSize === "576x1024") {
              setSize(nextSize);
            }
          }}
          className="px-2 py-2 rounded-lg bg-bg-900 border border-white/5 text-xs"
        >
          <option value="1024x576">16:9 (1024×576)</option>
          <option value="768x768">1:1 (768×768)</option>
          <option value="576x1024">9:16 (576×1024)</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p, i) => (
          <button
            key={i}
            onClick={() => setPrompt(p)}
            className="text-[10px] px-2 py-1 rounded-full bg-bg-800 hover:bg-bg-700 text-gray-400"
          >
            {p.slice(0, 35)}…
          </button>
        ))}
      </div>

      <button
        onClick={generate}
        disabled={!prompt.trim() || generating || backend.backend === "none"}
        className="btn-gradient flex items-center justify-center gap-2 py-2.5 rounded-lg font-medium text-white text-sm"
      >
        {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        {generating ? "Gerando…" : "Gerar imagem"}
      </button>

      <div className="flex-1 overflow-y-auto rounded-lg bg-bg-900 border border-white/5 p-2 min-h-[200px]">
        {images.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-600 text-xs">
            imagens geradas aparecerão aqui
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {images.map((img, i) => (
              <div key={i} className="relative group rounded-md overflow-hidden bg-bg-800">
                <img src={img.url} alt="" className="w-full h-auto" />
                <button
                  onClick={() => downloadImg(img.url, i)}
                  className="absolute top-1 right-1 p-1.5 rounded-md bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Download className="w-3 h-3 text-white" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
