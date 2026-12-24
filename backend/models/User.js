const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const USER_ROLES = ['customer', 'admin', 'delivery'];
const LANGUAGES = ['en', 'am'];

/**
 * User schema covering customers, administrators, and delivery personnel.
 */
const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      unique: true,
      trim: true,
      match: [
        /^(\+251|0)(7|9)\d{8}$/,
        'Please provide a valid Ethiopian phone number (e.g. +251911223344 or 0911223344)',
      ],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'customer',
      index: true,
    },
    preferredLanguage: {
      type: String,
      enum: LANGUAGES,
      default: 'en',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    profileImage: {
      type: String,
      default: '',
      trim: true,
    },
    defaultAddress: {
      label: { type: String, trim: true, default: '' },
      streetDetails: { type: String, trim: true, default: '' },
      latitude: { type: Number, min: -90, max: 90, default: null },
      longitude: { type: Number, min: -180, max: 180, default: null },
    },
    deliveryProfile: {
      vehicleType: {
        type: String,
        enum: ['motorcycle', 'van', 'pickup', 'bajaj', 'other'],
        default: 'motorcycle',
      },
      plateNumber: { type: String, trim: true, default: '' },
      isAvailable: { type: Boolean, default: true },
      currentLocation: {
        latitude: { type: Number, min: -90, max: 90, default: null },
        longitude: { type: Number, min: -180, max: 180, default: null },
        updatedAt: { type: Date, default: null },
      },
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    pushSubscriptions: {
      type: [
        {
          endpoint: { type: String, required: true, trim: true },
          expirationTime: { type: Number, default: null },
          keys: {
            p256dh: { type: String, required: true },
            auth: { type: String, required: true },
          },
          userAgent: { type: String, default: '' },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ fullName: 'text', email: 'text', phone: 'text' });

userSchema.pre('save', async function hashPasswordIfNeeded(next) {
  if (!this.isModified('passwordHash')) {
    return next();
  }
  if (/^\$2[aby]\$\d{2}\$/.test(this.passwordHash)) {
    return next();
  }
  const salt = await bcrypt.genSalt(12);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  return next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

module.exports = mongoose.model('User', userSchema);
module.exports.USER_ROLES = USER_ROLES;
module.exports.LANGUAGES = LANGUAGES;
