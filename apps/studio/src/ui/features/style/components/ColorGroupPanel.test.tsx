import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ColorGroupSettings, ExportData } from '@shared/types';
import { useAppStore } from '@/store';
import { ColorGroupPanel } from './ColorGroupPanel';

const group = (patch: Partial<ColorGroupSettings> = {}, isUsedByComponents = true) => ({
  settings: { notEqualTo: {}, contrastTo: null, minContrast: {}, ...patch },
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
    screen.getByRole('combobox').focus();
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
