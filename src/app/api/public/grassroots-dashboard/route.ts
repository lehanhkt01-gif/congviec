import { NextRequest, NextResponse } from "next/server";
import { getPublicGrassrootsDashboard } from "@/lib/grassroots/public-dashboard";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") ?? undefined;
    const from = searchParams.get("from") ?? undefined;
    const to = searchParams.get("to") ?? undefined;
    const orgCode = searchParams.get("orgCode") ?? undefined;
    const villageCode = searchParams.get("villageCode") ?? undefined;

    const data = await getPublicGrassrootsDashboard({
      period,
      from,
      to,
      orgCode,
      villageCode,
    });

    return NextResponse.json(data, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

function methodNotAllowed() {
  return NextResponse.json({ error: "Method Not Allowed" }, { status: 405 });
}

export async function POST() {
  return methodNotAllowed();
}

export async function PUT() {
  return methodNotAllowed();
}

export async function PATCH() {
  return methodNotAllowed();
}

export async function DELETE() {
  return methodNotAllowed();
}
