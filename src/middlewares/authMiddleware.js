import jwt from 'jsonwebtoken'
import Admin from '../models/Admin.js'
import Member from '../models/Member.js'

export async function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

  if (!token) {
    return res.status(401).json({
      ok: false,
      message: 'Authentication required. Missing Bearer token.',
    })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    if (decoded.role !== 'superadmin' || !decoded.id) {
      return res.status(403).json({
        ok: false,
        message: 'Forbidden: Super Admin access required.',
      })
    }

    const admin = await Admin.findById(decoded.id)
      .select('_id email status')
      .lean()

    if (!admin || admin.status !== 'Active') {
      return res.status(401).json({
        ok: false,
        message: 'Session invalid or admin account is inactive.',
      })
    }

    req.admin = { id: admin._id.toString(), email: admin.email, role: 'superadmin' }
    return next()
  } catch {
    return res.status(401).json({
      ok: false,
      message: 'Invalid or expired token.',
    })
  }
}

export async function requireMemberAuth(req, res, next) {
  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null

  if (!token) {
    return res.status(401).json({
      ok: false,
      message: 'Authentication required. Missing Bearer token.',
    })
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    if (decoded.role !== 'member' || !decoded.id) {
      return res.status(403).json({
        ok: false,
        message: 'Forbidden: Member access required.',
      })
    }

    const member = await Member.findById(decoded.id)
      .select('_id memberCode email status kyc.status')
      .lean()

    if (!member) {
      return res.status(401).json({
        ok: false,
        message: 'Member account not found.',
      })
    }

    if (!decoded.impersonatedByAdmin && (member.status !== 'Active' || member.kyc?.status !== 'Verified')) {
      return res.status(403).json({
        ok: false,
        message: 'Account is pending Super Admin approval or inactive.',
      })
    }

    req.member = {
      id: member._id.toString(),
      memberCode: member.memberCode,
      email: member.email,
      role: 'member',
      impersonatedByAdmin: Boolean(decoded.impersonatedByAdmin),
    }
    return next()
  } catch {
    return res.status(401).json({
      ok: false,
      message: 'Invalid or expired token.',
    })
  }
}
