const DEFAULT_LOAN_API_BASE = 'http://localhost:5050/api/loans';

function inferAuthBaseFromLoanBase(loanBase) {
  const normalized = String(loanBase || '').replace(/\/+$/, '');
  if (normalized.endsWith('/loans')) {
    return normalized.replace(/\/loans$/, '/auth');
  }
  return `${normalized}/auth`;
}

export const LOAN_API_BASE = process.env.REACT_APP_API_BASE || DEFAULT_LOAN_API_BASE;
export const AUTH_API_BASE = process.env.REACT_APP_AUTH_BASE || inferAuthBaseFromLoanBase(LOAN_API_BASE);
