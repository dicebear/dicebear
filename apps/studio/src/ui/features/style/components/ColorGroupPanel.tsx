import { BACKGROUND_GROUP, closesCycle, createColorGraph, findPath } from '@shared/colorCycles';
import { FieldHelp, FieldRow } from '@/components/fields/FieldRow';
import { SimpleSelect } from '@/components/fields/SimpleSelect';
import { SwitchList } from '@/components/fields/SwitchList';
import { useAppStore } from '@/store';
import { MinContrastTable } from './MinContrastTable';

export function ColorGroupPanel({ group }: { group: string }) {
  const data = useAppStore((state) => state.style.data)!;
  const update = useAppStore((state) => state.updateColorSettings);
  const settings = data.colors[group].settings;

  const used = Object.keys(data.colors).filter((name) => data.colors[name].isUsedByComponents);
  const options = [...new Set([BACKGROUND_GROUP, ...used])].filter((name) => name !== group);

  const graph = createColorGraph(data);
  const cycle = findPath(graph, group, group);
  const blocked = new Set(options.filter((name) => closesCycle(graph, group, name)));

  return (
    <>
      <FieldHelp className="mb-3 px-0.5">
        DiceBear picks one color of <strong>{group}</strong> per avatar, at random. These rules make the pick depend on
        the colors other groups got. <strong>background</strong> only counts when the avatar has a background color.
      </FieldHelp>
      {cycle ? (
        <div
          role="alert"
          className="mb-3 rounded-md border border-danger-border bg-danger px-3 py-2.5 leading-relaxed text-danger-foreground"
        >
          These rules go in a circle ({cycle.join(' → ')}), so DiceBear cannot render an avatar. Remove one of them.
        </div>
      ) : (
        blocked.size > 0 && (
          <FieldHelp className="mb-3 px-0.5">
            Rules must not go in a circle.{' '}
            {blocked.size === 1 ? 'This group already depends' : 'These groups already depend'} on {group} and cannot be
            chosen: <strong>{[...blocked].join(', ')}</strong>.
          </FieldHelp>
        )
      )}
      <FieldRow
        label="Strongest contrast to"
        description="Not random: always the color that stands out most from the one this group got. Made for text and symbols on a colored shape."
      >
        <SimpleSelect
          value={settings.contrastTo}
          emptyLabel="None"
          options={options.map((name) => ({
            label: name,
            value: name,
            disabled: blocked.has(name) && name !== settings.contrastTo,
          }))}
          onChange={(value) => update(group, (s) => ({ ...s, contrastTo: value }))}
        />
      </FieldRow>
      <FieldRow
        label="Different color than"
        description="Leaves out the exact color these groups got. A similar shade can still be picked. If no color is left, all of them stay available."
      >
        <SwitchList
          values={settings.notEqualTo}
          options={options}
          disabled={blocked}
          onChange={(name, checked) =>
            update(group, (s) => ({ ...s, notEqualTo: { ...s.notEqualTo, [name]: checked } }))
          }
        />
      </FieldRow>
      <FieldRow
        label="Minimum contrast to"
        description={
          <>
            Still random, but without the colors that are too close in lightness. A color has to reach every ratio set
            here. If none does, the one that comes closest is used.
            <span className="mt-1.5 block">
              <strong>1.4</strong> keeps most hair colors apart from the skin, <strong>4.5</strong> makes text readable,{' '}
              <strong>21</strong> is black on white.
            </span>
          </>
        }
      >
        <MinContrastTable
          values={settings.minContrast}
          options={options}
          disabled={blocked}
          onChange={(minContrast) => update(group, (s) => ({ ...s, minContrast }))}
        />
      </FieldRow>
    </>
  );
}
