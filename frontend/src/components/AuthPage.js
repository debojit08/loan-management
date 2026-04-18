import React, { useState } from 'react';
import { LockKeyhole, LogIn, Smartphone, User, UserPlus } from 'lucide-react';

function AuthPage({ onLogin, onSignup, isSubmitting, serverMessage }) {
  const [mode, setMode] = useState('login');
  const [localMessage, setLocalMessage] = useState('');
  const [loginForm, setLoginForm] = useState({ mobileNumber: '', password: '' });
  const [signupForm, setSignupForm] = useState({
    fullName: '',
    mobileNumber: '',
    password: '',
    confirmPassword: ''
  });

  const currentMessage = localMessage || serverMessage || '';

  const submitLogin = async (event) => {
    event.preventDefault();
    setLocalMessage('');
    const mobileNumber = loginForm.mobileNumber.replace(/\D/g, '');
    if (!mobileNumber || !loginForm.password) {
      setLocalMessage('Please enter mobile number and password.');
      return;
    }
    if (!/^\d{10,15}$/.test(mobileNumber)) {
      setLocalMessage('Please enter a valid mobile number (10-15 digits).');
      return;
    }
    await onLogin({ mobileNumber, password: loginForm.password });
  };

  const submitSignup = async (event) => {
    event.preventDefault();
    setLocalMessage('');
    const fullName = signupForm.fullName.trim();
    const mobileNumber = signupForm.mobileNumber.replace(/\D/g, '');
    const password = signupForm.password;
    const confirmPassword = signupForm.confirmPassword;

    if (!fullName || !mobileNumber || !password || !confirmPassword) {
      setLocalMessage('Please fill all signup fields.');
      return;
    }
    if (!/^\d{10,15}$/.test(mobileNumber)) {
      setLocalMessage('Please enter a valid mobile number (10-15 digits).');
      return;
    }
    if (password.length < 6) {
      setLocalMessage('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalMessage('Password and confirm password do not match.');
      return;
    }

    await onSignup({ fullName, mobileNumber, password });
  };

  return (
    <div className="auth-shell min-vh-100">
      <div className="container py-4 py-md-5">
        <div className="auth-wrap">
          <div className="auth-brand">
            <div className="auth-brand-chip">Loan Tracker</div>
            <h1 className="auth-title mb-2">Welcome Back</h1>
            <p className="auth-subtitle mb-0">
              Secure login for loan management system.
            </p>
          </div>

          <div className="auth-card">
            <div className="auth-mode-switch">
              <button
                className={`auth-mode-btn ${mode === 'login' ? 'active' : ''}`}
                type="button"
                onClick={() => {
                  setMode('login');
                  setLocalMessage('');
                }}
              >
                <LogIn size={16} className="me-2" />
                Login
              </button>
              <button
                className={`auth-mode-btn ${mode === 'signup' ? 'active' : ''}`}
                type="button"
                onClick={() => {
                  setMode('signup');
                  setLocalMessage('');
                }}
              >
                <UserPlus size={16} className="me-2" />
                Signup
              </button>
            </div>

            {mode === 'login' ? (
              <form onSubmit={submitLogin} className="auth-form">
                <label className="form-label">Mobile Number</label>
                <div className="auth-input-wrap mb-3">
                  <Smartphone size={16} />
                  <input
                    className="form-control"
                    type="tel"
                    placeholder="Enter mobile number"
                    value={loginForm.mobileNumber}
                    onChange={(event) => setLoginForm({ ...loginForm, mobileNumber: event.target.value })}
                    required
                  />
                </div>

                <label className="form-label">Password</label>
                <div className="auth-input-wrap mb-3">
                  <LockKeyhole size={16} />
                  <input
                    className="form-control"
                    type="password"
                    placeholder="Enter password"
                    value={loginForm.password}
                    onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })}
                    required
                  />
                </div>

                {currentMessage && <div className="alert alert-warning mb-3">{currentMessage}</div>}

                <button type="submit" className="btn btn-primary auth-submit-btn" disabled={isSubmitting}>
                  {isSubmitting ? 'Please wait...' : 'Login'}
                </button>
              </form>
            ) : (
              <form onSubmit={submitSignup} className="auth-form">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">Full Name</label>
                    <div className="auth-input-wrap">
                      <User size={16} />
                      <input
                        className="form-control"
                        type="text"
                        placeholder="Full name"
                        value={signupForm.fullName}
                        onChange={(event) => setSignupForm({ ...signupForm, fullName: event.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Mobile Number</label>
                    <div className="auth-input-wrap">
                      <Smartphone size={16} />
                      <input
                        className="form-control"
                        type="tel"
                        placeholder="Enter mobile number"
                        value={signupForm.mobileNumber}
                        onChange={(event) => setSignupForm({ ...signupForm, mobileNumber: event.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Password</label>
                    <div className="auth-input-wrap">
                      <LockKeyhole size={16} />
                      <input
                        className="form-control"
                        type="password"
                        placeholder="Minimum 6 characters"
                        value={signupForm.password}
                        onChange={(event) => setSignupForm({ ...signupForm, password: event.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">Confirm Password</label>
                    <div className="auth-input-wrap">
                      <LockKeyhole size={16} />
                      <input
                        className="form-control"
                        type="password"
                        placeholder="Confirm password"
                        value={signupForm.confirmPassword}
                        onChange={(event) => setSignupForm({ ...signupForm, confirmPassword: event.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>

                {currentMessage && <div className="alert alert-warning mt-3 mb-3">{currentMessage}</div>}

                <button type="submit" className="btn btn-primary auth-submit-btn" disabled={isSubmitting}>
                  {isSubmitting ? 'Please wait...' : 'Create Account'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;
