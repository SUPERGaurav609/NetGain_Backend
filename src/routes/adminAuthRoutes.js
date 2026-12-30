import { Router } from 'express'
import {
  changeAdminPassword,
  getAdminProfile,
  loginAdmin,
  registerAdmin,
  updateAdminProfile,
} from '../controllers/adminAuthController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'
import { authRateLimiter } from '../middlewares/rateLimitMiddleware.js'

const router = Router()
const loginLimiter = authRateLimiter({ windowMs: 15 * 60 * 1000, max: 25 })

router.post('/register', loginLimiter, registerAdmin)
router.post('/login', loginLimiter, loginAdmin)
router.get('/profile', requireAdminAuth, getAdminProfile)
router.put('/profile', requireAdminAuth, updateAdminProfile)
router.put('/change-password', requireAdminAuth, changeAdminPassword)

export default router
