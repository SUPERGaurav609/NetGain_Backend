import { Router } from 'express'
import {
  adminCreateTicket,
  adminDeleteTicket,
  adminListTickets,
  adminUpdateTicket,
} from '../controllers/ticketController.js'
import { requireAdminAuth } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/', adminListTickets)
router.post('/', adminCreateTicket)
router.put('/:id', adminUpdateTicket)
router.delete('/:id', adminDeleteTicket)

export default router
