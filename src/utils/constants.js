// Values must match the backend OrganizationType enum.
export const ORGANIZATION_TYPES = [
  { value: 'PHARMACEUTICAL', label: 'Pharmaceutical Company' },
  { value: 'BIOTECHNOLOGY', label: 'Biotechnology Company' },
  { value: 'CRO', label: 'CRO (Contract Research Organization)' },
  { value: 'HOSPITAL', label: 'Hospital' },
  { value: 'BIOBANK', label: 'Biobank' },
  { value: 'LABORATORY', label: 'Research Laboratory' },
  { value: 'ACADEMIC', label: 'Academic or Research Institution' },
  { value: 'SPECIMEN_PROVIDER', label: 'Specimen Provider' },
  { value: 'OTHER', label: 'Other' },
];

// Values must match the backend PlatformPurpose enum.
export const ACCOUNT_PURPOSES = [
  {
    value: 'PURCHASE_SPECIMENS',
    label: 'Purchase biological specimens',
    description: 'Search biobank inventories and request samples for your studies.',
  },
  {
    value: 'PROVIDE_SPECIMENS',
    label: 'Provide biological specimens',
    description: 'List specimen collections for qualified researchers.',
  },
  {
    value: 'OFFER_LAB_SERVICES',
    label: 'Offer laboratory services',
    description: 'Advertise sequencing, assays, processing and other lab capabilities.',
  },
  {
    value: 'FIND_RESEARCH_PARTNERS',
    label: 'Find research partners',
    description: 'Connect with sites, CROs and institutions worldwide.',
  },
  {
    value: 'MANAGE_RESEARCH_PROJECTS',
    label: 'Manage research projects',
    description: 'Coordinate requests, documents and timelines with your team.',
  },
];

// Values must match the backend CompanyType enum.
export const COMPANY_TYPES = [
  { value: 'MANUFACTURER', label: 'Manufacturer' },
  { value: 'DISTRIBUTOR', label: 'Distributor' },
  { value: 'SERVICE_PROVIDER', label: 'Service Provider' },
  { value: 'OTHER', label: 'Other' },
];

// Values must match the backend ContactRole enum. This order is the order shown and sent.
export const CONTACT_ROLES = [
  { value: 'MANAGING_DIRECTOR', label: 'Managing Director', required: true },
  { value: 'BIOBANK_REPRESENTATIVE', label: 'Biobank / Sample Storage Representative', required: false },
  { value: 'QA_REPRESENTATIVE', label: 'Quality Assurance Representative', required: false },
  { value: 'ACCOUNT_MANAGER', label: 'Account Manager for Research Network', required: false },
];

// Values must match the backend SpecimenType enum.
export const SPECIMEN_TYPES = [
  { value: 'WHOLE_BLOOD', label: 'Whole blood' },
  { value: 'SERUM', label: 'Serum' },
  { value: 'PLASMA', label: 'Plasma' },
  { value: 'FFPE_TISSUE', label: 'Tissue (FFPE block)' },
  { value: 'FROZEN_TISSUE', label: 'Tissue (fresh frozen)' },
  { value: 'URINE', label: 'Urine' },
  { value: 'SALIVA', label: 'Saliva' },
  { value: 'DNA_RNA', label: 'DNA / RNA' },
  { value: 'CELL_LINES', label: 'Cell lines' },
  { value: 'OTHER', label: 'Other' },
];

// Values must match the backend RequestStatus enum. `hint` is the plain-language explanation shown to users.
export const REQUEST_STATUSES = [
  { value: 'PENDING', label: 'Pending', hint: 'Received. Our team will look at it soon.' },
  { value: 'PROPOSAL_SUBMITTED', label: 'Proposal Submitted', hint: 'A proposal has been submitted for this request.' },
  { value: 'UNDER_REVIEW', label: 'Under review', hint: 'Our team is checking your request.' },
  { value: 'APPROVED', label: 'Approved', hint: 'Your request was accepted.' },
  { value: 'REJECTED', label: 'Rejected', hint: 'We could not accept this request.' },
  { value: 'CANCELLED', label: 'Cancelled', hint: 'You cancelled this request.' },
];

export const ORGANIZATION_STATUS_LABELS = {
  NOT_SUBMITTED: 'Not submitted',
  PENDING: 'Pending review',
  UNDER_REVIEW: 'Under review',
  APPROVED: 'Verified',
  REJECTED: 'Rejected',
};

export const ROLES = {
  PLATFORM_ADMIN: 'PLATFORM_ADMIN',
};

export function labelFor(list, value) {
  return list.find((item) => item.value === value)?.label ?? value;
}
