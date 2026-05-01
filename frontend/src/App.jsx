import { Component } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="app-main flex flex-col items-center justify-center p-8 text-center min-h-screen">
          <h2 className="text-display-sm text-danger mb-4">Application Error</h2>
          <pre className="text-fg-secondary text-xs bg-surface-inset p-4 rounded-lg mb-8 max-w-xl overflow-auto">
            {this.state.error?.message}
          </pre>
          <button onClick={() => window.location.href = '/'} className="btn-primary">Reload App</button>
        </div>
      );
    }
    return this.props.children;
  }
}
import { useAuth } from './context/AuthContext';
import Login from './components/Login';
import AppLayout from './components/AppLayout';
import Dashboard from './components/Dashboard';
import DevTokensPage from './components/DevTokens';
import MarkAttendance from './components/MarkAttendance';
import StudentHistory from './components/StudentHistory';
import Materials from './components/Materials';
import CsvUpload from './components/CsvUpload';
import StudentAttendance from './components/StudentAttendance';
import StudentUpcoming from './components/StudentUpcoming';
import Settings from './components/Settings';
import ForcePasswordChange from './components/ForcePasswordChange';

function RoleGuard({ allowedRole }) {
  const { profile, loading } = useAuth();
  
  if (loading) return null;
  if (profile?.role !== allowedRole) return <Navigate to="/403" replace />;
  
  return <Outlet />;
}

function Forbidden() {
  const { profile } = useAuth();
  const home = profile?.role === 'mentor' ? '/' : '/me/attendance';
  return (
    <div className="app-main flex flex-col items-center justify-center text-center p-8 min-h-screen">
      <h1 className="text-display-lg text-danger mb-4">403</h1>
      <h2 className="text-display-sm text-fg-primary mb-6">Access Forbidden</h2>
      <p className="text-fg-secondary mb-8 max-w-md">You do not have the required permissions to view this page.</p>
      <a href={home} className="btn-primary">Return Home</a>
    </div>
  );
}

function App() {
  const { profile } = useAuth();
  
  return (
    <ErrorBoundary>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/403" element={<Forbidden />} />
          <Route path="/force-password-change" element={<ForcePasswordChange />} />
          
          <Route element={<AppLayout />}>
            {/* Default Route handles role-based redirection */}
            <Route path="/" element={
              profile?.role === 'mentor' ? <Dashboard /> : <Navigate to="/me/attendance" replace />
            } />

            {/* Dev Route inside layout */}
            <Route path="/dev-tokens" element={<DevTokensPage />} />

            {/* Shared Routes */}
            <Route path="/settings" element={<Settings />} />

            {/* Mentor Routes */}
            <Route element={<RoleGuard allowedRole="mentor" />}>
              <Route path="/attendance" element={<MarkAttendance />} />
              <Route path="/history" element={<StudentHistory />} />
              <Route path="/materials" element={<Materials />} />
              <Route path="/upload" element={<CsvUpload />} />
            </Route>

            {/* Student Routes */}
            <Route element={<RoleGuard allowedRole="student" />}>
              <Route path="/me/attendance" element={<StudentAttendance />} />
              <Route path="/me/upcoming" element={<StudentUpcoming />} />
              <Route path="/me/materials" element={<Materials />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
