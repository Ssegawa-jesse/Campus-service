import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import ChangePassword from './pages/ChangePassword';
import Overview from './pages/shared/Overview';
import Transactions from './pages/shared/Transactions';
import AccessCodes from './pages/shared/AccessCodes';
import Vouchers from './pages/shared/Vouchers';
import Sessions from './pages/shared/Sessions';
import CashSale from './pages/shared/CashSale';
import Vendors from './pages/admin/Vendors';
import Sites from './pages/admin/Sites';
import Packages from './pages/admin/Packages';
import Customers from './pages/admin/Customers';
import Settlements from './pages/admin/Settlements';
import Users from './pages/admin/Users';
import VendorSites from './pages/vendor/MySites';
import VendorAccount from './pages/vendor/Account';

function RequireRole({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />;
  return children;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading full">Loading…</div>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={`/${user.role}`} replace /> : <Login />} />
      <Route path="/admin" element={<RequireRole role="admin"><Layout /></RequireRole>}>
        <Route index element={<Overview role="admin" />} />
        <Route path="transactions" element={<Transactions role="admin" />} />
        <Route path="sell" element={<CashSale role="admin" />} />
        <Route path="access-codes" element={<AccessCodes role="admin" />} />
        <Route path="vouchers" element={<Vouchers role="admin" />} />
        <Route path="sessions" element={<Sessions role="admin" />} />
        <Route path="customers" element={<Customers />} />
        <Route path="vendors" element={<Vendors />} />
        <Route path="settlements" element={<Settlements />} />
        <Route path="sites" element={<Sites />} />
        <Route path="packages" element={<Packages />} />
        <Route path="users" element={<Users />} />
        <Route path="password" element={<ChangePassword />} />
      </Route>
      <Route path="/vendor" element={<RequireRole role="vendor"><Layout /></RequireRole>}>
        <Route index element={<Overview role="vendor" />} />
        <Route path="sell" element={<CashSale role="vendor" />} />
        <Route path="vouchers" element={<Vouchers role="vendor" />} />
        <Route path="transactions" element={<Transactions role="vendor" />} />
        <Route path="access-codes" element={<AccessCodes role="vendor" />} />
        <Route path="sessions" element={<Sessions role="vendor" />} />
        <Route path="sites" element={<VendorSites />} />
        <Route path="account" element={<VendorAccount />} />
        <Route path="password" element={<ChangePassword />} />
      </Route>
      <Route path="*" element={<Navigate to={user ? `/${user.role}` : '/login'} replace />} />
    </Routes>
  );
}
