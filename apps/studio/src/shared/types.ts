/**
 * The settings and export data both bundles exchange. Nothing in here may
 * touch the DOM or the `figma` global: the UI and the sandbox compile this
 * directory under their own `lib` settings.
 */

export type FrameSettings = {
  title: string;
  creator: string;
  homepage: string;
  sourceTitle: string;
  source: string;
  licenseName: string;
  licenseUrl: string;
  licenseText: string;
  backgroundColorGroupName: string;
  shapeRendering: string;
  precision: number;
};

export type DefinitionRange = { min: number; max: number; step?: number };

export type RangeValue = DefinitionRange | null;

export type ComponentGroupSettings = {
  defaults: Record<string, boolean>;
  weights: Record<string, number>;
  tags: Record<string, string[]>;
  /** Per variant, the component groups it hides while it is picked. A variant without an entry hides nothing. */
  hides: Record<string, string[]>;
  probability: number | null;
  rotation: RangeValue;
  scale: RangeValue;
  translateX: RangeValue;
  translateY: RangeValue;
};

/** How a color group is calculated from another one, as `derivedFrom` in the definition. */
export type ColorDerivation = {
  derivedFrom: string;
  /** The group whose lightness is the target, null for white or black. */
  toward: string | null;
  lightness: number;
  chroma: number;
};

export type ColorGroupSettings = {
  notEqualTo: Record<string, boolean>;
  contrastTo: string | null;
  /** Minimum contrast ratio to other color groups. A group without an entry has no minimum. */
  minContrast: Record<string, number>;
  /** Null for a group DiceBear picks from. A calculated group has no use for the rules above. */
  derivation: ColorDerivation | null;
};

export type ExportComponent = {
  id: string;
  name: string;
};

export type ExportColor = {
  id: string;
  name: string;
  value: string;
};

export type ExportComponentGroup = {
  settings: ComponentGroupSettings;
  collection: Record<string, ExportComponent>;
  width: number;
  height: number;
  /** When set, this entry is an alias and inherits collection and dimensions from the named group. */
  extendsGroup?: string;
  /** When set, the Figma node ids of the renamed instances that triggered this alias. */
  aliasInstanceIds?: string[];
};

export type ExportColorGroup = {
  settings: ColorGroupSettings;
  isUsedByComponents: boolean;
  collection: Record<string, ExportColor>;
};

export type ExportData = {
  frame: {
    id: string;
    settings: FrameSettings;
  };
  components: Record<string, ExportComponentGroup>;
  colors: Record<string, ExportColorGroup>;
};

export type NormalizeVariant = {
  name: string;
  currentWidth: number;
  currentHeight: number;
  contentWidth: number;
  contentHeight: number;
  skipReason?: 'auto-layout' | 'no-children';
};

export type NormalizeData = {
  groupName: string;
  targetWidth: number;
  targetHeight: number;
  willTranslate: { dx: number; dy: number };
  variants: NormalizeVariant[];
  instanceCount: number;
  lockedInstanceCount: number;
};
