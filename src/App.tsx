import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '@/store';
import type { UserRole } from '@/lib/api';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import Projects from '@/pages/Projects';
import Boreholes from '@/pages/Boreholes';
import StrataPage from '@/pages/StrataPage';
import Laboratory from '@/pages/Laboratory';
import AuditCenter from '@/pages/AuditCenter';
import BoreholeChart from '@/pages/BoreholeChart';
import AbnormalData from '@/pages/AbnormalData';

function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: UserRole[];
}) {
  const user = useAppStore((s) => s.user);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const loading = useAppStore((s) => s.loading);
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
          <div className="text-slate-500 text-sm">加载中...</div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && roles.length > 0 && !roles.includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-8">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-slate-200 p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m0 0v2m0-2h2m-2 0H10m11-7a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-slate-800 mb-2">权限不足</h2>
          <p className="text-sm text-slate-500 mb-6">
            当前账号角色「{user.real_name}」无权限访问此页面，请联系管理员。
          </p>
          <button
            onClick={() => window.history.back()}
            className="w-full py-2.5 bg-slate-800 text-white rounded-xl text-sm font-medium hover:bg-slate-700 transition"
          >
            返回上一页
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function AppRoutes() {
  const checkAuth = useAppStore((s) => s.checkAuth);
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (isAuthenticated && location.pathname === '/login') {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, location.pathname, navigate]);

  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/boreholes" element={<Boreholes />} />

        <Route
          path="/strata"
          element={
            <ProtectedRoute roles={['technician', 'auditor']}>
              <StrataPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/strata/:boreholeId"
          element={
            <ProtectedRoute roles={['technician', 'auditor']}>
              <StrataPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/laboratory"
          element={
            <ProtectedRoute roles={['lab_technician', 'auditor']}>
              <Laboratory />
            </ProtectedRoute>
          }
        />
        <Route
          path="/laboratory/:boreholeId"
          element={
            <ProtectedRoute roles={['lab_technician', 'auditor']}>
              <Laboratory />
            </ProtectedRoute>
          }
        />

        <Route
          path="/audit"
          element={
            <ProtectedRoute roles={['auditor']}>
              <AuditCenter />
            </ProtectedRoute>
          }
        />

        <Route path="/reports" element={<BoreholeChart />} />
        <Route path="/reports/:boreholeId" element={<BoreholeChart />} />

        <Route path="/abnormal" element={<AbnormalData />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AppRoutes />
    </Router>
  );
}
