import { DefinitionColors, DefinitionComponentBase, DefinitionComponents, Export, ExportColor } from '../types';
import { removeEmptyValuesFromObject } from '../utils/removeEmptyValuesFromObject';
import { toRangeObject, toScaleObject } from '../utils/rangeValue';
import { roundTo } from '../utils/roundTo';
import { createTemplateString } from './createTemplateString';
import { getLicenseAsText } from '../utils/getLicenseAsText';
import { parse } from 'svgson';
import { convertSvgsonToDefinition } from '../utils/convertSvgsonToDefinition';
import { createColorGraph, findCycle } from '@shared/colorCycles';
import { BACKGROUND_GROUP, findDerivationProblem, getDerivation, getExportedColorGroups } from '@shared/derivedColors';
import { hasOwn } from '@shared/hasOwn';
import { findHideChain, toDefinitionHides } from '@shared/hideChains';
import { SCHEMA_URL } from '@shared/schemaVersion';
import { postProgress } from '../utils/postProgress';
import { createSerializer } from '../serializer/serializeNode';
import { toDefinitionConstraints, toDefinitionDerivedColor } from '../settings/colorConstraints';
import { byCodepoint } from '../utils/byCodepoint';

const byEntryKey = ([a]: [string, unknown], [b]: [string, unknown]): number => byCodepoint(a, b);

const toSortedHexValues = (collection: Record<string, ExportColor>): string[] =>
  Object.entries(collection)
    .sort(byEntryKey)
    .map(([, v]) => `#${v.value}`);

export async function createExportDefinition(exportData: Export, warn: (message: string) => void = () => {}) {
  const precision = exportData.frame.settings.precision;
  const size = roundTo(((await figma.getNodeByIdAsync(exportData.frame.id)) as FrameNode).width, precision);
  const components: DefinitionComponents = {};
  const colors: DefinitionColors = {};
  const serialize = createSerializer({ warn });

  // Every variant is one step, the avatar frame the last one.
  const total =
    Object.values(exportData.components)
      .filter((group) => !group.extendsGroup)
      .reduce((sum, group) => sum + Object.keys(group.collection).length, 0) + 1;
  let done = 0;

  // Collect components
  for (const [componentGroupKey, componentGroupValue] of Object.entries(exportData.components).sort(byEntryKey)) {
    if (componentGroupValue.extendsGroup) {
      components[componentGroupKey] = {
        extends: componentGroupValue.extendsGroup,
      };

      continue;
    }

    const rotation = componentGroupValue.settings.rotation;
    const scale = componentGroupValue.settings.scale;
    const probability = componentGroupValue.settings.probability;
    const translateX = componentGroupValue.settings.translateX;
    const translateY = componentGroupValue.settings.translateY;

    const baseEntry: DefinitionComponentBase = {
      width: 0,
      height: 0,
      rotate: toRangeObject(rotation),
      scale: toScaleObject(scale),
      probability: typeof probability === 'number' ? probability : undefined,
      translate: {
        x: toRangeObject(translateX),
        y: toRangeObject(translateY),
      },
      variants: {},
    };

    components[componentGroupKey] = baseEntry;

    for (const [componentKey, componentValue] of Object.entries(componentGroupValue.collection).sort(byEntryKey)) {
      // Posted before the work, so the window shows the step that is running.
      // The turn of the event loop in between also keeps the window
      // responsive: the svgo pass per component runs synchronously.
      await postProgress(`Exporting ${componentGroupKey} / ${componentKey} (${done + 1} of ${total})`, done / total);

      const componentNode = (await figma.getNodeByIdAsync(componentValue.id)) as ComponentNode;
      const componentContent = await createTemplateString(exportData, componentNode, serialize);

      done++;

      const componentContentWithSvg = `<svg>${componentContent}</svg>`;

      baseEntry.width = roundTo(Math.max(baseEntry.width, componentNode.width), precision);
      baseEntry.height = roundTo(Math.max(baseEntry.height, componentNode.height), precision);

      const weight = componentGroupValue.settings.weights[componentKey] ?? 1;
      const tags = componentGroupValue.settings.tags[componentKey] ?? [];
      const hides = toDefinitionHides(
        exportData.components,
        componentGroupKey,
        hasOwn(componentGroupValue.settings.hides, componentKey)
          ? componentGroupValue.settings.hides[componentKey]
          : [],
      );

      baseEntry.variants[componentKey] = {
        elements: convertSvgsonToDefinition(await parse(componentContentWithSvg)).children ?? [],
        weight: weight === 1 ? undefined : weight,
        tags: tags.length > 0 ? tags : undefined,
        hides: hides.length > 0 ? hides : undefined,
      };
    }
  }

  // The panel does not offer a group that hides others, but an imported file
  // or one from an older version can hold such a chain.
  const chain = findHideChain(exportData.components);

  if (chain) {
    warn(
      `The hidden groups form a chain (${chain[0]} hides ${chain[1]}, which hides ${chain[2]}), so DiceBear cannot ` +
        `render this style. Remove one of these groups in the Hides tab of ${chain[0]} or ${chain[1]}.`,
    );
  }

  // Collect background color
  const { backgroundColorGroupName } = exportData.frame.settings;
  const exportedGroups = getExportedColorGroups(exportData);
  const isExported = (group: string) => exportedGroups.has(group);

  if (backgroundColorGroupName) {
    const colorGroup = exportData.colors[backgroundColorGroupName];
    const derivation = colorGroup && getDerivation(exportData, backgroundColorGroupName);

    if (derivation) {
      colors[BACKGROUND_GROUP] = toDefinitionDerivedColor(derivation);
    } else if (colorGroup) {
      colors[BACKGROUND_GROUP] = {
        // The rules of another palette that serves as the background stay with
        // that palette.
        ...(backgroundColorGroupName === BACKGROUND_GROUP
          ? toDefinitionConstraints(colorGroup.settings, isExported)
          : {}),
        values: toSortedHexValues(colorGroup.collection),
      };
    }
  }

  // Collect colors
  for (const [colorGroupKey, colorGroupValue] of Object.entries(exportData.colors).sort(byEntryKey)) {
    if (!isExported(colorGroupKey)) {
      continue;
    }

    const derivation = getDerivation(exportData, colorGroupKey);

    if (derivation) {
      // The color styles of the group are a stand-in for the layers in Figma.
      colors[colorGroupKey] = toDefinitionDerivedColor(derivation);

      continue;
    }

    colors[colorGroupKey] = {
      ...toDefinitionConstraints(colorGroupValue.settings, isExported),
      values: toSortedHexValues(colorGroupValue.collection),
    };
  }

  for (const group of Object.keys(colors)) {
    const name = group === BACKGROUND_GROUP && !isExported(group) ? backgroundColorGroupName : group;
    const problem = findDerivationProblem(exportData, name);

    if (problem) {
      warn(
        `The color group ${name} cannot be calculated from ${exportData.colors[name].settings.derivation?.derivedFrom} ` +
          `(${problem}). It was exported with the colors of its color styles instead.`,
      );
    }
  }

  // The panel does not offer rules that close a circle, but an imported file
  // or one from an older version can hold them.
  const cycle = findCycle(createColorGraph(exportData));

  if (cycle) {
    warn(
      `The color rules go in a circle (${cycle.join(' → ')}), so DiceBear cannot render this style. ` +
        `Remove one of these rules in the settings of the color groups.`,
    );
  }

  // Create definition
  await postProgress(`Exporting the avatar frame (${total} of ${total})`, done / total);

  const bodyContent = await createTemplateString(
    exportData,
    (await figma.getNodeByIdAsync(exportData.frame.id)) as FrameNode,
    serialize,
  );
  const bodyContentWithSvg = `<svg>${bodyContent}</svg>`;

  const definition = JSON.stringify(
    removeEmptyValuesFromObject({
      $schema: SCHEMA_URL,
      $comment: 'Exported by DiceBear Studio for Figma. https://www.figma.com/community/plugin/1005765655729342787',
      meta: {
        license: {
          name: exportData.frame.settings.licenseName.trim(),
          url: exportData.frame.settings.licenseUrl.trim(),
          text: getLicenseAsText(exportData),
        },
        creator: {
          name: exportData.frame.settings.creator.trim(),
          url: exportData.frame.settings.homepage.trim(),
        },
        source: {
          name: exportData.frame.settings.sourceTitle.trim(),
          url: exportData.frame.settings.source.trim(),
        },
      },
      canvas: {
        elements: convertSvgsonToDefinition(await parse(bodyContentWithSvg)).children ?? [],
        width: size,
        height: size,
      },
      attributes: {
        fill: 'none',
        'shape-rendering': exportData.frame.settings.shapeRendering,
      },
      components: components,
      colors: colors,
    }),
    undefined,
    2,
  );

  // Definition files in a repository end with a newline. Without it every
  // export would show that one difference against the file it came from.
  return `${definition}\n`;
}
