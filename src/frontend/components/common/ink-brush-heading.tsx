import { cn } from "@/lib/utils";

export function InkBrushHeading({
  children,
  tone = "dark",
  size = "page",
  className,
  splitHero = false,
}: {
  children: React.ReactNode;
  /** "light" renders solid warm alabaster ink on dark hero photography; "dark" renders deep sumi-navy ink on light surfaces */
  tone?: "light" | "dark";
  size?: "hero" | "page";
  className?: string;
  splitHero?: boolean;
}) {
  return (
    <h1
      data-radiant-animate={splitHero ? "hero" : "page"}
      className={cn(
        "radiant-heading",
        size === "hero"
          ? "text-[clamp(2.55rem,5.1vw,4.35rem)] leading-[1.06]"
          : "text-[clamp(2.1rem,3.8vw,3.35rem)] leading-[1.1]",
        tone === "light" ? "radiant-heading--light" : "radiant-heading--dark",
        className
      )}
    >
      {children}
    </h1>
  );
}
