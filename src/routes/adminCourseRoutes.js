import { Router } from 'express'
import {
  adminAddLesson,
  adminCreateCourse,
  adminDeleteCourse,
  adminDeleteLesson,
  adminListCourses,
  adminSyncPdfCourses,
  adminUpdateCourse,
} from '../controllers/courseController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/', adminListCourses)
router.post('/', adminCreateCourse)
router.post('/sync-pdf', adminSyncPdfCourses)
router.put('/:id', adminUpdateCourse)
router.delete('/:id', adminDeleteCourse)
router.post('/:id/lessons', adminAddLesson)
router.delete('/:id/lessons/:lessonId', adminDeleteLesson)

export default router
