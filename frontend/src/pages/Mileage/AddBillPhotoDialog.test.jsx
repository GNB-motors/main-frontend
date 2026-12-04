import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AddBillPhotoDialog from './AddBillPhotoDialog';

describe('Add bill photo dialog', () => {
  it('accepts multiple photos and leaves upload under user control', async () => {
    const queue = { add: vi.fn(), start: vi.fn() };
    render(<AddBillPhotoDialog open onOpenChange={() => {}} queue={queue} />);
    const input = await screen.findByLabelText('Bill photo');
    expect(input).toHaveAttribute('multiple');
    fireEvent.change(input, { target: { files: [new File(['x'], 'one.jpg'), new File(['y'], 'two.jpg')] } });
    expect(queue.add.mock.calls[0][0]).toHaveLength(2);
    expect(queue.start).not.toHaveBeenCalled();
  });
});
