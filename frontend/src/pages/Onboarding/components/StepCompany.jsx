import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import CompanyLogoUploader from '../../../components/CompanyLogoUploader.jsx';
import { getOrgId, getOnboardingDraft, setOnboardingDraft } from '../../../utils/session.js';

const StepCompany = ({ onNext, onBack, onDataChange }) => {
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  // The org row already exists at this point (created at owner registration),
  // so the logo can be uploaded against it immediately rather than being held
  // in memory until onboarding is submitted.
  const [orgId] = useState(() => getOrgId() || '');
  const [logoUrl, setLogoUrl] = useState(null);

  useEffect(() => {
    const parsed = getOnboardingDraft('company');
    if (Object.keys(parsed).length) {
      setCompanyName(parsed.companyName || '');
      setGstin(parsed.gstin || '');
    }
  }, []);

  // Update parent component when data changes - REMOVE onDataChange from dependencies
  useEffect(() => {
    if (companyName || gstin) {
      onDataChange({ companyName, gstin });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyName, gstin]);

  const handleSave = () => {
    // Validation
    if (!companyName.trim()) {
      toast.error('Please enter your company name');
      return;
    }

    // Optional GSTIN validation (15 characters alphanumeric)
    if (gstin && gstin.trim()) {
      const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
      if (!gstinRegex.test(gstin.trim())) {
        toast.warning('GSTIN format may be invalid. Please verify.');
      }
    }

    // Read back by the finish step and the final submission
    setOnboardingDraft('company', { companyName, gstin });

    toast.success('Company details saved', { autoClose: 1500 });
    onNext();
  };

  return (
    <div className="ob-step-body">
      <div className="ob-step-header">
        <h2>Company</h2>
        <p>Set up your company details.</p>
      </div>

      <div className="form-section">
        <div className="form-group">
          <label htmlFor="companyName">
            Company Name <span className="required">*</span>
          </label>
          <input
            type="text"
            id="companyName"
            aria-label="Company Name"
            className="form-input"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Enter your company or business name"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="gstin">GSTIN (Optional)</label>
          <input
            type="text"
            id="gstin"
            aria-label="GSTIN"
            className="form-input"
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
            placeholder="e.g., 27ABCDE1234F1Z5"
            maxLength={15}
          />
          <small className="form-hint">
            Goods and Services Tax Identification Number (15 characters)
          </small>
        </div>

        <div className="form-group">
          {/* eslint-disable-next-line jsx-a11y/label-has-associated-control -- CompanyLogoUploader (components/) renders its own file input with no id prop to point htmlFor at */}
          <label>Company Logo (Optional)</label>
          <CompanyLogoUploader
            orgId={orgId}
            logoUrl={logoUrl}
            onChange={(org) => setLogoUrl(org?.logoUrl || null)}
            compact
          />
          <small className="form-hint">
            Shown in the sidebar. You can add or change this later from your profile.
          </small>
        </div>
      </div>

      <div className="step-notice">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path
            d="M8 0C3.6 0 0 3.6 0 8s3.6 8 8 8 8-3.6 8-8-3.6-8-8-8zm1 12H7V7h2v5zm0-6H7V4h2v2z"
            fill="#F59E0B"
          />
        </svg>
        <span>Changes are saved locally. Backend editing is currently disabled.</span>
      </div>

      <div className="ob-step-footer">
        <button type="button" className="ob-btn ob-btn--ghost ob-btn--back" onClick={onBack}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path
              d="M9 2L4 7L9 12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Back
        </button>
        <button type="button" className="ob-btn ob-btn--dark" onClick={handleSave}>
          Save & Continue
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path
              d="M5 2L10 7L5 12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default StepCompany;
