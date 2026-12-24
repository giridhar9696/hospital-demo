"use client";

import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import type { FeedbackItem } from "@/types";
import { StatusBadge } from "@/frontend/components/common/status-badge";
import { Button } from "@/frontend/components/common/button";

export function FeedbackManager({ initial }: { initial: FeedbackItem[] }) {
  const router = useRouter();

  async function setStatus(id: string, status: "published" | "hidden") {
    await fetch("/api/feedback", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {initial.map((item) => (
        <div key={item.id} className="bg-white border border-hairline rounded-[4px] p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-medium text-navy">{item.display_name}</span>
              <span className="text-[12.5px] text-ink-muted">{item.department_name}</span>
              <span className="inline-flex items-center gap-0.5 text-gold-deep">
                {Array.from({ length: item.overall_rating }).map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-current" />
                ))}
              </span>
              <StatusBadge status={item.status} />
            </div>
            <p className="text-[14.5px] text-ink leading-relaxed">{item.comment}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {item.status !== "published" && (
              <Button size="sm" onClick={() => setStatus(item.id, "published")}>Publish</Button>
            )}
            {item.status !== "hidden" && (
              <Button variant="secondary" size="sm" onClick={() => setStatus(item.id, "hidden")}>Hide</Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
