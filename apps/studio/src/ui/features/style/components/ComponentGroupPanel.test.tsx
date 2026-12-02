import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { ExportComponentGroup, ExportData } from '@shared/types';
import { useAppStore } from '@/store';
import { ComponentGroupPanel } from './ComponentGroupPanel';

const settings = (hides: Record<string, string[]> = {}): ExportComponentGroup['settings'] => ({
  defaults: {},
  weights: {},
  tags: Object.fromEntries(Object.keys(hides).map((name) => [name, []])),
  hides,
  probability: null,
  rotation: null,
  scale: null,
  translateX: null,
  translateY: null,
});

/** A base group with one variant per key of `hides`. */
const base = (hides: Record<string, string[]> = { plain: [] }): ExportComponentGroup => ({
  settings: settings(hides),
  collection: Object.fromEntries(Object.keys(hides).map((name) => [name, { id: name, name }])),
  width: 1,
  height: 1,
});

const alias = (source: string): ExportComponentGroup => ({ ...base(), extendsGroup: source });

function show(group: string, components: ExportData['components']) {
  useAppStore.getState().setStyleData({
    frame: { id: 'frame', settings: {} as ExportData['frame']['settings'] },
    components,
    colors: {},
  });
  useAppStore.getState().setComponentTab('hides');
  render(<ComponentGroupPanel group={group} />);
}

const hidesOf = (group: string) => useAppStore.getState().style.data!.components[group].settings.hides;

/** Opens the menu of a variant and returns its entries as [name, enabled, checked]. */
async function openMenu(variant: string) {
  // Radix opens the menu on a pointer down that jsdom does not send, the keyboard works.
  screen.getByRole('button', { name: `Choose the groups ${variant} hides` }).focus();
  await userEvent.keyboard('{Enter}');

  return screen
    .getAllByRole('menuitemcheckbox')
    .map((item) => [
      item.textContent,
      item.getAttribute('aria-disabled') !== 'true',
      item.getAttribute('aria-checked') === 'true',
    ]);
}

describe('ComponentGroupPanel and hidden groups', () => {
  afterEach(cleanup);

  it('lists every variant with the groups it hides', () => {
    show('top', { top: base({ hijab: ['beard'], short: [] }), beard: base() });

    expect(screen.getByRole('button', { name: 'Remove beard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose the groups short hides' })).toHaveTextContent('Add');
  });

  it('offers the other groups and aliases, not the group itself or its aliases', async () => {
    show('top', { top: base({ hijab: [] }), topBack: alias('top'), beard: base(), ear: base(), leftEar: alias('ear') });

    expect(await openMenu('hijab')).toEqual([
      ['beard', true, false],
      ['ear', true, false],
      ['leftEar', true, false],
    ]);
  });

  it('adds and removes groups', async () => {
    show('top', { top: base({ hijab: [] }), beard: base(), mouth: base() });

    await openMenu('hijab');
    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: 'mouth' }));
    await userEvent.click(screen.getByRole('menuitemcheckbox', { name: 'beard' }));

    expect(hidesOf('top')).toEqual({ hijab: ['mouth', 'beard'] });

    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Remove mouth' }));

    expect(hidesOf('top')).toEqual({ hijab: ['beard'] });
  });

  it('blocks a group that hides others and says why', async () => {
    show('top', { top: base({ hijab: [] }), hat: base({ cap: ['ear'] }), hatShadow: alias('hat'), ear: base() });

    expect(screen.getByText('hat, hatShadow')).toBeInTheDocument();
    expect(await openMenu('hijab')).toEqual([
      ['ear', true, false],
      ['hat', false, false],
      ['hatShadow', false, false],
    ]);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('blocks every group of a hidden group and says why', async () => {
    show('beard', { top: base({ hijab: ['beard'] }), beard: base({ full: [] }), mouth: base() });

    expect(screen.getByText(/is hidden by/)).toHaveTextContent(
      'beard is hidden by top, so it cannot hide other groups.',
    );
    expect((await openMenu('full')).every(([, enabled]) => !enabled)).toBe(true);
  });

  it('reports a chain that is already there and lets the user remove it', async () => {
    show('beard', { top: base({ hijab: ['beard'] }), beard: base({ full: ['mouth'] }), mouth: base() });

    expect(screen.getByRole('alert')).toHaveTextContent('top hides beard, which hides mouth');

    await userEvent.click(screen.getByRole('button', { name: 'Remove mouth' }));

    expect(hidesOf('beard')).toEqual({ full: [] });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText(/is hidden by/)).toBeInTheDocument();
  });

  it('strikes through a name the export leaves out', () => {
    show('top', { top: base({ hijab: ['moustache', 'beard'] }), beard: base() });

    expect(screen.getByText('moustache')).toHaveClass('line-through');
    expect(screen.getByText('moustache').parentElement).toHaveAttribute(
      'title',
      'Not a group of this style, so the export leaves it out.',
    );
    expect(screen.getByText('beard')).not.toHaveClass('line-through');
  });
});
