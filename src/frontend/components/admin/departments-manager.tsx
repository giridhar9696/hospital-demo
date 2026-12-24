"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Department } from "@/types";
import { Button } from "@/frontend/components/common/button";

export function DepartmentsManager({ initial }: { initial: Department[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [floorWing, setFloorWing] = useState("East Wing · Level 3");
  const [busy, setBusy] = useState(false);

  async function togglePublish(d: Department) {
    await fetch("/api/admin/departments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: d.id, is_published: !d.is_published }),
    });
    router.refresh();
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, short_description: shortDesc, floor_wing: floorWing }),
      });
      if (res.ok) {
        setName("");
        setShortDesc("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleAdd} className="bg-white border border-hairline rounded-[4px] p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-3">
          <label className="block text-[12px] text-ink-muted mb-1">Department name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ophthalmology" className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
        <div className="md:col-span-4">
          <label className="block text-[12px] text-ink-muted mb-1">Short description</label>
          <input required value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} placeholder="Brief department overview" className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[12px] text-ink-muted mb-1">Wing / Floor</label>
          <input value={floorWing} onChange={(e) => setFloorWing(e.target.value)} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" disabled={busy} className="w-full h-10">Add</Button>
        </div>
      </form>

      <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
        <table className="w-full text-left text-[13.5px]">
          <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th className="py-3 px-4 font-medium">Department</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium">Wing</th>
              <th className="py-3 px-4 font-medium">Visibility</th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {initial.map((d) => (
              <tr key={d.id}>
                <td className="py-3.5 px-4 font-medium text-navy">{d.name}</td>
                <td className="py-3.5 px-4 text-ink-muted">{d.category}</td>
                <td className="py-3.5 px-4">{d.floor_wing}</td>
                <td className="py-3.5 px-4">
                  <span className={`text-[12px] font-medium ${d.is_published ? "text-[#1E5C42]" : "text-ink-muted"}`}>
                    {d.is_published ? "Published" : "Hidden"}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <Button variant="secondary" size="sm" onClick={() => togglePublish(d)}>
                    {d.is_published ? "Unpublish" : "Publish"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
