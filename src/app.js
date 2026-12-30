import compression from 'compression'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import { errorHandler, notFoundHandler } from './middlewares/errorMiddleware.js'
import adminAuthRoutes from './routes/adminAuthRoutes.js'
import adminCommissionRoutes from './routes/adminCommissionRoutes.js'
import adminCourseRoutes from './routes/adminCourseRoutes.js'
import adminMemberRoutes from './routes/adminMemberRoutes.js'
import adminPackageRoutes from './routes/adminPackageRoutes.js'
import adminPaymentRoutes from './routes/adminPaymentRoutes.js'
import adminSettingRoutes from './routes/adminSettingRoutes.js'
import adminTicketRoutes from './routes/adminTicketRoutes.js'
import adminWithdrawalRoutes from './routes/adminWithdrawalRoutes.js'
import courseRoutes from './routes/courseRoutes.js'
import memberRoutes from './routes/memberRoutes.js'
import packageRoutes from './routes/packageRoutes.js'

const app = express()

app.use(helmet())
app.use(compression())
const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'https://net-gain-website.vercel.app',
  'https://net-gain-panel.vercel.app',
]

const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const allowedOrigins = Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]))

app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : ''
      if (
        !normalizedOrigin ||
        allowedOrigins.includes(normalizedOrigin) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin)
      ) {
        return callback(null, true)
      }
      return callback(new Error('Not allowed by CORS'))
    },
    credentials: true,
  }),
)
app.use(express.json({ limit: '5mb' }))
app.use(express.urlencoded({ extended: true, limit: '5mb' }))
app.use(morgan('dev'))

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'netgain-backend',
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/admin', adminAuthRoutes)
app.use('/api/admin/commissions', adminCommissionRoutes)
app.use('/api/admin/courses', adminCourseRoutes)
app.use('/api/admin/members', adminMemberRoutes)
app.use('/api/admin/packages', adminPackageRoutes)
app.use('/api/admin/payments', adminPaymentRoutes)
app.use('/api/admin/settings', adminSettingRoutes)
app.use('/api/admin/tickets', adminTicketRoutes)
app.use('/api/admin/withdrawals', adminWithdrawalRoutes)
app.use('/api/courses', courseRoutes)
app.use('/api/members', memberRoutes)
app.use('/api/packages', packageRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
