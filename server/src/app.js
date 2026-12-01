import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import { cookieParserMiddleware } from './middleware/cookieParser.js';

// Import aggregated routes from routes/index.js
import routes from './routes/index.js';

const app = express();

// Allowed origins for CORS with credentials
const configuredClientUrls = (process.env.CLIENT_URL || '')
  .split(',')
  .map(u => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:5000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5000',
  ...configuredClientUrls
];

// Global Middleware
app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests (e.g. mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
  const sanitizedOrigin = origin.replace(/\/+$/, '');
  if(
    allowedOrigins.includes(sanitizedOrigin) ||
      allowedOrigins.includes(origin) ||
      process.env.NODE_ENV !== 'production' ||
      sanitizedOrigin.startsWith('http://localhost:') ||
      sanitizedOrigin.startsWith('http://127.0.0.1:')
    ) {
  return callback(null, true);
}
    return callback(new Error('Not allowed by CORS'));
  },
credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept']
  }));
app.options('*', cors());
app.use(cookieParserMiddleware);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Serve uploaded product photos & assets statically
app.use('/uploads', express.static(path.resolve('uploads')));

// Mount all API routes from routes/index.js
app.use('/api', routes);

// System Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    brand: 'Novis Herbal API',
    timestamp: new Date().toISOString()
  });
});

// Centralized Global Error Handler Middleware
app.use((err, req, res, next) => {
  console.error('[API Server Error]:', err);
  res.status(err.statusCode || err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

export default app;
