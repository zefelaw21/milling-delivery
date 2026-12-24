const jwt = require('jsonwebtoken');

/**
 * Generates a signed JWT for an authenticated user.
 */
const signAccessToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    secret,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

/**
 * Verifies a JWT string and returns the decoded payload.
 */
const verifyAccessToken = (token) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }
  return jwt.verify(token, secret);
};

module.exports = {
  signAccessToken,
  verifyAccessToken,
};
