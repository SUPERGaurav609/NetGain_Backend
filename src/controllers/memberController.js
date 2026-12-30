import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import Commission from '../models/Commission.js'
import Member from '../models/Member.js'

const REFERRAL_PACKAGE_PRICES = {
  Basic: 2499,
  Standard: 4999,
  Premium: 9999,
}

const BASE64_IMAGE_REGEX = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/i
const MAX_BASE64_LENGTH = 2_800_000

function signMemberToken(member, extraClaims = {}) {
  return jwt.sign(
    {
      id: member._id.toString(),
      memberCode: member.memberCode,
      email: member.email,
      role: 'member',
      ...extraClaims,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' },
  )
}

function validateBase64Image(imageStr) {
  if (!imageStr) return null
  if (!BASE64_IMAGE_REGEX.test(imageStr)) {
    return 'Invalid image format. Must be a base64 data URI (png, jpg, jpeg, webp, gif).'
  }
  if (imageStr.length > MAX_BASE64_LENGTH) {
    return 'Image exceeds 2MB size limit.'
  }
  return null
}

function formatMember(m) {
  const parentObj = m.parentId && typeof m.parentId === 'object' ? m.parentId : null
  return {
    _id: m._id.toString(),
    id: m.memberCode,
    memberCode: m.memberCode,
    referralCode: m.referralCode,
    parentId: parentObj ? parentObj._id?.toString() : m.parentId?.toString() || null,
    parentCode: m.parentCode || parentObj?.memberCode || '',
    sponsor: parentObj?.fullName || (m.parentCode ? m.parentCode : 'Direct (No Sponsor)'),
    sponsorId: m.parentCode || '',
    name: m.fullName,
    fullName: m.fullName,
    email: m.email,
    mobile: m.mobile,
    dob: m.dob || '',
    address: m.address || '',
    city: m.city || '',
    state: m.state || '',
    pincode: m.pincode || '',
    package: m.package,
    placement: m.placement,
    profileImage: m.profileImage || '',
    pan: m.kyc?.pan || '',
    aadhaar: m.kyc?.aadhaar || '',
    bankName: m.kyc?.bankName || '',
    accountNo: m.kyc?.accountNo || '',
    ifsc: m.kyc?.ifsc || '',
    holderName: m.kyc?.holderName || m.fullName,
    documentImage: m.kyc?.documentImage || '',
    kycStatus: m.kyc?.status || 'Pending',
    rejectionReason: m.kyc?.rejectionReason || '',
    status: m.status,
    directs: m.directsCount || 0,
    leftPv: m.leftPv || 0,
    rightPv: m.rightPv || 0,
    walletBalance: m.walletBalance || 0,
    totalEarnings: m.totalEarnings || 0,
    rank: m.rank || 'Starter',
    joinedOn: m.createdAt
      ? new Date(m.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        })
      : '',
    createdAt: m.createdAt,
  }
}

async function generateNextMemberCode() {
  const latest = await Member.findOne()
    .sort({ createdAt: -1 })
    .select('memberCode')
    .lean()

  let nextNum = 1
  if (latest?.memberCode) {
    const match = latest.memberCode.match(/\d+$/)
    if (match) nextNum = Number(match[0]) + 1
  }
  return `NGA${String(nextNum).padStart(4, '0')}`
}

export async function registerMember(req, res, next) {
  try {
    const {
      fullName,
      email,
      mobile,
      password,
      dob,
      address,
      city,
      state,
      pincode,
      referralId,
      placement,
      package: pkg,
      pan,
      aadhaar,
      bankName,
      accountNo,
      ifsc,
      documentImage,
    } = req.body

    if (!fullName?.trim() || !email?.trim() || !mobile?.trim() || !password) {
      return res.status(400).json({
        ok: false,
        message: 'fullName, email, mobile, and password are required.',
      })
    }

    if (password.length < 6) {
      return res.status(400).json({
        ok: false,
        message: 'Password must be at least 6 characters.',
      })
    }

    const imgErr = validateBase64Image(documentImage)
    if (imgErr) {
      return res.status(400).json({ ok: false, message: imgErr })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const existingEmail = await Member.findOne({ email: normalizedEmail })
      .select('_id')
      .lean()
    if (existingEmail) {
      return res.status(409).json({
        ok: false,
        message: 'A member with this email already exists.',
      })
    }

    let parentMember = null
    const cleanRef = referralId?.trim().toUpperCase()
    if (cleanRef) {
      parentMember = await Member.findOne({
        $or: [{ referralCode: cleanRef }, { memberCode: cleanRef }],
      })
        .select('_id memberCode referralCode fullName')
        .lean()

      if (!parentMember) {
        return res.status(400).json({
          ok: false,
          message: `Invalid Referral ID "${cleanRef}". No member found with this ID.`,
        })
      }
    }

    const memberCode = await generateNextMemberCode()
    const passwordHash = await bcrypt.hash(password, 10)

    const created = await Member.create({
      memberCode,
      referralCode: memberCode,
      parentId: parentMember ? parentMember._id : null,
      parentCode: parentMember ? parentMember.referralCode : '',
      placement: placement || 'L1 - Left',
      fullName: fullName.trim(),
      email: normalizedEmail,
      mobile: mobile.trim(),
      passwordHash,
      dob: dob || '',
      address: address?.trim() || '',
      city: city?.trim() || '',
      state: state?.trim() || '',
      pincode: pincode?.trim() || '',
      package: pkg || 'Standard',
      kyc: {
        pan: pan?.trim().toUpperCase() || '',
        aadhaar: aadhaar?.trim() || '',
        bankName: bankName?.trim() || '',
        accountNo: accountNo?.trim() || '',
        ifsc: ifsc?.trim().toUpperCase() || '',
        holderName: fullName.trim(),
        documentImage: documentImage || '',
        status: 'Pending',
      },
      status: 'Pending',
    })

    const populated = await Member.findById(created._id)
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    return res.status(201).json({
      ok: true,
      message: 'Registration & KYC submitted! Awaiting Super Admin approval.',
      member: formatMember(populated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function loginMember(req, res, next) {
  try {
    const { emailOrId, password } = req.body
    if (!emailOrId?.trim() || !password) {
      return res.status(400).json({
        ok: false,
        message: 'Email / Member ID and password are required.',
      })
    }

    const raw = emailOrId.trim()
    const member = await Member.findOne({
      $or: [
        { email: raw.toLowerCase() },
        { memberCode: raw.toUpperCase() },
        { referralCode: raw.toUpperCase() },
      ],
    })
      .select('+passwordHash')
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    if (!member) {
      return res.status(401).json({
        ok: false,
        message: 'No member account found with this Email or Member ID.',
      })
    }

    const isMatch = await bcrypt.compare(password, member.passwordHash)
    if (!isMatch) {
      return res.status(401).json({
        ok: false,
        message: 'Incorrect password. Please try again.',
      })
    }

    if (member.kyc?.status === 'Pending') {
      return res.status(403).json({
        ok: false,
        message: `Account (${member.memberCode}) KYC is pending Super Admin approval.`,
      })
    }

    if (member.kyc?.status === 'Rejected') {
      return res.status(403).json({
        ok: false,
        message: `KYC Rejected: ${member.kyc?.rejectionReason || 'Contact support.'}`,
      })
    }

    if (member.status === 'Blocked') {
      return res.status(403).json({
        ok: false,
        message: `Account (${member.memberCode}) has been blocked by Super Admin.`,
      })
    }

    if (member.status !== 'Active') {
      return res.status(403).json({
        ok: false,
        message: `Account (${member.memberCode}) is currently ${member.status}.`,
      })
    }

    await Member.updateOne({ _id: member._id }, { $set: { lastLoginAt: new Date() } })
    const token = signMemberToken(member)

    return res.json({
      ok: true,
      message: 'Member login successful.',
      token,
      member: formatMember(member),
    })
  } catch (err) {
    return next(err)
  }
}

export async function getMemberMe(req, res, next) {
  try {
    const member = await Member.findById(req.member.id)
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()
    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }
    return res.json({ ok: true, member: formatMember(member) })
  } catch (err) {
    return next(err)
  }
}

export async function updateMemberMe(req, res, next) {
  try {
    const { fullName, mobile, dob, address, city, state, pincode, profileImage } = req.body
    const imgErr = validateBase64Image(profileImage)
    if (imgErr) {
      return res.status(400).json({ ok: false, message: imgErr })
    }

    const updates = {}
    if (fullName !== undefined) updates.fullName = String(fullName).trim()
    if (mobile !== undefined) updates.mobile = String(mobile).trim()
    if (dob !== undefined) updates.dob = String(dob)
    if (address !== undefined) updates.address = String(address).trim()
    if (city !== undefined) updates.city = String(city).trim()
    if (state !== undefined) updates.state = String(state).trim()
    if (pincode !== undefined) updates.pincode = String(pincode).trim()
    if (profileImage !== undefined) updates.profileImage = profileImage

    const updated = await Member.findByIdAndUpdate(
      req.member.id,
      { $set: updates },
      { new: true, runValidators: true },
    )
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    return res.json({ ok: true, message: 'Profile updated.', member: formatMember(updated) })
  } catch (err) {
    return next(err)
  }
}

export async function resubmitMemberKyc(req, res, next) {
  try {
    const { pan, aadhaar, bankName, accountNo, ifsc, holderName, documentImage } = req.body
    const imgErr = validateBase64Image(documentImage)
    if (imgErr) {
      return res.status(400).json({ ok: false, message: imgErr })
    }

    const updated = await Member.findByIdAndUpdate(
      req.member.id,
      {
        $set: {
          'kyc.pan': pan?.trim().toUpperCase() || '',
          'kyc.aadhaar': aadhaar?.trim() || '',
          'kyc.bankName': bankName?.trim() || '',
          'kyc.accountNo': accountNo?.trim() || '',
          'kyc.ifsc': ifsc?.trim().toUpperCase() || '',
          'kyc.holderName': holderName?.trim() || '',
          ...(documentImage !== undefined ? { 'kyc.documentImage': documentImage } : {}),
          'kyc.status': 'Pending',
          'kyc.rejectionReason': '',
        },
      },
      { new: true },
    )
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    return res.json({ ok: true, message: 'KYC submitted for review.', member: formatMember(updated) })
  } catch (err) {
    return next(err)
  }
}

export async function getMemberReferrals(req, res, next) {
  try {
    const [referrals, directCommissions] = await Promise.all([
      Member.find({ parentId: req.member.id }).sort({ createdAt: -1 }).lean(),
      Commission.find({ memberId: req.member.id, type: 'Direct Referral' }).lean(),
    ])

    const commBySource = new Map()
    for (const c of directCommissions) {
      if (c.sourceMemberCode && !commBySource.has(c.sourceMemberCode)) {
        commBySource.set(c.sourceMemberCode, c)
      }
    }

    const enriched = referrals.map((r) => {
      const base = formatMember(r)
      const pkgPrice = REFERRAL_PACKAGE_PRICES[r.package] || REFERRAL_PACKAGE_PRICES.Standard
      const expectedCommission = Math.round(pkgPrice * 0.2)
      const comm = commBySource.get(r.memberCode)
      return {
        ...base,
        packagePrice: pkgPrice,
        expectedCommission,
        earnedCommission: comm ? Number(comm.amount || 0) : 0,
        commissionStatus: comm
          ? comm.status
          : r.status === 'Active'
            ? 'Pending Sync'
            : 'Pending Activation',
      }
    })

    const totalReferralEarnings = directCommissions
      .filter((c) => c.status !== 'Rejected')
      .reduce((sum, c) => sum + Number(c.amount || 0), 0)

    return res.json({
      ok: true,
      referrals: enriched,
      totalReferralEarnings,
    })
  } catch (err) {
    return next(err)
  }
}

// --- Super Admin Controllers ---

export async function adminListMembers(req, res, next) {
  try {
    const members = await Member.find()
      .populate('parentId', 'fullName memberCode referralCode')
      .sort({ createdAt: -1 })
      .lean()

    return res.json({
      ok: true,
      members: members.map(formatMember),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminCreateMember(req, res, next) {
  try {
    const { fullName, email, mobile, password, referralId, placement, package: pkg } = req.body
    if (!fullName?.trim() || !email?.trim() || !mobile?.trim()) {
      return res.status(400).json({ ok: false, message: 'fullName, email, and mobile are required.' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const exists = await Member.findOne({ email: normalizedEmail }).select('_id').lean()
    if (exists) {
      return res.status(409).json({ ok: false, message: 'Email already registered.' })
    }

    let parentMember = null
    const cleanRef = referralId?.trim().toUpperCase()
    if (cleanRef) {
      parentMember = await Member.findOne({
        $or: [{ referralCode: cleanRef }, { memberCode: cleanRef }],
      })
        .select('_id memberCode referralCode')
        .lean()
      if (!parentMember) {
        return res.status(400).json({ ok: false, message: `Invalid Referral ID "${cleanRef}".` })
      }
    }

    const memberCode = await generateNextMemberCode()
    const passwordHash = await bcrypt.hash(password || 'member123', 10)

    const created = await Member.create({
      memberCode,
      referralCode: memberCode,
      parentId: parentMember ? parentMember._id : null,
      parentCode: parentMember ? parentMember.referralCode : '',
      placement: placement || 'L1 - Left',
      fullName: fullName.trim(),
      email: normalizedEmail,
      mobile: mobile.trim(),
      passwordHash,
      package: pkg || 'Standard',
      status: 'Active',
      'kyc.status': 'Verified',
      'kyc.reviewedAt': new Date(),
    })

    if (parentMember) {
      await Member.updateOne({ _id: parentMember._id }, { $inc: { directsCount: 1 } })
    }

    const populated = await Member.findById(created._id)
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    return res.status(201).json({
      ok: true,
      message: 'Member created and activated.',
      member: formatMember(populated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdateMember(req, res, next) {
  try {
    const existing = await Member.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const {
      fullName,
      mobile,
      package: pkg,
      placement,
      status,
      referralId,
      leftPv,
      rightPv,
      rank,
      pan,
      aadhaar,
      bankName,
      accountNo,
      ifsc,
      holderName,
      kycStatus,
      rejectionReason,
    } = req.body
    const updates = {}

    if (fullName !== undefined && fullName.trim()) {
      updates.fullName = fullName.trim()
    }
    if (mobile !== undefined && mobile.trim()) {
      updates.mobile = mobile.trim()
    }
    if (pkg !== undefined && ['Basic', 'Standard', 'Premium'].includes(pkg)) {
      updates.package = pkg
    }
    if (placement !== undefined && ['L1 - Left', 'L1 - Right', 'L2 - Left', 'L2 - Right'].includes(placement)) {
      updates.placement = placement
    }
    if (status !== undefined && ['Pending', 'Active', 'Inactive', 'Blocked'].includes(status)) {
      updates.status = status
    }
    if (leftPv !== undefined && !Number.isNaN(Number(leftPv))) {
      updates.leftPv = Math.max(0, Number(leftPv))
    }
    if (rightPv !== undefined && !Number.isNaN(Number(rightPv))) {
      updates.rightPv = Math.max(0, Number(rightPv))
    }
    if (rank !== undefined && String(rank).trim()) {
      updates.rank = String(rank).trim()
    }
    if (pan !== undefined) updates['kyc.pan'] = String(pan || '').trim().toUpperCase()
    if (aadhaar !== undefined) updates['kyc.aadhaar'] = String(aadhaar || '').trim()
    if (bankName !== undefined) updates['kyc.bankName'] = String(bankName || '').trim()
    if (accountNo !== undefined) updates['kyc.accountNo'] = String(accountNo || '').trim()
    if (ifsc !== undefined) updates['kyc.ifsc'] = String(ifsc || '').trim().toUpperCase()
    if (holderName !== undefined) updates['kyc.holderName'] = String(holderName || '').trim()
    if (kycStatus !== undefined && ['Pending', 'Verified', 'Rejected'].includes(kycStatus)) {
      updates['kyc.status'] = kycStatus
      updates['kyc.reviewedAt'] = kycStatus === 'Pending' ? null : new Date()
      if (kycStatus === 'Verified') {
        updates.status = updates.status || 'Active'
        updates['kyc.rejectionReason'] = ''
      }
    }
    if (rejectionReason !== undefined) {
      updates['kyc.rejectionReason'] = String(rejectionReason || '').trim()
    }

    if (referralId !== undefined) {
      const cleanRef = String(referralId || '').trim().toUpperCase()
      if (!cleanRef) {
        updates.parentId = null
        updates.parentCode = ''
      } else {
        const parentMember = await Member.findOne({
          $or: [{ referralCode: cleanRef }, { memberCode: cleanRef }],
        })
          .select('_id memberCode referralCode')
          .lean()
        if (!parentMember) {
          return res.status(400).json({ ok: false, message: `Invalid Sponsor / Referral ID "${cleanRef}".` })
        }
        if (parentMember._id.toString() === existing._id.toString()) {
          return res.status(400).json({ ok: false, message: 'A member cannot be their own sponsor.' })
        }
        updates.parentId = parentMember._id
        updates.parentCode = parentMember.referralCode || parentMember.memberCode
      }
    }

    const updated = await Member.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    )
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    return res.json({
      ok: true,
      message: `Member ${updated.memberCode} updated.`,
      member: formatMember(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdateMemberStatus(req, res, next) {
  try {
    const { status } = req.body
    if (!['Active', 'Inactive', 'Blocked', 'Pending'].includes(status)) {
      return res.status(400).json({ ok: false, message: 'Invalid status.' })
    }
    const updated = await Member.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true },
    )
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    if (!updated) return res.status(404).json({ ok: false, message: 'Member not found.' })
    return res.json({ ok: true, member: formatMember(updated) })
  } catch (err) {
    return next(err)
  }
}

export async function adminReviewMemberKyc(req, res, next) {
  try {
    const { action, rejectionReason } = req.body
    const existing = await Member.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const wasVerified = existing.kyc?.status === 'Verified'
    const isApprove = action === 'approve'

    const updated = await Member.findByIdAndUpdate(
      req.params.id,
      {
        $set: isApprove
          ? {
              'kyc.status': 'Verified',
              'kyc.rejectionReason': '',
              'kyc.reviewedAt': new Date(),
              status: 'Active',
            }
          : {
              'kyc.status': 'Rejected',
              'kyc.rejectionReason': rejectionReason || 'Document unclear, please resubmit.',
              'kyc.reviewedAt': new Date(),
              status: 'Pending',
            },
      },
      { new: true },
    )
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    if (isApprove && !wasVerified && existing.parentId) {
      await Member.updateOne({ _id: existing.parentId }, { $inc: { directsCount: 1 } })
    }

    return res.json({
      ok: true,
      message: isApprove ? 'KYC Approved & Member Activated.' : 'KYC Rejected.',
      member: formatMember(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminImpersonateMember(req, res, next) {
  try {
    const member = await Member.findById(req.params.id)
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const token = signMemberToken(member, { impersonatedByAdmin: true })
    return res.json({
      ok: true,
      token,
      member: formatMember(member),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDeleteMember(req, res, next) {
  try {
    const member = await Member.findById(req.params.id).lean()
    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    await Member.deleteOne({ _id: member._id })

    if (member.parentId && member.kyc?.status === 'Verified') {
      await Member.updateOne(
        { _id: member.parentId, directsCount: { $gt: 0 } },
        { $inc: { directsCount: -1 } },
      )
    }

    await Member.updateMany(
      { parentId: member._id },
      { $set: { parentId: null, parentCode: '' } },
    )

    return res.json({
      ok: true,
      message: `Member ${member.memberCode} deleted permanently.`,
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminGetMemberNetwork(req, res, next) {
  try {
    const member = await Member.findById(req.params.id)
      .populate('parentId', 'fullName memberCode referralCode')
      .lean()

    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const referrals = await Member.find({ parentId: member._id })
      .populate('parentId', 'fullName memberCode referralCode')
      .sort({ createdAt: -1 })
      .lean()

    const formattedRefs = referrals.map(formatMember)

    return res.json({
      ok: true,
      member: formatMember(member),
      referrals: formattedRefs,
      stats: {
        totalReferrals: formattedRefs.length,
        activeReferrals: formattedRefs.filter((r) => r.status === 'Active').length,
        pendingReferrals: formattedRefs.filter((r) => r.status === 'Pending').length,
        blockedReferrals: formattedRefs.filter((r) => r.status === 'Blocked').length,
      },
    })
  } catch (err) {
    return next(err)
  }
}
