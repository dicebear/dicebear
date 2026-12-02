import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

type Props = {
  /** Names the menu, as in "Choose the groups <label> hides". */
  label: string;
  values: readonly string[];
  options: readonly string[];
  /** Options that cannot be chosen. One that is chosen can still be removed. */
  disabled?: ReadonlySet<string>;
  /** Chosen names that have no effect, shown struck through with this reason. */
  ignored?: ReadonlyMap<string, string>;
  onChange: (values: string[]) => void;
};

/**
 * Chips for the chosen names and a menu to pick more from a fixed list. The
 * menu stays open, so several names can be picked in a row.
 */
export function GroupPicker({ label, values, options, disabled, ignored, onChange }: Props) {
  const toggle = (name: string, checked: boolean) =>
    onChange(checked ? [...values, name] : values.filter((value) => value !== name));

  return (
    <div className="flex min-h-7 flex-1 flex-wrap items-center gap-1 rounded-md border bg-background px-1.5 py-[3px]">
      {values.map((name) => (
        <span
          key={name}
          title={ignored?.get(name)}
          className="inline-flex items-center gap-0.5 rounded-md bg-muted py-px pr-0.5 pl-1.5"
        >
          <span className={cn(ignored?.has(name) && 'text-muted-foreground line-through')}>{name}</span>
          <button
            type="button"
            className="px-0.5 text-lg leading-none text-muted-foreground hover:text-foreground"
            aria-label={`Remove ${name}`}
            onClick={() => toggle(name, false)}
          >
            ×
          </button>
        </span>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="xs"
            className="ml-auto text-muted-foreground"
            aria-label={`Choose the groups ${label} hides`}
            disabled={options.length === 0}
          >
            <Plus />
            {values.length === 0 && 'Add'}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-40">
          {options.map((name) => {
            const checked = values.includes(name);

            return (
              <DropdownMenuCheckboxItem
                key={name}
                checked={checked}
                disabled={!checked && disabled?.has(name)}
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={(next) => toggle(name, next)}
              >
                {name}
              </DropdownMenuCheckboxItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
