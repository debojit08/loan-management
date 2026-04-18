const express = require('express');
const router = express.Router();
const Loan = require('../models/Loan');
const requireAuth = require('../middleware/auth');

const ADVANCE_MONTH_LIMIT = 1;

router.use(requireAuth);

function addCalendarMonths(dateInput, months) {
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return new Date(dateInput);

  const day = date.getDate();
  const target = new Date(date);
  target.setDate(1);
  target.setMonth(target.getMonth() + months);

  const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, maxDay));
  return target;
}

function calculatePendingMonths(nextInterestDate, referenceDate = new Date()) {
  const now = new Date(referenceDate);
  const due = new Date(nextInterestDate);
  if (Number.isNaN(due.getTime()) || Number.isNaN(now.getTime()) || now < due) return 0;

  // Pending should advance only when a new calendar month starts.
  const dueMonthStart = new Date(due.getFullYear(), due.getMonth(), 1);
  const nowMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthDiff =
    (nowMonthStart.getFullYear() - dueMonthStart.getFullYear()) * 12 +
    (nowMonthStart.getMonth() - dueMonthStart.getMonth());

  return monthDiff + 1;
}

function toValidDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toMoneyNumber(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(n * 100) / 100;
}

function applyInterestToLoan(loan, requestedMonthsToPay, paymentDate, requestedPrincipalPaid = 0) {
  const pendingMonths = calculatePendingMonths(loan.nextInterestDate, paymentDate);
  const maxPayableMonths = Math.max(1, pendingMonths + ADVANCE_MONTH_LIMIT);
  if (requestedMonthsToPay > maxPayableMonths) {
    return {
      updated: false,
      interestAmount: 0,
      error: `You can pay at most ${maxPayableMonths} month(s) now for this loan`
    };
  }

  const monthsToPay = requestedMonthsToPay;
  const outstandingPrincipal = toMoneyNumber(loan.amountGiven, 0);
  const principalPaid = toMoneyNumber(requestedPrincipalPaid, 0);
  if (principalPaid < 0) {
    return {
      updated: false,
      interestAmount: 0,
      principalPaid: 0,
      error: 'principalPaid must be a positive number or 0'
    };
  }
  if (principalPaid > outstandingPrincipal) {
    return {
      updated: false,
      interestAmount: 0,
      principalPaid: 0,
      error: `Principal returned cannot be more than remaining principal ₹${outstandingPrincipal.toFixed(2)}`
    };
  }

  const monthlyInterestAmount = outstandingPrincipal * loan.interestRate / 100;
  const interestAmount = monthlyInterestAmount * monthsToPay;
  const currentDueDate = new Date(loan.nextInterestDate);
  const nextDueDate = addCalendarMonths(currentDueDate, monthsToPay);

  loan.lastInterestDate = addCalendarMonths(nextDueDate, -1);
  loan.nextInterestDate = nextDueDate;
  loan.totalInterestPaid += interestAmount;
  loan.totalAmount += interestAmount;
  loan.payments.push({
    date: paymentDate || new Date(),
    amount: interestAmount,
    type: 'interest',
    monthsCovered: monthsToPay
  });
  loan.missedMonths = Math.max(0, pendingMonths - monthsToPay);

  if (principalPaid > 0) {
    loan.amountGiven = toMoneyNumber(outstandingPrincipal - principalPaid, 0);
    loan.totalAmount = Math.max(0, toMoneyNumber((loan.totalAmount || 0) - principalPaid, 0));
    loan.payments.push({
      date: paymentDate || new Date(),
      amount: principalPaid,
      type: 'principal'
    });

    if (loan.amountGiven <= 0) {
      loan.amountGiven = 0;
      loan.isCompleted = true;
      loan.principalReturned = true;
    }
  }

  return { updated: true, interestAmount, principalPaid };
}

// GET all loans
router.get('/', async (req, res) => {
  try {
    const loans = await Loan.find({ owner: req.user.id });
    res.json(loans);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE all loans
router.delete('/', async (req, res) => {
  try {
    const result = await Loan.deleteMany({ owner: req.user.id });
    res.json({ deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET single loan
router.get('/:id', async (req, res) => {
  try {
    const loan = await Loan.findOne({ _id: req.params.id, owner: req.user.id });
    if (!loan) return res.status(404).json({ message: 'Loan not found' });
    res.json(loan);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST new loan
router.post('/', async (req, res) => {
  const startDate = toValidDate(req.body.startDate) || new Date();
  const nextInterestDate = toValidDate(req.body.nextInterestDate) || addCalendarMonths(startDate, 1);

  const loan = new Loan({
    owner: req.user.id,
    personName: req.body.personName,
    amountGiven: req.body.amountGiven,
    interestRate: req.body.interestRate,
    email: req.body.email,
    contact: req.body.contact,
    startDate,
    lastInterestDate: startDate,
    nextInterestDate
  });
  try {
    const newLoan = await loan.save();
    res.status(201).json(newLoan);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT edit loan details
router.put('/:id', async (req, res) => {
  try {
    const loan = await Loan.findOne({ _id: req.params.id, owner: req.user.id });
    if (!loan) return res.status(404).json({ message: 'Loan not found' });

    loan.personName = req.body.personName ?? loan.personName;
    loan.amountGiven = req.body.amountGiven ?? loan.amountGiven;
    loan.interestRate = req.body.interestRate ?? loan.interestRate;
    loan.email = req.body.email ?? loan.email;
    loan.contact = req.body.contact ?? loan.contact;

    const startDate = toValidDate(req.body.startDate);
    if (startDate) {
      loan.startDate = startDate;
    }

    const nextInterestDate = toValidDate(req.body.nextInterestDate);
    if (nextInterestDate) {
      loan.nextInterestDate = nextInterestDate;
      loan.lastInterestDate = addCalendarMonths(nextInterestDate, -1);
    }

    const updatedLoan = await loan.save();
    res.json(updatedLoan);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT update loan (pay interest for one or more pending months)
router.put('/:id/pay-interest', async (req, res) => {
  try {
    const loan = await Loan.findOne({ _id: req.params.id, owner: req.user.id });
    if (!loan || loan.isCompleted) return res.status(404).json({ message: 'Loan not found or completed' });

    const monthsToPay = Number(req.body.monthsToPay || 1);
    if (!Number.isInteger(monthsToPay) || monthsToPay <= 0) {
      return res.status(400).json({ message: 'monthsToPay must be a positive integer' });
    }
    const paymentDate = toValidDate(req.body.paymentDate) || new Date();
    const principalPaid = toMoneyNumber(req.body.principalPaid || 0, 0);
    if (principalPaid < 0) {
      return res.status(400).json({ message: 'principalPaid must be a positive number or 0' });
    }

    const applyToPersonProfile = Boolean(req.body.applyToPersonProfile);
    if (applyToPersonProfile && principalPaid > 0) {
      return res.status(400).json({
        message: 'principalPaid is supported only for single-loan payment right now'
      });
    }

    if (applyToPersonProfile) {
      const personNameKey = (loan.personName || '').trim();
      const personLoans = await Loan.find({
        owner: req.user.id,
        isCompleted: false,
        personName: new RegExp(`^${personNameKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
      });

      let totalInterestPaidNow = 0;
      const updatedLoans = [];

      for (const personLoan of personLoans) {
        const result = applyInterestToLoan(personLoan, monthsToPay, paymentDate, 0);
        if (result.updated) {
          totalInterestPaidNow += result.interestAmount;
          await personLoan.save();
          updatedLoans.push(personLoan);
        } else if (result.error) {
          return res.status(400).json({ message: result.error });
        }
      }

      if (updatedLoans.length === 0) {
        return res.status(400).json({ message: 'No pending interest months for this person right now' });
      }

      return res.json({
        updatedLoans,
        updatedCount: updatedLoans.length,
        totalInterestPaidNow
      });
    }

    const singleResult = applyInterestToLoan(loan, monthsToPay, paymentDate, principalPaid);
    if (singleResult.error) {
      return res.status(400).json({ message: singleResult.error });
    }
    const updatedLoan = await loan.save();
    return res.json(updatedLoan);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT return principal
router.put('/:id/return-principal', async (req, res) => {
  try {
    const loan = await Loan.findOne({ _id: req.params.id, owner: req.user.id });
    if (!loan || loan.isCompleted) return res.status(404).json({ message: 'Loan not found or already completed' });

    const principalAmount = toMoneyNumber(loan.amountGiven, 0);
    loan.principalReturned = true;
    loan.isCompleted = true;
    if (principalAmount > 0) {
      loan.payments.push({ amount: principalAmount, type: 'principal' });
    }

    const updatedLoan = await loan.save();
    res.json(updatedLoan);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// PUT reopen completed loan (resume previous state, not fresh reset)
router.put('/:id/reopen', async (req, res) => {
  try {
    const loan = await Loan.findOne({ _id: req.params.id, owner: req.user.id });
    if (!loan) return res.status(404).json({ message: 'Loan not found' });
    if (!loan.isCompleted) return res.status(400).json({ message: 'Loan is already active' });
    if (Number(loan.amountGiven) <= 0) {
      return res.status(400).json({ message: 'Cannot reopen loan because remaining principal is 0' });
    }

    // Undo the close action only. Keep original timeline/history intact.
    // Remove the latest principal-return entry if it exists.
    if (loan.payments && loan.payments.length > 0) {
      const lastPayment = loan.payments[loan.payments.length - 1];
      if (lastPayment.type === 'principal' && Number(lastPayment.amount) === Number(loan.amountGiven)) {
        loan.payments.pop();
      }
    }

    loan.isCompleted = false;
    loan.principalReturned = false;

    const updatedLoan = await loan.save();
    res.json(updatedLoan);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
