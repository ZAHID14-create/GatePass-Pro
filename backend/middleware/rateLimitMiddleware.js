const { rateLimit } = require('express-rate-limit');

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Too many failed login attempts. Please wait a few minutes before trying again.'
  }
});

const demoSessionRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.DEMO_SESSION_RATE_LIMIT_MAX) || 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Too many demonstration session initialization attempts. Please wait a few minutes before trying again.'
  }
});

const resetRateLimiter = rateLimit({
  windowMs: Number(process.env.RESET_RATE_LIMIT_WINDOW_MS) || 60 * 1000,
  limit: () => {
    const configuredMax = Number(process.env.RESET_RATE_LIMIT_MAX);
    if (Number.isFinite(configuredMax) && configuredMax > 0) {
      return configuredMax;
    }
    return process.env.DEMO_MODE === 'true' ? 10 : 5;
  },
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many application reset attempts. Please wait before trying again.'
  },
  handler: (req, res, next, options) => {
    console.warn('[RateLimit] Reset endpoint HTTP 429 triggered:', {
      method: req.method,
      path: req.originalUrl,
      status: options.statusCode,
      requestCount: req.rateLimit ? req.rateLimit.current : null,
      limit: req.rateLimit ? req.rateLimit.limit : null,
      remaining: req.rateLimit ? req.rateLimit.remaining : 0
    });
    res.status(options.statusCode).json(options.message);
  }
});

module.exports = {
  loginRateLimiter,
  demoSessionRateLimiter,
  resetRateLimiter
};
