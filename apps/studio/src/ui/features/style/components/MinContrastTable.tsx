import { MAX_MIN_CONTRAST, MIN_CONTRAST_ABOVE } from '@shared/settings';
import { NumberInput } from '@/components/fields/NumberInput';
import { cn } from '@/lib/utils';

type Props = {
  values: Record<string, number>;
  options: readonly string[];
  /** Groups that cannot get a minimum. One that has a minimum can still be changed or emptied. */
  disabled?: ReadonlySet<string>;
  onChange: (values: Record<string, number>) => void;
};

/** One contrast ratio per color group. An empty field sets no minimum. */
export function MinContrastTable({ values, options, disabled, onChange }: Props) {
  const commit = (name: string, ratio: number | null) => {
    const next = { ...values };

    if (ratio === null) {
      delete next[name];
    } else {
      next[name] = ratio;
    }

    onChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      {options.map((name) => {
        // A group can have the name of a member of Object.prototype.
        const value = Object.hasOwn(values, name) ? values[name] : null;
        const isDisabled = value === null && disabled?.has(name);

        return (
          <label key={name} className={cn('flex items-center gap-2', isDisabled && 'opacity-50')}>
            <span className="flex-1 truncate">{name}</span>
            <NumberInput
              nullable
              size="sm"
              className="w-24 text-right tabular-nums"
              placeholder="None"
              value={value}
              exclusiveMin={MIN_CONTRAST_ABOVE}
              max={MAX_MIN_CONTRAST}
              step={0.1}
              disabled={isDisabled}
              onCommit={(ratio) => commit(name, ratio)}
            />
          </label>
        );
      })}
    </div>
  );
}
