import { isDemoMode } from "@/backend/data/mode";
import { updateRow, readRows } from "@/backend/data/database";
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
  if (!isDemoMode()) {
    const rows=await readRows<{id:string;website_content:Record<string,unknown>}>("hospital_settings");
    if (!rows[0]) return NextResponse.json({error:"Hospital settings are missing"},{status:503});
    const {hero_headline,hero_subheadline,about_intro,vision,mission,philosophy,...fields}=parsed.data;
    const website_content={...rows[0].website_content};
    for(const [key,value] of Object.entries({hero_headline,hero_subheadline,about_intro,vision,mission,philosophy}))
      if(value!==undefined)website_content[key]=value;
    const settings=await updateRow("hospital_settings",rows[0].id,{...fields,website_content});
    return NextResponse.json({settings});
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
