import { LifeBuoy, Mail } from 'lucide-react';
import { BookmarkPage, EmptyState, SectionHeader } from '../../components/BookmarkPage';
import Button from '../../components/Button';
import { SUPPORT_EMAIL } from '../../config';

export default function SupportPage() {
  return (
    <BookmarkPage title="Support" description="Get help from the support team.">
      {SUPPORT_EMAIL ? (
        <section className="card p-6" aria-labelledby="support-heading">
          <SectionHeader id="support-heading" icon={LifeBuoy} title="Contact the support team" />
          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            Questions about your account, verification or requests? Email the support team and include your organization
            name so we can help you faster.
          </p>
          <div className="mt-5">
            <Button as="a" href={`mailto:${SUPPORT_EMAIL}`} size="sm" variant="secondary" icon={Mail}>
              {SUPPORT_EMAIL}
            </Button>
          </div>
        </section>
      ) : (
        <EmptyState icon={LifeBuoy} title="Support contact not configured yet">
          A support contact has not been set up for this portal yet. Please reach out to your platform administrator.
        </EmptyState>
      )}
    </BookmarkPage>
  );
}
