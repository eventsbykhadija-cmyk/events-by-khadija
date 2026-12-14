import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { usePermissions } from './lib/permissions';
import { MotionProvider, BrandLoader } from './components/motion/Motion';

// Layout Components
import Navbar from './components/Navbar';
import AdminLayout from './components/AdminLayout';

// Public Pages
const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const Services = lazy(() => import('./pages/Services'));
const ServiceDetail = lazy(() => import('./pages/ServiceDetail'));
const Packages = lazy(() => import('./pages/Packages'));
const Portfolio = lazy(() => import('./pages/Portfolio'));
const Gallery = lazy(() => import('./pages/Gallery'));
const Team = lazy(() => import('./pages/Team'));
const Testimonials = lazy(() => import('./pages/Testimonials'));
const Contact = lazy(() => import('./pages/Contact'));
const RequestQuote = lazy(() => import('./pages/RequestQuote'));
const BookingConfirmation = lazy(() => import('./pages/BookingConfirmation'));
const CmsPage = lazy(() => import('./pages/CmsPage'));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));

// Admin Pages
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const Inquiries = lazy(() => import('./pages/admin/Inquiries'));
const Quotations = lazy(() => import('./pages/admin/Quotations'));
const Events = lazy(() => import('./pages/admin/Events'));
const Expenses = lazy(() => import('./pages/admin/Expenses'));
const Payments = lazy(() => import('./pages/admin/Payments'));
const Clients = lazy(() => import('./pages/admin/Clients'));
const CalendarTasks = lazy(() => import('./pages/admin/CalendarTasks'));
const Reports = lazy(() => import('./pages/admin/Reports'));
const Notifications = lazy(() => import('./pages/admin/Notifications'));
const Roles = lazy(() => import('./pages/admin/Roles'));
const Inventory = lazy(() => import('./pages/admin/Inventory'));
const Vendors = lazy(() => import('./pages/admin/Vendors'));
const Staff = lazy(() => import('./pages/admin/Staff'));
const ServicesAdmin = lazy(() => import('./pages/admin/ServicesAdmin'));
const WebsiteCMS = lazy(() => import('./pages/admin/WebsiteCMS'));
const Settings = lazy(() => import('./pages/admin/Settings'));
const SecuritySettings = lazy(() => import('./pages/admin/SecuritySettings'));

function RequireAuth({ children }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();
  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

function RequireModule({ module, label, children }) {
  const { can, role } = usePermissions();
  if (can(module)) return children;
  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="card max-w-xl mx-auto mt-10 p-8 text-center">
        <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-rosegold-50 border border-rosegold-200 flex items-center justify-center text-rosegold-500">
          <ShieldAlert size={28} />
        </div>
        <h1 className="font-playfair text-2xl font-semibold text-ink mb-2">Access restricted</h1>
        <p className="text-stone-500 leading-relaxed mb-6">
          Your role (<span className="capitalize font-medium text-ink">{role.replace(/_/g, ' ')}</span>) does not include
          {' '}<span className="font-medium text-ink">{label}</span>. If you need this module, ask a Super Admin to enable it under Roles & Permissions.
        </p>
        <Link to="/dashboard" className="btn-primary">Back to Dashboard</Link>
      </div>
    </div>
  );
}

const guard = (module, label, element) => (
  <RequireModule module={module} label={label}>{element}</RequireModule>
);

function BrandLoaderGate() {
  const { pathname } = useLocation();
  const isAdminArea = /^\/(dashboard|calendar|events|inquiries|quotations|expenses|payments|clients|customers|vendors|staff|inventory|reports|notifications|roles|services-admin|website-cms|settings|login|register)(\/|$)/.test(pathname);
  if (isAdminArea) return null;
  return <BrandLoader />;
}

function App() {
  return (
    <AuthProvider>
      <MotionProvider>
      <BrandLoaderGate />
      <div className="min-h-screen bg-ivory">
        <Suspense fallback={<div className='min-h-screen flex items-center justify-center'>Loading...</div>}><Routes>
          {/* Public routes with Navbar */}
          <Route element={<Navbar />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/services" element={<Services />} />
            <Route path="/services/:slug" element={<ServiceDetail />} />
            <Route path="/packages" element={<Packages />} />
            <Route path="/portfolio" element={<Portfolio />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/team" element={<Team />} />
            <Route path="/testimonials" element={<Testimonials />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/request-quote" element={<RequestQuote />} />
            <Route path="/booking-confirmation" element={<BookingConfirmation />} />
            <Route path="/page/:slug" element={<CmsPage />} />
          </Route>

          {/* Auth routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Admin routes with Sidebar + topbar shell */}
          <Route element={<RequireAuth><AdminLayout /></RequireAuth>}>
            <Route path="/dashboard" element={guard('dashboard', 'Dashboard', <Dashboard />)} />
            <Route path="/calendar" element={guard('calendar', 'Calendar & Tasks', <CalendarTasks />)} />
            <Route path="/events" element={guard('events', 'Events', <Events />)} />
            <Route path="/inquiries" element={guard('inquiries', 'Inquiries', <Inquiries />)} />
            <Route path="/quotations" element={guard('quotations', 'Quotations', <Quotations />)} />
            <Route path="/expenses" element={guard('expenses', 'Expenses', <Expenses />)} />
            <Route path="/payments" element={guard('payments', 'Payments', <Payments />)} />
            <Route path="/clients" element={guard('clients', 'Clients', <Clients />)} />
            <Route path="/customers" element={guard('clients', 'Clients', <Clients />)} />
            <Route path="/vendors" element={guard('vendors', 'Vendors', <Vendors />)} />
            <Route path="/staff" element={guard('staff', 'Staff', <Staff />)} />
            <Route path="/inventory" element={guard('inventory', 'Inventory', <Inventory />)} />
            <Route path="/reports" element={guard('reports', 'Reports', <Reports />)} />
            <Route path="/notifications" element={guard('notifications', 'Notifications', <Notifications />)} />
            <Route path="/roles" element={guard('roles', 'Roles & Permissions', <Roles />)} />
            <Route path="/services-admin" element={guard('services', 'Services', <ServicesAdmin />)} />
            <Route path="/website-cms" element={guard('website_cms', 'Website CMS', <WebsiteCMS />)} />
            <Route path="/settings" element={guard('settings', 'Settings', <Settings />)} />
            <Route path="/security" element={guard('settings', 'Security', <SecuritySettings />)} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes></Suspense>
      </div>
      </MotionProvider>
    </AuthProvider>
  );
}

export default App;
