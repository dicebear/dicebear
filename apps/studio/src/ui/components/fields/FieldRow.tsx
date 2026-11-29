import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  label: string;
  /** Rendered right after the label, for a reset button. */
  action?: ReactNode;
  /** Rendered at the right end of the label row, for the current value. */
  value?: ReactNode;
  /** Rendered between the label and the control, for what the setting does. */
  description?: ReactNode;
  children?: ReactNode;
};

/** A labelled control, the row every form is built from. */
export function FieldRow({ label, action, value, description, children }: Props) {
  return (
    <div className="mb-3 flex flex-col gap-2">
      <div className="flex h-7 items-center gap-1.5 px-0.5 font-semibold">
        <span className="whitespace-nowrap">{label}</span>
        {action}
        {value !== undefined && <span className="ml-auto font-semibold tabular-nums">{value}</span>}
      </div>
      {description && <FieldHelp className="-mt-1.5 mb-1 px-0.5">{description}</FieldHelp>}
      {children}
    </div>
  );
}

/** A line of explanation, for a form or a single control. */
export function FieldHelp({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p className={cn('leading-relaxed text-muted-foreground [text-wrap:pretty] [&_strong]:text-foreground', className)}>
      {children}
    </p>
  );
}
