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
