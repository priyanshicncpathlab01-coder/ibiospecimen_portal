import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { HttpError } from '../utils/httpError.js';

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });
}

/** Requires a valid "Authorization: Bearer <token>" header. Sets req.user. */
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new HttpError(401, 'Please log in to continue.');
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      throw new HttpError(401, 'Your session has expired. Please log in again.');
    }

    // Look the user up on every request so deactivated users lose access immediately.
    const user = await User.findById(payload.sub);
    if (!user || !user.active) {
      throw new HttpError(401, 'Your account is not active. Please contact the iBioSpecimen team.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Allows only the given roles, e.g. requireRole('admin'). Use after requireAuth. */
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return next(new HttpError(401, 'Please log in to continue.'));
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, 'You do not have permission to do this.'));
    }
    next();
  };
