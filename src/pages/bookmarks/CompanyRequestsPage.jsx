import { BookmarkPage } from '../../components/BookmarkPage';
import CompanyRequestsDashboard from '../../components/requests/CompanyRequestsDashboard';

// Same dashboard as /dashboard/request/all, shown under the Bookmarks section of the sidebar.
export default function CompanyRequestsPage() {
  return (
    <BookmarkPage title="All Company Requests" description="Every request submitted by your company and its status.">
      <CompanyRequestsDashboard />
    </BookmarkPage>
  );
}
