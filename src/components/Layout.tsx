import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation, NavLink } from 'react-router-dom';
import {
  LayoutDashboard, FolderKanban, Drill, Layers, FlaskConical,
  FileBarChart, AlertTriangle, LogOut, Menu, X, User, Shield, ChevronRight,
} from 'lucide-react';
import { useAppStore } from '@/store';
import { roleLabels, type UserRole } from '@/lib/api';

interface NavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const allNavItems: NavItem[] = [
  { path: '/dashboard', label: '工作台', icon: LayoutDashboard, roles: ['technician', 'lab_technician', 'auditor'] },
  { path: '/projects', label: '项目管理', icon: FolderKanban, roles: ['technician', 'lab_technician', 'auditor'] },
  { path: '/boreholes', label: '钻孔管理', icon: Drill, roles: ['technician', 'lab_technician', 'auditor'] },
  { path: '/strata', label: '地层编录', icon: Layers, roles: ['technician', 'auditor'] },
  { path: '/laboratory', label: '土工试验', icon: FlaskConical, roles: ['lab_technician', 'auditor'] },
  { path: '/audit', label: '审核中心', icon: Shield, roles: ['auditor'] },
  { path: '/reports', label: '综合柱状图', icon: FileBarChart, roles: ['technician', 'lab_technician', 'auditor'] },
  { path: '/abnormal', label: '异常数据', icon: AlertTriangle, roles: ['technician', 'lab_technician', 'auditor'] },
];

export default function Layout() {
  const user = useAppStore((s) => s.user);
  const logout = useAppStore((s) => s.logout);
  const notification = useAppStore((s) => s.notification);
  const clearNotification = useAppStore((s) => s.clearNotification);
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(clearNotification, 3000);
      return () => clearTimeout(timer);
    }
  }, [notification, clearNotification]);

  const navItems = allNavItems.filter((item) => user && item.roles.includes(user.role));

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside
        className={`${
          sidebarOpen ? 'w-64' : 'w-0 -ml-0 w-[72px]'
        } transition-all duration-300 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 h-screen sticky top-0`}
      >
        <div className="h-16 flex items-center px-4 border-b border-slate-200 flex-shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-500/20">
            <Drill className="w-5 h-5 text-white" />
          </div>
          {sidebarOpen && (
            <div className="ml-3 overflow-hidden">
              <div className="font-bold text-slate-800 text-sm whitespace-nowrap">勘察编录系统</div>
              <div className="text-[10px] text-slate-500 whitespace-nowrap">GILS v1.0</div>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center px-3 py-2.5 rounded-xl transition group ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-500/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <item.icon className={`w-5 h-5 flex-shrink-0 ${sidebarOpen ? '' : 'mx-auto'}`} />
              {sidebarOpen && (
                <>
                  <span className="ml-3 text-sm font-medium flex-1">{item.label}</span>
                  <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition" />
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 flex-shrink-0">
          {sidebarOpen ? (
            <div className="bg-slate-50 rounded-xl p-3">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white text-xs font-bold">
                  {user?.real_name?.[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-800 truncate">{user?.real_name}</div>
                  <div className="text-[11px] text-slate-500 truncate">{user && roleLabels[user.role]}</div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-lg transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                退出登录
              </button>
            </div>
          ) : (
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center py-2 text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-xl transition"
            >
              <LogOut className="w-5 h-5" />
            </button>
          )}
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center px-6 sticky top-0 z-20 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-slate-100 rounded-lg transition mr-4"
          >
            {sidebarOpen ? <X className="w-5 h-5 text-slate-600" /> : <Menu className="w-5 h-5 text-slate-600" />}
          </button>

          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span>
              {navItems.find((n) => location.pathname.startsWith(n.path))?.label || '工作台'}
            </span>
          </div>

          <div className="flex-1" />

          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 rounded-xl transition"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white text-sm font-bold">
                {user?.real_name?.[0]}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-sm font-medium text-slate-800">{user?.real_name}</div>
                <div className="text-[11px] text-slate-500">{user && roleLabels[user.role]}</div>
              </div>
              <User className="w-4 h-4 text-slate-400 hidden sm:block" />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-30">
                <div className="px-4 py-3 border-b border-slate-100">
                  <div className="font-medium text-slate-800">{user?.real_name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{user?.username}</div>
                  <div className="text-xs text-blue-600 mt-0.5">{user && roleLabels[user.role]}</div>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  退出登录
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>

      {notification && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce">
          <div
            className={`px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 min-w-[280px] ${
              notification.type === 'success'
                ? 'bg-emerald-500 text-white'
                : notification.type === 'error'
                ? 'bg-red-500 text-white'
                : 'bg-blue-500 text-white'
            }`}
          >
            <div className="flex-1 text-sm font-medium">{notification.message}</div>
            <button onClick={clearNotification} className="opacity-80 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
