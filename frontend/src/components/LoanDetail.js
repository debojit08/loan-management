import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BarChart3, ArrowLeft, Clock3, ChevronUp, ChevronDown } from 'lucide-react';
import apiClient from '../lib/apiClient';
import { LOAN_API_BASE } from '../lib/apiConfig';

const API_BASE = LOAN_API_BASE;
const ADVANCE_MONTH_LIMIT = 1;

function calculatePendingMonths(nextInterestDate, referenceDate = new Date()) {
  const now = new Date(referenceDate);
  const due = new Date(nextInterestDate);
  if (Number.isNaN(due.getTime()) || Number.isNaN(now.getTime()) || now < due) return 0;

  const dueMonthStart = new Date(due.getFullYear(), due.getMonth(), 1);
  const nowMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthDiff =
    (nowMonthStart.getFullYear() - dueMonthStart.getFullYear()) * 12 +
    (nowMonthStart.getMonth() - dueMonthStart.getMonth());

  return monthDiff + 1;
}

function LoanDetail({ refreshLoans }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loan, setLoan] = useState(null);
  const [personActiveLoans, setPersonActiveLoans] = useState([]);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [earlyPayConfirmOpen, setEarlyPayConfirmOpen] = useState(false);
  const [paymentSelections, setPaymentSelections] = useState({});
  const [paymentDateValue, setPaymentDateValue] = useState('');
  const [isPaying, setIsPaying] = useState(false);
  const [payMessage, setPayMessage] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    personName: '',
    amountGiven: '',
    interestRate: '',
    contact: '',
    email: '',
    startDate: '',
    nextInterestDate: ''
  });

  const toLocalInputValue = (dateValue) => {
    const date = new Date(dateValue);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  const currentPaymentDateValue = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  const fetchLoan = useCallback(async () => {
    try {
      const response = await apiClient.get(`${API_BASE}/${id}`);
      setLoan(response.data);
    } catch (error) {
      console.error('Error fetching loan:', error);
    }
  }, [id]);

  const fetchPersonActiveLoans = useCallback(async () => {
    try {
      if (!loan?.personName) return;
      const response = await apiClient.get(API_BASE);
      const personLoans = response.data
        .filter((item) =>
          !item.isCompleted &&
          (item.personName || '').trim().toLowerCase() === loan.personName.trim().toLowerCase()
        )
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
      setPersonActiveLoans(personLoans);
    } catch (error) {
      console.error('Error fetching person loans:', error);
    }
  }, [loan]);

  useEffect(() => {
    fetchLoan();
  }, [fetchLoan]);

  useEffect(() => {
    fetchPersonActiveLoans();
  }, [fetchPersonActiveLoans]);

  const pendingMonths = useMemo(
    () => (loan ? (loan.isCompleted ? 0 : calculatePendingMonths(loan.nextInterestDate)) : 0),
    [loan]
  );
  const monthlyInterestAmount = useMemo(
    () => (loan ? (loan.amountGiven * loan.interestRate) / 100 : 0),
    [loan]
  );

  const openPayPopup = () => {
    const sourceLoans = personActiveLoans.length > 0 ? personActiveLoans : loan ? [loan] : [];
    const initial = {};
    sourceLoans.forEach((item) => {
      const pending = calculatePendingMonths(item.nextInterestDate);
      const isCurrentLoan = item._id === id;
      initial[item._id] = {
        selected: isCurrentLoan,
        monthsToPay: Math.max(1, pending),
        principalPaid: 0
      };
    });
    setPaymentSelections(initial);
    setPaymentDateValue(currentPaymentDateValue());
    setEarlyPayConfirmOpen(false);
    setPayMessage('');
    setPayModalOpen(true);
  };

  const popupLoans = useMemo(() => {
    const sourceLoans = personActiveLoans.length > 0 ? personActiveLoans : loan ? [loan] : [];
    if (sourceLoans.length > 0) return sourceLoans;
    return loan ? [loan] : [];
  }, [loan, personActiveLoans]);

  const selectedPaymentDate = useMemo(() => {
    if (!paymentDateValue) return new Date();
    const parsed = new Date(paymentDateValue);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [paymentDateValue]);

  const popupSummary = useMemo(() => {
    return popupLoans.reduce(
      (acc, item) => {
        const pending = calculatePendingMonths(item.nextInterestDate, selectedPaymentDate);
        const monthly = (item.amountGiven * item.interestRate) / 100;
        const selection = paymentSelections[item._id] || { selected: false, monthsToPay: 1, principalPaid: 0 };
        const maxMonths = pending + ADVANCE_MONTH_LIMIT;
        const months = Math.min(Math.max(selection.monthsToPay || 1, 1), maxMonths);
        const principalPaid = Math.min(Math.max(Number(selection.principalPaid) || 0, 0), item.amountGiven);

        if (selection.selected && months > 0) {
          const interestAmount = monthly * months;
          acc.totalInterest += interestAmount;
          acc.totalPrincipal += principalPaid;
          acc.totalAmount += interestAmount + principalPaid;
          acc.totalMonths += months;
          acc.selectedCount += 1;
        }
        return acc;
      },
      { totalAmount: 0, totalInterest: 0, totalPrincipal: 0, totalMonths: 0, selectedCount: 0 }
    );
  }, [paymentSelections, popupLoans, selectedPaymentDate]);

  const earlyPaymentLoans = useMemo(() => {
    return popupLoans
      .filter((item) => {
        const selection = paymentSelections[item._id] || { selected: false, monthsToPay: 1 };
        if (!selection.selected) return false;
        const selectedTime = selectedPaymentDate.getTime();
        const dueTime = new Date(item.nextInterestDate).getTime();
        return !Number.isNaN(selectedTime) && !Number.isNaN(dueTime) && selectedTime < dueTime;
      })
      .map((item) => ({
        id: item._id,
        amountGiven: item.amountGiven,
        dueDate: new Date(item.nextInterestDate)
      }));
  }, [popupLoans, paymentSelections, selectedPaymentDate]);

  useEffect(() => {
    if (!loan) return;
    setEditForm({
      personName: loan.personName || '',
      amountGiven: loan.amountGiven ?? '',
      interestRate: loan.interestRate ?? '',
      contact: loan.contact || '',
      email: loan.email || '',
      startDate: toLocalInputValue(loan.startDate),
      nextInterestDate: toLocalInputValue(loan.nextInterestDate)
    });
  }, [loan]);

  const payInterest = async () => {
    try {
      setPayMessage('');
      setIsPaying(true);
      let updatedCount = 0;
      const paymentDateIso = paymentDateValue ? new Date(paymentDateValue).toISOString() : new Date().toISOString();

      for (const item of popupLoans) {
        const pending = calculatePendingMonths(item.nextInterestDate, selectedPaymentDate);
        const selection = paymentSelections[item._id] || { selected: false, monthsToPay: 1, principalPaid: 0 };
        if (!selection.selected) continue;
        const maxMonths = pending + ADVANCE_MONTH_LIMIT;
        const monthsToPay = Math.min(Math.max(selection.monthsToPay || 1, 1), maxMonths);
        const principalPaid = Math.min(Math.max(Number(selection.principalPaid) || 0, 0), item.amountGiven);

        await apiClient.put(`${API_BASE}/${item._id}/pay-interest`, {
          monthsToPay,
          paymentDate: paymentDateIso,
          principalPaid
        });
        updatedCount += 1;
      }

      if (updatedCount === 0) {
        setPayMessage('Please select at least one loan with a valid interest month.');
        return;
      }

      await fetchLoan();
      await fetchPersonActiveLoans();
      if (refreshLoans) await refreshLoans();
      setEarlyPayConfirmOpen(false);
      setPayModalOpen(false);
    } catch (error) {
      console.error('Error paying interest:', error);
      setPayMessage(error?.response?.data?.message || 'Unable to pay interest');
    } finally {
      setIsPaying(false);
    }
  };

  const handleConfirmPayClick = () => {
    if (earlyPaymentLoans.length > 0) {
      setEarlyPayConfirmOpen(true);
      return;
    }
    payInterest();
  };

  const closeLoan = async () => {
    try {
      await apiClient.put(`${API_BASE}/${id}/return-principal`);
      if (refreshLoans) await refreshLoans();
      navigate('/');
    } catch (error) {
      console.error('Error closing loan:', error);
      alert(error?.response?.data?.message || 'Unable to close loan');
    }
  };

  const reopenLoan = async () => {
    try {
      await apiClient.put(`${API_BASE}/${id}/reopen`);
      if (refreshLoans) await refreshLoans();
      navigate('/');
    } catch (error) {
      console.error('Error reopening loan:', error);
      alert(error?.response?.data?.message || 'Unable to reopen loan');
    }
  };

  const saveLoanEdits = async () => {
    try {
      await apiClient.put(`${API_BASE}/${id}`, {
        personName: editForm.personName,
        amountGiven: Number(editForm.amountGiven),
        interestRate: Number(editForm.interestRate),
        contact: editForm.contact,
        email: editForm.email,
        startDate: new Date(editForm.startDate).toISOString(),
        nextInterestDate: new Date(editForm.nextInterestDate).toISOString()
      });
      setIsEditing(false);
      await fetchLoan();
      if (refreshLoans) await refreshLoans();
    } catch (error) {
      console.error('Error updating loan:', error);
      alert(error?.response?.data?.message || 'Unable to update loan');
    }
  };

  if (!loan) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ height: '64px' }}>
        <div className="spinner-border" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  const interestPayments = loan.payments.filter((p) => p.type === 'interest');
  const totalInterestCollected = interestPayments.reduce((sum, p) => sum + p.amount, 0);
  const principalPaidTotal = loan.payments
    .filter((p) => p.type === 'principal' && Number(p.amount) > 0)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalPrincipalAmount = loan.isCompleted || loan.principalReturned
    ? (principalPaidTotal > 0 ? principalPaidTotal : Number(loan.amountGiven || 0))
    : Number(loan.amountGiven || 0) + principalPaidTotal;
  const totalInterestGenerated = Number(loan.totalInterestPaid ?? totalInterestCollected) || 0;
  const totalInterestPaymentCount = interestPayments.length;
  const totalPrincipalAndInterest = totalPrincipalAmount + totalInterestGenerated;
  const visiblePayments = loan.payments.filter(
    (payment) => !(payment.type === 'principal' && Number(payment.amount) <= 0)
  );
  const canReopenLoan = Number(loan.amountGiven) > 0;
  const loanPersonInitials = (loan.personName || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'L';
  const goBackToProfile = () => {
    if (loan?.personName) {
      navigate(`/profile/${encodeURIComponent(loan.personName)}`);
      return;
    }
    navigate(-1);
  };

  return (
    <div>
      <div className="loan-detail-topbar mb-3">
        <div className="loan-detail-head mb-0">
          <div className="profile-avatar">{loanPersonInitials}</div>
          <div>
            <h4 className="mb-0 loan-detail-title">
              <span className="d-block">Person&apos;s</span>
              <span className="d-block">Loan details</span>
            </h4>
          </div>
        </div>
        <button className="btn btn-secondary d-flex align-items-center mobile-back-btn loan-detail-back-btn" onClick={goBackToProfile}>
          <ArrowLeft className="me-2" size={16} />
          Back
        </button>
      </div>

      <div className="card mb-4">
        <div className="card-header">
          <h5 className="mb-0 d-flex align-items-center">
            <BarChart3 className="me-2" size={20} />
            Analytics
          </h5>
        </div>
        <div className="card-body">
          <div className="analytics-grid">
            <div className="analytics-card analytics-card-blue">
              <small>Loan Amount Taken</small>
              <h4>₹{totalPrincipalAmount.toFixed(2)}</h4>
            </div>
            <div className="analytics-card analytics-card-green">
              <small>Interest Generated</small>
              <h4>₹{totalInterestGenerated.toFixed(2)}</h4>
            </div>
            <div className="analytics-card analytics-card-yellow">
              <small>Total Number of Interest Paid</small>
              <h4>{totalInterestPaymentCount}</h4>
            </div>
            <div className="analytics-card analytics-card-red">
              <small>Total (Principal + Interest) Amount</small>
              <h4>₹{totalPrincipalAndInterest.toFixed(2)}</h4>
            </div>
          </div>
        </div>
      </div>

      <div className="card mb-4">
        <div className="card-header">
          <h5 className="mb-0">Loan Details</h5>
        </div>
        <div className="card-body">
          <div className="row">
            <div className="col-md-6 mb-3">
              <div className="border p-3 rounded">
                <small className="text-muted">Total Money Lent</small>
                <h5 className="mb-0">₹{loan.amountGiven.toFixed(2)}</h5>
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <div className="border p-3 rounded">
                <small className="text-muted">Monthly Interest Amount</small>
                <h5 className="mb-0">₹{monthlyInterestAmount.toFixed(2)}</h5>
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <div className="border p-3 rounded">
                <small className="text-muted">Interest Rate</small>
                <h5 className="mb-0">{loan.interestRate}% monthly</h5>
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <div className="border p-3 rounded">
                <small className="text-muted">Pending Interest Months</small>
                <h5 className={`mb-0 ${pendingMonths > 0 ? 'text-danger' : 'text-success'}`}>{pendingMonths}</h5>
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <div className="border p-3 rounded">
                <small className="text-muted">Contact</small>
                <p className="mb-0">{loan.contact || 'N/A'}</p>
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <div className="border p-3 rounded">
                <small className="text-muted">Email</small>
                <p className="mb-0">{loan.email || 'N/A'}</p>
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <div className="border p-3 rounded">
                <small className="text-muted">Upcoming Interest Date</small>
                <p className="mb-0">{new Date(loan.nextInterestDate).toLocaleDateString()}</p>
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <div className="border p-3 rounded">
                <small className="text-muted">Status</small>
                <p className={`mb-0 ${loan.isCompleted ? 'text-success' : 'text-primary'}`}>
                  {loan.isCompleted ? 'Closed' : 'Active'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {!loan.isCompleted && (
        <div className="card mb-4">
          <div className="card-header">
            <div className="d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Actions</h5>
              <button className="btn btn-outline-primary btn-sm" onClick={() => setIsEditing((prev) => !prev)}>
                {isEditing ? 'Cancel Edit' : 'Edit Loan'}
              </button>
            </div>
          </div>
          <div className="card-body">
            {isEditing && (
              <div className="border rounded p-3 mb-4 bg-light-subtle">
                <h6 className="mb-3">Edit Loan Details</h6>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label">Person Name</label>
                    <input
                      className="form-control"
                      value={editForm.personName}
                      onChange={(e) => setEditForm({ ...editForm, personName: e.target.value })}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Amount Given (₹)</label>
                    <input
                      type="number"
                      className="form-control"
                      value={editForm.amountGiven}
                      onChange={(e) => setEditForm({ ...editForm, amountGiven: e.target.value })}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label">Interest Rate (%)</label>
                    <input
                      type="number"
                      className="form-control"
                      value={editForm.interestRate}
                      onChange={(e) => setEditForm({ ...editForm, interestRate: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Contact</label>
                    <input
                      className="form-control"
                      value={editForm.contact}
                      onChange={(e) => setEditForm({ ...editForm, contact: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Email</label>
                    <input
                      type="email"
                      className="form-control"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Loan Start Date & Time</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={editForm.startDate}
                      onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Next Interest Date & Time</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={editForm.nextInterestDate}
                      onChange={(e) => setEditForm({ ...editForm, nextInterestDate: e.target.value })}
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <button className="btn btn-primary" onClick={saveLoanEdits}>
                    Save Changes
                  </button>
                </div>
              </div>
            )}

            <div className="row g-3 align-items-end">
              <div className="col-md-6 d-flex gap-2">
                <button className="btn btn-success" onClick={openPayPopup}>
                  Pay Interest
                </button>
                <button className="btn btn-danger" onClick={closeLoan}>
                  Close Loan
                </button>
              </div>
            </div>
            {pendingMonths === 0 && (
              <p className="text-success mt-3 mb-0">No pending interest month right now.</p>
            )}
          </div>
        </div>
      )}

      {loan.isCompleted && (
        <div className="card mb-4">
          <div className="card-header">
            <h5 className="mb-0">Closed Loan Actions</h5>
          </div>
          <div className="card-body">
            <button className="btn btn-primary" onClick={reopenLoan} disabled={!canReopenLoan}>
              Reopen Loan
            </button>
            {!canReopenLoan && (
              <p className="text-muted small mt-2 mb-0">
                Reopen is disabled because remaining principal is ₹0.00.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="card mb-4">
        <div className="card-header">
          <h5 className="mb-0">Payment History</h5>
        </div>
        <div className="card-body">
          {visiblePayments.length === 0 ? (
            <p className="text-muted mb-0">No payments yet.</p>
          ) : (
            <div className="payment-history-wrap">
              <div className="payment-history-list">
                {visiblePayments.map((payment, index) => (
                  <div
                    key={index}
                    className={`payment-history-item ${
                      payment.type === 'interest' ? 'payment-history-interest' : 'payment-history-principal'
                    }`}
                  >
                    <div className={`payment-history-type-chip ${payment.type === 'interest' ? 'chip-interest' : 'chip-principal'}`}>
                      {payment.type === 'interest' ? 'Interest' : 'Principal'}
                    </div>
                    <div className="payment-history-months">
                      {payment.type === 'interest'
                        ? `${payment.monthsCovered || 1} month${(payment.monthsCovered || 1) > 1 ? 's' : ''}`
                        : '-'}
                    </div>
                    <div className="payment-history-amount">₹{payment.amount.toFixed(2)}</div>
                    <div className="payment-history-date">{new Date(payment.date).toLocaleDateString()}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {payModalOpen && (
        <div className="popup-backdrop">
          <div className="popup-card">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">Pay Interest - Select Loans</h5>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => {
                  setEarlyPayConfirmOpen(false);
                  setPayModalOpen(false);
                }}
              >
                Close
              </button>
            </div>

            <div className="popup-list">
              {popupLoans.map((item, index) => {
                const pending = calculatePendingMonths(item.nextInterestDate, selectedPaymentDate);
                const monthly = (item.amountGiven * item.interestRate) / 100;
                const selection = paymentSelections[item._id] || { selected: false, monthsToPay: 1, principalPaid: 0 };
                const maxMonthsForLoan = pending + ADVANCE_MONTH_LIMIT;
                const selectionMonths = selection.monthsToPay;
                const parsedSelectionMonths = Number(selectionMonths);
                const normalizedMonthsValue = Number.isFinite(parsedSelectionMonths)
                  ? Math.min(Math.max(parsedSelectionMonths, 1), maxMonthsForLoan)
                  : 1;
                const monthsInputValue = selectionMonths === '' ? '' : normalizedMonthsValue;
                const selectionPrincipal = selection.principalPaid;
                const parsedSelectionPrincipal = Number(selectionPrincipal);
                const normalizedPrincipalValue = Math.min(
                  Math.max(Number.isFinite(parsedSelectionPrincipal) ? parsedSelectionPrincipal : 0, 0),
                  item.amountGiven
                );
                const principalInputValue = selectionPrincipal === '' ? '' : normalizedPrincipalValue;

                return (
                  <div key={item._id} className="popup-item popup-item-highlight">
                    <div className="d-flex justify-content-between align-items-center">
                      <label className="form-check-label d-flex align-items-center gap-2">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selection.selected}
                          onChange={(e) =>
                            setPaymentSelections((prev) => ({
                              ...prev,
                              [item._id]: {
                                ...prev[item._id],
                                selected: e.target.checked,
                                monthsToPay: Math.max(1, Number(prev[item._id]?.monthsToPay) || pending),
                                principalPaid: Math.max(0, Number(prev[item._id]?.principalPaid) || 0)
                              }
                            }))
                          }
                        />
                        <strong>Loan {index + 1} - ₹{item.amountGiven.toFixed(2)}</strong>
                      </label>
                      <span className="badge text-bg-warning">
                        <Clock3 size={12} className="me-1" />
                        Pending {pending} month{pending > 1 ? 's' : ''}
                      </span>
                    </div>
                    <small className="text-muted d-block">Taken: {new Date(item.startDate).toLocaleDateString()}</small>
                    <small className="text-muted d-block">Interest Due: {new Date(item.nextInterestDate).toLocaleDateString()}</small>
                    <small className="text-muted d-block">Pending: {pending} month(s)</small>

                    <div className="mt-2">
                      <label className="form-label mb-1">Interest Months To Pay</label>
                      <div className="month-stepper">
                        <input
                          type="number"
                          className="form-control month-stepper-input"
                          min={1}
                          max={maxMonthsForLoan}
                          step={1}
                          inputMode="numeric"
                          disabled={!selection.selected}
                          value={monthsInputValue}
                          onChange={(e) => {
                            const rawInput = e.target.value;
                            if (rawInput === '') {
                              setPaymentSelections((prev) => ({
                                ...prev,
                                [item._id]: {
                                  ...prev[item._id],
                                  selected: prev[item._id]?.selected ?? true,
                                  monthsToPay: ''
                                }
                              }));
                              return;
                            }

                            const parsed = Number(rawInput);
                            const value = Math.min(
                              Math.max(Number.isFinite(parsed) ? parsed : 1, 1),
                              maxMonthsForLoan
                            );
                            setPaymentSelections((prev) => ({
                              ...prev,
                              [item._id]: {
                                ...prev[item._id],
                                selected: prev[item._id]?.selected ?? true,
                                monthsToPay: value
                              }
                            }));
                          }}
                          onBlur={() => {
                            setPaymentSelections((prev) => {
                              const current = prev[item._id];
                              const raw = current?.monthsToPay;
                              const parsed = Number(raw);
                              const nextValue = Math.min(
                                Math.max(Number.isFinite(parsed) ? parsed : 1, 1),
                                maxMonthsForLoan
                              );
                              return {
                                ...prev,
                                [item._id]: {
                                  ...current,
                                  selected: current?.selected ?? true,
                                  monthsToPay: nextValue
                                }
                              };
                            });
                          }}
                        />
                        <div className="month-stepper-buttons">
                          <button
                            type="button"
                            className="month-step-btn"
                            disabled={!selection.selected}
                            onClick={() => {
                              setPaymentSelections((prev) => {
                                const current = prev[item._id];
                                const currentValue = Number(current?.monthsToPay);
                                const safeValue = Number.isFinite(currentValue) ? currentValue : 1;
                                const nextValue = Math.min(Math.max(safeValue + 1, 1), maxMonthsForLoan);
                                return {
                                  ...prev,
                                  [item._id]: {
                                    ...current,
                                    selected: current?.selected ?? true,
                                    monthsToPay: nextValue
                                  }
                                };
                              });
                            }}
                          >
                            <ChevronUp size={14} />
                          </button>
                          <button
                            type="button"
                            className="month-step-btn"
                            disabled={!selection.selected}
                            onClick={() => {
                              setPaymentSelections((prev) => {
                                const current = prev[item._id];
                                const currentValue = Number(current?.monthsToPay);
                                const safeValue = Number.isFinite(currentValue) ? currentValue : 1;
                                const nextValue = Math.min(Math.max(safeValue - 1, 1), maxMonthsForLoan);
                                return {
                                  ...prev,
                                  [item._id]: {
                                    ...current,
                                    selected: current?.selected ?? true,
                                    monthsToPay: nextValue
                                  }
                                };
                              });
                            }}
                          >
                            <ChevronDown size={14} />
                          </button>
                        </div>
                      </div>
                      <small className="text-muted">
                        Loan subtotal: ₹{(monthly * normalizedMonthsValue).toFixed(2)} (max {maxMonthsForLoan} month)
                      </small>
                    </div>

                    <div className="mt-2">
                      <label className="form-label mb-1">Principal Amount Returned (Optional)</label>
                      <input
                        type="number"
                        className="form-control"
                        min={0}
                        max={item.amountGiven}
                        step="0.01"
                        inputMode="decimal"
                        disabled={!selection.selected}
                        value={principalInputValue}
                        onChange={(e) => {
                          const rawInput = e.target.value;
                          if (rawInput === '') {
                            setPaymentSelections((prev) => ({
                              ...prev,
                              [item._id]: {
                                ...prev[item._id],
                                selected: prev[item._id]?.selected ?? true,
                                principalPaid: ''
                              }
                            }));
                            return;
                          }

                          const raw = Number(rawInput);
                          const value = Math.min(Math.max(Number.isFinite(raw) ? raw : 0, 0), item.amountGiven);
                          setPaymentSelections((prev) => ({
                            ...prev,
                            [item._id]: {
                              ...prev[item._id],
                              selected: prev[item._id]?.selected ?? true,
                              principalPaid: value
                            }
                          }));
                        }}
                        onBlur={() => {
                          setPaymentSelections((prev) => {
                            const current = prev[item._id];
                            const raw = Number(current?.principalPaid);
                            const value = Math.min(
                              Math.max(Number.isFinite(raw) ? raw : 0, 0),
                              item.amountGiven
                            );
                            return {
                              ...prev,
                              [item._id]: {
                                ...current,
                                selected: current?.selected ?? true,
                                principalPaid: value
                              }
                            };
                          });
                        }}
                      />
                      <small className="text-muted">
                        Remaining principal: ₹{item.amountGiven.toFixed(2)}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3">
              <label className="form-label">Payment Date</label>
              <input
                type="datetime-local"
                className="form-control"
                value={paymentDateValue}
                onChange={(e) => setPaymentDateValue(e.target.value)}
              />
            </div>

            {payMessage && <div className="alert alert-warning mt-3 mb-0">{payMessage}</div>}

            <div className="d-flex justify-content-between align-items-center mt-3">
              <div>
                <strong>Total Amount: ₹{popupSummary.totalAmount.toFixed(2)}</strong>
                <div className="text-muted small">
                  Selected loans: {popupSummary.selectedCount}, Total months: {popupSummary.totalMonths}
                </div>
                <div className="text-muted small">
                  Interest: ₹{popupSummary.totalInterest.toFixed(2)} | Principal Returned: ₹{popupSummary.totalPrincipal.toFixed(2)}
                </div>
              </div>
              <button
                className="btn btn-success"
                onClick={handleConfirmPayClick}
                disabled={isPaying || popupSummary.selectedCount === 0 || popupSummary.totalAmount <= 0}
              >
                {isPaying ? 'Processing...' : 'Confirm Pay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {earlyPayConfirmOpen && (
        <div className="popup-backdrop">
          <div className="popup-card">
            <h5 className="mb-3">Early Interest Payment Confirmation</h5>
            <div className="alert alert-danger mb-3">
              <strong>{loan.personName}</strong> is paying interest before the due date. Do you want to proceed?
            </div>

            <div className="popup-list">
              {earlyPaymentLoans.map((item, index) => (
                <div key={item.id} className="popup-item popup-item-highlight">
                  <strong>Loan {index + 1} - ₹{item.amountGiven.toFixed(2)}</strong>
                  <small className="text-muted d-block">
                    Actual Interest Paying Date (Due Date): {item.dueDate.toLocaleString()}
                  </small>
                  <small className="text-muted d-block">
                    Current Paying Date: {selectedPaymentDate.toLocaleString()}
                  </small>
                </div>
              ))}
            </div>

            <div className="d-flex justify-content-end gap-2 mt-3">
              <button className="btn btn-outline-secondary" onClick={() => setEarlyPayConfirmOpen(false)}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={payInterest} disabled={isPaying}>
                {isPaying ? 'Processing...' : 'OK'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LoanDetail;
