import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { getOnboardingDraft, setOnboardingDraft } from '../../../utils/session.js';
import StepCompany from './StepCompany.jsx';
import StepFinish from './StepFinish.jsx';

vi.mock('../../../components/CompanyLogoUploader.jsx', () => ({ default: () => <div>logo</div> }));

describe('Company step', () => {
  beforeEach(() => localStorage.clear());

  it('asks for name, GSTIN and logo, and for no colour', () => {
    const onNext = vi.fn();
    render(<StepCompany onNext={onNext} onBack={vi.fn()} onDataChange={vi.fn()} />);
    expect(screen.getByText('logo')).toBeInTheDocument();
    expect(screen.queryByText(/colou?r|theme/i)).toBeNull();
    fireEvent.change(screen.getByLabelText('Company Name'), { target: { value: 'Test Roadways' } });
    fireEvent.click(screen.getByText(/Save & Continue/));
    expect(onNext).toHaveBeenCalled();
    expect(getOnboardingDraft('company')).toEqual({ companyName: 'Test Roadways', gstin: '' });
  });

  it('still reads a draft that was saved with a colour', () => {
    setOnboardingDraft('company', { companyName: 'Test Roadways', selectedColor: '#EF4444' });
    render(<StepCompany onNext={vi.fn()} onBack={vi.fn()} onDataChange={vi.fn()} />);
    expect(screen.getByLabelText('Company Name')).toHaveValue('Test Roadways');
    render(<StepFinish onFinish={vi.fn()} onBack={vi.fn()} />);
    expect(screen.queryByText('Theme')).toBeNull();
  });
});
