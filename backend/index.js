const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const nodemailer = require('nodemailer');
const schedule = require('node-schedule');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

async function repairUserIndexes() {
  try {
    const User = require('./models/User');
    const indexes = await User.collection.indexes();
    const hasLegacyEmailIndex = indexes.some((idx) => idx.name === 'email_1');
    if (hasLegacyEmailIndex) {
      await User.collection.dropIndex('email_1');
      console.log('Removed legacy users.email_1 index');
    }
  } catch (error) {
    console.log('User index repair skipped:', error.message);
  }
}

mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(async () => {
    console.log('MongoDB connected');
    await repairUserIndexes();
  })
  .catch(err => console.log(err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/loans', require('./routes/loans'));

// Email transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Daily check for upcoming interest dates
schedule.scheduleJob('0 9 * * *', async () => {
  const Loan = require('./models/Loan');
  const threeDaysFromNow = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const loans = await Loan.find({ nextInterestDate: { $lte: threeDaysFromNow } });

  loans.forEach(loan => {
    if (loan.email) {
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: loan.email,
        subject: 'Interest Payment Due Soon',
        text: `Dear ${loan.personName}, your interest payment of ₹${(loan.amountGiven * loan.interestRate / 100).toFixed(2)} is due on ${loan.nextInterestDate.toLocaleDateString()}.`
      };
      transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
          console.log(error);
        } else {
          console.log('Email sent: ' + info.response);
        }
      });
    }
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
