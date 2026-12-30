import { Router } from 'express'
import {
  getMemberMe,
  getMemberReferrals,
  loginMember,
  registerMember,
  resubmitMemberKyc,
  updateMemberMe,
} from '../controllers/memberController.js'
import {
  changeMemberPassword,
  createMemberTicket,
  createMemberWithdrawal,
  getMemberCommissions,
  getMemberPayments,
  getMemberTeamTree,
  getMemberTickets,
  getMemberWithdrawals,
} from '../controllers/memberPortalController.js'
import { requireMemberAuth } from '../middlewares/authMiddleware.js'
import { authRateLimiter } from '../middlewares/rateLimitMiddleware.js'

const router = Router()
const authLimiter = authRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 })

router.post('/register', authLimiter, registerMember)
router.post('/login', authLimiter, loginMember)
router.get('/me', requireMemberAuth, getMemberMe)
router.put('/me', requireMemberAuth, updateMemberMe)
router.put('/me/password', requireMemberAuth, changeMemberPassword)
router.put('/me/kyc', requireMemberAuth, resubmitMemberKyc)
router.get('/me/referrals', requireMemberAuth, getMemberReferrals)
router.get('/me/team', requireMemberAuth, getMemberTeamTree)
router.get('/me/commissions', requireMemberAuth, getMemberCommissions)
router.get('/me/withdrawals', requireMemberAuth, getMemberWithdrawals)
router.post('/me/withdrawals', requireMemberAuth, createMemberWithdrawal)
router.get('/me/payments', requireMemberAuth, getMemberPayments)
router.get('/me/tickets', requireMemberAuth, getMemberTickets)
router.post('/me/tickets', requireMemberAuth, createMemberTicket)

export default router
