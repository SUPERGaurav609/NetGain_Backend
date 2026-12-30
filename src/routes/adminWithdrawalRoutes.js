import { Router } from 'express'
import {
  adminCreateWithdrawal,
  adminDeleteWithdrawal,
  adminListWithdrawals,
  adminUpdateWithdrawal,
} from '../controllers/withdrawalController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/', adminListWithdrawals)
router.post('/', adminCreateWithdrawal)
router.put('/:id', adminUpdateWithdrawal)
router.delete('/:id', adminDeleteWithdrawal)

export default router
