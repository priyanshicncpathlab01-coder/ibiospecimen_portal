import { Building, MapPin } from 'lucide-react';
import { BookmarkPage, ProfileStatus, SectionHeader } from '../../components/BookmarkPage';
import { useCompanyProfile } from '../../hooks/useCompanyProfile';

const NOT_PROVIDED = <span className="font-normal text-slate-400">Not provided</span>;

export default function LocationPage() {
  const company = useCompanyProfile();
  const { profile } = company;

  return (
    <BookmarkPage title="Location" description="Your company's registered location and addresses.">
      <ProfileStatus company={company} icon={MapPin} />

      {profile && !company.loading && !company.error && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card p-6" aria-labelledby="address-heading">
            <SectionHeader id="address-heading" icon={MapPin} title="Registered address" />
            <dl className="mt-5 space-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Full address</dt>
                <dd className="mt-0.5 whitespace-pre-line break-words font-medium text-slate-900">
                  {profile.address || NOT_PROVIDED}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Place of registration</dt>
                <dd className="mt-0.5 break-words font-medium text-slate-900">{profile.placeOfRegistration || NOT_PROVIDED}</dd>
              </div>
            </dl>
          </section>

          <section className="card p-6" aria-labelledby="other-locations-heading">
            <SectionHeader id="other-locations-heading" icon={Building} title="Other business locations" />
            <p className="mt-5 whitespace-pre-line break-words text-sm font-medium text-slate-900">
              {profile.otherLocations || NOT_PROVIDED}
            </p>
          </section>
        </div>
      )}
    </BookmarkPage>
  );
}
