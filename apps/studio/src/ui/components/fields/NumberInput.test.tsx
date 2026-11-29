import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumberInput } from './NumberInput';

describe('NumberInput with an exclusive minimum', () => {
  afterEach(cleanup);

  const setUp = (value: number | null) => {
    const onCommit = vi.fn();

    render(<NumberInput nullable value={value} exclusiveMin={1} max={21} onCommit={onCommit} />);

    return { onCommit, input: screen.getByRole('spinbutton') as HTMLInputElement, user: userEvent.setup() };
  };

  it('rejects the minimum itself and shows the old value again', async () => {
    const { onCommit, input, user } = setUp(null);

    await user.type(input, '1{Enter}');

    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveDisplayValue('');
  });

  it('rejects a value below the minimum and keeps the one it has', async () => {
    const { onCommit, input, user } = setUp(1.4);

    await user.clear(input);
    await user.type(input, '0.5{Enter}');

    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveDisplayValue('1.4');
  });

  it('takes a value just above the minimum as it is', async () => {
    const { onCommit, input, user } = setUp(null);

    await user.type(input, '1.0001{Enter}');

    expect(onCommit).toHaveBeenCalledExactlyOnceWith(1.0001);
  });

  it('does not touch a value that is close to the minimum when it only gets the focus', async () => {
    const { onCommit, input, user } = setUp(1.0001);

    await user.click(input);
    await user.tab();

    expect(onCommit).not.toHaveBeenCalled();
    expect(input).toHaveDisplayValue('1.0001');
  });
});
