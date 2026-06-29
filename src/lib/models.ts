// Mapeamento de modelos Ollama por papel/tarefa
// Cada papel aponta para o modelo mais adequado disponível localmente

export type ModelRole =
  | "code"        // geração de código (sites)
  | "creative"    // copy, textos criativos, headlines
  | "planner"     // arquitetura, planejamento, raciocínio longo
  | "vision"      // análise de imagens / briefings visuais
  | "fast"        // tarefas rápidas / autocomplete
  | "embed";      // embeddings / RAG

export interface ModelInfo {
  id: string;
  role: ModelRole;
  label: string;
  description: string;
  provider: string;
  isCloud?: boolean;
}

export const MODELS: ModelInfo[] = [
  // ── Tier 1: recomendados para sites/criativos ─────────────────────────────
  {
    id: "kimi-k2.7-code:cloud",
    role: "code",
    label: "Kimi K2.7 Code",
    description: "Modelo agentivo Moonshot AI focado em programação de longo prazo. Default para código.",
    provider: "Moonshot AI",
    isCloud: true,
  },
  {
    id: "minimax-m3:cloud",
    role: "code",
    label: "MiniMax M3",
    description: "Fronteira de codificação + agentes, 1M de contexto. Ideal para sites grandes / multi-arquivo.",
    provider: "MiniMax",
    isCloud: true,
  },
  {
    id: "qwen3.5:cloud",
    role: "creative",
    label: "Qwen 3.5 (Creative)",
    description: "Família multimodal Alibaba. Excelente para copy, headlines, criativos.",
    provider: "Alibaba",
    isCloud: true,
  },
  {
    id: "gemini-3-flash-preview:cloud",
    role: "creative",
    label: "Gemini 3 Flash",
    description: "Rápido e barato, ótimo para variações rápidas de copy.",
    provider: "Google",
    isCloud: true,
  },
  {
    id: "glm-5.2:cloud",
    role: "planner",
    label: "GLM 5.2",
    description: "Z.ai — modelo principal para tarefas longas e planejamento multi-step.",
    provider: "Z.ai",
    isCloud: true,
  },
  {
    id: "nemotron-3-super:cloud",
    role: "planner",
    label: "Nemotron 3 Super",
    description: "NVIDIA — raciocínio de alto desempenho + agentes de longa duração.",
    provider: "NVIDIA",
    isCloud: true,
  },
  {
    id: "gemma4:31b-cloud",
    role: "vision",
    label: "Gemma 4 31B",
    description: "Google multimodal (visão + áudio). Analisa briefings visuais e referências.",
    provider: "Google",
    isCloud: true,
  },
  // ── Tier 2: leves / inline ────────────────────────────────────────────────
  {
    id: "qwen3-coder-next:cloud",
    role: "fast",
    label: "Qwen3 Coder Next",
    description: "Sugestões inline de código, dev local ágil.",
    provider: "Alibaba",
    isCloud: true,
  },
  {
    id: "qwen3.5:0.8b",
    role: "fast",
    label: "Qwen 3.5 0.8B (local)",
    description: "Modelo ultra-leve, tarefas triviais.",
    provider: "Alibaba",
  },
  {
    id: "embeddinggemma:latest",
    role: "embed",
    label: "EmbeddingGemma",
    description: "Embeddings para busca semântica / RAG.",
    provider: "Google",
  },
];

export const DEFAULT_MODEL_BY_ROLE: Record<ModelRole, string> = {
  code: "kimi-k2.7-code:cloud",
  creative: "qwen3.5:cloud",
  planner: "glm-5.2:cloud",
  vision: "gemma4:31b-cloud",
  fast: "qwen3-coder-next:cloud",
  embed: "embeddinggemma:latest",
};

export function getModel(id: string): ModelInfo | undefined {
  return MODELS.find((m) => m.id === id);
}
