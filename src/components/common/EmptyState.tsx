import { Button } from "@/components/ui/Button";

/** 액션은 다른 화면으로 가거나(`actionHref`) 이 자리에서 다시 시도한다(`onAction`). `actionLabel` 이 없으면 버튼을 그리지 않는다 */
export function EmptyState({
  title,
  body,
  actionHref,
  onAction,
  actionLabel,
}: {
  title: string;
  body: string;
  actionHref?: string;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-(--gutter) py-12 text-center">
      <p className="text-title-3 font-bold">{title}</p>
      <p className="mt-2 max-w-[30ch] text-body text-sub">{body}</p>
      {actionLabel && (
        <div className="mt-6 w-fit">
          {actionHref ? (
            <Button href={actionHref}>{actionLabel}</Button>
          ) : (
            <Button onClick={onAction}>{actionLabel}</Button>
          )}
        </div>
      )}
    </div>
  );
}
