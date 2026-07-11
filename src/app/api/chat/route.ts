import { NextRequest } from "next/server";
import { streamChat, ping, listLocalModels } from "@/lib/ollama";
import { errorMessage, LIMITS, parseChatRequest, readJsonBody, RequestValidationError } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await ping();
  const models = ok ? await listLocalModels() : [];
  return Response.json({ ok, models });
}

export async function POST(req: NextRequest) {
  let payload: ReturnType<typeof parseChatRequest>;
  try {
    payload = parseChatRequest(await readJsonBody(req, LIMITS.chatRequestBytes));
  } catch (error) {
    if (!(error instanceof RequestValidationError)) {
      console.error("Falha ao processar o payload de chat.", error);
    }
    return Response.json({ error: errorMessage(error, "Não foi possível processar a requisição.") }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of streamChat({ ...payload, signal: req.signal })) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ chunk })}\n\n`));
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
        controller.close();
      } catch (error) {
        console.error("Falha no streaming do Ollama.", error);
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: "O serviço de IA não está disponível no momento." })}\n\n`));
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
