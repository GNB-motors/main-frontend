import EmployeeSelect from './EmployeeSelect';
import React, { useState, useEffect, useId, forwardRef } from 'react';
import UserIcon from '../assets/UserIcon.jsx';
import { useActiveBranch } from '../../../contexts/BranchContext';
import AssignedVehicleField from './AssignedVehicleField.jsx';
import EmployeePasswordField from './EmployeePasswordField';
import LicenceFields from '../../Compliance/LicenceFields';
import './BasicInformationForm.css';

const LICENCE_CLASSES = {
  field: 'basic-info-form-field',
  label: 'basic-info-label',
  input: 'basic-info-input',
};
const licenceOf = (data) => ({
  licenseNumber: data.licenseNumber || '',
  dateOfBirth: data.dateOfBirth || '',
  licenseExpiryDate: data.licenseExpiryDate || '',
});

const BasicInformationForm = forwardRef(
  (
    {
      initialData = {},
      onSubmit,
      isEdit = false,
      // Dynamic roles available to this enterprise (from the RBAC catalog). Drives
      // both role selectors — new roles appear here automatically, no hardcoding.
      roles = [],
      // false = what is on file could not be read, so it must not be overwritten.
      showLicence = true,
    },
    ref,
  ) => {
    // Inside a location the employee's location is implied by the active branch,
    // so the free-text Location field is redundant and hidden.
    const { branchId } = useActiveBranch();
    const insideBranch = !!branchId;
    const fieldId = useId();
    const [formData, setFormData] = useState({
      firstName: initialData.firstName || '',
      lastName: initialData.lastName || '',
      email: initialData.email || '',
      mobileNumber: initialData.mobileNumber || '',
      location: initialData.location || '',
      password: initialData.password || '',
      // Two independent role selections. Empty = null = no access at that level.
      enterpriseRoleId: initialData.enterpriseRoleId || '',
      branchRoleId: initialData.branchRoleId || '',
      status: initialData.status || 'PENDING',
      vehicleId: initialData.vehicleId || '',
      ...licenceOf(initialData),
    });

    // Update form data when initialData changes (for edit mode)
    useEffect(() => {
      if (initialData && Object.keys(initialData).length > 0) {
        setFormData({
          firstName: initialData.firstName || '',
          lastName: initialData.lastName || '',
          email: initialData.email || '',
          mobileNumber: initialData.mobileNumber || '',
          location: initialData.location || '',
          password: initialData.password || '',
          enterpriseRoleId: initialData.enterpriseRoleId || '',
          branchRoleId: initialData.branchRoleId || '',
          status: initialData.status || 'PENDING',
          vehicleId: initialData.vehicleId || '',
          ...licenceOf(initialData),
        });
      }
    }, [initialData]);

    const chosenRole = roles.find(
      (role) => role._id === (formData.branchRoleId || formData.enterpriseRoleId),
    );
    const isDriver = (chosenRole?.baseRole || initialData.role) === 'DRIVER';

    const handleInputChange = (field, value) => {
      setFormData((prev) => ({
        ...prev,
        [field]: value,
      }));
    };

    const handleSubmit = (e) => {
      e.preventDefault();
      onSubmit(formData);
    };

    return (
      <div className="basic-info-wrapper">
        <div className="basic-info-outer-container">
          {/* Header Section */}
          <div className="basic-info-header">
            <div className="basic-info-header-content">
              <div className="basic-info-icon-wrapper">
                <UserIcon width={20} height={20} fill="#454547" />
              </div>
              <div className="basic-info-title">Basic Information</div>
            </div>
          </div>

          {/* Form Container */}
          <div className="basic-info-container">
            <form ref={ref} onSubmit={handleSubmit} className="basic-info-form" autoComplete="off">
              {/* Row 1: First Name, Last Name */}
              <div className="basic-info-form-row">
                <div className="basic-info-form-field">
                  <label className="basic-info-label" htmlFor={`${fieldId}-firstName`}>
                    First Name *
                  </label>
                  <input
                    id={`${fieldId}-firstName`}
                    aria-label="First name"
                    type="text"
                    className="basic-info-input"
                    value={formData.firstName}
                    onChange={(e) => handleInputChange('firstName', e.target.value)}
                    required
                    placeholder="Enter first name"
                  />
                </div>

                <div className="basic-info-form-field">
                  <label className="basic-info-label" htmlFor={`${fieldId}-lastName`}>
                    Last Name {!isEdit && '*'}
                  </label>
                  <input
                    id={`${fieldId}-lastName`}
                    aria-label="Last name"
                    type="text"
                    className="basic-info-input"
                    value={formData.lastName}
                    onChange={(e) => handleInputChange('lastName', e.target.value)}
                    placeholder="Enter last name"
                  />
                </div>
              </div>

              {/* Row 2: Email, Mobile Number */}
              <div className="basic-info-form-row">
                <div className="basic-info-form-field">
                  <label className="basic-info-label" htmlFor={`${fieldId}-email`}>
                    Email
                  </label>
                  <input
                    id={`${fieldId}-email`}
                    aria-label="Email"
                    type="email"
                    autoComplete="off"
                    className="basic-info-input"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    placeholder="Enter email"
                  />
                </div>

                <div className="basic-info-form-field">
                  <label className="basic-info-label" htmlFor={`${fieldId}-mobileNumber`}>
                    Mobile Number {!isEdit && '*'}
                  </label>
                  <input
                    id={`${fieldId}-mobileNumber`}
                    aria-label="Mobile number"
                    type="tel"
                    className="basic-info-input"
                    value={formData.mobileNumber}
                    onChange={(e) => handleInputChange('mobileNumber', e.target.value)}
                    placeholder="Enter mobile number"
                  />
                </div>
              </div>

              {/* Row 3: Location (enterprise scope only) paired with the vehicle
                picker. Inside a location, Location is implied, so the vehicle
                picker sits alone here (Branch Role moved down to Row 4). */}
              <div className="basic-info-form-row">
                {!insideBranch && (
                  <div className="basic-info-form-field">
                    <label className="basic-info-label" htmlFor={`${fieldId}-location`}>
                      Location
                    </label>
                    <input
                      id={`${fieldId}-location`}
                      aria-label="Location"
                      type="text"
                      className="basic-info-input"
                      value={formData.location}
                      onChange={(e) => handleInputChange('location', e.target.value)}
                      placeholder="Enter location"
                    />
                  </div>
                )}

                <AssignedVehicleField
                  value={formData.vehicleId}
                  onChange={(v) => handleInputChange('vehicleId', v)}
                  currentDriverId={initialData.driverId || initialData.id || initialData._id}
                />
              </div>

              {/* Row 4: Password paired with the scope's role selector, aligned
                directly below the row above. */}
              <div className="basic-info-form-row">
                <div className="basic-info-form-field">
                  <EmployeePasswordField
                    isEdit={isEdit}
                    employee={initialData}
                    value={formData.password}
                    onChange={(value) => handleInputChange('password', value)}
                  />
                </div>

                {insideBranch ? (
                  <div className="basic-info-form-field">
                    <label className="basic-info-label" htmlFor={`${fieldId}-branchRoleId`}>
                      Branch Role
                    </label>
                    <EmployeeSelect
                      id={`${fieldId}-branchRoleId`}
                      value={formData.branchRoleId}
                      onChange={(next) => handleInputChange('branchRoleId', next)}
                      items={[
                        { value: null, label: 'None (no branch access)' },
                        ...roles.map((role) => ({ value: role._id, label: role.name })),
                      ]}
                    />
                  </div>
                ) : (
                  <div className="basic-info-form-field">
                    <label className="basic-info-label" htmlFor={`${fieldId}-enterpriseRoleId`}>
                      Enterprise Role
                    </label>
                    <EmployeeSelect
                      id={`${fieldId}-enterpriseRoleId`}
                      value={formData.enterpriseRoleId}
                      onChange={(next) => handleInputChange('enterpriseRoleId', next)}
                      items={[
                        { value: null, label: 'None (no enterprise access)' },
                        ...roles.map((role) => ({ value: role._id, label: role.name })),
                      ]}
                    />
                  </div>
                )}
              </div>

              {isDriver && showLicence && (
                <div className="basic-info-form-row">
                  <LicenceFields
                    value={formData}
                    onChange={handleInputChange}
                    classes={LICENCE_CLASSES}
                  />
                </div>
              )}

              {!isEdit && (
                <div className="basic-info-form-row">
                  <span className="basic-info-hint">
                    * Select at least one role (Enterprise or Branch) to create the employee.
                  </span>
                </div>
              )}

              {isEdit && (
                <div className="basic-info-form-row">
                  <div className="basic-info-form-field">
                    <label className="basic-info-label" htmlFor={`${fieldId}-status`}>
                      Status
                    </label>
                    <EmployeeSelect
                      id={`${fieldId}-status`}
                      value={formData.status}
                      onChange={(next) => handleInputChange('status', next)}
                      items={[
                        { value: 'PENDING', label: 'Pending' },
                        { value: 'ACTIVE', label: 'Active' },
                        { value: 'SUSPENDED', label: 'Suspended' },
                      ]}
                    />
                  </div>
                </div>
              )}

              {roles.length === 0 && (
                <div className="basic-info-form-row">
                  <span className="basic-info-hint">
                    No roles are available to your enterprise yet. Ask your administrator to enable
                    roles under Workforce → User Management.
                  </span>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>
    );
  },
);

BasicInformationForm.displayName = 'BasicInformationForm';

export default BasicInformationForm;
