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
