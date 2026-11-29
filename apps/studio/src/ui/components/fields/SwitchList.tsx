import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

type Props = {
  values: Record<string, boolean>;
  options: readonly string[];
  /** Options that cannot be switched on. One that is on can still be switched off. */
  disabled?: ReadonlySet<string>;
  onChange: (name: string, checked: boolean) => void;
};

export function SwitchList({ values, options, disabled, onChange }: Props) {
  return (
    <div className="flex flex-col gap-2">
      {options.map((name) => {
        // A group can have the name of a member of Object.prototype.
        const checked = Object.hasOwn(values, name) && values[name];
        const isDisabled = !checked && disabled?.has(name);

        return (
          <label
            key={name}
            className={cn('flex cursor-pointer items-center gap-2', isDisabled && 'cursor-default opacity-50')}
          >
            <Switch
              size="sm"
              checked={checked}
              disabled={isDisabled}
              onCheckedChange={(next) => onChange(name, next)}
            />
            <span>{name}</span>
          </label>
        );
      })}
    </div>
  );
}
