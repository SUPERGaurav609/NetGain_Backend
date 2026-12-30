const attempts = new Map()

export function authRateLimiter({ windowMs = 15 * 60 * 1000, max = 25 } = {}) {
  return (req, res, next) => {
    const key = req.ip || req.headers['x-forwarded-for'] || 'unknown'
    const now = Date.now()
    const entry = attempts.get(key)

    if (!entry || now > entry.resetAt) {
      attempts.set(key, { count: 1, resetAt: now + windowMs })
      return next()
    }

    if (entry.count >= max) {
      return res.status(429).json({
        ok: false,
        message: 'Too many authentication attempts. Please try again later.',
      })
    }

    entry.count += 1
    return next()
  }
}
