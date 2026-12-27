import { PackageCheck } from 'lucide-react';
import { BookmarkPage, EmptyState } from '../../components/BookmarkPage';

// No order or confirmation workflow exists in the backend yet. Once it does, show orders awaiting confirmation and
// confirmed orders (order ID, specimen details, quantity, supplier, confirmation date, status), and add confirm actions
// only if the backend supports them.
export default function OrderConfirmationPage() {
  return (
    <BookmarkPage
      section="Request"
      title="Order Confirmation"
      description="Orders awaiting confirmation and orders you have already confirmed."
    >
      <EmptyState icon={PackageCheck} title="No orders to confirm">
        Orders awaiting confirmation and previously confirmed orders will appear here with their order ID, specimen details,
        quantity, supplier, confirmation date and status.
      </EmptyState>
    </BookmarkPage>
  );
}
