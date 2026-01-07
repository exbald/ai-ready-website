import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { eq, desc } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { scan } from "@/lib/schema";

export async function GET() {
  try {
    // Get session
    const session = await auth.api.getSession({ headers: await headers() });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get user's scan history
    const scans = await db
      .select({
        id: scan.id,
        url: scan.url,
        tier: scan.tier,
        status: scan.status,
        overallScore: scan.overallScore,
        metadata: scan.metadata,
        createdAt: scan.createdAt,
        completedAt: scan.completedAt,
      })
      .from(scan)
      .where(eq(scan.userId, session.user.id))
      .orderBy(desc(scan.createdAt))
      .limit(50);

    return NextResponse.json({ scans });
  } catch (error) {
    console.error("Get scans error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
