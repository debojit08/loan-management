const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const requireAuth = require('../middleware/auth');

const router = express.Router();

function normalizeMobileNumber(value) {
  return String(value || '').replace(/\D/g, '');
}

function isValidMobileNumber(mobileNumber) {
  return /^\d{10,15}$/.test(mobileNumber);
}

function issueToken(user) {
  return jwt.sign(
    { sub: String(user._id), mobileNumber: user.mobileNumber },
    process.env.JWT_SECRET || 'change-this-secret',
    { expiresIn: '7d' }
  );
}

function toPublicUser(user) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    mobileNumber: user.mobileNumber
  };
}

router.post('/signup', async (req, res) => {
  try {
    const fullName = String(req.body.fullName || '').trim();
    const mobileNumber = normalizeMobileNumber(req.body.mobileNumber);
    const password = String(req.body.password || '');

    if (!fullName) return res.status(400).json({ message: 'Full name is required' });
    if (!mobileNumber) return res.status(400).json({ message: 'Mobile number is required' });
    if (!isValidMobileNumber(mobileNumber)) {
      return res.status(400).json({ message: 'Please enter a valid mobile number (10-15 digits)' });
    }
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters' });

    const existing = await User.findOne({ mobileNumber });
    if (existing) {
      return res.status(409).json({ message: 'Mobile number already registered. Please log in.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ fullName, mobileNumber, passwordHash });
    const token = issueToken(user);
    return res.status(201).json({ token, user: toPublicUser(user) });
  } catch (error) {
    if (error?.code === 11000) {
      if (error?.keyPattern?.mobileNumber) {
        return res.status(409).json({ message: 'Mobile number already registered. Please log in.' });
      }
      if (error?.keyPattern?.email) {
        return res.status(500).json({ message: 'Legacy user index conflict. Please restart backend once and try again.' });
      }
    }
    return res.status(500).json({ message: 'Unable to sign up right now' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const mobileNumber = normalizeMobileNumber(req.body.mobileNumber);
    const password = String(req.body.password || '');

    if (!mobileNumber || !password) {
      return res.status(400).json({ message: 'Mobile number and password are required' });
    }
    if (!isValidMobileNumber(mobileNumber)) {
      return res.status(400).json({ message: 'Please enter a valid mobile number (10-15 digits)' });
    }

    const user = await User.findOne({ mobileNumber });
    if (!user) return res.status(401).json({ message: 'Invalid mobile number or password' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ message: 'Invalid mobile number or password' });

    const token = issueToken(user);
    return res.json({ token, user: toPublicUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Unable to log in right now' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ message: 'Unauthorized' });
    return res.json({ user: toPublicUser(user) });
  } catch (error) {
    return res.status(500).json({ message: 'Unable to load profile' });
  }
});

module.exports = router;
