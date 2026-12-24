import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { mutateStore, appendAuditLog } from "@/backend/data/store";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";
import { slugify } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  if (!body.name || !body.short_description) {
    return NextResponse.json({ error: "Name and short description are required." }, { status: 400 });
  }
  const department = mutateStore((store) => {
    const now = new Date().toISOString();
    const dept = {
      id: `dept-${crypto.randomUUID().slice(0, 6)}`,
      slug: slugify(body.name),
      name: String(body.name),
      category: body.category || "Family & Care",
      short_description: String(body.short_description),
      description: String(body.description || body.short_description),
      image_url: body.image_url || "/images/hero-atrium.jpg",
      icon_name: "Stethoscope",
      treatments: Array.isArray(body.treatments) ? body.treatments : ["Specialist consultations"],
      conditions: Array.isArray(body.conditions) ? body.conditions : ["General specialty care"],
      facilities: ["Dedicated OPD consultation rooms"],
      faqs: [],
      floor_wing: body.floor_wing || "Main Wing",
      is_published: true,
      display_order: store.departments.length + 1,
      created_at: now,
      updated_at: now,
    };
    store.departments.push(dept);
    store.settings.stats.departments = store.departments.filter((d) => d.is_published).length;
    appendAuditLog(store, user.full_name, user.role, `Added department ${dept.name}`, "departments", dept.slug);
    return dept;
  });
  return NextResponse.json({ department }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id, is_published } = await req.json();
  const department = mutateStore((store) => {
    const dept = store.departments.find((d) => d.id === id);
    if (!dept) return null;
    dept.is_published = Boolean(is_published);
    dept.updated_at = new Date().toISOString();
    store.settings.stats.departments = store.departments.filter((d) => d.is_published).length;
    appendAuditLog(store, user.full_name, user.role, `Set department ${dept.name} published=${dept.is_published}`, "departments", dept.slug);
    return dept;
  });
  if (!department) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ department });
}
