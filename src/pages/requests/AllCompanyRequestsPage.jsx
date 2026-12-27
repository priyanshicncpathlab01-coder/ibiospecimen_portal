import { BookmarkPage } from '../../components/BookmarkPage';
import CompanyRequestsDashboard from '../../components/requests/CompanyRequestsDashboard';

export default function AllCompanyRequestsPage() {
  return (
    <BookmarkPage section="Request" title="All Company Requests" description="Every request submitted by your company and its status.">
      <CompanyRequestsDashboard />
    </BookmarkPage>
  );
}
