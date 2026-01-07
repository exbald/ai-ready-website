import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { scan, scanResult, aiAnalysis } from "@/lib/schema";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Validate UUID format
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      return NextResponse.json({ error: "Invalid scan ID" }, { status: 400 });
    }

    // Get scan data
    const scanData = await db
      .select()
      .from(scan)
      .where(eq(scan.id, id))
      .limit(1);

    if (scanData.length === 0) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    // Get check results
    const results = await db
      .select()
      .from(scanResult)
      .where(eq(scanResult.scanId, id));

    // Get AI analysis if available
    const analysis = await db
      .select()
      .from(aiAnalysis)
      .where(eq(aiAnalysis.scanId, id))
      .limit(1);

    return NextResponse.json({
      scan: scanData[0],
      results,
      aiAnalysis: analysis.length > 0 ? analysis[0] : null,
    });
  } catch (error) {
    console.error("Get scan error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
