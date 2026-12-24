"use client";

import { Printer } from "lucide-react";
import { Button } from "@/frontend/components/common/button";

export function PrintButton({ label = "Print / Save PDF" }: { label?: string }) {
  return (
    <Button variant="secondary" size="sm" onClick={() => window.print()} className="no-print">
      <Printer className="w-4 h-4" /> {label}
    </Button>
  );
}
