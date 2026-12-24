import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { BACKGROUND_GROUP, groupBehind } from '@shared/derivedColors';
import { MAX_CHROMA } from '@shared/settings';
import type { ColorDerivation, ExportData } from '@shared/types';
import { FieldRow } from '@/components/fields/FieldRow';
import { NumberInput } from '@/components/fields/NumberInput';
import { SimpleSelect, type SelectOption } from '@/components/fields/SimpleSelect';
import { Slider } from '@/components/ui/slider';
import { previewDerivation } from '@/lib/derivedColors';

type Props = {
  data: ExportData;
  derivation: ColorDerivation;
  targets: SelectOption[];
  onChange: (derivation: ColorDerivation) => void;
};

/** The palette of a group in the order the definition gets it. */
function paletteOf(data: ExportData, name: string): string[] {
  const group = groupBehind(data, name);

  return group === null
    ? []
    : Object.entries(data.colors[group].collection)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([, color]) => `#${color.value}`);
}

/** How a calculated group differs from the group it follows. */
export function DerivationFields({ data, derivation, targets, onChange }: Props) {
  const { derivedFrom, toward, lightness, chroma } = derivation;
  const set = (patch: Partial<ColorDerivation>) => onChange({ ...derivation, ...patch });

  return (
    <>
      <FieldRow
        label="Toward"
        description={
          <>
            Where the lightness moves to. With <strong>{BACKGROUND_GROUP}</strong>, the shade stays between the color
            and the background, even when someone sets a dark one.
          </>
        }
      >
        <SimpleSelect
          aria-label="Toward"
          value={toward}
          emptyLabel="White or black"
          options={targets}
          // Toward a group there is only one direction.
          onChange={(value) => set({ toward: value, lightness: value === null ? lightness : Math.abs(lightness) })}
        />
      </FieldRow>
      <NumberRow
        label="Lightness"
        description={
          toward === null ? (
            <>
              <strong>1</strong> is white, <strong>-1</strong> is black, and <strong>0</strong> keeps the lightness of{' '}
              {derivedFrom}.
            </>
          ) : (
            <>
              <strong>1</strong> is as light as {toward}, and <strong>0</strong> keeps the lightness of {derivedFrom}.
            </>
          )
        }
        value={lightness}
        min={toward === null ? -1 : 0}
        max={1}
        onChange={(value) => set({ lightness: value })}
      />
      <NumberRow
        label="Chroma"
        description={
          <>
            How colorful the shade is. <strong>1</strong> keeps the chroma of {derivedFrom}, and <strong>0</strong> is
            gray.
          </>
        }
        value={chroma}
        min={0}
        max={MAX_CHROMA}
        onChange={(value) => set({ chroma: value })}
      />
      <Preview
        sources={paletteOf(data, derivedFrom)}
        toward={toward === null ? undefined : paletteOf(data, toward)[0]}
        target={toward}
        withoutBackground={toward === BACKGROUND_GROUP && groupBehind(data, toward) === null}
        lightness={lightness}
        chroma={chroma}
      />
    </>
  );
}

type NumberRowProps = {
  label: string;
  description: React.ReactNode;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
};

/** A slider for a rough value next to a field for an exact one. */
function NumberRow({ label, description, value, min, max, onChange }: NumberRowProps) {
  return (
    <FieldRow label={label} description={description}>
      <div className="flex items-center gap-3 px-0.5">
        <Slider
          aria-label={`${label} slider`}
          value={[value]}
          min={min}
          max={max}
          step={0.05}
          onValueChange={([next]) => onChange(next)}
        />
        <NumberInput
          size="xs"
          aria-label={label}
          className="w-16 shrink-0 text-right tabular-nums"
          min={min}
          max={max}
          step="any"
          value={value}
          onCommit={onChange}
        />
      </div>
    </FieldRow>
  );
}

type PreviewProps = {
  sources: string[];
  toward?: string;
  target: string | null;
  withoutBackground: boolean;
  lightness: number;
  chroma: number;
};

function Preview({ sources, toward, target, withoutBackground, lightness, chroma }: PreviewProps) {
  const key = sources.join();
  const calculated = useMemo(
    () => previewDerivation(key ? key.split(',') : [], { lightness, chroma }, toward),
    [key, lightness, chroma, toward],
  );

  if (sources.length === 0) {
    return null;
  }

  return (
    <FieldRow
      label="Preview"
      description={
        withoutBackground
          ? 'The style has no background color, so the preview shows the shades on white.'
          : toward !== undefined && `With the first color of ${target}.`
      }
    >
      <ul className="flex flex-wrap gap-x-4 gap-y-2 px-0.5">
        {sources.map((source, index) => (
          <li key={index} className="flex items-center gap-1">
            <Swatch color={source} />
            <ArrowRight className="size-3 text-icon-secondary" aria-hidden />
            <Swatch color={calculated[index]} />
          </li>
        ))}
      </ul>
    </FieldRow>
  );
}

function Swatch({ color }: { color: string | null }) {
  return (
    <span
      role="img"
      aria-label={color ?? 'no color'}
      title={color ?? undefined}
      className="size-5 rounded-md border"
      style={{ backgroundColor: color ?? undefined }}
    />
  );
}
