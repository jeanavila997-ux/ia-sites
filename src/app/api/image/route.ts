import { NextRequest, NextResponse } from "next/server";
import { generateImage, detectBackend } from "@/lib/imageGen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 240;

export async function GET() {
  const info = await detectBackend();
  return NextResponse.json(info);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await generateImage(body);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
