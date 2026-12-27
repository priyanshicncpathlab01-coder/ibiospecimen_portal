import { COMPANY_TYPES, CONTACT_ROLES } from './constants';

// Shared by the signup step and the dashboard edit form. Both keep these values under "companyProfile".

export const PRODUCTS_SERVICES_MAX = 1000;

export function emptyCompanyProfile() {
  return {
    address: '',
    vatId: '',
    yearOfFoundation: '',
    placeOfRegistration: '',
    otherLocations: '',
    employeeCount: '',
    companyTypes: [],
    companyTypeOther: '',
    productsServices: '',
    contacts: CONTACT_ROLES.map(() => ({ name: '', email: '' })),
  };
}

/** Form values → body of CompanyProfileRequest (backend). */
export function buildCompanyProfilePayload(values) {
  const selected = Array.isArray(values.companyTypes) ? values.companyTypes : [];
  const companyTypes = COMPANY_TYPES.map((t) => t.value).filter((t) => selected.includes(t));
  return {
    address: values.address.trim(),
    vatId: values.vatId.trim() || null,
    yearOfFoundation: Number(values.yearOfFoundation),
    placeOfRegistration: values.placeOfRegistration.trim() || null,
    otherLocations: values.otherLocations.trim() || null,
    employeeCount: Number(values.employeeCount),
    companyTypes,
    companyTypeOther: companyTypes.includes('OTHER') ? values.companyTypeOther.trim() : null,
    productsServices: values.productsServices.trim(),
    // All four roles in CONTACT_ROLES order, so a server error on contacts[i] maps back to the same row.
    contacts: CONTACT_ROLES.map((role, i) => ({
      role: role.value,
      name: values.contacts[i].name.trim(),
      email: values.contacts[i].email.trim().toLowerCase(),
    })),
  };
}

/** GET /organizations/me/profile response → form values (for editing). */
export function profileToFormValues(profile) {
  if (!profile) return emptyCompanyProfile();
  return {
    address: profile.address ?? '',
    vatId: profile.vatId ?? '',
    yearOfFoundation: profile.yearOfFoundation != null ? String(profile.yearOfFoundation) : '',
    placeOfRegistration: profile.placeOfRegistration ?? '',
    otherLocations: profile.otherLocations ?? '',
    employeeCount: profile.employeeCount != null ? String(profile.employeeCount) : '',
    companyTypes: profile.companyTypes ?? [],
    companyTypeOther: profile.companyTypeOther ?? '',
    productsServices: profile.productsServices ?? '',
    contacts: CONTACT_ROLES.map((role) => {
      const contact = profile.contacts?.find((c) => c.role === role.value);
      return { name: contact?.name ?? '', email: contact?.email ?? '' };
    }),
  };
}

/** Backend error key → form field name, e.g. "companyProfile.contacts[1].email" → "companyProfile.contacts.1.email". */
export function toFormFieldName(serverField) {
  return serverField
    .replace(/\[(\d+)\]/g, '.$1')
    // Errors on one item of the checkbox group belong to the group
    .replace(/^(companyProfile\.companyTypes)\.\d+$/, '$1')
    // "Managing Director is missing" lands on its name field
    .replace(/^companyProfile\.contacts$/, 'companyProfile.contacts.0.name');
}
