const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const productRoutes = require('./routes/productRoutes');
const ingredientRoutes = require('./routes/ingredientRoutes');
const productIngredientRoutes = require('./routes/productIngredientRoutes');
const pricingRoutes = require('./routes/pricingRoutes');
const mapsRoutes = require('./routes/mapsRoutes');
const orderRoutes = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const deliveryRoutes = require('./routes/deliveryRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const siteSettingsRoutes = require('./routes/siteSettingsRoutes');

const parseAllowedOrigins = () =>
  String(process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const app = express();

// Trust reverse proxy headers (Render, Railway, Nginx, Cloudflare) for accurate rate limiting & IPs
app.set('trust proxy', 1);

const frontendDistPath = path.join(__dirname, '..', 'frontend', 'dist');
const frontendIndexPath = path.join(frontendDistPath, 'index.html');
const shouldServeFrontend =
  process.env.SERVE_FRONTEND === 'true' ||
  (process.env.NODE_ENV === 'production' &&
    process.env.SERVE_FRONTEND !== 'false' &&
    fs.existsSync(frontendIndexPath));

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    // Allow Google Maps, Google Fonts, and WebSocket connections when serving the SPA
    contentSecurityPolicy: shouldServeFrontend ? false : undefined,
  })
);

const allowedOrigins = parseAllowedOrigins();
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
  })
);

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api', apiLimiter);

app.get('/api/v1/health', (_req, res) => {
  res.json({
    success: true,
    status: 'ok',
    service: 'Smart Flour Mill API',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/ingredients', ingredientRoutes);
app.use('/api/v1/product-ingredients', productIngredientRoutes);
app.use('/api/v1/pricing', pricingRoutes);
app.use('/api/v1/maps', mapsRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/deliveries', deliveryRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/site-settings', siteSettingsRoutes);

if (shouldServeFrontend && fs.existsSync(frontendIndexPath)) {
  app.use(
    express.static(frontendDistPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    return res.sendFile(frontendIndexPath);
  });
} else {
  app.get('/', (_req, res) => {
    res.json({
      success: true,
      service: 'Smart Flour Mill API',
      health: '/api/v1/health',
    });
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
module.exports.parseAllowedOrigins = parseAllowedOrigins;
