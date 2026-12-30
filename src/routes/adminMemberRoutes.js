import { Router } from 'express'
import {
  adminCreateMember,
  adminDeleteMember,
  adminGetMemberNetwork,
  adminImpersonateMember,
  adminListMembers,
  adminReviewMemberKyc,
  adminUpdateMember,
  adminUpdateMemberStatus,
} from '../controllers/memberController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/', adminListMembers)
router.post('/', adminCreateMember)
router.get('/:id/network', adminGetMemberNetwork)
router.put('/:id', adminUpdateMember)
router.patch('/:id/status', adminUpdateMemberStatus)
router.patch('/:id/kyc', adminReviewMemberKyc)
router.post('/:id/impersonate', adminImpersonateMember)
router.delete('/:id', adminDeleteMember)

export default router
