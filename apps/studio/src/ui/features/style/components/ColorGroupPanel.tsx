import { FieldHelp, FieldRow } from '@/components/fields/FieldRow';
import { SimpleSelect } from '@/components/fields/SimpleSelect';
import { SwitchList } from '@/components/fields/SwitchList';
import { useAppStore } from '@/store';
import { MinContrastTable } from './MinContrastTable';

export function ColorGroupPanel({ group }: { group: string }) {
  const data = useAppStore((state) => state.style.data)!;
  const update = useAppStore((state) => state.updateColorSettings);
  const settings = data.colors[group].settings;

  const others = Object.keys(data.colors).filter((name) => data.colors[name].isUsedByComponents && name !== group);
  const contrastOptions = ['background', ...others].map((name) => ({ label: name, value: name }));

  return (
    <>
      <FieldHelp className="mb-3 px-0.5">
        DiceBear picks one color of <strong>{group}</strong> per avatar, at random. These rules make the pick depend on
        the colors other groups got. <strong>background</strong> only counts when the avatar has a background color.
      </FieldHelp>
      <FieldRow
        label="Strongest contrast to"
        description="Not random: always the color that stands out most from the one this group got. Made for text and symbols on a colored shape."
      >
        <SimpleSelect
          value={settings.contrastTo}
          emptyLabel="None"
          options={contrastOptions}
          onChange={(value) => update(group, (s) => ({ ...s, contrastTo: value }))}
        />
      </FieldRow>
      <FieldRow
        label="Different color than"
        description="Leaves out the exact color these groups got. A similar shade can still be picked. If no color is left, all of them stay available."
      >
        <SwitchList
          values={settings.notEqualTo}
          options={['background', ...others]}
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
          options={['background', ...others]}
          onChange={(minContrast) => update(group, (s) => ({ ...s, minContrast }))}
        />
      </FieldRow>
    </>
  );
}
