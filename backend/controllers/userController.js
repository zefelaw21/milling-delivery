const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { emitRealtimeEvent } = require('../services/notificationService');
const { parsePagination } = require('../utils/pagination');

/**
 * GET /api/v1/users
 * Admin: Lists users with filtering by role, active state, and text search.
 */
const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const { role, isActive, search } = req.query;

  const filter = {};
  if (role && role !== 'admin') {
    filter.role = role;
  } else {
    filter.role = { $ne: 'admin' };
  }
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: users,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
});

/**
 * POST /api/v1/users/delivery
 * Admin: Creates a delivery personnel account.
 */
const createDeliveryPersonnel = asyncHandler(async (req, res) => {
  const {
    fullName,
    email,
    phone,
    password,
    preferredLanguage,
    vehicleType,
    plateNumber,
  } = req.body;

  const existing = await User.findOne({
    $or: [{ email: email.toLowerCase().trim() }, { phone: phone.trim() }],
  });
  if (existing) {
    throw new ApiError(409, 'Email or phone already in use.');
  }

  const user = await User.create({
    fullName,
    email,
    phone,
    passwordHash: password,
    role: 'delivery',
    preferredLanguage: preferredLanguage || 'en',
    deliveryProfile: {
      vehicleType: vehicleType || 'motorcycle',
      plateNumber: plateNumber || '',
      isAvailable: true,
    },
  });

  emitRealtimeEvent('user:updated', { userId: user._id, role: user.role }, { roles: ['admin'] });

  res.status(201).json({
    success: true,
    message: 'Delivery personnel created successfully',
    data: user.toJSON(),
  });
});

/**
 * PATCH /api/v1/users/:id
 * Admin: Edits customer or delivery personnel details.
 */
const updateUserByAdmin = asyncHandler(async (req, res) => {
  const { fullName, email, phone, preferredLanguage, deliveryProfile, isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (email && email.toLowerCase().trim() !== user.email) {
    const dup = await User.findOne({
      email: email.toLowerCase().trim(),
      _id: { $ne: user._id },
    });
    if (dup) throw new ApiError(409, 'Email already in use.');
    user.email = email.toLowerCase().trim();
  }

  if (phone && phone.trim() !== user.phone) {
    const dup = await User.findOne({ phone: phone.trim(), _id: { $ne: user._id } });
    if (dup) throw new ApiError(409, 'Phone number already in use.');
    user.phone = phone.trim();
  }

  if (fullName !== undefined) user.fullName = fullName;
  if (preferredLanguage !== undefined) user.preferredLanguage = preferredLanguage;
  if (isActive !== undefined) user.isActive = Boolean(isActive);

  if (deliveryProfile && user.role === 'delivery') {
    user.deliveryProfile = {
      ...user.deliveryProfile?.toObject?.(),
      ...deliveryProfile,
    };
  }

  await user.save();

  res.json({
    success: true,
    message: 'User updated successfully',
    data: user.toJSON(),
  });
});

/**
 * PATCH /api/v1/users/:id/status
 * Admin: Activates or deactivates a user account.
 */
const toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }
  if (user.role === 'admin' || user._id.toString() === req.user._id.toString()) {
    throw new ApiError(400, 'Admin accounts cannot be deactivated here.');
  }

  user.isActive =
    req.body.isActive !== undefined ? Boolean(req.body.isActive) : !user.isActive;
  await user.save();

  emitRealtimeEvent('user:updated', { userId: user._id, role: user.role }, { roles: ['admin'] });

  res.json({
    success: true,
    message: `Account ${user.isActive ? 'activated' : 'deactivated'} successfully`,
    data: user.toJSON(),
  });
});

/**
 * PATCH /api/v1/users/:id/reset-password
 * Admin: Sets a new password for a customer or delivery user without requiring the previous password.
 */
const resetUserPasswordByAdmin = asyncHandler(async (req, res) => {
  const { newPassword } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }
  if (user.role === 'admin') {
    throw new ApiError(403, 'Cannot reset another admin password from this list.');
  }

  user.passwordHash = String(newPassword);
  await user.save();

  res.json({
    success: true,
    message: 'Password reset successfully',
  });
});

module.exports = {
  listUsers,
  createDeliveryPersonnel,
  updateUserByAdmin,
  toggleUserStatus,
  resetUserPasswordByAdmin,
};
