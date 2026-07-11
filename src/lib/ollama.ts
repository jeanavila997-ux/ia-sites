// Cliente HTTP para Ollama (compatível com API REST oficial)
// Documentação: https://github.com/ollama/ollama/blob/main/docs/api.md

const BASE = process.env.OLLAMA_BASE_URL ?? "http://localhost:11434";
const API_KEY = process.env.OLLAMA_API_KEY;

type Msg = {
  role: "system" | "user" | "assistant";
  content: string;
  images?: string[];
};

interface ChatOptions {
  model: string;
  messages: Msg[];
  temperature?: number;
  stream?: boolean;
  signal?: AbortSignal;
}

async function authHeaders(): Promise<HeadersInit> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (API_KEY) h["Authorization"] = `Bearer ${API_KEY}`;
  return h;
}

export async function* streamChat(opts: ChatOptions): AsyncGenerator<string, void, void> {
  const res = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      stream: true,
      options: { temperature: opts.temperature ?? 0.7 },
    }),
    signal: opts.signal,
  });

  if (!res.ok || !res.body) {
    const txt = await res.text().catch(() => res.statusText);
    throw new Error(`Ollama ${res.status}: ${txt}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });

    // SSE-style: linhas separadas por \n
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line);
        const chunk: string = json?.message?.content ?? "";
        if (chunk) yield chunk;
        if (json?.done) return;
      } catch {
        // linha parcial, ignora
      }
    }
  }
}

export async function listLocalModels(): Promise<string[]> {
  try {
    const res = await fetch(`${BASE}/api/tags`, { headers: await authHeaders() });
    if (!res.ok) return [];
    const data = (await res.json()) as { models?: { name: string }[] };
    return (data.models ?? []).map((m) => m.name);
  } catch {
    return [];
  }
}

export async function ping(): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/api/tags`, { headers: await authHeaders() });
    return res.ok;
  } catch {
    return false;
  }
}
