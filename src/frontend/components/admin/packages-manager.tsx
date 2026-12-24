"use client";

import { useRouter } from "next/navigation";
import type { HealthPackage } from "@/types";
import { formatINR } from "@/lib/utils";
import { Button } from "@/frontend/components/common/button";

export function PackagesManager({ initial }: { initial: HealthPackage[] }) {
  const router = useRouter();

  async function togglePackage(pkg: HealthPackage) {
    await fetch("/api/admin/packages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: pkg.id, is_active: !pkg.is_active }),
    });
    router.refresh();
  }

  return (
    <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
      <table className="w-full text-left text-[13.5px]">
        <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
          <tr>
            <th className="py-3 px-4 font-medium">Package</th>
            <th className="py-3 px-4 font-medium">Category</th>
            <th className="py-3 px-4 font-medium">MRP</th>
            <th className="py-3 px-4 font-medium">Offer Price</th>
            <th className="py-3 px-4 font-medium">Discount</th>
            <th className="py-3 px-4 font-medium">Status</th>
            <th className="py-3 px-4 font-medium text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {initial.map((p) => (
            <tr key={p.id}>
              <td className="py-3.5 px-4 font-medium text-navy">{p.name}</td>
              <td className="py-3.5 px-4 text-ink-muted">{p.category}</td>
              <td className="py-3.5 px-4 line-through text-ink-muted tabular-nums">{formatINR(p.original_price)}</td>
              <td className="py-3.5 px-4 font-medium text-navy tabular-nums">{formatINR(p.offer_price)}</td>
              <td className="py-3.5 px-4">{p.discount_percentage}%</td>
              <td className="py-3.5 px-4">{p.is_active ? "Active" : "Paused"}</td>
              <td className="py-3.5 px-4 text-right">
                <Button variant="secondary" size="sm" onClick={() => togglePackage(p)}>
                  {p.is_active ? "Pause" : "Activate"}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
