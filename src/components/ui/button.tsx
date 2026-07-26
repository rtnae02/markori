import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "ghost" | "outline" | "icon";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  size?: ButtonSize;
  variant?: ButtonVariant;
};

const BASE_STYLE =
  "inline-flex shrink-0 items-center justify-center rounded-md font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring)/0.42)] focus-visible:ring-offset-2 focus-visible:ring-offset-[hsl(var(--background))] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none";

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] hover:bg-[hsl(var(--primary)/0.9)] active:bg-[hsl(var(--primary)/0.82)]",
  ghost:
    "text-[hsl(var(--foreground)/0.76)] hover:bg-[hsl(var(--state-hover))] hover:text-[hsl(var(--foreground))] active:bg-[hsl(var(--state-active))]",
  outline:
    "border border-[hsl(var(--button-border-strong,var(--border)))] bg-transparent text-[hsl(var(--foreground)/0.82)] hover:bg-[hsl(var(--state-hover))] hover:text-[hsl(var(--foreground))] active:bg-[hsl(var(--state-active))]",
  icon:
    "text-[hsl(var(--foreground)/0.68)] hover:bg-[hsl(var(--state-hover))] hover:text-[hsl(var(--foreground))] active:bg-[hsl(var(--state-active))]",
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-base",
};

const ICON_SIZE_STYLES: Record<ButtonSize, string> = {
  sm: "size-8 p-0 text-xs",
  md: "size-10 p-0 text-sm",
  lg: "size-12 p-0 text-base",
};

export function Button({
  children,
  className,
  size = "md",
  type = "button",
  variant = "primary",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        BASE_STYLE,
        VARIANT_STYLES[variant],
        variant === "icon" ? ICON_SIZE_STYLES[size] : SIZE_STYLES[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
