import { Router } from 'express'
import {
  adminCreatePackage,
  adminDeletePackage,
  adminListPackages,
  adminSyncPdfPackages,
  adminUpdatePackage,
} from '../controllers/packageController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/', adminListPackages)
router.post('/', adminCreatePackage)
router.post('/sync-pdf', adminSyncPdfPackages)
router.put('/:id', adminUpdatePackage)
router.delete('/:id', adminDeletePackage)

export default router
