const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signAccessToken } = require('../utils/jwt');
const { emitRealtimeEvent } = require('../services/notificationService');

/**
 * POST /api/v1/auth/register
 * Registers a new customer account.
 */
const register = asyncHandler(async (req, res) => {
  const { fullName, email, phone, password, preferredLanguage, defaultAddress } = req.body;

  const existing = await User.findOne({
    $or: [{ email: email.toLowerCase().trim() }, { phone: phone.trim() }],
  });
  if (existing) {
    throw new ApiError(409, 'An account with this email or phone number already exists.');
  }

  const user = await User.create({
    fullName,
    email,
    phone,
    passwordHash: password,
    role: 'customer',
    preferredLanguage: preferredLanguage || 'en',
    defaultAddress: defaultAddress || undefined,
    lastLoginAt: new Date(),
  });

  const token = signAccessToken(user);

  emitRealtimeEvent('user:updated', { userId: user._id, role: user.role }, { roles: ['admin'] });

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: {
      token,
      user: user.toJSON(),
    },
  });
});

/**
 * POST /api/v1/auth/login
 * Authenticates customer, admin, or delivery user by email or phone.
 */
const login = asyncHandler(async (req, res) => {
  const { identifier, email, phone, password } = req.body;
  const loginKey = (identifier || email || phone || '').trim();

  if (!loginKey || !password) {
    throw new ApiError(400, 'Email/phone and password are required.');
  }

  const query = loginKey.includes('@')
    ? { email: loginKey.toLowerCase() }
    : { phone: loginKey };

  const user = await User.findOne(query).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid credentials.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Please contact the administrator.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid credentials.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAccessToken(user);

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: user.toJSON(),
    },
  });
});

/**
 * GET /api/v1/auth/me
 * Returns the authenticated user's profile.
 */
const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: { user: req.user },
  });
});

/**
 * PATCH /api/v1/auth/profile
 * Updates the authenticated user's profile fields and optional profile image.
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone, preferredLanguage, defaultAddress } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (phone && phone.trim() !== user.phone) {
    const duplicate = await User.findOne({ phone: phone.trim(), _id: { $ne: user._id } });
    if (duplicate) {
      throw new ApiError(409, 'Phone number is already registered to another user.');
    }
    user.phone = phone.trim();
  }

  if (fullName !== undefined) user.fullName = fullName;
  if (preferredLanguage !== undefined) user.preferredLanguage = preferredLanguage;
  if (defaultAddress !== undefined) {
    user.defaultAddress =
      typeof defaultAddress === 'string' ? JSON.parse(defaultAddress) : defaultAddress;
  }
  if (req.file) {
    user.profileImage = `/uploads/profiles/${req.file.filename}`;
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: { user: user.toJSON() },
  });
});

/**
 * PATCH /api/v1/auth/change-password
 * Verifies current password and updates passwordHash.
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  user.passwordHash = newPassword;
  await user.save();

  res.json({
    success: true,
    message: 'Password updated successfully',
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
};
