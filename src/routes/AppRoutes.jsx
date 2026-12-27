import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import PublicOnlyRoute from './PublicOnlyRoute';
import LoginPage from '../pages/LoginPage';
import SignupPage from '../pages/SignupPage';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';
import VerifyEmailPage from '../pages/VerifyEmailPage';
import VerificationPendingPage from '../pages/VerificationPendingPage';
import SiteProfilePage from '../pages/SiteProfilePage';
import DashboardPage from '../pages/DashboardPage';
import AdminVerificationsPage from '../pages/AdminVerificationsPage';
import LocationPage from '../pages/bookmarks/LocationPage';
import CompanyInformationPage from '../pages/bookmarks/CompanyInformationPage';
import NotificationPage from '../pages/bookmarks/NotificationPage';
import SupportPage from '../pages/bookmarks/SupportPage';
import CompanyRequestsPage from '../pages/bookmarks/CompanyRequestsPage';
import AllCompanyRequestsPage from '../pages/requests/AllCompanyRequestsPage';
import CollectionRequirementsPage from '../pages/requests/CollectionRequirementsPage';
import FollowedRequestsPage from '../pages/requests/FollowedRequestsPage';
import OrderConfirmationPage from '../pages/requests/OrderConfirmationPage';
import BankingPage from '../pages/billing/BankingPage';
import ManageUsersPage from '../pages/billing/ManageUsersPage';
import LegalEntitiesPage from '../pages/billing/LegalEntitiesPage';
import ProposalPage from '../pages/ProposalPage';
import MyRequestsPage from '../pages/requests/MyRequestsPage';
import CreateRequestProposalPage from '../pages/requests/CreateRequestProposalPage';
import AcceptInvitationPage from '../pages/AcceptInvitationPage';
import { ROLES } from '../utils/constants';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      {/* Reachable whether or not the user is signed in (links arrive by email). */}
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/verification-pending" element={<VerificationPendingPage />} />
        <Route path="/site-profile" element={<SiteProfilePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/requests" element={<MyRequestsPage />} />
        <Route path="/requests/:requestId/proposal" element={<CreateRequestProposalPage />} />
        <Route path="/proposal" element={<ProposalPage />} />
        <Route path="/proposal/:id" element={<ProposalPage />} />
        <Route path="/dashboard/bookmarks/location" element={<LocationPage />} />
        <Route path="/dashboard/bookmarks/company-information" element={<CompanyInformationPage />} />
        <Route path="/dashboard/bookmarks/notification" element={<NotificationPage />} />
        <Route path="/dashboard/bookmarks/support" element={<SupportPage />} />
        <Route path="/dashboard/bookmarks/requests" element={<CompanyRequestsPage />} />
        <Route path="/dashboard/request/all" element={<AllCompanyRequestsPage />} />
        <Route path="/dashboard/request/collection-requirements" element={<CollectionRequirementsPage />} />
        <Route path="/dashboard/request/followed" element={<FollowedRequestsPage />} />
        <Route path="/dashboard/request/order-confirmation" element={<OrderConfirmationPage />} />
        <Route path="/dashboard/billing/banking" element={<BankingPage />} />
        <Route path="/dashboard/billing/manage-users" element={<ManageUsersPage />} />
        <Route path="/dashboard/billing/legal-entities" element={<LegalEntitiesPage />} />
      </Route>

      <Route element={<ProtectedRoute roles={[ROLES.PLATFORM_ADMIN]} />}>
        <Route path="/admin/verifications" element={<AdminVerificationsPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
