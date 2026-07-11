import { NextRequest, NextResponse } from "next/server";
import { generateImage, detectBackend } from "@/lib/imageGen";
import { errorMessage, LIMITS, parseImageRequest, readJsonBody, RequestValidationError } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 240;

export async function GET() {
  const info = await detectBackend();
  return NextResponse.json(info);
}

export async function POST(req: NextRequest) {
  try {
    const body = parseImageRequest(await readJsonBody(req, LIMITS.imageRequestBytes));
    const result = await generateImage(body);
    return NextResponse.json(result);
  } catch (error) {
    if (!(error instanceof RequestValidationError)) {
      console.error("Falha na geração de imagem.", error);
    }
    return NextResponse.json(
      { error: errorMessage(error, "Não foi possível gerar a imagem.") },
      { status: error instanceof RequestValidationError ? 400 : 502 }
    );
  }
}
