import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import AddLoan from './components/AddLoan';
import Dashboard from './components/Dashboard';
import LoanDetail from './components/LoanDetail';
import PersonProfile from './components/PersonProfile';
import AuthPage from './components/AuthPage';
import apiClient, { AUTH_EVENT_UNAUTHORIZED, setAuthToken } from './lib/apiClient';
import { AUTH_API_BASE, LOAN_API_BASE } from './lib/apiConfig';
import './App.css';

const TOKEN_STORAGE_KEY = 'loan_tracker_auth_token';
const USER_STORAGE_KEY = 'loan_tracker_auth_user';

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function persistSession(token, user) {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

function clearSessionStorage() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

function AddLoanPage({ addLoan, existingPersonNames }) {
  const navigate = useNavigate();

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between mb-4">
        <h2 className="mb-0">Add New Loan</h2>
        <button className="btn btn-outline-secondary" onClick={() => navigate('/')}>
          Back to Home
        </button>
      </div>
      <AddLoan
        addLoan={addLoan}
        existingPersonNames={existingPersonNames}
        onAdded={() => navigate('/')}
      />
    </div>
  );
}

function AppRoutes({ loans, addLoan, clearAllLoans, fetchLoans, user, onLogout }) {
  const location = useLocation();
  const isAddLoanPage = location.pathname === '/add-loan';
  const isHomePage = location.pathname === '/';

  const existingPersonNames = useMemo(() => {
    const seenNames = new Set();
    const names = [];
    loans.forEach((loan) => {
      const rawName = (loan.personName || '').trim();
      const key = rawName.toLowerCase();
      if (!rawName || seenNames.has(key)) return;
      seenNames.add(key);
      names.push(rawName);
    });
    return names;
  }, [loans]);

  return (
    <div className="min-vh-100 app-shell">
      <div className="container py-4 py-md-5 app-container">
        <div className={`app-hero mb-4 mb-md-5 ${isHomePage ? 'mobile-dashboard-hero' : 'mobile-hide-hero'}`}>
          <div>
            <h1 className="display-6 fw-bold mb-2">Loan Tracker</h1>
            <p className="text-muted mb-0">
              Manage loans and monthly interest tracking
            </p>
          </div>

          <div className="app-hero-actions">
            <div className="app-user-chip">
              <strong>{user.fullName}</strong>
              <small>{user.mobileNumber || user.email || ''}</small>
            </div>
            <div className="mobile-user-inline">{user.fullName}</div>

            {!isAddLoanPage && (
              <>
                {isHomePage && (
                  <button
                    className="btn btn-outline-danger btn-lg clear-data-btn"
                    onClick={async () => {
                      const confirmed = window.confirm('This will permanently delete all loan data. Continue?');
                      if (!confirmed) return;
                      await clearAllLoans();
                    }}
                  >
                    Clear All Data
                  </button>
                )}

                <Link to="/add-loan" className="btn btn-primary btn-lg top-add-loan-btn">
                  Add New Loan
                </Link>
              </>
            )}

            <button className="btn btn-outline-dark btn-lg logout-btn" onClick={onLogout}>
              <LogOut size={16} className="me-2" />
              Logout
            </button>
          </div>
        </div>

        {isHomePage && (
          <Link to="/add-loan" className="fab-add-loan" aria-label="Add New Loan">
            +
          </Link>
        )}

        <Routes>
          <Route path="/" element={<Dashboard loans={loans} />} />
          <Route
            path="/add-loan"
            element={(
              <AddLoanPage
                addLoan={addLoan}
                existingPersonNames={existingPersonNames}
              />
            )}
          />
          <Route path="/profile/:personKey" element={<PersonProfile loans={loans} />} />
          <Route path="/loan/:id" element={<LoanDetail refreshLoans={fetchLoans} />} />
        </Routes>
      </div>
    </div>
  );
}

function App() {
  const [loans, setLoans] = useState([]);
  const [token, setTokenState] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [currentUser, setCurrentUser] = useState(readStoredUser);
  const [authLoading, setAuthLoading] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authMessage, setAuthMessage] = useState('');

  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  const logout = useCallback((message = '') => {
    clearSessionStorage();
    setAuthToken('');
    setTokenState('');
    setCurrentUser(null);
    setLoans([]);
    setAuthMessage(message);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => logout('Session expired. Please login again.');
    window.addEventListener(AUTH_EVENT_UNAUTHORIZED, handleUnauthorized);
    return () => window.removeEventListener(AUTH_EVENT_UNAUTHORIZED, handleUnauthorized);
  }, [logout]);

  useEffect(() => {
    let ignore = false;

    const verifySession = async () => {
      if (!token) {
        setAuthLoading(false);
        return;
      }

      try {
        const response = await apiClient.get(`${AUTH_API_BASE}/me`);
        if (ignore) return;
        const user = response.data.user;
        setCurrentUser(user);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } catch (error) {
        if (ignore) return;
        logout('Session expired. Please login again.');
      } finally {
        if (!ignore) setAuthLoading(false);
      }
    };

    verifySession();
    return () => {
      ignore = true;
    };
  }, [token, logout]);

  const fetchLoans = useCallback(async () => {
    if (!token) {
      setLoans([]);
      return;
    }

    try {
      const response = await apiClient.get(LOAN_API_BASE);
      setLoans(response.data);
    } catch (error) {
      console.error('Error fetching loans:', error);
    }
  }, [token]);

  useEffect(() => {
    if (!currentUser) return;
    fetchLoans();
  }, [currentUser, fetchLoans]);

  const addLoan = async (loan) => {
    try {
      await apiClient.post(LOAN_API_BASE, loan);
      await fetchLoans();
      return true;
    } catch (error) {
      console.error('Error adding loan:', error);
      return false;
    }
  };

  const clearAllLoans = async () => {
    try {
      await apiClient.delete(LOAN_API_BASE);
      await fetchLoans();
      alert('All data cleared successfully.');
    } catch (error) {
      console.error('Error clearing data:', error);
      alert(error?.response?.data?.message || 'Unable to clear data');
    }
  };

  const login = async ({ mobileNumber, password }) => {
    try {
      setAuthSubmitting(true);
      setAuthMessage('');
      const response = await apiClient.post(`${AUTH_API_BASE}/login`, { mobileNumber, password });
      const { token: nextToken, user } = response.data;
      persistSession(nextToken, user);
      setTokenState(nextToken);
      setCurrentUser(user);
      setAuthMessage('');
    } catch (error) {
      setAuthMessage(error?.response?.data?.message || 'Unable to login right now');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const signup = async ({ fullName, mobileNumber, password }) => {
    try {
      setAuthSubmitting(true);
      setAuthMessage('');
      const response = await apiClient.post(`${AUTH_API_BASE}/signup`, { fullName, mobileNumber, password });
      const { token: nextToken, user } = response.data;
      persistSession(nextToken, user);
      setTokenState(nextToken);
      setCurrentUser(user);
      setAuthMessage('');
    } catch (error) {
      setAuthMessage(error?.response?.data?.message || 'Unable to signup right now');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="auth-shell min-vh-100 d-flex align-items-center justify-content-center">
        <div className="auth-loading-card">
          <div className="spinner-border text-primary mb-3" role="status" />
          <div>Preparing your account...</div>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <AuthPage
        onLogin={login}
        onSignup={signup}
        isSubmitting={authSubmitting}
        serverMessage={authMessage}
      />
    );
  }

  return (
    <Router>
      <AppRoutes
        loans={loans}
        addLoan={addLoan}
        clearAllLoans={clearAllLoans}
        fetchLoans={fetchLoans}
        user={currentUser}
        onLogout={() => logout('')}
      />
    </Router>
  );
}

export default App;
