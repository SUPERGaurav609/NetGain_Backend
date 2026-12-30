import { Router } from 'express'
import {
  adminGetSettings,
  adminResetSettings,
  adminUpdateSettings,
} from '../controllers/settingController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/', adminGetSettings)
router.put('/', adminUpdateSettings)
router.post('/reset', adminResetSettings)

export default router
