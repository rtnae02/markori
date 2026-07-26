import { cn } from "@/lib/cn";
import type { HTMLAttributes, ReactNode } from "react";

export type EmptyStateProps = HTMLAttributes<HTMLDivElement> & {
  action?: ReactNode;
  description?: ReactNode;
  headingLevel?: 1 | 2 | 3;
  icon: ReactNode;
  title: ReactNode;
};

export function EmptyState({
  action,
  className,
  description,
  headingLevel = 2,
  icon,
  title,
  ...rest
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as "h1" | "h2" | "h3";

  return (
    <div
      className={cn("flex flex-col items-center justify-center px-6 text-center", className)}
      {...rest}
    >
      <div
        className="flex size-12 items-center justify-center rounded-full bg-[hsl(var(--surface-2))] text-[hsl(var(--foreground)/0.56)]"
        data-slot="empty-state-icon"
      >
        {icon}
      </div>
      <Heading className="mt-4 text-base font-semibold text-[hsl(var(--foreground))]">
        {title}
      </Heading>
      {description ? (
        <p className="mt-1 max-w-sm text-sm leading-6 text-[hsl(var(--foreground)/0.62)]">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
