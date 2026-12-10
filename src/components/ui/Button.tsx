"use client";

import type { ComponentProps } from "react";
import { Link } from "@/i18n/navigation";

type Variant = "primary" | "secondary" | "text";

const VARIANT: Record<Variant, string> = {
  primary:
    "bg-ink text-white active:bg-primary-press focus-visible:outline-white! focus-visible:-outline-offset-4!",
  secondary: "border border-sub bg-white text-ink active:bg-surface",
  text: "text-sub active:bg-surface",
};

const cls = (variant: Variant, className = "") =>
  `inline-flex min-h-12 w-full items-center justify-center rounded-(--r-lg) focus-visible:rounded-(--r-lg)! px-4 py-3 text-center text-body font-medium transition-colors ${VARIANT[variant]} ${className}`;

type LinkButtonProps = { variant?: Variant } & ComponentProps<typeof Link>;
type ActionButtonProps = { variant?: Variant; loading?: boolean; href?: undefined } & ComponentProps<"button">;

/** href 가 있으면 다른 화면으로 가는 링크, 없으면 이 자리의 동작 */
export function Button(props: LinkButtonProps | ActionButtonProps) {
  if (props.href !== undefined) {
    const { variant = "primary", className, ...rest } = props as LinkButtonProps;
    return <Link {...rest} className={cls(variant, className)} />;
  }

  const { variant = "primary", loading, className, onClick, type = "button", ...rest } =
    props as ActionButtonProps;
  return (
    <button
      {...rest}
      type={type}
      aria-disabled={loading || undefined}
      onClick={loading ? (e) => e.preventDefault() : onClick}
      className={cls(variant, className)}
    />
  );
}
