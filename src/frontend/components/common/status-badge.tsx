import { cn } from "@/lib/utils";

const TONE_MAP: Record<string, string> = {
  confirmed: "bg-[#E6F2F4] text-[#1F5A6A] border-[#B8D7DE]",
  paid: "bg-[#E8F3EE] text-[#1E5C42] border-[#B9DBC9]",
  completed: "bg-[#EEF1F5] text-[#142B4A] border-[#CCD6E1]",
  published: "bg-[#E8F3EE] text-[#1E5C42] border-[#B9DBC9]",
  pending: "bg-[#FBF4E6] text-[#7A5B1F] border-[#E7D3A8]",
  pay_at_hospital: "bg-[#FBF4E6] text-[#7A5B1F] border-[#E7D3A8]",
  new: "bg-[#E6F2F4] text-[#1F5A6A] border-[#B8D7DE]",
  reviewed: "bg-[#EEF1F5] text-[#373F46] border-[#CCD6E1]",
  resolved: "bg-[#E8F3EE] text-[#1E5C42] border-[#B9DBC9]",
  cancelled: "bg-[#F9ECEC] text-[#8E2A2A] border-[#E4BFBF]",
  rejected: "bg-[#F9ECEC] text-[#8E2A2A] border-[#E4BFBF]",
  failed: "bg-[#F9ECEC] text-[#8E2A2A] border-[#E4BFBF]",
  no_show: "bg-[#F2F3F5] text-[#5A6672] border-[#D5DCE2]",
  refunded: "bg-[#F2F3F5] text-[#373F46] border-[#D5DCE2]",
  hidden: "bg-[#F2F3F5] text-[#5A6672] border-[#D5DCE2]",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const label = status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <span
      data-management-status={status}
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 text-[12px] font-medium border rounded-[3px] whitespace-nowrap",
        TONE_MAP[status] ?? "bg-canvas text-ink border-hairline",
        className
      )}
    >
      {label}
    </span>
  );
}
