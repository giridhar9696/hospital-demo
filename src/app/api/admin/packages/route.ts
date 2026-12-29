import { isDemoMode } from "@/backend/data/mode";
import { updateRow, insertRow } from "@/backend/data/database";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { packageCreateSchema } from "@/backend/validations";
import { mutateStore, appendAuditLog } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";
import { slugify } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const parsed = packageCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid package" }, { status: 400 });
  }
  if (!isDemoMode()) {
    const pkg=await insertRow("health_packages",{...parsed.data,slug:slugify(parsed.data.name)});
    return NextResponse.json({package:pkg},{status:201});
  }
  const pkg = mutateStore((store) => {
    const now = new Date().toISOString();
    const discount_percentage = Math.max(
      0,
      Math.round(((parsed.data.original_price - parsed.data.offer_price) / parsed.data.original_price) * 100)
    );
    const created = {
      ...parsed.data,
      id: `pkg-${crypto.randomUUID().slice(0, 6)}`,
      slug: slugify(parsed.data.name),
      discount_percentage,
      created_at: now,
      updated_at: now,
    };
    store.packages.unshift(created);
    appendAuditLog(store, user.full_name, user.role, `Created package ${created.name}`, "health_packages", created.slug);
    return created;
  });
  return NextResponse.json({ package: pkg }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id, is_active, offer_price } = await req.json();
  if (!isDemoMode()) {
    const fields: Record<string, unknown>={};
    if(typeof is_active === "boolean")fields.is_active=is_active;
    if(Number.isInteger(offer_price) && offer_price>0)fields.offer_price=offer_price;
    const pkg=await updateRow("health_packages",id,fields);
    return pkg ? NextResponse.json({package:pkg}) : NextResponse.json({error:"Not found"},{status:404});
  }
  const pkg = mutateStore((store) => {
    const found = store.packages.find((p) => p.id === id);
    if (!found) return null;
    if (typeof is_active === "boolean") found.is_active = is_active;
    if (typeof offer_price === "number" && offer_price > 0) {
      found.offer_price = offer_price;
      found.discount_percentage = Math.max(
        0,
        Math.round(((found.original_price - found.offer_price) / found.original_price) * 100)
      );
    }
    found.updated_at = new Date().toISOString();
    return found;
  });
  if (!pkg) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ package: pkg });
}
