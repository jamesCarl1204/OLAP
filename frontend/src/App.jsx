import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout/PublicLayout.jsx';
import StaffLayout from './layouts/StaffLayout/StaffLayout.jsx';
import PriestLayout from './layouts/PriestLayouts/PriestLayout.jsx';
import LandingPage from './pages/Landing/LandingPage.jsx';
import LoginPage from './pages/Login/LoginPage.jsx';
import RequestPage from './pages/Request/RequestPage.jsx';
import BaptismalRequestPage from './pages/Request/BaptismalRequestPage.jsx';
import ConfirmationRequestPage from './pages/Request/ConfirmationRequestPage.jsx';
import NoRecordRequestPage from './pages/Request/NoRecordRequestPage.jsx';
import BaptismRegistrationPage from './pages/Request/BaptismRegistrationPage.jsx';
import MassIntentionPage from './pages/Request/MassIntentionPage.jsx';
import MarriageInquiryPage from './pages/Request/MarriageInquiryPage.jsx';
import DashboardPage from './pages/Staff/DashboardPage.jsx';
import RequestsPage from './pages/Staff/RequestsPage.jsx';
import RequestDetailPage from './pages/Staff/RequestDetailPage.jsx';
import PaymentsPage from './pages/Staff/PaymentsPage.jsx';
import CertificatesPage from './pages/Staff/CertificatesPage.jsx';
import RecordsPage from './pages/Staff/RecordsPage.jsx';
import ReportsPage from './pages/Staff/ReportsPage.jsx';
import EmailsPage from './pages/Staff/EmailsPage.jsx';
import BaptismsPage from './pages/Staff/BaptismsPage.jsx';
import MassIntentionsPage from './pages/Staff/MassIntentionsPage.jsx';
import PriestDashboardPage from './pages/Priest/DashboardPage.jsx';
import ApprovalsPage from './pages/Priest/ApprovalsPage.jsx';
import PriestRequestsPage from './pages/Priest/RequestPage.jsx';
import ProfilePage from './pages/Priest/ProfilePage.jsx';
import ProtectedRoute from './pages/Login/ProtectedRoute.jsx';
import AdminLayout from './layouts/AdminLayout/AdminLayout.jsx';
import AdminDashboardPage from './pages/Admin/DashboardPage.jsx';
import AdminUsersPage from './pages/Admin/UsersPage.jsx';
import AdminRolesPage from './pages/Admin/RolesPage.jsx';
import AdminSettingsPage from './pages/Admin/SettingsPage.jsx';
import AdminLogsPage from './pages/Admin/LogsPage.jsx';
import PriestReportsPage from './pages/Priest/ReportsPage.jsx';
import AnnouncementsPage from "./pages/Staff/components/AnnouncementsPage.jsx";
import AnnouncementsPublicPage from './pages/Landing/components/Announcements/Announcements.jsx';
import FuneralRequestPage from './pages/Request/FuneralRequestPage.jsx';
import FuneralProofPage from './pages/Request/FuneralProofPage.jsx';
import FuneralsPage from './pages/Staff/FuneralsPage.jsx';
import AdminReportsPage from './pages/Admin/Reports.jsx';
import AdminEmailsPage from './pages/Admin/EmailsPage.jsx';
import VerifyPage from './pages/Verify/VerifyPage.jsx';
import { Link } from 'react-router-dom';


function NotFound() {
  return (
    <section style={{ padding: '6rem 1rem', textAlign: 'center' }}>
      <h1>Page not found</h1>
      <p style={{ margin: '1rem 0' }}>The page you are looking for does not exist.</p>
      <Link to="/" className="eyebrow">Back to home</Link>
    </section>
  );
}

function ScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToHash />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/request" element={<RequestPage />} />
          <Route path="/request/baptismal" element={<BaptismalRequestPage />} />
          <Route path="/request/confirmation" element={<ConfirmationRequestPage />} />
          <Route path="/request/no-record/:kind" element={<NoRecordRequestPage />} />
          <Route path="/register/baptism" element={<BaptismRegistrationPage />} />
          <Route path="/register/mass-intention" element={<MassIntentionPage />} />
          <Route path="/marriage-inquiry" element={<MarriageInquiryPage />} />
           <Route path="/announcements" element={<AnnouncementsPublicPage />} />
                    <Route path="/register/burial" element={<FuneralRequestPage key="burial" service="burial" />} />
          <Route path="/register/mortuary" element={<FuneralRequestPage key="mortuary" service="mortuary" />} />
          <Route path="/funeral/payment" element={<FuneralProofPage />} />
          <Route path="/verify/:token" element={<VerifyPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Parish staff (and admin) */}
        <Route element={<ProtectedRoute roles={[ 'staff']} />}>
          <Route path="/staff" element={<StaffLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="requests/:id" element={<RequestDetailPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="certificates" element={<CertificatesPage />} />
            <Route path="records" element={<RecordsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="emails" element={<EmailsPage />} />
            <Route path="baptisms" element={<BaptismsPage />} />
            <Route path="masses" element={<MassIntentionsPage />} />
         <Route path="announcements" element={<AnnouncementsPage />} />
                       <Route path="funerals" element={<FuneralsPage />} />
          </Route>
        </Route>

        {/* Parish Priest (admin can view too) */}
        <Route element={<ProtectedRoute roles={['priest']} />}>
          <Route path="/priest" element={<PriestLayout />}>
            <Route index element={<PriestDashboardPage />} />
            <Route path="approvals" element={<ApprovalsPage />} />
            <Route path="requests" element={<PriestRequestsPage />} />
            <Route path="reports" element={<PriestReportsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>
         {/* Admin only */}

 <Route element={<ProtectedRoute roles={['admin']} />}>
   <Route path="/admin" element={<AdminLayout />}>
    <Route index element={<AdminDashboardPage />} />
    <Route path="users" element={<AdminUsersPage />} />
    <Route path="roles" element={<AdminRolesPage />} />
    <Route path="settings" element={<AdminSettingsPage />} />
    <Route path="logs" element={<AdminLogsPage />} />
    <Route path="reports" element={<AdminReportsPage />} />
    <Route path="emails" element={<AdminEmailsPage />} />
  <Route path="announcements" element={<AnnouncementsPage />} />
  </Route>
</Route>
      </Routes>
     

    </>
  );
}