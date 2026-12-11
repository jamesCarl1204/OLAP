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
import MarriageBookingPage from './pages/Request/MarriageBookingPage.jsx';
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
import MarriageBookingsPage from './pages/Staff/MarriageBookingsPage.jsx';
import PriestDashboardPage from './pages/Priest/DashboardPage.jsx';
import ApprovalsPage from './pages/Priest/ApprovalsPage.jsx';
import PriestRequestsPage from './pages/Priest/RequestsPage.jsx';
import ProfilePage from './pages/Priest/ProfilePage.jsx';
import ProtectedRoute from './pages/Login/ProtectedRoute.jsx';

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
          <Route path="/register/marriage" element={<MarriageBookingPage />} />
        </Route>

        {/* Parish staff (and admin) */}
        <Route element={<ProtectedRoute roles={['admin', 'staff']} />}>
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
            <Route path="marriages" element={<MarriageBookingsPage />} />
          </Route>
        </Route>

        {/* Parish Priest (admin can view too) */}
        <Route element={<ProtectedRoute roles={['priest', 'admin']} />}>
          <Route path="/priest" element={<PriestLayout />}>
            <Route index element={<PriestDashboardPage />} />
            <Route path="approvals" element={<ApprovalsPage />} />
            <Route path="requests" element={<PriestRequestsPage />} />
            <Route path="reports" element={<ReportsPage endpoint="/api/priest/reports" />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}