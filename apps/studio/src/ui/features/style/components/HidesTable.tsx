import { GroupPicker } from '@/components/fields/GroupPicker';

type Props = {
  hides: Record<string, string[]>;
  options: readonly string[];
  /** Groups that cannot be chosen. One that is chosen can still be removed. */
  disabled?: ReadonlySet<string>;
  /** Per variant, the chosen names the export leaves out, with the reason. */
  ignored: (name: string) => ReadonlyMap<string, string>;
  onChange: (name: string, hides: string[]) => void;
};

/** One row per variant with the groups it hides. */
export function HidesTable({ hides, options, disabled, ignored, onChange }: Props) {
  return (
    <div className="flex flex-col gap-2">
      {Object.keys(hides).map((name) => (
        <div key={name} className="flex items-start gap-2">
          <span className="w-[30%] shrink-0 truncate pt-1.5">{name}</span>
          <GroupPicker
            label={name}
            values={hides[name] ?? []}
            options={options}
            disabled={disabled}
            ignored={ignored(name)}
            onChange={(next) => onChange(name, next)}
          />
        </div>
      ))}
    </div>
  );
}
