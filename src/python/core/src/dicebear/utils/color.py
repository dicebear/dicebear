"""Color helpers used by the renderer and option resolver."""

from __future__ import annotations

import math


class Color:
    """Color helpers used by the renderer and option resolver."""

    @staticmethod
    def to_hex(hex_value: str) -> str:
        """Normalize any hex format to 6- or 8-digit lowercase with ``#`` prefix."""
        normalized = hex_value.lstrip("#").lower()

        if len(normalized) == 3:
            r, g, b = normalized[0], normalized[1], normalized[2]
            return f"#{r}{r}{g}{g}{b}{b}"

        if len(normalized) == 4:
            r, g, b, a = normalized[0], normalized[1], normalized[2], normalized[3]
            return f"#{r}{r}{g}{g}{b}{b}{a}{a}"

        return "#" + normalized

    @staticmethod
    def to_rgb_hex(hex_value: str) -> str:
        """Like :meth:`to_hex`, but strip the alpha channel (always 6-digit)."""
        full = Color.to_hex(hex_value)

        return full[:7] if len(full) > 7 else full

    @staticmethod
    def parse_hex(hex_value: str) -> tuple[int, int, int]:
        """Parse a hex color into an ``(r, g, b)`` triple of 8-bit channels."""
        digits = Color.to_hex(hex_value)[1:]

        return (
            int(digits[0:2], 16),
            int(digits[2:4], 16),
            int(digits[4:6], 16),
        )

    @staticmethod
    def luminance(hex_value: str) -> float:
        """WCAG 2.1 relative luminance with sRGB linearization.

        See https://www.w3.org/WAI/GL/wiki/Relative_luminance
        """
        r, g, b = Color.parse_hex(hex_value)

        return 0.2126 * _linearize(r) + 0.7152 * _linearize(g) + 0.0722 * _linearize(b)

    @staticmethod
    def sort_by_contrast(candidates: list[str], ref_color: str) -> list[str]:
        """Return a new list sorted by descending contrast against ``ref_color``.

        See https://www.w3.org/WAI/GL/wiki/Contrast_ratio
        """
        ref_lum = Color.luminance(ref_color)

        def ratio(color: str) -> float:
            return _contrast_ratio(Color.luminance(color), ref_lum)

        # Stable sort by descending ratio, matching the reference's comparator:
        # equal ratios keep their original (already code-point-sorted) order.
        return sorted(candidates, key=ratio, reverse=True)

    @staticmethod
    def filter_not_equal_to(candidates: list[str], excluded: list[str]) -> list[str]:
        """Return a new list with excluded colors removed.

        Falls back to the original candidates when filtering would empty the list.
        """
        normalized = {Color.to_rgb_hex(color) for color in excluded}

        filtered = [
            color for color in candidates if Color.to_rgb_hex(color) not in normalized
        ]

        return filtered if len(filtered) > 0 else candidates

    @staticmethod
    def filter_min_contrast(
        candidates: list[str], references: list[tuple[str, float]]
    ) -> list[str]:
        """Return the candidates that reach the minimum contrast to every reference.

        ``references`` holds pairs of a color and its minimum contrast ratio. The
        candidates keep their order.

        When no candidate reaches every minimum, each one is rated by the
        reference it misses by the most (the lowest contrast relative to the
        required minimum), and the candidates with the best rating are returned.
        """
        refs = [(Color.luminance(color), ratio) for color, ratio in references]

        passing: list[str] = []
        closest: list[str] = []
        best = 0.0

        for color in candidates:
            luminance = Color.luminance(color)
            passes = True
            score = math.inf

            for ref_luminance, ratio in refs:
                contrast = _contrast_ratio(luminance, ref_luminance)

                passes = passes and contrast >= ratio
                score = min(score, contrast / ratio)

            if passes:
                passing.append(color)

            if score > best:
                best = score
                closest = [color]
            elif score == best:
                closest.append(color)

        return passing if len(passing) > 0 else closest

    @staticmethod
    def derive(
        color: str, lightness: float, chroma: float, toward: str | None = None
    ) -> str:
        """Calculate a tone of a color.

        The hue stays, the lightness moves the share ``lightness`` of the way to
        its target, the chroma is multiplied by ``chroma``. The target is the
        lightness of ``toward``. Without it, the target is white for a positive
        and black for a negative ``lightness``. A result outside sRGB loses
        chroma until it fits. The alpha channel is carried over.

        Works in OKLab, with nothing but basic arithmetic and comparisons: those
        are exactly specified, so every language port gets the same color. Do not
        replace the cube root with ``math.cbrt`` or reorder the terms.

        See https://bottosson.github.io/posts/oklab/
        """
        alpha = Color.to_hex(color)[7:]
        source_l, source_a, source_b = _to_oklab(color)

        if toward is not None:
            target = _to_oklab(toward)[0]
        else:
            target = 0.0 if lightness < 0 else 1.0

        lab_l = source_l + (target - source_l) * abs(lightness)
        lab_a = source_a * chroma
        lab_b = source_b * chroma

        if lab_l <= 0:
            return "#000000" + alpha

        if lab_l >= 1:
            return "#ffffff" + alpha

        rgb = _from_oklab(lab_l, lab_a, lab_b)

        if not _is_in_gamut(rgb):
            low = 0.0
            high = 1.0

            for _ in range(20):
                middle = (low + high) / 2

                if _is_in_gamut(_from_oklab(lab_l, lab_a * middle, lab_b * middle)):
                    low = middle
                else:
                    high = middle

            rgb = _from_oklab(lab_l, lab_a * low, lab_b * low)

        return "#" + "".join(f"{_delinearize(v):02x}" for v in rgb) + alpha


# Linear-light value for every 8-bit sRGB channel value, precomputed from
# ``srgb / 12.92`` below the 0.04045 threshold and
# ``((srgb + 0.055) / 1.055) ** 2.4`` above it (``srgb = channel / 255``).
# A lookup table because ``**``/``pow`` is not required to be correctly
# rounded: results differ between math libraries and JS engines, which would
# break cross-language byte parity. Values are the JS reference outputs.
_LINEARIZED = (
    0.0,
    0.0003035269835488375,
    0.000607053967097675,
    0.0009105809506465125,
    0.00121410793419535,
    0.0015176349177441874,
    0.001821161901293025,
    0.0021246888848418626,
    0.0024282158683907,
    0.0027317428519395373,
    0.003035269835488375,
    0.003346535763899161,
    0.003676507324047436,
    0.004024717018496307,
    0.004391442037410293,
    0.004776953480693729,
    0.005181516702338386,
    0.005605391624202723,
    0.006048833022857055,
    0.006512090792594474,
    0.006995410187265387,
    0.007499032043226175,
    0.008023192985384994,
    0.008568125618069307,
    0.009134058702220787,
    0.009721217320237847,
    0.010329823029626938,
    0.010960094006488246,
    0.011612245179743887,
    0.012286488356915872,
    0.012983032342173012,
    0.013702083047289686,
    0.014443843596092545,
    0.01520851442291271,
    0.01599629336550963,
    0.016807375752887384,
    0.017641954488384078,
    0.018500220128379697,
    0.019382360956935723,
    0.0202885630566524,
    0.021219010376003558,
    0.02217388479338738,
    0.02315336617811041,
    0.024157632448504756,
    0.025186859627361627,
    0.026241221894849898,
    0.027320891639074897,
    0.028426039504420793,
    0.0295568344378088,
    0.030713443732993635,
    0.03189603307301153,
    0.033104766570885055,
    0.03433980680868217,
    0.03560131487502034,
    0.03688945040110004,
    0.0382043715953465,
    0.03954623527673283,
    0.04091519690685319,
    0.042311410620809675,
    0.043735029256973465,
    0.04518620438567554,
    0.0466650863368801,
    0.048171824226889426,
    0.04970656598412723,
    0.05126945837404324,
    0.052860647023180246,
    0.05448027644244237,
    0.05612849004960009,
    0.05780543019106723,
    0.0595112381629812,
    0.06124605423161761,
    0.06301001765316767,
    0.06480326669290577,
    0.06662593864377289,
    0.06847816984440017,
    0.07036009569659588,
    0.07227185068231748,
    0.07421356838014963,
    0.07618538148130785,
    0.07818742180518633,
    0.08021982031446831,
    0.0822827071298148,
    0.08437621154414882,
    0.08650046203654976,
    0.08865558628577294,
    0.09084171118340767,
    0.09305896284668747,
    0.0953074666309647,
    0.09758734714186246,
    0.09989872824711389,
    0.1022417330881013,
    0.10461648409110419,
    0.10702310297826761,
    0.10946171077829933,
    0.1119324278369056,
    0.11443537382697373,
    0.11697066775851084,
    0.11953842798834562,
    0.12213877222960187,
    0.12477181756095049,
    0.12743768043564743,
    0.1301364766903643,
    0.13286832155381798,
    0.13563332965520566,
    0.13843161503245183,
    0.14126329114027164,
    0.14412847085805777,
    0.14702726649759498,
    0.14995978981060856,
    0.15292615199615017,
    0.1559264637078274,
    0.1589608350608804,
    0.16202937563911096,
    0.1651321945016676,
    0.16826940018969075,
    0.1714411007328226,
    0.17464740365558504,
    0.17788841598362914,
    0.18116424424986022,
    0.184474994500441,
    0.18782077230067787,
    0.1912016827407914,
    0.19461783044157582,
    0.19806931955994886,
    0.20155625379439707,
    0.20507873639031693,
    0.20863687014525575,
    0.21223075741405523,
    0.21586050011389923,
    0.21952619972926923,
    0.2232279573168085,
    0.22696587351009836,
    0.23074004852434915,
    0.23455058216100522,
    0.238397573812271,
    0.24228112246555486,
    0.24620132670783548,
    0.25015828472995344,
    0.25415209433082675,
    0.2581828529215958,
    0.26225065752969623,
    0.26635560480286247,
    0.2704977910130658,
    0.27467731206038465,
    0.2788942634768104,
    0.2831487404299921,
    0.2874408377269175,
    0.29177064981753587,
    0.2961382707983211,
    0.3005437944157765,
    0.3049873140698863,
    0.30946892281750854,
    0.31398871337571754,
    0.31854677812509186,
    0.32314320911295075,
    0.3277780980565422,
    0.33245153634617935,
    0.33716361504833037,
    0.341914424908661,
    0.3467040563550296,
    0.35153259950043936,
    0.3564001441459435,
    0.3613067797835095,
    0.3662525955988395,
    0.3712376804741491,
    0.37626212299090644,
    0.3813260114325301,
    0.386429433787049,
    0.39157247774972326,
    0.39675523072562685,
    0.40197777983219574,
    0.4072402119017367,
    0.41254261348390375,
    0.4178850708481375,
    0.4232676699860717,
    0.4286904966139067,
    0.4341536361747489,
    0.4396571738409188,
    0.44520119451622786,
    0.45078578283822346,
    0.45641102318040466,
    0.4620769996544071,
    0.467783796112159,
    0.47353149614800955,
    0.4793201831008268,
    0.4851499400560704,
    0.4910208498478356,
    0.4969329950608704,
    0.5028864580325687,
    0.5088813208549338,
    0.5149176653765214,
    0.5209955732043543,
    0.5271151257058131,
    0.5332764040105052,
    0.5394794890121071,
    0.5457244613701866,
    0.5520114015120001,
    0.5583403896342679,
    0.5647115057049292,
    0.5711248294648731,
    0.5775804404296506,
    0.5840784178911641,
    0.5906188409193369,
    0.5972017883637634,
    0.6038273388553378,
    0.6104955708078648,
    0.6172065624196511,
    0.6239603916750761,
    0.6307571363461468,
    0.6375968739940326,
    0.6444796819705821,
    0.6514056374198242,
    0.6583748172794486,
    0.665387298282272,
    0.6724431569576875,
    0.6795424696330938,
    0.6866853124353134,
    0.6938717612919899,
    0.7011018919329731,
    0.7083757798916868,
    0.7156935005064807,
    0.7230551289219693,
    0.7304607400903537,
    0.7379104087727308,
    0.7454042095403874,
    0.7529422167760779,
    0.7605245046752924,
    0.7681511472475071,
    0.7758222183174236,
    0.7835377915261935,
    0.7912979403326302,
    0.799102738014409,
    0.8069522576692516,
    0.8148465722161012,
    0.8227857543962835,
    0.8307698767746546,
    0.83879901174074,
    0.846873231509858,
    0.8549926081242338,
    0.8631572134541023,
    0.8713671191987973,
    0.8796223968878317,
    0.8879231178819663,
    0.8962693533742664,
    0.9046611743911496,
    0.9130986517934192,
    0.9215818562772946,
    0.9301108583754237,
    0.938685728457888,
    0.9473065367331999,
    0.9559733532492861,
    0.9646862478944651,
    0.9734452903984125,
    0.9822505503331171,
    0.9911020971138298,
    1.0,
)


def _contrast_ratio(a: float, b: float) -> float:
    """WCAG 2.1 contrast ratio between two relative luminances, from 1 to 21."""
    return (max(a, b) + 0.05) / (min(a, b) + 0.05)


def _linearize(channel: int) -> float:
    """Convert an 8-bit sRGB channel value into linear-light space."""
    return _LINEARIZED[channel]


def _delinearize(value: float) -> int:
    """Convert a linear-light value into the nearest 8-bit sRGB channel value.

    Values outside the range from 0 to 1 are clamped.
    """
    low = 0
    high = 255

    while low < high:
        middle = (low + high + 1) >> 1

        if value >= (_LINEARIZED[middle - 1] + _LINEARIZED[middle]) / 2:
            low = middle
        else:
            high = middle - 1

    return low


def _to_oklab(hex_value: str) -> tuple[float, float, float]:
    """Convert a hex color into OKLab."""
    r, g, b = (_linearize(channel) for channel in Color.parse_hex(hex_value))

    l_ = _cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    m_ = _cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    s_ = _cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

    return (
        0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
        1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
        0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
    )


def _from_oklab(lab_l: float, lab_a: float, lab_b: float) -> tuple[float, float, float]:
    """Convert an OKLab color into linear-light sRGB.

    Channels leave the range from 0 to 1 when sRGB cannot show the color.
    """
    x = lab_l + 0.3963377774 * lab_a + 0.2158037573 * lab_b
    y = lab_l - 0.1055613458 * lab_a - 0.0638541728 * lab_b
    z = lab_l - 0.0894841775 * lab_a - 1.291485548 * lab_b
    x3 = x * x * x
    y3 = y * y * y
    z3 = z * z * z

    return (
        4.0767416621 * x3 - 3.3077115913 * y3 + 0.2309699292 * z3,
        -1.2684380046 * x3 + 2.6097574011 * y3 - 0.3413193965 * z3,
        -0.0041960863 * x3 - 0.7034186147 * y3 + 1.707614701 * z3,
    )


def _is_in_gamut(rgb: tuple[float, float, float]) -> bool:
    """Whether sRGB can show a linear-light color.

    The tolerance keeps colors on the edge of the range, which the round trip
    moves by a tiny amount.
    """
    return all(-0.0001 <= v <= 1.0001 for v in rgb)


def _cbrt(x: float) -> float:
    """Cube root by Newton's method with a fixed number of steps.

    24 are enough for the smallest value an 8-bit color leads to.
    """
    if x <= 0:
        return 0.0

    y = 1.0

    for _ in range(24):
        y = (2 * y + x / (y * y)) / 3

    return y
