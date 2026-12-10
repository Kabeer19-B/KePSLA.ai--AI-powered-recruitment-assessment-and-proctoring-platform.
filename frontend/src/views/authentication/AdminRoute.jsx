import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';

const AdminRoute = () => {
  const { userInfo } = useSelector((state) => state.auth);
  const isAdmin = userInfo?.role === 'admin' || userInfo?.role === 'recruiter';

  return isAdmin ? <Outlet /> : <Navigate to="/dashboard" replace />;
};
export default AdminRoute;
