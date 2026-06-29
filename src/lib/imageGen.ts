// Cliente para geração de imagens via ComfyUI ou A1111 local.
// Docs ComfyUI API: https://github.com/comfyanonymous/ComfyUI/blob/master/script_examples/basic_api_example.py

const COMFY = process.env.COMFYUI_BASE_URL ?? "http://127.0.0.1:8188";
const A1111 = process.env.A1111_BASE_URL ?? "http://127.0.0.1:7860";
const DEFAULT_CKPT = process.env.COMFYUI_CKPT ?? ""; // vazio = pega o primeiro disponível

export type ImageBackend = "comfyui" | "a1111" | "none";

export interface GenImageOptions {
  prompt: string;
  negative?: string;
  width?: number;
  height?: number;
  steps?: number;
  seed?: number;
  backend?: ImageBackend;
  ckpt?: string;
}

export interface GenImageResult {
  backend: ImageBackend;
  images: string[]; // data URLs (base64)
  meta: Record<string, unknown>;
}

// ── Detecção ─────────────────────────────────────────────────────────────
export async function detectBackend(): Promise<{ backend: ImageBackend; info: string; ckpts?: string[] }> {
  // ComfyUI
  try {
    const r = await fetch(`${COMFY}/system_stats`, { signal: AbortSignal.timeout(2000) });
    if (r.ok) {
      const j = await r.json();
      // tenta listar checkpoints disponíveis
      let ckpts: string[] = [];
      try {
        const o = await fetch(`${COMFY}/object_info`, { signal: AbortSignal.timeout(2000) });
        if (o.ok) {
          const oi = (await o.json()) as Record<string, { input?: { required?: { ckpt_name?: string[] } } }>;
          const ckptList = oi?.CheckpointLoaderSimple?.input?.required?.ckpt_name;
          if (Array.isArray(ckptList)) ckpts = ckptList;
        }
      } catch {}
      const ckptInfo = ckpts.length ? ` • ${ckpts.length} ckpts` : " • sem ckpt (instale um modelo em models/checkpoints/)";
      return { backend: "comfyui", info: `ComfyUI ${j.system?.comfyui_version ?? "?"}${ckptInfo}`, ckpts };
    }
  } catch {}
  // A1111
  try {
    const r = await fetch(`${A1111}/sdapi/v1/sd-models`, { signal: AbortSignal.timeout(2000) });
    if (r.ok) {
      const j = (await r.json()) as { title?: string; model_name?: string }[];
      return { backend: "a1111", info: `A1111 • ${j[0]?.title ?? j[0]?.model_name ?? "modelo carregado"}` };
    }
  } catch {}
  return { backend: "none", info: "nenhum backend de imagem detectado" };
}

// ── Dispatcher ───────────────────────────────────────────────────────────
export async function generateImage(opts: GenImageOptions): Promise<GenImageResult> {
  const backend = opts.backend ?? (await detectBackend()).backend;
  if (backend === "comfyui") return comfyGen(opts);
  if (backend === "a1111") return a1111Gen(opts);
  throw new Error("Nenhum backend de imagem disponível. Inicie ComfyUI (porta 8188) ou A1111 (porta 7860).");
}

// ── A1111 ────────────────────────────────────────────────────────────────
async function a1111Gen(opts: GenImageOptions): Promise<GenImageResult> {
  const body = {
    prompt: opts.prompt,
    negative_prompt: opts.negative ?? "lowres, bad anatomy, bad hands, text, error, missing fingers",
    width: opts.width ?? 1024,
    height: opts.height ?? 576,
    steps: opts.steps ?? 25,
    seed: opts.seed ?? -1,
    sampler_name: "DPM++ 2M Karras",
    cfg_scale: 7,
    batch_size: 1,
  };
  const r = await fetch(`${A1111}/sdapi/v1/txt2img`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`A1111 ${r.status}: ${await r.text().catch(() => "")}`);
  const j = (await r.json()) as { images: string[]; info: string };
  return { backend: "a1111", images: j.images.map((b64) => `data:image/png;base64,${b64}`), meta: { info: j.info, params: body } };
}

// ── ComfyUI ──────────────────────────────────────────────────────────────
// Workflow no formato do basic_api_example.py.
// Os IDs "3","4",... vêm do workflow exportado via File > Export (API).
function comfyWorkflow(opts: GenImageOptions, ckpt: string) {
  return {
    "3": {
      class_type: "KSampler",
      inputs: {
        seed: opts.seed ?? Math.floor(Math.random() * 1e9),
        steps: opts.steps ?? 20,
        cfg: 7,
        sampler_name: "euler",
        scheduler: "normal",
        denoise: 1,
        model: ["4", 0],
        positive: ["6", 0],
        negative: ["7", 0],
        latent_image: ["5", 0],
      },
    },
    "4": { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: ckpt } },
    "5": {
      class_type: "EmptyLatentImage",
      inputs: { width: opts.width ?? 512, height: opts.height ?? 512, batch_size: 1 },
    },
    "6": { class_type: "CLIPTextEncode", inputs: { text: opts.prompt, clip: ["4", 1] } },
    "7": {
      class_type: "CLIPTextEncode",
      inputs: { text: opts.negative ?? "lowres, bad anatomy, blurry", clip: ["4", 1] },
    },
    "8": { class_type: "VAEDecode", inputs: { samples: ["3", 0], vae: ["4", 2] } },
    "9": { class_type: "SaveImage", inputs: { filename_prefix: "ia-sites", images: ["8", 0] } },
  };
}

// Pega o melhor checkpoint disponível.
// Ordem de prioridade:
//   1. DEFAULT_CKPT (env COMFYUI_CKPT)
//   2. Primeiro Gemma 4 encontrado (combina com o text encoder gemma4.py instalado)
//   3. Primeiro checkpoint qualquer
async function pickCkpt(): Promise<string> {
  if (DEFAULT_CKPT) return DEFAULT_CKPT;
  try {
    const o = await fetch(`${COMFY}/object_info`);
    if (!o.ok) throw new Error("sem object_info");
    const oi = (await o.json()) as Record<string, { input?: { required?: { ckpt_name?: string[] } } }>;
    const list = oi?.CheckpointLoaderSimple?.input?.required?.ckpt_name ?? [];
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error("sem ckpts");
    }
    // prioriza Gemma 4 quando disponível (encoder custom em comfy/text_encoders/gemma4.py)
    const gemma4 = list.find((n) => /gemma4/i.test(n));
    return gemma4 ?? list[0];
  } catch {
    throw new Error(
      "Nenhum checkpoint encontrado. Coloque um modelo .safetensors em ComfyUI/models/checkpoints/ ou defina COMFYUI_CKPT=seu-modelo.safetensors"
    );
  }
}

async function comfyGen(opts: GenImageOptions): Promise<GenImageResult> {
  const ckpt = opts.ckpt ?? (await pickCkpt());
  const workflow = comfyWorkflow(opts, ckpt);

  // 1) enqueue
  const r = await fetch(`${COMFY}/prompt`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: workflow }),
  });
  if (!r.ok) throw new Error(`ComfyUI ${r.status}: ${await r.text().catch(() => "")}`);
  const { prompt_id } = (await r.json()) as { prompt_id: string };

  // 2) poll /history/<id>  (mais simples que websocket; suficiente p/ 1 imagem)
  const start = Date.now();
  while (Date.now() - start < 180_000) {
    await new Promise((res) => setTimeout(res, 800));
    const h = await fetch(`${COMFY}/history/${prompt_id}`);
    if (!h.ok) continue;
    const j = (await h.json()) as Record<string, { outputs?: Record<string, { images?: { filename: string; type?: string; subfolder?: string }[] }>; status?: { completed?: boolean } }>;
    const entry = j[prompt_id];
    if (entry?.outputs) {
      const imgs: string[] = [];
      for (const nodeOut of Object.values(entry.outputs)) {
        for (const img of nodeOut.images ?? []) {
          const params = new URLSearchParams({ filename: img.filename, type: img.type ?? "output" });
          if (img.subfolder) params.set("subfolder", img.subfolder);
          const u = `${COMFY}/view?${params.toString()}`;
          const bin = await fetch(u);
          if (!bin.ok) continue;
          const b64 = Buffer.from(await bin.arrayBuffer()).toString("base64");
          imgs.push(`data:image/png;base64,${b64}`);
        }
      }
      if (imgs.length) return { backend: "comfyui", images: imgs, meta: { prompt_id, ckpt } };
    }
  }
  throw new Error("ComfyUI timeout (180s)");
}
