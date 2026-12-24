import { NextRequest, NextResponse } from "next/server";
import { settingsUpdateSchema } from "@/backend/validations";
import { mutateStore, appendAuditLog } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid settings" }, { status: 400 });
  }
  const settings = mutateStore((store) => {
    store.settings = {
      ...store.settings,
      ...parsed.data,
      updated_at: new Date().toISOString(),
    };
    appendAuditLog(store, user.full_name, user.role, "Updated hospital website content & settings", "hospital_settings", "global");
    return store.settings;
  });
  return NextResponse.json({ settings });
}
