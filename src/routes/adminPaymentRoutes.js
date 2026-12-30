import { Router } from 'express'
import {
  adminCreatePayment,
  adminDeletePayment,
  adminListPayments,
  adminSyncMemberPayments,
  adminUpdatePayment,
} from '../controllers/paymentController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/', adminListPayments)
router.post('/', adminCreatePayment)
router.post('/sync-members', adminSyncMemberPayments)
router.put('/:id', adminUpdatePayment)
router.delete('/:id', adminDeletePayment)

export default router
