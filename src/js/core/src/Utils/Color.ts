/**
 * Color helpers used by the renderer and option resolver.
 */
export class Color {
  /**
   * Normalizes any hex format to 6- or 8-digit lowercase with `#` prefix.
   */
  static toHex(hex: string): string {
    const h = hex.replace(/^#/, '').toLowerCase();

    if (h.length === 3) {
      return '#' + h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }

    if (h.length === 4) {
      return '#' + h[0] + h[0] + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }

    return '#' + h;
  }

  /**
   * Like {@link toHex}, but strips the alpha channel and always returns
   * 6-digit hex.
   */
  static toRgbHex(hex: string): string {
    const h = this.toHex(hex);

    return h.length > 7 ? h.slice(0, 7) : h;
  }

  /**
   * Parses a hex color into an `[r, g, b]` triple of 8-bit channel values.
   */
  static parseHex(hex: string): [number, number, number] {
    const h = this.toHex(hex).slice(1);

    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }

  /**
   * WCAG 2.1 relative luminance with sRGB linearization.
   *
   * @see https://www.w3.org/WAI/GL/wiki/Relative_luminance
   */
  static luminance(hex: string): number {
    const rgb = this.parseHex(hex);
    const linearR = this.#linearize(rgb[0]);
    const linearG = this.#linearize(rgb[1]);
    const linearB = this.#linearize(rgb[2]);

    return 0.2126 * linearR + 0.7152 * linearG + 0.0722 * linearB;
  }

  /**
   * Returns a new array sorted by descending contrast against the reference
   * color.
   *
   * @see https://www.w3.org/WAI/GL/wiki/Contrast_ratio
   */
  static sortByContrast(
    candidates: readonly string[],
    refColor: string,
  ): string[] {
    const refLum = this.luminance(refColor);
    const withRatio = candidates.map((c) => {
      const ratio = this.#contrastRatio(this.luminance(c), refLum);

      return { color: c, ratio };
    });

    withRatio.sort((a, b) => b.ratio - a.ratio);

    return withRatio.map((e) => e.color);
  }

  /**
   * Returns a new array with excluded colors removed. Falls back to the
   * original candidates when filtering would empty the list.
   */
  static filterNotEqualTo(
    candidates: readonly string[],
    excluded: readonly string[],
  ): string[] {
    const normalized = new Set(excluded.map((c) => this.toRgbHex(c)));
    const filtered = candidates.filter(
      (c) => !normalized.has(this.toRgbHex(c)),
    );

    return filtered.length > 0 ? filtered : Array.from(candidates);
  }

  /**
   * Returns a new array with the candidates that reach the minimum contrast
   * ratio to every reference color, in their given order.
   *
   * When no candidate does, each one is rated by the reference it misses by
   * the most (the lowest contrast relative to the required minimum), and the
   * candidates with the best rating are returned.
   */
  static filterMinContrast(
    candidates: readonly string[],
    references: readonly { readonly color: string; readonly ratio: number }[],
  ): string[] {
    const refs = references.map(({ color, ratio }) => ({
      luminance: this.luminance(color),
      ratio,
    }));

    const rated = candidates.map((color) => {
      const luminance = this.luminance(color);
      let passes = true;
      let score = Infinity;

      for (const ref of refs) {
        const contrast = this.#contrastRatio(luminance, ref.luminance);

        passes &&= contrast >= ref.ratio;
        score = Math.min(score, contrast / ref.ratio);
      }

      return { color, passes, score };
    });

    const passing = rated.filter((entry) => entry.passes);

    if (passing.length > 0) {
      return passing.map((entry) => entry.color);
    }

    const best = rated.reduce((max, entry) => Math.max(max, entry.score), 0);

    return rated
      .filter((entry) => entry.score === best)
      .map((entry) => entry.color);
  }

  /**
   * Calculates a tone of a color: the hue stays, the lightness moves the share
   * `lightness` of the way to its target, the chroma is multiplied by `chroma`.
   * The target is the lightness of `toward`. Without it, the target is white
   * for a positive and black for a negative `lightness`. A result outside sRGB
   * loses chroma until it fits. The alpha channel is carried over.
   *
   * Works in OKLab, with nothing but basic arithmetic and comparisons: those
   * are exactly specified, so every language port gets the same color. Do not
   * replace the cube root with `Math.cbrt` or reorder the terms.
   *
   * @see https://bottosson.github.io/posts/oklab/
   */
  static derive(
    color: string,
    lightness: number,
    chroma: number,
    toward?: string,
  ): string {
    const alpha = this.toHex(color).slice(7);
    const [sourceL, sourceA, sourceB] = this.#toOklab(color);
    const target =
      toward === undefined ? (lightness < 0 ? 0 : 1) : this.#toOklab(toward)[0];

    const l = sourceL + (target - sourceL) * Math.abs(lightness);
    const a = sourceA * chroma;
    const b = sourceB * chroma;

    if (l <= 0) {
      return '#000000' + alpha;
    }

    if (l >= 1) {
      return '#ffffff' + alpha;
    }

    let rgb = this.#fromOklab(l, a, b);

    if (!this.#isInGamut(rgb)) {
      let low = 0;
      let high = 1;

      for (let i = 0; i < 20; i++) {
        const middle = (low + high) / 2;

        if (this.#isInGamut(this.#fromOklab(l, a * middle, b * middle))) {
          low = middle;
        } else {
          high = middle;
        }
      }

      rgb = this.#fromOklab(l, a * low, b * low);
    }

    return (
      '#' +
      rgb
        .map((v) => this.#delinearize(v).toString(16).padStart(2, '0'))
        .join('') +
      alpha
    );
  }

  /**
   * Converts a hex color into OKLab.
   */
  static #toOklab(hex: string): [number, number, number] {
    const rgb = this.parseHex(hex);
    const r = this.#linearize(rgb[0]);
    const g = this.#linearize(rgb[1]);
    const b = this.#linearize(rgb[2]);

    const l = this.#cbrt(
      0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
    );
    const m = this.#cbrt(
      0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
    );
    const s = this.#cbrt(
      0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
    );

    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }

  /**
   * Converts an OKLab color into linear-light sRGB. Channels leave the range
   * from 0 to 1 when sRGB cannot show the color.
   */
  static #fromOklab(l: number, a: number, b: number): [number, number, number] {
    const x = l + 0.3963377774 * a + 0.2158037573 * b;
    const y = l - 0.1055613458 * a - 0.0638541728 * b;
    const z = l - 0.0894841775 * a - 1.291485548 * b;
    const x3 = x * x * x;
    const y3 = y * y * y;
    const z3 = z * z * z;

    return [
      4.0767416621 * x3 - 3.3077115913 * y3 + 0.2309699292 * z3,
      -1.2684380046 * x3 + 2.6097574011 * y3 - 0.3413193965 * z3,
      -0.0041960863 * x3 - 0.7034186147 * y3 + 1.707614701 * z3,
    ];
  }

  /**
   * Whether sRGB can show a linear-light color. The tolerance keeps colors on
   * the edge of the range, which the round trip moves by a tiny amount.
   */
  static #isInGamut(rgb: readonly number[]): boolean {
    return rgb.every((v) => v >= -0.0001 && v <= 1.0001);
  }

  /**
   * Cube root by Newton's method with a fixed number of steps. 24 are enough
   * for the smallest value an 8-bit color leads to.
   */
  static #cbrt(x: number): number {
    if (x <= 0) {
      return 0;
    }

    let y = 1;

    for (let i = 0; i < 24; i++) {
      y = (2 * y + x / (y * y)) / 3;
    }

    return y;
  }

  /**
   * WCAG 2.1 contrast ratio between two relative luminances, from 1 to 21.
   */
  static #contrastRatio(a: number, b: number): number {
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  /**
   * Linear-light value for every 8-bit sRGB channel value, precomputed from
   * `s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4` with
   * `s = channel / 255`.
   *
   * A lookup table because `**` (`Math.pow`) is not required to be correctly
   * rounded: results differ between JS engines and the math libraries used by
   * the other language ports, which would break cross-language byte parity.
   */
  static #LINEARIZED = [
    0.0, 0.0003035269835488375, 0.000607053967097675, 0.0009105809506465125,
    0.00121410793419535, 0.0015176349177441874, 0.001821161901293025,
    0.0021246888848418626, 0.0024282158683907, 0.0027317428519395373,
    0.003035269835488375, 0.003346535763899161, 0.003676507324047436,
    0.004024717018496307, 0.004391442037410293, 0.004776953480693729,
    0.005181516702338386, 0.005605391624202723, 0.006048833022857055,
    0.006512090792594474, 0.006995410187265387, 0.007499032043226175,
    0.008023192985384994, 0.008568125618069307, 0.009134058702220787,
    0.009721217320237847, 0.010329823029626938, 0.010960094006488246,
    0.011612245179743887, 0.012286488356915872, 0.012983032342173012,
    0.013702083047289686, 0.014443843596092545, 0.01520851442291271,
    0.01599629336550963, 0.016807375752887384, 0.017641954488384078,
    0.018500220128379697, 0.019382360956935723, 0.0202885630566524,
    0.021219010376003558, 0.02217388479338738, 0.02315336617811041,
    0.024157632448504756, 0.025186859627361627, 0.026241221894849898,
    0.027320891639074897, 0.028426039504420793, 0.0295568344378088,
    0.030713443732993635, 0.03189603307301153, 0.033104766570885055,
    0.03433980680868217, 0.03560131487502034, 0.03688945040110004,
    0.0382043715953465, 0.03954623527673283, 0.04091519690685319,
    0.042311410620809675, 0.043735029256973465, 0.04518620438567554,
    0.0466650863368801, 0.048171824226889426, 0.04970656598412723,
    0.05126945837404324, 0.052860647023180246, 0.05448027644244237,
    0.05612849004960009, 0.05780543019106723, 0.0595112381629812,
    0.06124605423161761, 0.06301001765316767, 0.06480326669290577,
    0.06662593864377289, 0.06847816984440017, 0.07036009569659588,
    0.07227185068231748, 0.07421356838014963, 0.07618538148130785,
    0.07818742180518633, 0.08021982031446831, 0.0822827071298148,
    0.08437621154414882, 0.08650046203654976, 0.08865558628577294,
    0.09084171118340767, 0.09305896284668747, 0.0953074666309647,
    0.09758734714186246, 0.09989872824711389, 0.1022417330881013,
    0.10461648409110419, 0.10702310297826761, 0.10946171077829933,
    0.1119324278369056, 0.11443537382697373, 0.11697066775851084,
    0.11953842798834562, 0.12213877222960187, 0.12477181756095049,
    0.12743768043564743, 0.1301364766903643, 0.13286832155381798,
    0.13563332965520566, 0.13843161503245183, 0.14126329114027164,
    0.14412847085805777, 0.14702726649759498, 0.14995978981060856,
    0.15292615199615017, 0.1559264637078274, 0.1589608350608804,
    0.16202937563911096, 0.1651321945016676, 0.16826940018969075,
    0.1714411007328226, 0.17464740365558504, 0.17788841598362914,
    0.18116424424986022, 0.184474994500441, 0.18782077230067787,
    0.1912016827407914, 0.19461783044157582, 0.19806931955994886,
    0.20155625379439707, 0.20507873639031693, 0.20863687014525575,
    0.21223075741405523, 0.21586050011389923, 0.21952619972926923,
    0.2232279573168085, 0.22696587351009836, 0.23074004852434915,
    0.23455058216100522, 0.238397573812271, 0.24228112246555486,
    0.24620132670783548, 0.25015828472995344, 0.25415209433082675,
    0.2581828529215958, 0.26225065752969623, 0.26635560480286247,
    0.2704977910130658, 0.27467731206038465, 0.2788942634768104,
    0.2831487404299921, 0.2874408377269175, 0.29177064981753587,
    0.2961382707983211, 0.3005437944157765, 0.3049873140698863,
    0.30946892281750854, 0.31398871337571754, 0.31854677812509186,
    0.32314320911295075, 0.3277780980565422, 0.33245153634617935,
    0.33716361504833037, 0.341914424908661, 0.3467040563550296,
    0.35153259950043936, 0.3564001441459435, 0.3613067797835095,
    0.3662525955988395, 0.3712376804741491, 0.37626212299090644,
    0.3813260114325301, 0.386429433787049, 0.39157247774972326,
    0.39675523072562685, 0.40197777983219574, 0.4072402119017367,
    0.41254261348390375, 0.4178850708481375, 0.4232676699860717,
    0.4286904966139067, 0.4341536361747489, 0.4396571738409188,
    0.44520119451622786, 0.45078578283822346, 0.45641102318040466,
    0.4620769996544071, 0.467783796112159, 0.47353149614800955,
    0.4793201831008268, 0.4851499400560704, 0.4910208498478356,
    0.4969329950608704, 0.5028864580325687, 0.5088813208549338,
    0.5149176653765214, 0.5209955732043543, 0.5271151257058131,
    0.5332764040105052, 0.5394794890121071, 0.5457244613701866,
    0.5520114015120001, 0.5583403896342679, 0.5647115057049292,
    0.5711248294648731, 0.5775804404296506, 0.5840784178911641,
    0.5906188409193369, 0.5972017883637634, 0.6038273388553378,
    0.6104955708078648, 0.6172065624196511, 0.6239603916750761,
    0.6307571363461468, 0.6375968739940326, 0.6444796819705821,
    0.6514056374198242, 0.6583748172794486, 0.665387298282272,
    0.6724431569576875, 0.6795424696330938, 0.6866853124353134,
    0.6938717612919899, 0.7011018919329731, 0.7083757798916868,
    0.7156935005064807, 0.7230551289219693, 0.7304607400903537,
    0.7379104087727308, 0.7454042095403874, 0.7529422167760779,
    0.7605245046752924, 0.7681511472475071, 0.7758222183174236,
    0.7835377915261935, 0.7912979403326302, 0.799102738014409,
    0.8069522576692516, 0.8148465722161012, 0.8227857543962835,
    0.8307698767746546, 0.83879901174074, 0.846873231509858, 0.8549926081242338,
    0.8631572134541023, 0.8713671191987973, 0.8796223968878317,
    0.8879231178819663, 0.8962693533742664, 0.9046611743911496,
    0.9130986517934192, 0.9215818562772946, 0.9301108583754237,
    0.938685728457888, 0.9473065367331999, 0.9559733532492861,
    0.9646862478944651, 0.9734452903984125, 0.9822505503331171,
    0.9911020971138298, 1,
  ];

  /**
   * Converts an 8-bit sRGB channel value into linear-light space.
   */
  static #linearize(channel: number): number {
    return Color.#LINEARIZED[channel];
  }

  /**
   * Converts a linear-light value into the 8-bit sRGB channel value with the
   * nearest entry in the table. Values outside the range from 0 to 1 are
   * clamped.
   */
  static #delinearize(value: number): number {
    const table = Color.#LINEARIZED;
    let low = 0;
    let high = 255;

    while (low < high) {
      const middle = (low + high + 1) >> 1;

      if (value >= (table[middle - 1] + table[middle]) / 2) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }

    return low;
  }
}
