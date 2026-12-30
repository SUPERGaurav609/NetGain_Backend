import { Router } from 'express'
import {
  adminCreateCommission,
  adminDeleteCommission,
  adminDistributeBonusPool,
  adminListCommissions,
  adminSyncReferralCommissions,
  adminUpdateCommission,
} from '../controllers/commissionController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/', adminListCommissions)
router.post('/', adminCreateCommission)
router.post('/sync-referrals', adminSyncReferralCommissions)
router.post('/distribute-pool', adminDistributeBonusPool)
router.put('/:id', adminUpdateCommission)
router.delete('/:id', adminDeleteCommission)

export default router
