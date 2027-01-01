import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import DocumentUpload from './DocumentUpload';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));
vi.mock('../../../components/ImageCropper/ImageCropper', () => ({
  default: ({ isOpen }) => (isOpen ? <div>Cropper</div> : null),
}));

/** The page makes its own file input; catch it and hand it a file. */
const choose = (file) => {
  const make = document.createElement.bind(document);
  let input;
  const spy = vi.spyOn(document, 'createElement').mockImplementation((tag, options) => {
    const element = make(tag, options);
    if (tag === 'input') {
      input = element;
      input.click = () => {};
    }
    return element;
  });
  fireEvent.click(screen.getByRole('button', { name: 'Browse files for PAN Card' }));
  spy.mockRestore();
  act(() => input.onchange({ target: { files: [file] } }));
  return input;
};

describe('DocumentUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:paper');
  });
  afterEach(() => vi.restoreAllMocks());

  it('takes a PDF as it is, without the cropper', () => {
    const onDocumentsChange = vi.fn();
    render(<DocumentUpload onDocumentsChange={onDocumentsChange} />);
    const pdf = new File(['x'], 'pan.pdf', { type: 'application/pdf' });
    expect(choose(pdf).accept).toContain('application/pdf');

    expect(screen.queryByText('Cropper')).toBeNull();
    expect(onDocumentsChange.mock.calls.at(-1)[0].panCard).toMatchObject({
      file: pdf,
      isPdf: true,
      isVerified: false,
    });
    // A PDF is not a picture: no broken image.
    expect(screen.getByText('PAN Card (PDF)')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'PAN Card' })).toBeNull();
  });

  it('refuses a file the server would refuse', () => {
    const onDocumentsChange = vi.fn();
    render(<DocumentUpload onDocumentsChange={onDocumentsChange} />);
    const big = new File(['x'], 'pan.pdf', { type: 'application/pdf' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    choose(big);
    expect(toast.error).toHaveBeenCalledWith('File size should be less than 10 MB');
    expect(onDocumentsChange).not.toHaveBeenCalled();
  });
});
