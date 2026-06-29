"use client";
import { Trash2, Globe, Megaphone, Map } from "lucide-react";
import { useGen, type Generation } from "@/store/generation";
import { cn } from "@/lib/utils";
import { getModel } from "@/lib/models";

const ICON: Record<Generation["mode"], typeof Globe> = {
  site: Globe,
  creative: Megaphone,
  planner: Map,
};

export function HistoryPanel() {
  const { generations, remove, clear, setOutput } = useGen();

  if (generations.length === 0) {
    return (
      <div className="p-6 text-center text-gray-600 text-xs">
        <p>Nenhuma geração ainda.</p>
        <p className="mt-1">Suas criações aparecerão aqui.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-gray-500">{generations.length} gerações</span>
        <button onClick={clear} className="text-xs text-gray-500 hover:text-red-400 flex items-center gap-1">
          <Trash2 className="w-3 h-3" /> limpar
        </button>
      </div>
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {generations.map((g) => {
          const Icon = ICON[g.mode];
          const model = getModel(g.model);
          return (
            <button
              key={g.id}
              onClick={() => setOutput(g.output)}
              className="w-full text-left p-3 rounded-lg bg-bg-800/60 hover:bg-bg-800 border border-white/5 transition-colors group"
            >
              <div className="flex items-center gap-2 mb-1">
                <Icon className="w-3.5 h-3.5 text-accent-500" />
                <span className="text-xs font-medium text-gray-300 truncate flex-1">{g.title}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); remove(g.id); }}
                  className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 transition-all"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
              <p className="text-[11px] text-gray-500 line-clamp-2">{g.brief}</p>
              {model && (
                <div className="mt-1.5 flex items-center gap-1">
                  <span className={cn("text-[10px] px-1.5 py-0.5 rounded", model.isCloud ? "bg-accent-500/15 text-accent-500" : "bg-emerald-500/15 text-emerald-400")}>
                    {model.label}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
