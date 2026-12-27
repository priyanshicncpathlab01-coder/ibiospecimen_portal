import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../utils/httpError.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please wait 15 minutes and try again.' },
});

// POST /api/auth/login
router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) throw new HttpError(400, 'Please enter your email and password.');

    const user = await User.findOne({ email }).select('+passwordHash');
    const ok = user && user.active && (await user.checkPassword(password));
    if (!ok) throw new HttpError(401, 'Email or password is incorrect.');

    res.json({ token: signToken(user), user: user.toPublic() });
  })
);

// GET /api/auth/me — lets the frontend confirm a stored token is still valid.
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

export default router;
