import { NextResponse } from "next/server";
import { requireSession } from "@/lib/rbac";
import { handleApiError } from "@/app/api/_lib/response";

export async function GET() {
  try {
    const user = await requireSession();
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        position: user.position,
        ...(user.orgCode !== undefined ? { orgCode: user.orgCode } : {}),
        ...(user.villageCode !== undefined
          ? { villageCode: user.villageCode }
          : {}),
        ...(user.villageName !== undefined
          ? { villageName: user.villageName }
          : {}),
        ...(user.vtvlCode !== undefined ? { vtvlCode: user.vtvlCode } : {}),
        ...(user.weeklyHoursQuota !== undefined
          ? { weeklyHoursQuota: user.weeklyHoursQuota }
          : {}),
        ...(user.mustChangePassword !== undefined
          ? { mustChangePassword: user.mustChangePassword }
          : {}),
        ...(user.permissions !== undefined
          ? { permissions: user.permissions }
          : {}),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
