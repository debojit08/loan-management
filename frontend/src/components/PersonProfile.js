import React from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Wallet, TrendingUp, CalendarClock, AlertTriangle } from 'lucide-react';

function calculatePendingMonths(nextInterestDate) {
  const now = new Date();
  const due = new Date(nextInterestDate);
  if (Number.isNaN(due.getTime()) || now < due) return 0;

  const dueMonthStart = new Date(due.getFullYear(), due.getMonth(), 1);
  const nowMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthDiff =
    (nowMonthStart.getFullYear() - dueMonthStart.getFullYear()) * 12 +
    (nowMonthStart.getMonth() - dueMonthStart.getMonth());

  return monthDiff + 1;
}

function getLoanOriginalPrincipal(loan) {
  const principalPaidTotal = (loan.payments || [])
    .filter((payment) => payment.type === 'principal' && Number(payment.amount) > 0)
    .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);

  if (loan.isCompleted || loan.principalReturned) {
    return principalPaidTotal > 0 ? principalPaidTotal : Number(loan.amountGiven || 0);
  }

  return Number(loan.amountGiven || 0) + principalPaidTotal;
}

function PersonProfile({ loans }) {
  const { personKey } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const personName = decodeURIComponent(personKey || '');
  const pendingOnlyView = new URLSearchParams(location.search).get('view') === 'pending';
  const personInitials = personName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'P';

  const allPersonLoans = loans
    .filter((loan) => (loan.personName || '').trim().toLowerCase() === personName.trim().toLowerCase())
    .sort((a, b) => {
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
      return new Date(b.startDate) - new Date(a.startDate);
    });

  const personLoans = allPersonLoans
    .filter((loan) => {
      if (!pendingOnlyView) return true;
      return !loan.isCompleted && calculatePendingMonths(loan.nextInterestDate) > 0;
    });

  const totalAmountTaken = allPersonLoans.reduce((sum, loan) => sum + getLoanOriginalPrincipal(loan), 0);
  const totalInterestEarned = allPersonLoans.reduce((sum, loan) => sum + Number(loan.totalInterestPaid || 0), 0);

  const activeLoanDates = allPersonLoans
    .filter((loan) => !loan.isCompleted)
    .map((loan) => new Date(loan.nextInterestDate))
    .sort((a, b) => a.getTime() - b.getTime());
  const upcomingInterestDate = activeLoanDates.length > 0 ? activeLoanDates[0] : null;

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div className="profile-person-head">
          <div className="profile-avatar">{personInitials}</div>
          <div>
            <h2 className="mb-0">{personName}</h2>
            <small className="text-muted">Profile</small>
          </div>
        </div>
        <button className="btn btn-outline-secondary d-flex align-items-center mobile-back-btn" onClick={() => navigate('/')}>
          <ArrowLeft className="me-2" size={16} />
          Back
        </button>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="metric-box metric-box-blue">
            <div className="metric-top">
              <small>Total Amount Taken</small>
              <Wallet size={18} />
            </div>
            <h4 className="mb-0">₹{totalAmountTaken.toFixed(2)}</h4>
          </div>
        </div>
        <div className="col-md-4">
          <div className="metric-box metric-box-green">
            <div className="metric-top">
              <small>Total Interest Earned</small>
              <TrendingUp size={18} />
            </div>
            <h4 className="mb-0">₹{totalInterestEarned.toFixed(2)}</h4>
          </div>
        </div>
        <div className="col-md-4">
          <div className="metric-box metric-box-yellow">
            <div className="metric-top">
              <small>Upcoming Interest Date</small>
              <CalendarClock size={18} />
            </div>
            <h4 className="mb-0">{upcomingInterestDate ? upcomingInterestDate.toLocaleDateString() : 'N/A'}</h4>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h5 className="mb-0">{pendingOnlyView ? 'Pending Interest Entries' : 'Loan Entries'}</h5>
        </div>
        <div className="card-body">
          {personLoans.length > 0 ? (
            <div className="entry-grid">
              {personLoans.map((loan) => (
                <Link key={loan._id} to={`/loan/${loan._id}`} className="entry-card text-decoration-none">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <strong>₹{loan.amountGiven.toFixed(2)}</strong>
                    <span className={`badge ${loan.isCompleted ? 'text-bg-success' : 'text-bg-primary'}`}>
                      {loan.isCompleted ? 'Closed' : 'Active'}
                    </span>
                  </div>
                  <div className="chip-row mb-2">
                    <div className="taken-chip">
                      Taken: {new Date(loan.startDate).toLocaleDateString()}
                    </div>
                    {(!loan.isCompleted && calculatePendingMonths(loan.nextInterestDate) > 0) && (
                      <div className="pending-chip">
                        <AlertTriangle size={12} className="me-1" />
                        Pending: {calculatePendingMonths(loan.nextInterestDate)} month(s)
                      </div>
                    )}
                  </div>
                  <small className="text-muted d-block">
                    Next Interest: {new Date(loan.nextInterestDate).toLocaleDateString()}
                  </small>
                  <small className="text-muted d-block">
                    Interest Rate: {loan.interestRate}%
                  </small>
                  <small className="text-muted d-block">
                    Pending Interest: {loan.isCompleted ? 0 : calculatePendingMonths(loan.nextInterestDate)} month(s)
                  </small>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted mb-0">No loan entries found.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default PersonProfile;
