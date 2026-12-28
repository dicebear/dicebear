import { OptionsValidationError } from '../Error/OptionsValidationError.js';
import type { ValidationErrorDetail } from '../Error/ValidationError.js';
import type { Style } from '../Style.js';
import { Depth } from '../Utils/Depth.js';
import { Finite } from '../Utils/Finite.js';
import { OptionsSchemaValidator } from './OptionsSchemaValidator.js';

/**
 * Validates avatar options: the nesting depth, the `options.json` schema, and
 * that every number is finite, which the compiled schema validator does not
 * enforce everywhere. Throws an {@link OptionsValidationError} on the first
 * check that fails. {@link validateNames} then checks the names in the options
 * against the style, which the schema does not know.
 *
 * The package root runs it before an {@link Avatar} is built. The lite entry
 * skips it, as it skips every validator.
 */
export class OptionsValidator {
  static readonly #componentKey = /^(.+)(?:Variant|Probability)$/;
  static readonly #colorKey = /^(.+?)Color(?:Fill|FillStops|Angle|Order)?$/;

  static validate(data: unknown): void {
    if (Depth.exceeds(data)) {
      throw new OptionsValidationError([{ message: Depth.MESSAGE }]);
    }

    OptionsSchemaValidator.validate(data ?? {});

    const nonFinite = Finite.find(data);

    if (nonFinite !== undefined) {
      throw new OptionsValidationError([
        { instancePath: nonFinite, keyword: 'type', message: Finite.MESSAGE },
      ]);
    }
  }

  /**
   * Checks every component, variant and color name in the options against the
   * style and throws one {@link OptionsValidationError} that lists all unknown
   * ones. Expects options that passed {@link validate}.
   *
   * An alias shares the options of its source, so its own name is no option
   * either. `background` is a color of every style. Animation names are not
   * checked: `${name}Animation` may address a name the style does not have.
   */
  static validateNames(data: unknown, style: Style): void {
    const errors: ValidationErrorDetail[] = [];
    const components = style.components();
    const colors = style.colors();

    for (const [key, value] of Object.entries(data ?? {})) {
      const instancePath = `/${key}`;
      const componentName = OptionsValidator.#componentKey.exec(key)?.[1];

      if (componentName !== undefined) {
        const component = components.get(componentName);

        if (component === undefined) {
          errors.push({
            instancePath,
            message: `references unknown component "${componentName}"`,
          });
        } else if (component.extendsName() !== undefined) {
          const source = component.sourceName();
          const option = `${source}${key.slice(componentName.length)}`;

          errors.push({
            instancePath,
            message: `references alias "${componentName}" — use "${option}" instead`,
          });
        } else if (key.endsWith('Variant')) {
          const variants = component.variants();

          for (const [path, variant] of OptionsValidator.#variantNames(value)) {
            if (!variants.has(variant)) {
              errors.push({
                instancePath: `${instancePath}${path}`,
                message: `references unknown variant "${variant}"`,
              });
            }
          }
        }

        continue;
      }

      const colorName = OptionsValidator.#colorKey.exec(key)?.[1];

      if (
        colorName !== undefined &&
        colorName !== 'background' &&
        !colors.has(colorName)
      ) {
        errors.push({
          instancePath,
          message: `references unknown color "${colorName}"`,
        });
      }
    }

    if (errors.length > 0) {
      throw new OptionsValidationError(errors);
    }
  }

  /**
   * Returns the variant names in a `${name}Variant` value, each with its path
   * below the option: a single name, a list of names, or a map from name to
   * weight.
   */
  static #variantNames(value: unknown): [path: string, name: string][] {
    if (typeof value === 'string') {
      return [['', value]];
    }

    if (Array.isArray(value)) {
      return value.map((name: string, index) => [`/${index}`, name]);
    }

    return Object.keys(value as object).map((name) => [`/${name}`, name]);
  }
}
