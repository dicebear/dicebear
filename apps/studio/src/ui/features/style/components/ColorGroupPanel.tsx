import { closesCycle, createColorGraph, findPath } from '@shared/colorCycles';
import {
  BACKGROUND_GROUP,
  findDerivationProblem,
  findDerivedGroups,
  findReferenceProblem,
  getExportedColorGroups,
  groupBehind,
} from '@shared/derivedColors';
import type { ColorDerivation } from '@shared/types';
import { FieldHelp, FieldRow } from '@/components/fields/FieldRow';
import { SimpleSelect } from '@/components/fields/SimpleSelect';
import { SwitchList } from '@/components/fields/SwitchList';
import { useAppStore } from '@/store';
import { DerivationFields } from './DerivationFields';
import { MinContrastTable } from './MinContrastTable';

/** Half way to white, a visibly lighter shade of any color. */
const NEW_DERIVATION: Omit<ColorDerivation, 'derivedFrom'> = { toward: null, lightness: 0.5, chroma: 1 };

export function ColorGroupPanel({ group }: { group: string }) {
  const data = useAppStore((state) => state.style.data)!;
  const update = useAppStore((state) => state.updateColorSettings);
  const settings = data.colors[group].settings;
  const { derivation } = settings;

  const others = (names: Iterable<string>) =>
    [...new Set([BACKGROUND_GROUP, ...names])].filter((name) => name !== group);
  const options = others(getExportedColorGroups(data));

  const graph = createColorGraph(data);
  const blocked = new Set(options.filter((name) => closesCycle(graph, group, name)));

  // A palette that serves as the background takes its calculation along.
  const roles = groupBehind(data, BACKGROUND_GROUP) === group ? [group, BACKGROUND_GROUP] : [group];
  const cycle = roles.map((role) => findPath(graph, role, role)).find((path) => path !== null);
  const derivedGroups = findDerivedGroups(data, group).filter((name) => name !== group);
  const problem = findDerivationProblem(data, group);

  /** The groups the color can refer to, with the ones that cannot be chosen now. */
  const referenceOptions = (field: 'derivedFrom' | 'toward') =>
    others(Object.keys(data.colors))
      .filter((name) => field === 'toward' || groupBehind(data, name) !== null)
      .filter((name) => groupBehind(data, name) !== group)
      .map((name) => ({
        label: name,
        value: name,
        disabled:
          name !== derivation?.[field] &&
          (derivedGroups.length > 0 ||
            findReferenceProblem(data, group, name, field) !== null ||
            roles.some((role) => closesCycle(graph, role, name))),
      }));

  const setDerivation = (next: ColorDerivation | null) => update(group, (s) => ({ ...s, derivation: next }));

  return (
    <>
      <FieldHelp className="mb-3 px-0.5">
        {derivation ? (
          <>
            DiceBear calculates <strong>{group}</strong> from the color another group got. The color styles of this
            group are only for your layers in Figma, the exported definition holds the calculation instead.
          </>
        ) : (
          <>
            DiceBear picks one color of <strong>{group}</strong> per avatar, at random. These rules make the pick depend
            on the colors other groups got. <strong>background</strong> only counts when the avatar has a background
            color.
          </>
        )}
      </FieldHelp>
      {problem ? (
        <Alert>
          This group cannot be calculated like this: {problem}. The export uses its color styles instead. Choose another
          group below.
        </Alert>
      ) : cycle ? (
        <Alert>
          These rules go in a circle ({cycle.join(' → ')}), so DiceBear cannot render an avatar. Remove one of them.
        </Alert>
      ) : (
        !derivation &&
        blocked.size > 0 && (
          <FieldHelp className="mb-3 px-0.5">
            Rules must not go in a circle.{' '}
            {blocked.size === 1 ? 'This group already depends' : 'These groups already depend'} on {group} and cannot be
            chosen: <strong>{[...blocked].join(', ')}</strong>.
          </FieldHelp>
        )
      )}
      <FieldRow
        label="Calculated from"
        description={
          derivedGroups.length > 0 ? (
            <>
              Not available here, because <strong>{derivedGroups.join(', ')}</strong>{' '}
              {derivedGroups.length === 1 ? 'is' : 'are'} calculated with this group.
            </>
          ) : (
            'Follows the color of another group. Made for lighter and darker shades of one color.'
          )
        }
      >
        <SimpleSelect
          aria-label="Calculated from"
          value={derivation?.derivedFrom ?? null}
          emptyLabel="None"
          options={withCurrent(referenceOptions('derivedFrom'), derivation?.derivedFrom)}
          onChange={(value) =>
            setDerivation(value === null ? null : { ...NEW_DERIVATION, ...derivation, derivedFrom: value })
          }
        />
      </FieldRow>
      {derivation ? (
        <DerivationFields
          data={data}
          derivation={derivation}
          targets={withCurrent(referenceOptions('toward'), derivation.toward)}
          onChange={setDerivation}
        />
      ) : (
        <>
          <FieldRow
            label="Strongest contrast to"
            description="Not random: always the color that stands out most from the one this group got. Made for text and symbols on a colored shape."
          >
            <SimpleSelect
              aria-label="Strongest contrast to"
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
                Still random, but without the colors that are too close in lightness. A color has to reach every ratio
                set here. If none does, the one that comes closest is used.
                <span className="mt-1.5 block">
                  <strong>1.4</strong> keeps most hair colors apart from the skin, <strong>4.5</strong> makes text
                  readable, <strong>21</strong> is black on white.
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
      )}
    </>
  );
}

/** Keeps a group on the list that a file names but no longer has, so the select shows it. */
function withCurrent<T extends { label: string; value: string }>(options: T[], current: string | null | undefined) {
  return !current || options.some((option) => option.value === current)
    ? options
    : [...options, { label: current, value: current, disabled: true }];
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="mb-3 rounded-md border border-danger-border bg-danger px-3 py-2.5 leading-relaxed text-danger-foreground"
    >
      {children}
    </div>
  );
}
