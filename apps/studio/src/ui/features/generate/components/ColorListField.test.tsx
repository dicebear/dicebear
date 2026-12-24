import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ColorListField } from './ColorListField';

describe('ColorListField', () => {
  afterEach(cleanup);

  it('says what a calculated color follows until a color is selected', () => {
    const { rerender } = render(<ColorListField palette={[]} follows="Skin" selected={[]} onChange={() => {}} />);

    expect(screen.getByText('Follows Skin')).toBeInTheDocument();

    rerender(<ColorListField palette={[]} follows="Skin" selected={['ff0000']} onChange={() => {}} />);

    expect(screen.queryByText('Follows Skin')).toBeNull();
    expect(screen.getByTitle('#ff0000')).toBeInTheDocument();
  });
});
