require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');

const app = require('./app');
const { connectDB } = require('./config/db');
const { verifyAccessToken } = require('./utils/jwt');
const { User, Product } = require('./models');
const seedDatabase = require('./utils/seed');
const { setSocketServer } = require('./services/notificationService');
const { sweepExpiredReservations } = require('./services/reservationSweeper');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  const [userCount, productCount] = await Promise.all([
    User.countDocuments(),
    Product.countDocuments(),
  ]);
  if (userCount === 0 && productCount === 0) {
    console.log('Empty database detected. Running initial seed...');
    await seedDatabase({ skipConnect: true });
  }

  const server = http.createServer(app);
  const allowedOrigins = app.parseAllowedOrigins
    ? app.parseAllowedOrigins()
    : [process.env.CLIENT_URL || 'http://localhost:5173'];

  const io = new Server(server, {
    cors: {
      origin: allowedOrigins.includes('*') ? true : allowedOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication token required'));
      }
      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.sub).select('role isActive');
      if (!user || !user.isActive) {
        return next(new Error('Invalid or inactive user'));
      }
      socket.user = { id: user._id.toString(), role: user.role };
      return next();
    } catch {
      return next(new Error('Socket authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`);
    socket.join(`role:${socket.user.role}`);

    socket.on('order:join', (orderId) => {
      if (orderId) socket.join(`order:${orderId}`);
    });

    socket.on('order:leave', (orderId) => {
      if (orderId) socket.leave(`order:${orderId}`);
    });
  });

  setSocketServer(io);

  // Sweep expired unpaid checkout reservations every 60 seconds
  setInterval(() => {
    sweepExpiredReservations().catch((err) =>
      console.error('Reservation sweeper error:', err.message)
    );
  }, 60 * 1000);

  server.listen(PORT, () => {
    console.log(`Smart Flour Mill API running on port ${PORT}`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
