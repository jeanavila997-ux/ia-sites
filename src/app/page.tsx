"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Globe, Megaphone, Map, Circle, Sparkles } from "lucide-react";
import { ModelPicker } from "@/components/ModelPicker";
import { BriefEditor } from "@/components/BriefEditor";
import { OutputPanel } from "@/components/OutputPanel";
import { HistoryPanel } from "@/components/HistoryPanel";
import { useGen, ROLE_FOR_MODE, type GenerationMode } from "@/store/generation";
import { MODELS, DEFAULT_MODEL_BY_ROLE } from "@/lib/models";
import { SITE_SYSTEM, CREATIVE_SYSTEM, PLANNER_SYSTEM } from "@/lib/prompts";
import { cn } from "@/lib/utils";

const SYSTEM: Record<GenerationMode, string> = {
  site: SITE_SYSTEM,
  creative: CREATIVE_SYSTEM,
  planner: PLANNER_SYSTEM,
};

const TABS: { id: GenerationMode; label: string; icon: typeof Globe; color: string }[] = [
  { id: "site", label: "Site", icon: Globe, color: "from-violet-500 to-blue-500" },
  { id: "creative", label: "Criativo", icon: Megaphone, color: "from-pink-500 to-rose-500" },
  { id: "planner", label: "Planejamento", icon: Map, color: "from-emerald-500 to-teal-500" },
];

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
  images?: string[];
};

export default function Home() {
  const [mode, setMode] = useState<GenerationMode>("site");
  const [model, setModel] = useState<string>(DEFAULT_MODEL_BY_ROLE.code);
  const [brief, setBrief] = useState("");
  const [status, setStatus] = useState<"unknown" | "online" | "offline">("unknown");

  const { currentOutput, streaming, appendOutput, setOutput, setStreaming, setAbort, save, abortController, refs, clearRefs } = useGen();

  // quando muda modo, atualiza modelo default
  useEffect(() => {
    setModel(DEFAULT_MODEL_BY_ROLE[ROLE_FOR_MODE[mode]]);
    setBrief("");
    clearRefs();
  }, [clearRefs, mode]);

  // ping Ollama ao montar
  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d) => setStatus(d.ok ? "online" : "offline"))
      .catch(() => setStatus("offline"));
  }, []);

  const handleSubmit = async () => {
    if (!brief.trim()) return;
    setOutput("");
    setStreaming(true);

    const ctrl = new AbortController();
    setAbort(ctrl);

    try {
      // monta mensagens: system principal + system c/ refs de texto + user (c/ imagens inline se houver)
      const textRefs = refs.filter((r) => r.kind !== "image");
      const imageRefs = refs.filter((r) => r.kind === "image");

      const messages: ChatMessage[] = [{ role: "system", content: SYSTEM[mode] }];

      if (textRefs.length) {
        const NL = String.fromCharCode(10);
        const BT = String.fromCharCode(96);
        const block = textRefs
          .map((r) => "### " + r.name + NL + NL + BT + BT + BT + NL + (r.text ?? "").slice(0, 50000) + NL + BT + BT + BT)
          .join(NL + "---" + NL + NL);
        messages.push({
          role: "system",
          content: "DOCUMENTOS DE REFERÊNCIA ANEXADOS PELO USUARIO:" + NL + "Use estes arquivos como contexto adicional ao gerar a resposta." + NL + NL + block,
        });
      }

      const userMsg: ChatMessage = { role: "user", content: brief };
      // multimodal: imagens inline no payload Ollama
      if (imageRefs.length) {
        userMsg.images = imageRefs.map((r) => r.imageDataUrl!).filter(Boolean);
      }
      messages.push(userMsg);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: mode === "creative" ? 0.9 : 0.7,
          messages,
        }),
        signal: ctrl.signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let full = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const json = JSON.parse(line.slice(6));
            if (json.error) throw new Error(json.error);
            if (json.chunk) {
              full += json.chunk;
              appendOutput(json.chunk);
            }
            if (json.done) break;
          } catch (e) {
            if (e instanceof Error && e.message !== "Unexpected end of JSON input") throw e;
          }
        }
      }

      // Anexos são usados somente na geração atual e não ficam no histórico persistente.
      try {
        await save({
          mode,
          title: brief.slice(0, 60) + (brief.length > 60 ? "..." : ""),
          brief,
          model,
          output: full,
        });
      } catch (error) {
        console.error("Falha ao salvar o histórico.", error);
        toast.warning("Geração concluída, mas não foi salva no histórico.");
      }

      // limpa anexos após envio bem-sucedido
      clearRefs();

      toast.success("Geração concluída!", { description: `${full.length} chars • ${model}` });
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        toast.info("Geração interrompida");
      } else {
        toast.error("Erro na geração", { description: (err as Error).message });
      }
    } finally {
      setStreaming(false);
      setAbort(null);
    }
  };

  const handleStop = () => abortController?.abort();

  return (
    <main className="min-h-screen flex flex-col">
      {/* header */}
      <header className="border-b border-white/5 glass sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-6 py-3 flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-500 to-blue-500 flex items-center justify-center pulse-glow">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-semibold bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent">
                IA Sites
              </h1>
              <p className="text-[10px] text-gray-500 -mt-0.5">Gerador com Ollama</p>
            </div>
          </div>

          {/* tabs */}
          <nav className="flex gap-1 ml-4">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = mode === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setMode(t.id)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-all",
                    active
                      ? `bg-gradient-to-r ${t.color} text-white shadow-lg`
                      : "text-gray-400 hover:text-white hover:bg-bg-800"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs">
              <Circle className={cn("w-2 h-2 fill-current",
                status === "online" ? "text-emerald-400" :
                status === "offline" ? "text-red-400" : "text-gray-500"
              )} />
              <span className="text-gray-400">
                {status === "online" ? "Ollama online" : status === "offline" ? "Ollama offline" : "verificando…"}
              </span>
            </div>
            <ModelPicker role={ROLE_FOR_MODE[mode]} value={model} onChange={setModel} />
          </div>
        </div>
      </header>

      {/* grid */}
      <div className="flex-1 max-w-[1600px] mx-auto w-full px-6 py-6 grid grid-cols-12 gap-4">
        {/* brief editor */}
        <section className="col-span-12 lg:col-span-3 glass rounded-2xl p-5 flex flex-col">
          <h2 className="text-sm font-medium mb-3 flex items-center gap-2">
            <span className={cn("w-2 h-2 rounded-full bg-gradient-to-r",
              TABS.find((t) => t.id === mode)?.color
            )} />
            Entrada
          </h2>
          <BriefEditor
            mode={mode}
            value={brief}
            onChange={setBrief}
            onSubmit={handleSubmit}
            streaming={streaming}
            onStop={handleStop}
          />
        </section>

        {/* output */}
        <section className="col-span-12 lg:col-span-6 glass rounded-2xl p-5 flex flex-col">
          <h2 className="text-sm font-medium mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accent-500" />
            Resultado
            {streaming && <span className="ml-auto text-xs text-accent-500">gerando…</span>}
          </h2>
          <OutputPanel output={currentOutput} streaming={streaming} mode={mode} />
        </section>

        {/* history */}
        <aside className="col-span-12 lg:col-span-3 glass rounded-2xl p-5 flex flex-col">
          <h2 className="text-sm font-medium mb-3 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-gray-500" />
            Histórico
          </h2>
          <HistoryPanel />
        </aside>
      </div>

      <footer className="text-center py-3 text-xs text-gray-600 border-t border-white/5">
        IA Sites • Ollama {status === "online" ? "🟢" : "🔴"} • {MODELS.length} modelos mapeados
      </footer>
    </main>
  );
}
