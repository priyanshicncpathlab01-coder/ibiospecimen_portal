import { Building2, Contact, Factory } from 'lucide-react';
import { BookmarkPage, ProfileStatus, SectionHeader } from '../../components/BookmarkPage';
import { CompanyDetailsList, ContactList } from '../../components/CompanyProfileDetails';
import { useAuth } from '../../hooks/useAuth';
import { useCompanyProfile } from '../../hooks/useCompanyProfile';
import { ACCOUNT_PURPOSES, ORGANIZATION_TYPES, labelFor } from '../../utils/constants';

const NOT_PROVIDED = <span className="font-normal text-slate-400">Not provided</span>;

export default function CompanyInformationPage() {
  const { user } = useAuth();
  const company = useCompanyProfile();
  const showProfile = company.profile && !company.loading && !company.error;

  return (
    <BookmarkPage title="Company Information" description="Your organization, company profile and registration details.">
      <section className="card p-6" aria-labelledby="organization-heading">
        <SectionHeader id="organization-heading" icon={Building2} title="Organization" />
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Organization name</dt>
            <dd className="mt-0.5 break-words font-medium text-slate-900">{user?.organization?.name || NOT_PROVIDED}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Organization type</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {user?.organization?.type ? labelFor(ORGANIZATION_TYPES, user.organization.type) : NOT_PROVIDED}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Account email</dt>
            <dd className="mt-0.5 break-all font-medium text-slate-900">{user?.email || NOT_PROVIDED}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Intended use</dt>
            <dd className="mt-1.5 flex flex-wrap gap-1.5">
              {user?.purposes?.length
                ? user.purposes.map((p) => (
                    <span key={p} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                      {labelFor(ACCOUNT_PURPOSES, p)}
                    </span>
                  ))
                : NOT_PROVIDED}
            </dd>
          </div>
        </dl>
      </section>

      <ProfileStatus company={company} icon={Factory} />

      {showProfile && (
        <div className="grid gap-6 lg:grid-cols-5">
          <section className="card p-6 lg:col-span-3" aria-labelledby="registration-heading">
            <SectionHeader id="registration-heading" icon={Factory} title="Company profile & registration" />
            <CompanyDetailsList profile={company.profile} className="mt-5" />
          </section>
          <section className="card p-6 lg:col-span-2" aria-labelledby="contacts-heading">
            <SectionHeader id="contacts-heading" icon={Contact} title="Contact information" />
            <ContactList contacts={company.profile.contacts} className="mt-5" />
          </section>
        </div>
      )}
    </BookmarkPage>
  );
}
