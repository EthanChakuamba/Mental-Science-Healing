import { Routes, Route, Navigate } from 'react-router-dom';
import { getToken } from './api.js';
import Layout from './components/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import VouchersPage from './pages/VouchersPage.jsx';
import HerbsPage from './pages/HerbsPage.jsx';
import ContentPage from './pages/ContentPage.jsx';
import SubscriptionsPage from './pages/SubscriptionsPage.jsx';
import InboxPage from './pages/InboxPage.jsx';

function RequireAuth({ children }) {
  if (!getToken()) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="vouchers" element={<VouchersPage />} />
        <Route path="herbs" element={<HerbsPage />} />
        <Route path="content" element={<ContentPage />} />
        <Route path="subscriptions" element={<SubscriptionsPage />} />
        <Route path="inbox" element={<InboxPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
