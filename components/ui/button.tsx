import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-accent text-accent-text hover:bg-accent-hover",
  secondary: "border border-border bg-surface text-text hover:border-accent hover:text-accent",
  ghost: "text-muted hover:bg-bg hover:text-text",
  danger: "bg-danger-solid text-white hover:bg-danger-solid-hover",
};

export type ButtonVariant = keyof typeof variants;

/** Button styles, also for links that act as buttons (downloads, navigation). */
export function buttonClass(variant: ButtonVariant = "primary", className?: string) {
  return cn(
    "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    variants[variant],
    className,
  );
}

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}
