import { MAX_MIN_CONTRAST, MIN_CONTRAST_ABOVE } from '@shared/settings';
import { NumberInput } from '@/components/fields/NumberInput';

type Props = {
  values: Record<string, number>;
  options: readonly string[];
  onChange: (values: Record<string, number>) => void;
};

/** One contrast ratio per color group. An empty field sets no minimum. */
export function MinContrastTable({ values, options, onChange }: Props) {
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
      {options.map((name) => (
        <label key={name} className="flex items-center gap-2">
          <span className="flex-1 truncate">{name}</span>
          <NumberInput
            nullable
            size="sm"
            className="w-24 text-right tabular-nums"
            placeholder="None"
            value={values[name] ?? null}
            exclusiveMin={MIN_CONTRAST_ABOVE}
            max={MAX_MIN_CONTRAST}
            step={0.1}
            onCommit={(ratio) => commit(name, ratio)}
          />
        </label>
      ))}
    </div>
  );
}
