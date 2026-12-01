const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Session = require('../models/Session');
const UserPreference = require('../models/UserPreference');
const AutomationSettings = require('../models/AutomationSettings');
const AuditLog = require('../models/AuditLog');

const { getValidatedJwtSecret } = require('../config/envValidator');

const generateToken = (id) => {
  return jwt.sign({ id }, getValidatedJwtSecret(), {
    expiresIn: '30d',
  });
};

const sendTokenResponse = async (user, statusCode, res, message, req = null) => {
  const token = generateToken(user._id);

  const expiresDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const isProd = process.env.NODE_ENV === 'production';
  const cookieOptions = {
    expires: expiresDate,
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
  };

  res.cookie('token', token, cookieOptions);

  if (req) {
    try {
      await Session.create({
        userId: user._id,
        token,
        ipAddress: req.ip || req.headers['x-forwarded-for'] || '',
        userAgent: req.headers['user-agent'] || '',
        expiresAt: expiresDate,
      });
    } catch (e) {
      // non-fatal session log
    }
  }

  return res.status(statusCode).json({
    success: true,
    message,
    token,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      headline: user.headline,
      defaultResumeId: user.defaultResumeId,
      role: user.role,
    },
  });
};

// API-001: Register user
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, headline } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide full name, email, and password',
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const user = await User.create({
      name,
      email,
      password,
      headline: headline || 'Full Stack Software Engineer',
    });

    await UserPreference.create({
      userId: user._id,
      preferredJobTitles: ['Software Engineer', 'Full Stack Developer', 'React Developer'],
      targetSkills: ['JavaScript', 'React', 'Node.js', 'MongoDB'],
      preferredLocations: ['Remote', 'San Francisco', 'New York'],
      workplaceType: 'any',
      minMatchPercentage: 80,
      dailyApplicationLimit: 10,
    });

    await AutomationSettings.create({
      userId: user._id,
      isEnabled: false,
      mode: 'approval',
      minMatchScore: 75,
      dailyLimit: 10,
    });

    await sendTokenResponse(user, 201, res, 'User registered successfully', req);
  } catch (error) {
    next(error);
  }
};

// API-002: Login user
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    await sendTokenResponse(user, 200, res, 'Login successful', req);
  } catch (error) {
    next(error);
  }
};

// API-003: Logout user
exports.logout = async (req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 5 * 1000),
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
  });

  res.status(200).json({
    success: true,
    message: 'User logged out successfully',
  });
};

// API-004: Get current user profile
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

// API-005: Refresh/verify active authentication session
exports.refreshSession = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Session is active and verified',
    user: req.user,
  });
};

// API-006: Update password
exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current and new password',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password does not match records',
      });
    }

    user.password = newPassword;
    await user.save();

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_PASSWORD',
      entityType: 'User',
      entityId: req.user._id.toString(),
      ipAddress: req.ip || '',
    });

    res.status(200).json({
      success: true,
      message: 'Password updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

// API-007: List active user sessions
exports.listSessions = async (req, res, next) => {
  try {
    const sessions = await Session.find({ userId: req.user._id, isValid: true })
      .sort({ createdAt: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      sessions,
    });
  } catch (error) {
    next(error);
  }
};

// API-008: Revoke specific session by ID
exports.revokeSession = async (req, res, next) => {
  try {
    const session = await Session.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isValid: false },
      { new: true }
    );

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found or already invalidated',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Session revoked successfully',
    });
  } catch (error) {
    next(error);
  }
};

// API-009: Revoke all other active sessions
exports.revokeOtherSessions = async (req, res, next) => {
  try {
    const currentToken = req.cookies?.token || req.headers.authorization?.split(' ')[1];
    await Session.updateMany(
      { userId: req.user._id, token: { $ne: currentToken } },
      { isValid: false }
    );

    res.status(200).json({
      success: true,
      message: 'All other active sessions have been revoked',
    });
  } catch (error) {
    next(error);
  }
};

// API-010: Request password reset / security verification token
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email address',
      });
    }

    const user = await User.findOne({ email });
    res.status(200).json({
      success: true,
      message: 'If an account with that email exists, password reset instructions have been generated.',
      simulatedToken: user ? Buffer.from(`${user._id}:${Date.now()}`).toString('base64') : null,
    });
  } catch (error) {
    next(error);
  }
};
