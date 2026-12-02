import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PageSplashLoader } from './components/BrandLoader';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { MyTicketsPage } from './pages/MyTicketsPage';
import { OrganizerDashboard } from './pages/OrganizerDashboard';
import { GateScannerPage } from './pages/GateScannerPage';
import { SharedPassPage } from './pages/SharedPassPage';

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return <PageSplashLoader label="Restoring your encrypted CampusPass session..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role === 'ORGANIZER') {
    return <Navigate to="/organizer" replace />;
  }

  return <StudentDashboard />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <div className="min-h-screen bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
              <Navbar />
              <main>
                <Routes>
                  <Route path="/" element={<HomeRedirect />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/pass" element={<SharedPassPage />} />

                  <Route
                    path="/tickets"
                    element={
                      <ProtectedRoute allowedRoles={['STUDENT']}>
                        <MyTicketsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/organizer"
                    element={
                      <ProtectedRoute allowedRoles={['ORGANIZER']}>
                        <OrganizerDashboard />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/scanner"
                    element={
                      <ProtectedRoute allowedRoles={['ORGANIZER']}>
                        <GateScannerPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </main>
            </div>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
