import React from "react";

type ButtonVariant =
  | "primary"
  | "secondary"
  | "soft"
  | "outline"
  | "danger"
  | "danger-solid"
  | "ghost";
type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover font-medium",
  secondary: "bg-secondary text-white hover:brightness-95 font-medium",
  soft: "bg-primary-soft text-primary-ink hover:bg-primary-soft/80 font-medium",
  outline:
    "border border-border-input bg-surface text-text-primary hover:bg-hover font-medium",
  danger: "bg-error-soft text-error-ink hover:brightness-97 font-medium",
  "danger-solid": "bg-error text-white hover:brightness-95 font-medium",
  ghost:
    "bg-transparent text-text-secondary hover:bg-hover hover:text-text-primary font-medium",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[12.5px] rounded-[8px] gap-1.5",
  md: "h-9 px-3.5 text-[13px] rounded-[8px] gap-1.5",
  lg: "h-10 px-4 text-[13.5px] rounded-[8px] gap-2",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = "",
      variant = "primary",
      size = "md",
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`modern-focus inline-flex items-center justify-center transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export const inputClassName =
  "modern-focus h-10 w-full rounded-[8px] border border-border-input bg-surface px-3 text-[13.5px] text-text-primary placeholder:text-text-secondary/70 transition-colors hover:border-text-secondary/50 focus:border-primary disabled:cursor-not-allowed disabled:opacity-60";

export const labelClassName =
  "mb-1.5 block text-[12.5px] font-medium text-text-primary";
