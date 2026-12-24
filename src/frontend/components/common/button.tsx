import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "liquid-btn inline-flex items-center justify-center gap-2 whitespace-nowrap font-body text-[14.5px] font-medium cursor-pointer disabled:pointer-events-none disabled:opacity-45 select-none",
  {
    variants: {
      variant: {
        primary: "liquid-btn--obsidian",
        secondary: "liquid-btn--frosted",
        teal: "liquid-btn--teal",
        inverse: "liquid-btn--glass-light",
        inverseOutline: "liquid-btn--glass-dark",
        ghost: "liquid-btn--ghost",
        danger: "liquid-btn--danger",
      },
      size: {
        sm: "h-9 px-3.5 text-[13px] rounded-full",
        md: "h-11 px-5 rounded-full",
        lg: "h-12 px-7 text-[15px] rounded-full",
        icon: "h-10 w-10 rounded-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

export { buttonVariants };
