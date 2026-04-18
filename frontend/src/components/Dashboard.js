import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, CheckCircle2, CalendarClock, AlertTriangle } from 'lucide-react';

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

function groupByPerson(loans) {
  const map = new Map();
  loans.forEach((loan) => {
    const key = (loan.personName || '').trim().toLowerCase();
    const current = map.get(key);
    if (current) {
      current.loans.push(loan);
    } else {
      map.set(key, { personName: loan.personName, loans: [loan] });
    }
  });
  return Array.from(map.values());
}

function toProfilePath(personName) {
  return `/profile/${encodeURIComponent(personName)}`;
}

function toPendingProfilePath(personName) {
  return `/profile/${encodeURIComponent(personName)}?view=pending`;
}

function Dashboard({ loans }) {
  const [ongoingSearch, setOngoingSearch] = useState('');
  const ongoingLoans = loans.filter((loan) => !loan.isCompleted);
  const completedLoans = loans.filter((loan) => loan.isCompleted);

  const ongoingProfiles = groupByPerson(ongoingLoans)
    .map((profile) => ({
      ...profile,
      activeAmount: profile.loans.reduce((sum, loan) => sum + loan.amountGiven, 0)
    }))
    .sort((a, b) => b.activeAmount - a.activeAmount);

  const completedProfiles = groupByPerson(completedLoans);
  const completedProfilesWithAmount = completedProfiles
    .map((profile) => ({
      ...profile,
      totalAmount: profile.loans.reduce((sum, loan) => sum + loan.amountGiven, 0)
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const now = Date.now();
  const sevenDaysFromNow = now + 7 * 24 * 60 * 60 * 1000;
  const upcomingProfiles = ongoingProfiles
    .map((profile) => {
      const upcomingDates = profile.loans
        .map((loan) => new Date(loan.nextInterestDate))
        .filter((date) => date.getTime() >= now && date.getTime() <= sevenDaysFromNow)
        .sort((a, b) => a.getTime() - b.getTime());
      return { ...profile, upcomingDate: upcomingDates[0] || null };
    })
    .filter((profile) => profile.upcomingDate);

  const pendingProfiles = ongoingProfiles
    .map((profile) => ({
      ...profile,
      pendingMonths: profile.loans.reduce(
        (sum, loan) => sum + calculatePendingMonths(loan.nextInterestDate),
        0
      )
    }))
    .filter((profile) => profile.pendingMonths > 0)
    .sort((a, b) => b.pendingMonths - a.pendingMonths);

  const filteredOngoingProfiles = useMemo(() => {
    if (ongoingProfiles.length <= 1) return ongoingProfiles;
    const term = ongoingSearch.trim().toLowerCase();
    if (!term) return ongoingProfiles;
    return ongoingProfiles.filter((profile) =>
      (profile.personName || '').toLowerCase().includes(term)
    );
  }, [ongoingProfiles, ongoingSearch]);

  return (
    <div className="dashboard-grid">
      <section className="home-card home-card-blue">
        <div className="home-card-header">
          <h5 className="mb-0">1. Ongoing Loans</h5>
          <div className="home-card-icon">
            <Activity size={18} />
          </div>
        </div>
        <div className="home-card-body">
          {ongoingProfiles.length > 0 ? (
            <>
              {ongoingProfiles.length > 1 && (
                <input
                  type="text"
                  className="form-control form-control-sm ongoing-search-input mb-2"
                  placeholder="Search person name..."
                  value={ongoingSearch}
                  onChange={(e) => setOngoingSearch(e.target.value)}
                />
              )}
              {filteredOngoingProfiles.length > 0 ? (
                <div className="loan-compact-list loan-compact-scroll">
                  {filteredOngoingProfiles.map((profile) => (
                    <Link
                      key={profile.personName}
                      to={toProfilePath(profile.personName)}
                      className="loan-compact-item text-decoration-none"
                    >
                      <div>
                        <div className="loan-compact-name">{profile.personName}</div>
                        <small className="text-muted">
                          {profile.loans.length} loan{profile.loans.length > 1 ? 's' : ''}
                        </small>
                      </div>
                      <div className="text-end">
                        <div className="loan-compact-amount">₹{profile.activeAmount.toFixed(2)}</div>
                        <span className="badge text-bg-light">Profile</span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-muted mb-0">No person found for this search.</p>
              )}
            </>
          ) : (
            <p className="text-muted mb-0">No ongoing loans.</p>
          )}
        </div>
      </section>

      <section className="home-card home-card-red">
        <div className="home-card-header">
          <h5 className="mb-0">2. Pending Interest (in month)</h5>
          <div className="home-card-icon">
            <AlertTriangle size={18} />
          </div>
        </div>
        <div className="home-card-body">
          {pendingProfiles.length > 0 ? (
            <div className="loan-compact-list loan-compact-scroll">
              {pendingProfiles.map((profile) => (
                <Link
                  key={profile.personName}
                  to={toPendingProfilePath(profile.personName)}
                  className="loan-compact-item text-decoration-none"
                >
                  <div>
                    <div className="loan-compact-name">{profile.personName}</div>
                    <small className="text-muted">
                      {profile.loans.length} active loan{profile.loans.length > 1 ? 's' : ''}
                    </small>
                  </div>
                  <div className="text-end">
                    <div className="loan-compact-amount">
                      {profile.pendingMonths} month{profile.pendingMonths > 1 ? 's' : ''}
                    </div>
                    <span className="badge bg-danger">Pending</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted mb-0">No pending interest months.</p>
          )}
        </div>
      </section>

      <section className="home-card home-card-yellow">
        <div className="home-card-header">
          <h5 className="mb-0">3. Upcoming Interest</h5>
          <div className="home-card-icon">
            <CalendarClock size={18} />
          </div>
        </div>
        <div className="home-card-body">
          {upcomingProfiles.length > 0 ? (
            <div className="loan-compact-list loan-compact-scroll">
              {upcomingProfiles.map((profile) => (
                <Link
                  key={profile.personName}
                  to={toProfilePath(profile.personName)}
                  className="loan-compact-item text-decoration-none"
                >
                  <div>
                    <div className="loan-compact-name">{profile.personName}</div>
                    <small className="text-muted">
                      {profile.loans.length} active loan{profile.loans.length > 1 ? 's' : ''}
                    </small>
                  </div>
                  <div className="text-end">
                    <div className="loan-compact-amount">
                      {profile.upcomingDate ? profile.upcomingDate.toLocaleDateString() : 'N/A'}
                    </div>
                    <span className="badge text-bg-warning">Due</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted mb-0">No upcoming dues in next 7 days.</p>
          )}
        </div>
      </section>

      <section className="home-card home-card-green">
        <div className="home-card-header">
          <h5 className="mb-0">4. Closed loans</h5>
          <div className="home-card-icon">
            <CheckCircle2 size={18} />
          </div>
        </div>
        <div className="home-card-body">
          {completedProfilesWithAmount.length > 0 ? (
            <div className="loan-compact-list loan-compact-scroll">
              {completedProfilesWithAmount.map((profile) => (
                <Link
                  key={profile.personName}
                  to={toProfilePath(profile.personName)}
                  className="loan-compact-item text-decoration-none"
                >
                  <div>
                    <div className="loan-compact-name">{profile.personName}</div>
                    <small className="text-muted">
                      {profile.loans.length} completed loan{profile.loans.length > 1 ? 's' : ''}
                    </small>
                  </div>
                  <div className="text-end">
                    <div className="loan-compact-amount">₹{profile.totalAmount.toFixed(2)}</div>
                    <span className="badge text-bg-success">Closed</span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted mb-0">No completed loans.</p>
          )}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
