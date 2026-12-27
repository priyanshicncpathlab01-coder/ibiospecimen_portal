import { Star } from 'lucide-react';
import { BookmarkPage, EmptyState } from '../../components/BookmarkPage';

// No request or follow API exists yet. Once it does, list followed requests here with their details, status,
// and a link to each request's detail page.
export default function FollowedRequestsPage() {
  return (
    <BookmarkPage section="Request" title="Followed Requests" description="Requests your company follows.">
      <EmptyState icon={Star} title="No followed requests">
        Requests your company follows will appear here with their details and current status, and you’ll be able to open
        each one.
      </EmptyState>
    </BookmarkPage>
  );
}
