import { cn } from "@/lib/utils";

/**
 * Exact vector SVG recreation of the Nivarana folded-ribbon N-cross logo mark.
 */
export function NivaraLogoMark({
  className,
  size = 32,
  dataAttr,
}: {
  className?: string;
  size?: number;
  dataAttr?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0", className)}
      {...(dataAttr ? { [dataAttr]: "true" } : {})}
    >
      <path data-logo-top d="M33.5 2H66.5V50L33.5 33.5V2Z" fill="#2AEEEC" />
      <path data-logo-bottom d="M33.5 50L66.5 66.5V98H33.5V50Z" fill="#16BEFD" />
      <path data-logo-ribbon d="M2 33.5H33.5L66.5 50V33.5H98V66.5H66.5L33.5 50V66.5H2V33.5Z" fill="#007ECD" />
      <path data-logo-fold-r d="M66.5 33.5H83L66.5 50V33.5Z" fill="#015EC9" />
      <path data-logo-fold-l d="M17 66.5L33.5 50V66.5H17Z" fill="#015EC9" />
    </svg>
  );
}

export function NivaraLogo({
  tone = "dark",
  compact = false,
  size = 32,
  isNavbarAnchor = false,
  className,
}: {
  tone?: "dark" | "light";
  compact?: boolean;
  size?: number;
  isNavbarAnchor?: boolean;
  className?: string;
}) {
  const isLight = tone === "light";
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        data-navbar-logo-mark={isNavbarAnchor ? "true" : undefined}
        className="inline-flex items-center justify-center shrink-0"
      >
        <NivaraLogoMark size={size} />
      </span>
      <span
        data-navbar-logo-text={isNavbarAnchor ? "true" : undefined}
        className="flex flex-col leading-none"
      >
        <span
          className={cn(
            "font-radiant text-[20px] font-bold tracking-[-0.015em]",
            isLight ? "text-white" : "text-navy"
          )}
        >
          Nivarana
        </span>
        {!compact && (
          <span
            className={cn(
              "text-[10.5px] tracking-[0.14em] uppercase mt-0.5 font-medium",
              isLight ? "text-white/65" : "text-ink-muted"
            )}
          >
            Hospital
          </span>
        )}
      </span>
    </span>
  );
}
