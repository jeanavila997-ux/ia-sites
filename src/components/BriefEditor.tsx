"use client";
import { useState } from "react";
import { Sparkles, Wand2 } from "lucide-react";
import { TEMPLATE_OPTIONS, BRIEF_TEMPLATES, type SiteTemplate } from "@/lib/prompts";
import { RefUploader } from "./RefUploader";
import { cn } from "@/lib/utils";

interface Props {
  mode: "site" | "creative" | "planner";
  value: string;
  onChange: (s: string) => void;
  onSubmit: () => void;
  streaming: boolean;
  onStop: () => void;
}

const QUICK_PROMPTS: Record<Props["mode"], string[]> = {
  site: [
    "Landing page para um SaaS de gestão financeira com foco em autônomos. Tom moderno, cores sóbrias.",
    "Site portfólio para uma designer de marcas. Estilo minimalista, bastante espaço em branco.",
    "E-commerce de café especial gourmet. Tom acolhedor, paleta terrosa.",
  ],
  creative: [
    "5 headlines para um app de meditação guiada. Público: jovens 20-35 anos.",
    "Campanha de lançamento para tênis sustentável feito de plástico reciclado.",
    "Sequência de 3 e-mails para onboarding de um curso online de fotografia.",
  ],
  planner: [
    "Planeje a arquitetura de informação de um marketplace de serviços locais.",
    "Como estruturar um SaaS B2B de assinatura com 3 planos e trial de 14 dias.",
    "Roadmap MVP para um app de hábitos com streaks e gamificação.",
  ],
};

export function BriefEditor({ mode, value, onChange, onSubmit, streaming, onStop }: Props) {
  const [template, setTemplate] = useState<SiteTemplate | "">("");
  const quick = QUICK_PROMPTS[mode];

  return (
    <div className="flex flex-col h-full">
      {/* header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <Wand2 className="w-4 h-4 text-accent-500" />
          <span>Briefing</span>
        </div>
        {mode === "site" && (
          <div className="flex gap-1 flex-wrap justify-end">
            {TEMPLATE_OPTIONS.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTemplate(t.id);
                  onChange(BRIEF_TEMPLATES[t.id]);
                }}
                className={cn(
                  "text-xs px-2 py-1 rounded-md transition-colors",
                  template === t.id
                    ? "bg-accent-500/20 text-accent-500 border border-accent-500/30"
                    : "bg-bg-800 hover:bg-bg-700 text-gray-400"
                )}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <RefUploader />

      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          mode === "site"
            ? "Descreva o site que você quer criar: tipo, público, tom, seções, referências..."
            : mode === "creative"
            ? "Briefing criativo: produto, público, tom desejado, formato (headlines, e-mail, post)..."
            : "Descreva o problema ou projeto que quer planejar..."
        }
        className="flex-1 min-h-[260px] w-full p-4 rounded-xl bg-bg-900 border border-white/5 focus:border-accent-500/50 focus:outline-none resize-none text-sm leading-relaxed"
      />

      {/* quick prompts */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {quick.map((q, i) => (
          <button
            key={i}
            onClick={() => onChange(q)}
            className="text-xs px-2.5 py-1 rounded-full bg-bg-800 hover:bg-bg-700 text-gray-400 hover:text-gray-200 transition-colors"
          >
            {q.slice(0, 50)}{q.length > 50 ? "..." : ""}
          </button>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        {!streaming ? (
          <button
            onClick={onSubmit}
            disabled={!value.trim()}
            className="btn-gradient flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-white"
          >
            <Sparkles className="w-4 h-4" />
            Gerar
          </button>
        ) : (
          <button
            onClick={onStop}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30"
          >
            ⏹ Parar geração
          </button>
        )}
      </div>
    </div>
  );
}
