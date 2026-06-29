"use client";
import { useEffect, useState } from "react";
import { ChevronDown, Cpu, Cloud, HardDrive } from "lucide-react";
import { MODELS, getModel, type ModelRole } from "@/lib/models";
import { cn } from "@/lib/utils";

interface Props {
  role: ModelRole;
  value: string;
  onChange: (id: string) => void;
}

export function ModelPicker({ role, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState<string[]>([]);
  const selected = getModel(value) ?? MODELS.find((m) => m.role === role)!;

  useEffect(() => {
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d) => setAvailable(d.models ?? []))
      .catch(() => {});
  }, []);

  const isInstalled = (id: string) => {
    // modelos :cloud são servidos pelo Ollama Cloud se logado, senão mostra warning
    if (id.endsWith(":cloud")) return true;
    return available.some((m) => m === id || m.startsWith(id.split(":")[0]));
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-bg-800 hover:bg-bg-700 transition-colors border border-white/5 text-sm min-w-[220px]"
      >
        {selected.isCloud ? <Cloud className="w-4 h-4 text-accent-500" /> : <HardDrive className="w-4 h-4 text-emerald-400" />}
        <div className="flex-1 text-left">
          <div className="font-medium text-white">{selected.label}</div>
          <div className="text-xs text-gray-500">{selected.provider}</div>
        </div>
        <ChevronDown className={cn("w-4 h-4 text-gray-400 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 rounded-xl bg-bg-800 border border-white/10 shadow-2xl z-20 overflow-hidden animate-fade-in">
            <div className="px-3 py-2 text-xs text-gray-500 border-b border-white/5 flex items-center gap-2">
              <Cpu className="w-3 h-3" />
              Modelos para: <span className="text-accent-500 font-medium">{role}</span>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {MODELS.filter((m) => m.role === role).map((m) => {
                const ok = isInstalled(m.id);
                const active = m.id === value;
                return (
                  <button
                    key={m.id}
                    onClick={() => { onChange(m.id); setOpen(false); }}
                    className={cn(
                      "w-full text-left px-3 py-2.5 hover:bg-bg-700 transition-colors border-l-2",
                      active ? "border-l-accent-500 bg-bg-700" : "border-l-transparent"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      {m.isCloud ? <Cloud className="w-3.5 h-3.5 text-accent-500" /> : <HardDrive className="w-3.5 h-3.5 text-emerald-400" />}
                      <span className="font-medium text-sm">{m.label}</span>
                      <span className={cn("ml-auto text-[10px] px-1.5 py-0.5 rounded", ok ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400")}>
                        {ok ? "ready" : "puxar"}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2">{m.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
