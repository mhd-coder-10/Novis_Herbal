import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  let token;
    // 1. Check secure httpOnly cookie first (primary browser mechanism)
    if (req.cookies && req.cookies.novise_token) {
      token = req.cookies.novise_token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      // 2. Fallback to Authorization Bearer header for mobile apps / external tools
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Not authorized, token missing' });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'novise_jwt_secret');
      req.user = await User.findById(decoded.id).select('-password');
      if (!req.user || !req.user.isActive) {
        return res.status(401).json({ success: false, message: 'User not found or deactivated' });
      }
      next();
    } catch (error) {
      return res.status(401).json({ success: false, message: 'Not authorized, token invalid or expired' });
    }
  };

  export const authorize = (...roles) => {
    return (req, res, next) => {
      if (!req.user || !roles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: `User role '${req.user?.role}' is not authorized to access this resource`
        });
      }
      next();
    };
  };

  export const optionalProtect = async (req, res, next) => {
    let token;
      // 1. Check secure httpOnly cookie first
      if (req.cookies && req.cookies.novise_token) {
        token = req.cookies.novise_token;
      } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        // 2. Fallback to Authorization Bearer header
        token = req.headers.authorization.split(' ')[1];
      }

      if (!token) {
        req.user = null;
        return next();
      }

      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'novise_jwt_secret');
        req.user = await User.findById(decoded.id).select('-password');
      } catch (error) {
        req.user = null;
      }
      next();
    };
