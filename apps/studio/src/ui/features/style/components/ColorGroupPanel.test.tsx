import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ColorDerivation, ColorGroupSettings, ExportData } from '@shared/types';
import { useAppStore } from '@/store';
import { ColorGroupPanel } from './ColorGroupPanel';

const group = (patch: Partial<ColorGroupSettings> = {}, isUsedByComponents = true) => ({
  settings: { notEqualTo: {}, contrastTo: null, minContrast: {}, derivation: null, ...patch },
  isUsedByComponents,
  collection: {},
});

function minimums(): Record<string, number> {
  return useAppStore.getState().style.data!.colors.hair.settings.minContrast;
}

/** The number field of a group. `notEqualTo` labels a switch with the same name. */
function field(name: string) {
  return screen.getByRole('spinbutton', { name }) as HTMLInputElement;
}

describe('ColorGroupPanel', () => {
  afterEach(cleanup);

  beforeEach(() => {
    useAppStore.getState().setStyleData({
      frame: { id: 'frame', settings: {} as ExportData['frame']['settings'] },
      components: {},
      colors: {
        hair: group({ minContrast: { skin: 1.4 } }),
        skin: group(),
        shirt: group(),
        unused: group({}, false),
      },
    });
    render(<ColorGroupPanel group="hair" />);
  });

  it('offers the background and the other used groups', () => {
    expect(field('background')).toBeInTheDocument();
    expect(field('shirt')).toHaveDisplayValue('');
    expect(field('skin')).toHaveDisplayValue('1.4');
    expect(screen.getAllByRole('spinbutton')).toHaveLength(3);
  });

  it('sets a minimum next to the ones that are set', async () => {
    await userEvent.type(field('background'), '4.5{Enter}');

    expect(minimums()).toEqual({ skin: 1.4, background: 4.5 });
  });

  it('limits a minimum to 21', async () => {
    await userEvent.type(field('shirt'), '30{Enter}');

    expect(minimums()).toEqual({ skin: 1.4, shirt: 21 });
    expect(field('shirt')).toHaveDisplayValue('21');
  });

  it('ignores a minimum that would have no effect', async () => {
    await userEvent.type(field('shirt'), '1{Enter}');

    expect(minimums()).toEqual({ skin: 1.4 });
    expect(field('shirt')).toHaveDisplayValue('');
  });

  it('removes a minimum when the field is emptied', async () => {
    await userEvent.clear(field('skin'));
    await userEvent.tab();

    expect(minimums()).toEqual({});
  });
});

describe('ColorGroupPanel and groups that depend on each other', () => {
  afterEach(cleanup);

  function show(name: string, colors: ExportData['colors'], backgroundColorGroupName = '') {
    useAppStore.getState().setStyleData({
      frame: { id: 'frame', settings: { backgroundColorGroupName } as ExportData['frame']['settings'] },
      components: {},
      colors,
    });
    render(<ColorGroupPanel group={name} />);
  }

  const fields = () => screen.getAllByRole('spinbutton').map((input) => input.closest('label')!.textContent);
  const toggle = (name: string) => screen.getByRole('switch', { name });

  it('lists a group named background once', () => {
    show('hair', { background: group(), hair: group(), skin: group() });

    expect(fields()).toEqual(['background', 'skin']);
    expect(screen.getAllByRole('switch')).toHaveLength(2);
  });

  it('does not offer the background to itself', () => {
    show('background', { background: group(), hair: group() });

    expect(fields()).toEqual(['hair']);
    expect(screen.getAllByRole('switch')).toHaveLength(1);
  });

  it('blocks what would close a circle and says why', () => {
    show('skin', {
      hair: group({ minContrast: { skin: 1.4 } }),
      beard: group({ notEqualTo: { hair: true } }),
      skin: group(),
      shirt: group(),
    });

    expect(field('hair')).toBeDisabled();
    expect(field('beard')).toBeDisabled();
    expect(field('shirt')).toBeEnabled();
    expect(toggle('hair')).toBeDisabled();
    expect(toggle('shirt')).toBeEnabled();
    expect(screen.getByText('hair, beard')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('blocks nothing for groups that do not depend on each other', () => {
    show('hair', { hair: group({ minContrast: { skin: 1.4 } }), skin: group() });

    expect(field('skin')).toBeEnabled();
    expect(field('background')).toBeEnabled();
    expect(screen.queryByText(/must not go in a circle/)).toBeNull();
  });

  it('reports a circle that is already there and lets the user remove it', async () => {
    show('hair', { hair: group({ minContrast: { skin: 1.4 } }), skin: group({ notEqualTo: { hair: true } }) });

    expect(screen.getByRole('alert')).toHaveTextContent('hair → skin → hair');
    expect(field('skin')).toBeEnabled();

    await userEvent.clear(field('skin'));
    await userEvent.tab();

    expect(minimums()).toEqual({});
    expect(screen.queryByRole('alert')).toBeNull();
    expect(field('skin')).toBeDisabled();
  });

  it('lets the user switch off a rule that is part of a circle', async () => {
    show('skin', { hair: group({ minContrast: { skin: 1.4 } }), skin: group({ notEqualTo: { hair: true } }) });

    expect(toggle('hair')).toBeEnabled();
    await userEvent.click(toggle('hair'));

    expect(screen.queryByRole('alert')).toBeNull();
    expect(toggle('hair')).toBeDisabled();
  });

  it('blocks them in the list of groups too, except the one that is set', async () => {
    const user = userEvent.setup();

    show('skin', {
      hair: group({ minContrast: { skin: 1.4 } }),
      beard: group({ contrastTo: 'skin' }),
      skin: group({ contrastTo: 'hair' }),
      shirt: group(),
    });
    // jsdom has no scrolling, the list scrolls to the chosen entry.
    Element.prototype.scrollIntoView ??= () => {};
    screen.getByRole('combobox', { name: 'Strongest contrast to' }).focus();
    await user.keyboard('{Enter}');

    const enabled = screen
      .getAllByRole('option')
      .filter((option) => option.getAttribute('aria-disabled') !== 'true')
      .map((option) => option.textContent);

    expect(enabled).toEqual(['None', 'background', 'hair', 'shirt']);
  });

  it('does not take inherited properties for settings', async () => {
    show('hair', { hair: group(), constructor: group() });
    await userEvent.click(toggle('constructor'));

    expect(toggle('constructor')).toBeChecked();
    expect(minimums()).toEqual({});
  });

  it('blocks a group with an inherited name like any other', () => {
    show('hair', { hair: group(), constructor: group({ minContrast: { hair: 1.4 } }) });

    expect(field('constructor')).toBeDisabled();
    expect(toggle('constructor')).toBeDisabled();
  });
});

describe('ColorGroupPanel and calculated colors', () => {
  afterEach(cleanup);

  const palette = (...values: string[]) => ({
    ...group(),
    collection: Object.fromEntries(values.map((value, i) => [`0${i}`, { id: value, name: `0${i}`, value }])),
  });
  const derived = (patch: Partial<ColorDerivation> = {}) =>
    group({ derivation: { derivedFrom: 'icon', toward: null, lightness: 0.5, chroma: 1, ...patch } });

  function show(name: string, colors: ExportData['colors'], backgroundColorGroupName = '') {
    useAppStore.getState().setStyleData({
      frame: { id: 'frame', settings: { backgroundColorGroupName } as ExportData['frame']['settings'] },
      components: {},
      colors,
    });
    render(<ColorGroupPanel group={name} />);
  }

  const derivation = (name = 'light') => useAppStore.getState().style.data!.colors[name].settings.derivation;
  const select = (name: string) => screen.getByRole('combobox', { name });

  /** Opens a list and returns the entries that can be chosen. */
  async function open(name: string) {
    Element.prototype.scrollIntoView ??= () => {};
    select(name).focus();
    await userEvent.keyboard('{Enter}');

    return screen
      .getAllByRole('option')
      .filter((option) => option.getAttribute('aria-disabled') !== 'true')
      .map((option) => option.textContent);
  }

  async function choose(name: string, option: string) {
    await open(name);
    screen.getByRole('option', { name: option }).focus();
    await userEvent.keyboard('{Enter}');
  }

  it('starts a calculation and takes the rules off the panel, but keeps them', async () => {
    show('light', { icon: palette('a43b38'), light: group({ minContrast: { icon: 2 } }) });
    await choose('Calculated from', 'icon');

    expect(derivation()).toEqual({ derivedFrom: 'icon', toward: null, lightness: 0.5, chroma: 1 });
    expect(screen.queryByText('Minimum contrast to')).toBeNull();

    await choose('Calculated from', 'None');

    expect(derivation()).toBeNull();
    expect(field('icon')).toHaveDisplayValue('2');
  });

  it('keeps the numbers when another source is chosen', async () => {
    show('light', { icon: palette(), other: palette(), light: derived({ lightness: 0.2, chroma: 0.75 }) });
    await choose('Calculated from', 'other');

    expect(derivation()).toEqual({ derivedFrom: 'other', toward: null, lightness: 0.2, chroma: 0.75 });
  });

  it('offers palettes no layer uses, and nothing that is calculated or depends on the group', async () => {
    show('light', {
      icon: palette(),
      unused: group({}, false),
      dark: derived(),
      ring: group({ minContrast: { light: 2 } }),
      light: group(),
    });

    expect(await open('Calculated from')).toEqual(['None', 'icon', 'unused']);
    // Without a background in the style there is no color to start from.
    expect(screen.queryByRole('option', { name: 'background' })).toBeNull();
  });

  it('can go toward a background the style does not have', async () => {
    show('light', { icon: palette('a43b38'), dark: derived(), light: derived({ lightness: -0.5 }) });

    expect(await open('Toward')).toEqual(['White or black', 'background', 'icon']);
    await userEvent.keyboard('{Escape}');
    await choose('Toward', 'background');

    expect(derivation()).toMatchObject({ toward: 'background', lightness: 0.5 });
    expect(screen.getByText(/has no background color/)).toBeInTheDocument();
  });

  it('has a direction only without a target', async () => {
    show('light', { icon: palette(), light: derived() });
    await userEvent.clear(field('Lightness'));
    await userEvent.type(field('Lightness'), '-3{Enter}');

    expect(derivation()!.lightness).toBe(-1);

    cleanup();
    show('light', { icon: palette(), light: derived({ toward: 'icon' }) });
    await userEvent.clear(field('Lightness'));
    await userEvent.type(field('Lightness'), '-3{Enter}');
    await userEvent.clear(field('Chroma'));
    await userEvent.type(field('Chroma'), '9{Enter}');

    expect(derivation()).toMatchObject({ lightness: 0, chroma: 2 });
  });

  it('moves the slider in clean steps', async () => {
    show('light', { icon: palette(), light: derived({ lightness: -0.9 }) });
    screen.getAllByRole('slider')[0].focus();

    for (let value = -85; value <= 100; value += 5) {
      await userEvent.keyboard('{ArrowRight}');
      expect(derivation()!.lightness).toBe(value / 100);
    }
  });

  it('shows what becomes of every color, in the order of the definition', () => {
    show('light', {
      icon: {
        ...group(),
        collection: { '02': { id: 'b', name: '02', value: '1034b1' }, '01': { id: 'a', name: '01', value: 'a43b38' } },
      },
      light: derived({ lightness: 1 }),
    });

    expect(screen.getAllByRole('img').map((swatch) => swatch.getAttribute('aria-label'))).toEqual([
      '#a43b38',
      '#ffffff',
      '#1034b1',
      '#ffffff',
    ]);
  });

  it('does not let a group be calculated that others are calculated from', async () => {
    show('icon', { icon: palette(), other: palette(), light: derived() });

    expect(screen.getByText(/is calculated with this group/)).toBeInTheDocument();
    expect(await open('Calculated from')).toEqual(['None']);
  });

  it('treats a palette that serves as the background as the background', async () => {
    const colors = {
      icon: group({ minContrast: { background: 2 } }),
      paper: group(),
      light: derived({ derivedFrom: 'other', toward: 'background' }),
      other: palette(),
    };

    // `light` goes toward it.
    show('paper', colors, 'paper');
    expect(await open('Calculated from')).toEqual(['None']);

    // Without `light` only the icon is out, because its color depends on the background.
    cleanup();
    show('paper', { ...colors, light: group() }, 'paper');
    expect(await open('Calculated from')).toEqual(['None', 'light', 'other']);
  });

  it('says why a stored calculation does not work and lets the user change it', async () => {
    show('light', { icon: palette(), light: derived({ derivedFrom: 'gone' }) });

    expect(screen.getByRole('alert')).toHaveTextContent('gone is not a color group of this style');
    expect(select('Calculated from')).toHaveTextContent('gone');

    await choose('Calculated from', 'icon');

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
