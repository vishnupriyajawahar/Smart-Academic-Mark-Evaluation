import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { AcademicProvider } from '@/context/AcademicContext';
import { ToastProvider } from '@/components/ui/toast';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { MarksEntryPage } from '@/pages/MarksEntryPage';
import { StudentsPage } from '@/pages/StudentsPage';
import { SubjectsPage } from '@/pages/SubjectsPage';
import { AcademicPage } from '@/pages/AcademicPage';
import { StaffPage } from '@/pages/StaffPage';
import { MarksheetPage } from '@/pages/MarksheetPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { AuditLogsPage } from '@/pages/AuditLogsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { CorrectionRequestsPage } from '@/pages/CorrectionRequestsPage';
import { StudentDashboardPage } from '@/pages/student/StudentDashboardPage';
import { StudentMarksPage } from '@/pages/student/StudentMarksPage';
import { StudentMarksheetPage } from '@/pages/student/StudentMarksheetPage';
import { StudentCorrectionRequestsPage } from '@/pages/student/StudentCorrectionRequestsPage';

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-lavender-200 border-t-lavender-700" />
        <p className="text-xs font-semibold text-lavender-800">Loading CampusMarks...</p>
      </div>
    </div>
  );
}

function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Strictly isolate Student accounts to the Student Portal
  if (user?.role === 'student') {
    return <Navigate to="/student" replace />;
  }

  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function StudentRoute({ children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Keep Admin/Staff inside the Faculty/Admin portal
  if (user?.role !== 'student') {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AcademicProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/marks-entry"
                element={
                  <ProtectedRoute>
                    <MarksEntryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/correction-requests"
                element={
                  <ProtectedRoute>
                    <CorrectionRequestsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/students"
                element={
                  <ProtectedRoute>
                    <StudentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/subjects"
                element={
                  <ProtectedRoute>
                    <SubjectsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/academic"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <AcademicPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <StaffPage />
                  </ProtectedRoute>
                }
              />
              {/* Separate Role-Based Student Portal */}
              <Route
                path="/student"
                element={
                  <StudentRoute>
                    <StudentDashboardPage />
                  </StudentRoute>
                }
              />
              <Route
                path="/student/marks"
                element={
                  <StudentRoute>
                    <StudentMarksPage />
                  </StudentRoute>
                }
              />
              <Route
                path="/student/marksheet"
                element={
                  <StudentRoute>
                    <StudentMarksheetPage />
                  </StudentRoute>
                }
              />
              <Route
                path="/student/requests"
                element={
                  <StudentRoute>
                    <StudentCorrectionRequestsPage />
                  </StudentRoute>
                }
              />
              <Route
                path="/student/password"
                element={<Navigate to="/student" replace />}
              />
              <Route
                path="/marksheet"
                element={
                  <ProtectedRoute>
                    <MarksheetPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/marksheet/:registerNumber"
                element={
                  <ProtectedRoute>
                    <MarksheetPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/audit-logs"
                element={
                  <ProtectedRoute>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AcademicProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

