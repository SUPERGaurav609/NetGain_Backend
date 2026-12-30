import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import Admin from '../models/Admin.js'

const BASE64_IMAGE_REGEX = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i
const MAX_BASE64_LENGTH = 2_800_000 // ~2MB binary image

function signAdminToken(admin) {
  return jwt.sign(
    {
      id: admin._id.toString(),
      email: admin.email,
      role: 'superadmin',
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  )
}

function parseDevice(ua = '') {
  let browser = 'Browser'
  if (/edg/i.test(ua)) browser = 'Edge'
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome'
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox'
  else if (/safari/i.test(ua)) browser = 'Safari'
  else if (/powershell/i.test(ua)) browser = 'API Client'

  let os = 'Unknown OS'
  if (/windows nt 10/i.test(ua)) os = 'Windows 10/11'
  else if (/windows/i.test(ua)) os = 'Windows'
  else if (/android/i.test(ua)) os = 'Android'
  else if (/iphone|ipad/i.test(ua)) os = 'iOS'
  else if (/mac os/i.test(ua)) os = 'macOS'
  else if (/linux/i.test(ua)) os = 'Linux'

  return `${browser} on ${os}`
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for']
  const raw = (typeof fwd === 'string' ? fwd.split(',')[0] : req.ip) || '127.0.0.1'
  return raw.replace('::ffff:', '').trim()
}

function sanitizeAdmin(admin) {
  return {
    id: admin._id.toString(),
    adminCode: admin.adminCode,
    fullName: admin.fullName,
    role: admin.role,
    email: admin.email,
    mobile: admin.mobile,
    location: admin.location,
    bio: admin.bio,
    profileImage: admin.profileImage || '',
    status: admin.status,
    lastLoginAt: admin.lastLoginAt,
    loginHistory: admin.loginHistory || [],
    createdAt: admin.createdAt,
  }
}

function validateBase64Image(imageStr) {
  if (!imageStr) return null
  if (!BASE64_IMAGE_REGEX.test(imageStr)) {
    return 'Invalid profileImage format. Must be a base64 data URI (png, jpg, jpeg, webp, gif).'
  }
  if (imageStr.length > MAX_BASE64_LENGTH) {
    return 'Profile image exceeds 2MB size limit.'
  }
  return null
}

export async function registerAdmin(req, res, next) {
  try {
    const { fullName, email, password, mobile, location, role, bio, profileImage } = req.body

    if (!fullName?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        ok: false,
        message: 'fullName, email, and password are required.',
      })
    }

    if (password.length < 6) {
      return res.status(400).json({
        ok: false,
        message: 'Password must be at least 6 characters.',
      })
    }

    const imgErr = validateBase64Image(profileImage)
    if (imgErr) {
      return res.status(400).json({ ok: false, message: imgErr })
    }

    const totalAdmins = await Admin.countDocuments()
    if (totalAdmins > 0) {
      const authHeader = req.headers.authorization || ''
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
      if (!token) {
        return res.status(403).json({
          ok: false,
          message: 'Public admin registration is disabled. Existing Super Admin authorization required.',
        })
      }
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        if (decoded.role !== 'superadmin') {
          return res.status(403).json({ ok: false, message: 'Forbidden.' })
        }
      } catch {
        return res.status(401).json({ ok: false, message: 'Invalid or expired token.' })
      }
    }

    const normalizedEmail = email.trim().toLowerCase()
    const existing = await Admin.findOne({ email: normalizedEmail }).select('_id').lean()
    if (existing) {
      return res.status(409).json({
        ok: false,
        message: 'An admin with this email already exists.',
      })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const count = await Admin.countDocuments()
    const adminCode = `NGA-ADMIN-${String(count + 1).padStart(2, '0')}`

    const admin = await Admin.create({
      adminCode,
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      mobile: mobile?.trim() || '',
      location: location?.trim() || 'New Delhi, India',
      role: role?.trim() || 'Chief Administrator',
      bio: bio?.trim() || '',
      profileImage: profileImage || '',
      lastLoginAt: new Date(),
    })

    const token = signAdminToken(admin)

    return res.status(201).json({
      ok: true,
      message: 'Super Admin registered successfully.',
      token,
      admin: sanitizeAdmin(admin),
    })
  } catch (err) {
    return next(err)
  }
}

export async function loginAdmin(req, res, next) {
  try {
    const { email, password } = req.body
    if (!email?.trim() || !password) {
      return res.status(400).json({
        ok: false,
        message: 'Email and password are required.',
      })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const admin = await Admin.findOne({ email: normalizedEmail })
      .select('+passwordHash')
      .lean()

    if (!admin) {
      return res.status(401).json({
        ok: false,
        message: 'No Super Admin account found with this email.',
      })
    }

    const isMatch = await bcrypt.compare(password, admin.passwordHash)
    if (!isMatch) {
      return res.status(401).json({
        ok: false,
        message: 'Incorrect password. Please try again.',
      })
    }

    if (admin.status !== 'Active') {
      return res.status(403).json({
        ok: false,
        message: 'Admin account is inactive.',
      })
    }

    const now = new Date()
    const loginEntry = {
      device: parseDevice(req.headers['user-agent'] || ''),
      ip: getClientIp(req),
      loggedInAt: now,
    }
    const updatedAdmin = await Admin.findByIdAndUpdate(
      admin._id,
      {
        $set: { lastLoginAt: now },
        $push: {
          loginHistory: {
            $each: [loginEntry],
            $position: 0,
            $slice: 10,
          },
        },
      },
      { new: true },
    ).lean()

    const token = signAdminToken(admin)
    return res.json({
      ok: true,
      message: 'Login successful.',
      token,
      admin: sanitizeAdmin(updatedAdmin || { ...admin, lastLoginAt: now }),
    })
  } catch (err) {
    return next(err)
  }
}

export async function getAdminProfile(req, res, next) {
  try {
    const admin = await Admin.findById(req.admin.id).lean()
    if (!admin) {
      return res.status(404).json({
        ok: false,
        message: 'Admin not found.',
      })
    }
    return res.json({
      ok: true,
      admin: sanitizeAdmin(admin),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateAdminProfile(req, res, next) {
  try {
    const { fullName, role, email, mobile, location, bio, profileImage } = req.body

    const imgErr = validateBase64Image(profileImage)
    if (imgErr) {
      return res.status(400).json({ ok: false, message: imgErr })
    }

    const updates = {}
    if (fullName !== undefined) updates.fullName = String(fullName).trim()
    if (role !== undefined) updates.role = String(role).trim()
    if (mobile !== undefined) updates.mobile = String(mobile).trim()
    if (location !== undefined) updates.location = String(location).trim()
    if (bio !== undefined) updates.bio = String(bio).trim()
    if (profileImage !== undefined) updates.profileImage = profileImage

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase()
      if (!normalizedEmail) {
        return res.status(400).json({ ok: false, message: 'Email cannot be empty.' })
      }
      const duplicate = await Admin.findOne({
        email: normalizedEmail,
        _id: { $ne: req.admin.id },
      })
        .select('_id')
        .lean()
      if (duplicate) {
        return res.status(409).json({
          ok: false,
          message: 'Another admin already uses this email.',
        })
      }
      updates.email = normalizedEmail
    }

    const updated = await Admin.findByIdAndUpdate(
      req.admin.id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean()

    if (!updated) {
      return res.status(404).json({
        ok: false,
        message: 'Admin not found.',
      })
    }

    const token = signAdminToken(updated)

    return res.json({
      ok: true,
      message: 'Profile updated successfully.',
      token,
      admin: sanitizeAdmin(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function changeAdminPassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        ok: false,
        message: 'currentPassword and newPassword are required.',
      })
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        ok: false,
        message: 'New password must be at least 6 characters.',
      })
    }

    const admin = await Admin.findById(req.admin.id).select('+passwordHash')
    if (!admin) {
      return res.status(404).json({ ok: false, message: 'Admin not found.' })
    }

    const isMatch = await bcrypt.compare(currentPassword, admin.passwordHash)
    if (!isMatch) {
      return res.status(401).json({
        ok: false,
        message: 'Current password is incorrect.',
      })
    }

    admin.passwordHash = await bcrypt.hash(newPassword, 10)
    await admin.save()

    return res.json({
      ok: true,
      message: 'Password changed successfully.',
    })
  } catch (err) {
    return next(err)
  }
}
