import { Bell } from 'lucide-react';
import { BookmarkPage, EmptyState } from '../../components/BookmarkPage';

// No notifications API exists yet. Load and list them here once the backend provides one.
export default function NotificationPage() {
  return (
    <BookmarkPage title="Notification" description="Notifications and important updates for your organization.">
      <EmptyState icon={Bell} title="No notifications yet">
        Important updates about your account, verification and requests will appear here.
      </EmptyState>
    </BookmarkPage>
  );
}
