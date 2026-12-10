"use client";

import type { ComponentProps } from "react";
import { Link } from "@/i18n/navigation";

type Variant = "primary" | "secondary" | "text";

const VARIANT: Record<Variant, string> = {
  primary:
    "py-3 bg-ink text-white active:bg-primary-press focus-visible:outline-white! focus-visible:-outline-offset-4!",
  secondary: "py-2.75 border border-sub bg-white text-ink active:bg-surface",
  text: "py-3 text-sub active:bg-surface active:text-sub-on-surface",
};

const SPINNER: Record<Variant, string> = {
  primary: "border-white/30 border-t-white",
  secondary: "border-hair border-t-ink",
  text: "border-hair border-t-ink",
};

const cls = (variant: Variant, className = "") =>
  `inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-(--r-lg) focus-visible:rounded-(--r-lg)! px-4 text-center text-body font-medium transition-colors ${VARIANT[variant]} ${className}`;

type LinkButtonProps = { variant?: Variant } & ComponentProps<typeof Link>;
type ActionButtonProps = { variant?: Variant; loading?: boolean; href?: undefined } & ComponentProps<"button">;

/** href 가 있으면 다른 화면으로 가는 링크, 없으면 이 자리의 동작 */
export function Button(props: LinkButtonProps | ActionButtonProps) {
  if (props.href !== undefined) {
    const { variant = "primary", className, ...rest } = props as LinkButtonProps;
    return <Link {...rest} className={cls(variant, className)} />;
  }

  const { variant = "primary", loading, className, onClick, type = "button", children, ...rest } =
    props as ActionButtonProps;
  return (
    <button
      {...rest}
      type={type}
      aria-disabled={loading || undefined}
      onClick={loading ? (e) => e.preventDefault() : onClick}
      className={cls(variant, className)}
    >
      {loading && <span aria-hidden className={`size-6 shrink-0 animate-spin rounded-full border-3 ${SPINNER[variant]}`} />}
      {children}
    </button>
  );
}
