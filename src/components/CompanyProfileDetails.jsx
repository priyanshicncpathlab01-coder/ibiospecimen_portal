import { COMPANY_TYPES, CONTACT_ROLES, labelFor } from '../utils/constants';
import { cn } from '../utils/cn';

const NOT_PROVIDED = <span className="font-normal text-slate-400">Not provided</span>;

function Row({ label, children, className }) {
  return (
    <div className={className}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line break-words font-medium text-slate-900">{children || NOT_PROVIDED}</dd>
    </div>
  );
}

/** Read-only company details (address, VAT, types, …). Used on the dashboard and in the admin queue. */
export function CompanyDetailsList({ profile, className }) {
  return (
    <dl className={cn('grid gap-4 text-sm sm:grid-cols-2', className)}>
      <Row label="Full address" className="sm:col-span-2">
        {profile.address}
      </Row>
      <Row label="VAT ID">{profile.vatId}</Row>
      <Row label="Place of registration">{profile.placeOfRegistration}</Row>
      <Row label="Year of foundation">{profile.yearOfFoundation}</Row>
      <Row label="Total number of employees">{profile.employeeCount?.toLocaleString()}</Row>
      <Row label="Other business locations" className="sm:col-span-2">
        {profile.otherLocations}
      </Row>
      <div className="sm:col-span-2">
        <dt className="text-xs text-slate-500">Type of company</dt>
        <dd className="mt-1.5 flex flex-wrap gap-1.5">
          {profile.companyTypes?.length
            ? profile.companyTypes.map((type) => (
                <span key={type} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {type === 'OTHER' && profile.companyTypeOther
                    ? `Other: ${profile.companyTypeOther}`
                    : labelFor(COMPANY_TYPES, type)}
                </span>
              ))
            : NOT_PROVIDED}
        </dd>
      </div>
      <Row label="Products / services offered" className="sm:col-span-2">
        {profile.productsServices}
      </Row>
    </dl>
  );
}

/** Every contact role with name and email; roles left empty show "Not provided". */
export function ContactList({ contacts, className }) {
  return (
    <dl className={cn('divide-y divide-slate-100 text-sm', className)}>
      {CONTACT_ROLES.map((role) => {
        const contact = contacts?.find((c) => c.role === role.value);
        return (
          <div key={role.value} className="py-3 first:pt-0 last:pb-0">
            <dt className="text-xs text-slate-500">{role.label}</dt>
            <dd className="mt-0.5 min-w-0">
              {contact ? (
                <>
                  <span className="block font-medium text-slate-900">{contact.name}</span>
                  <a href={`mailto:${contact.email}`} className="link break-all text-sm font-medium">
                    {contact.email}
                  </a>
                </>
              ) : (
                NOT_PROVIDED
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
