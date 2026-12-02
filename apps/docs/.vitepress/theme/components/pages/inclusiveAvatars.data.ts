import { createRequire } from 'node:module';
import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * How many variants Jonna and Jonna Kids draw, read from the definitions at
 * build time, so the numbers on the avatars for everyone page follow the styles
 * package.
 */
export interface InclusiveCounts {
  hair: number;
  clothes: number;
  skin: number;
  facialHair: number;
  glasses: number;
  hearingAid: number;
}

export interface InclusiveData {
  jonna: InclusiveCounts;
  kids: InclusiveCounts;
}

declare const data: InclusiveData;
export { data };

const require = createRequire(import.meta.url);
const definitionsDir = path.dirname(
  require.resolve('@dicebear/styles/initials.json'),
);

interface Definition {
  components: Record<string, { variants?: Record<string, unknown> }>;
  colors: Record<string, { values: unknown[] }>;
}

function counts(name: string): InclusiveCounts {
  const definition: Definition = JSON.parse(
    fs.readFileSync(path.join(definitionsDir, `${name}.min.json`), 'utf-8'),
  );
  const variants = (component: string) =>
    Object.keys(definition.components[component]?.variants ?? {}).length;

  return {
    hair: variants('hair'),
    clothes: variants('clothes'),
    skin: definition.colors.skin?.values.length ?? 0,
    facialHair: variants('facialHair'),
    glasses: variants('glasses'),
    hearingAid: variants('hearingAid'),
  };
}

export default {
  load(): InclusiveData {
    return { jonna: counts('jonna'), kids: counts('jonna-kids') };
  },
};
