import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

export async function GET(
  _req: NextRequest,
  { params }: { params: { jobId: string } }
) {
  const res = await fetch(`${BACKEND_URL}/download/${params.jobId}`);
  if (!res.ok) {
    return NextResponse.json({ error: "PDF not found" }, { status: 404 });
  }
  const blob = await res.blob();
  return new NextResponse(blob, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="sheet_music.pdf"`,
    },
  });
}
