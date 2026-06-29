import { NextRequest } from "next/server";
import { streamChat, ping, listLocalModels } from "@/lib/ollama";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await ping();
  const models = ok ? await listLocalModels() : [];
  return Response.json({ ok, base: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434", models });
}

export async function POST(req: NextRequest) {
  const { model, messages, temperature } = await req.json();
  if (!model || !Array.isArray(messages)) {
    return new Response("payload inválido", { status: 400 });
  }
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of streamChat({ model, messages, temperature, signal: req.signal })) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ chunk })}\n\n`));
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
        controller.close();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`));
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
