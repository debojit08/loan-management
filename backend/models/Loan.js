const mongoose = require('mongoose');

const loanSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  personName: { type: String, required: true },
  amountGiven: { type: Number, required: true },
  interestRate: { type: Number, required: true }, // monthly %
  contact: { type: String }, // contact info
  startDate: { type: Date, default: Date.now },
  lastInterestDate: { type: Date, default: Date.now },
  nextInterestDate: { type: Date, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }, // 30 days later
  totalInterestPaid: { type: Number, default: 0 },
  totalAmount: { type: Number, default: function() { return this.amountGiven; } },
  email: { type: String }, // optional for notifications
  isCompleted: { type: Boolean, default: false },
  principalReturned: { type: Boolean, default: false },
  payments: [{
    date: { type: Date, default: Date.now },
    amount: Number,
    type: { type: String, enum: ['interest', 'principal'] },
    monthsCovered: { type: Number, default: 1 }
  }],
  missedMonths: { type: Number, default: 0 } // for compound interest
});

module.exports = mongoose.model('Loan', loanSchema);
