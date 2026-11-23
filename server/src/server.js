import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables reliably from both current directory and server/.env
dotenv.config();
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import app from './app.js';
import { connectDB } from './config/db.js';
import { AdminService } from './services/adminService.js';
import { NotificationService } from './services/notificationService.js';

// Connect to database & guard Super Admin account
await connectDB();
try {
  await AdminService.ensureDefaultAdmin();
} catch (err) {
  console.error('[Admin Guard Warning]:', err.message);
}

// Background auto-cleanup of user notifications older than retention days (default: 5 days)
NotificationService.cleanupOldUserNotifications().catch(() => { });
setInterval(() => {
  NotificationService.cleanupOldUserNotifications().catch(() => { });
}, 60 * 60 * 1000);

// Start HTTP server
const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use by another process.`);
    process.exit(1);
  } else {
    console.error('Server error:', err);
  }
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err.message);
});
