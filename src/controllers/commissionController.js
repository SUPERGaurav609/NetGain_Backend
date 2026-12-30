import Commission, { COMMISSION_STATUSES, COMMISSION_TYPES } from '../models/Commission.js'
import Member from '../models/Member.js'

const PACKAGE_PRICES = {
  Basic: 2499,
  Standard: 4999,
  Premium: 9999,
}

function isCreditedStatus(status) {
  return status === 'Approved' || status === 'Paid'
}

function formatCommission(c) {
  return {
    _id: c._id.toString(),
    id: c._id.toString(),
    memberId: c.memberId?.toString() || '',
    memberCode: c.memberCode,
    memberName: c.memberName,
    type: c.type,
    package: c.package || 'Standard',
    sourceMemberCode: c.sourceMemberCode || '',
    amount: Number(c.amount || 0),
    status: c.status || 'Approved',
    note: c.note || '',
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }
}

export async function adminListCommissions(req, res, next) {
  try {
    const items = await Commission.find()
      .sort({ createdAt: -1 })
      .lean()

    return res.json({
      ok: true,
      commissions: items.map(formatCommission),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminCreateCommission(req, res, next) {
  try {
    const { memberId, type, package: pkg, sourceMemberCode, amount, status, note } = req.body
    if (!memberId) {
      return res.status(400).json({ ok: false, message: 'Member is required.' })
    }

    const numericAmount = Number(amount)
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ ok: false, message: 'Amount must be greater than 0.' })
    }

    const member = await Member.findById(memberId).lean()
    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const cleanType = COMMISSION_TYPES.includes(type) ? type : 'Direct Referral'
    const cleanStatus = COMMISSION_STATUSES.includes(status) ? status : 'Approved'
    const cleanPkg = ['Basic', 'Standard', 'Premium'].includes(pkg) ? pkg : (member.package || 'Standard')

    const created = await Commission.create({
      memberId: member._id,
      memberCode: member.memberCode,
      memberName: member.fullName,
      type: cleanType,
      package: cleanPkg,
      sourceMemberCode: String(sourceMemberCode || '').trim().toUpperCase(),
      amount: numericAmount,
      status: cleanStatus,
      note: String(note || '').trim(),
    })

    if (isCreditedStatus(cleanStatus)) {
      await Member.updateOne(
        { _id: member._id },
        { $inc: { totalEarnings: numericAmount, walletBalance: numericAmount } },
      )
    }

    return res.status(201).json({
      ok: true,
      message: `Commission ₹${numericAmount.toLocaleString('en-IN')} added for ${member.fullName}.`,
      commission: formatCommission(created.toObject()),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdateCommission(req, res, next) {
  try {
    const existing = await Commission.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Commission entry not found.' })
    }

    const { type, package: pkg, sourceMemberCode, amount, status, note } = req.body
    const updates = {}

    if (type !== undefined && COMMISSION_TYPES.includes(type)) updates.type = type
    if (pkg !== undefined && ['Basic', 'Standard', 'Premium'].includes(pkg)) updates.package = pkg
    if (sourceMemberCode !== undefined) {
      updates.sourceMemberCode = String(sourceMemberCode || '').trim().toUpperCase()
    }
    if (status !== undefined && COMMISSION_STATUSES.includes(status)) updates.status = status
    if (note !== undefined) updates.note = String(note || '').trim()

    let nextAmount = Number(existing.amount || 0)
    if (amount !== undefined) {
      const parsed = Number(amount)
      if (Number.isNaN(parsed) || parsed < 0) {
        return res.status(400).json({ ok: false, message: 'Invalid amount.' })
      }
      updates.amount = parsed
      nextAmount = parsed
    }

    const nextStatus = updates.status || existing.status
    const oldCredited = isCreditedStatus(existing.status) ? Number(existing.amount || 0) : 0
    const newCredited = isCreditedStatus(nextStatus) ? nextAmount : 0
    const delta = newCredited - oldCredited

    const updated = await Commission.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean()

    if (delta !== 0) {
      await Member.updateOne(
        { _id: existing.memberId },
        { $inc: { totalEarnings: delta, walletBalance: delta } },
      )
    }

    return res.json({
      ok: true,
      message: 'Commission updated in MongoDB.',
      commission: formatCommission(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDeleteCommission(req, res, next) {
  try {
    const existing = await Commission.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Commission entry not found.' })
    }

    await Commission.deleteOne({ _id: existing._id })

    if (isCreditedStatus(existing.status)) {
      const amt = Number(existing.amount || 0)
      await Member.updateOne(
        { _id: existing.memberId },
        { $inc: { totalEarnings: -amt, walletBalance: -amt } },
      )
    }

    return res.json({
      ok: true,
      message: 'Commission entry deleted.',
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminSyncReferralCommissions(req, res, next) {
  try {
    const referredMembers = await Member.find({ parentId: { $ne: null } })
      .populate('parentId', 'memberCode fullName package')
      .lean()

    let createdCount = 0
    for (const child of referredMembers) {
      const sponsor = child.parentId
      if (!sponsor || !sponsor._id) continue

      const alreadyExists = await Commission.findOne({
        memberId: sponsor._id,
        type: 'Direct Referral',
        sourceMemberCode: child.memberCode,
      })
        .select('_id')
        .lean()

      if (alreadyExists) continue

      const pkgPrice = PACKAGE_PRICES[child.package] || PACKAGE_PRICES.Standard
      const commissionAmount = Math.round(pkgPrice * 0.2)
      const status = child.status === 'Active' ? 'Approved' : 'Pending'

      await Commission.create({
        memberId: sponsor._id,
        memberCode: sponsor.memberCode,
        memberName: sponsor.fullName,
        type: 'Direct Referral',
        package: child.package || 'Standard',
        sourceMemberCode: child.memberCode,
        amount: commissionAmount,
        status,
        note: `20% Direct Referral on ${child.fullName} (${child.memberCode})`,
      })

      if (status === 'Approved') {
        await Member.updateOne(
          { _id: sponsor._id },
          { $inc: { totalEarnings: commissionAmount, walletBalance: commissionAmount } },
        )
      }
      createdCount += 1
    }

    const all = await Commission.find().sort({ createdAt: -1 }).lean()
    return res.json({
      ok: true,
      message:
        createdCount > 0
          ? `Synced ${createdCount} new Direct Referral commission(s) from MongoDB members.`
          : 'All member referral commissions are already synced.',
      commissions: all.map(formatCommission),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDistributeBonusPool(req, res, next) {
  try {
    const { poolType, poolAmount, memberIds, note } = req.body
    const validPools = ['Weekly Bonus', 'Leadership Bonus', 'Travel Fund']
    if (!validPools.includes(poolType)) {
      return res.status(400).json({ ok: false, message: 'Invalid bonus pool type.' })
    }

    const totalPool = Number(poolAmount)
    if (Number.isNaN(totalPool) || totalPool <= 0) {
      return res.status(400).json({ ok: false, message: 'Pool amount must be greater than 0.' })
    }

    const query = Array.isArray(memberIds) && memberIds.length > 0
      ? { _id: { $in: memberIds } }
      : { status: 'Active' }

    const targets = await Member.find(query).lean()
    if (targets.length === 0) {
      return res.status(400).json({ ok: false, message: 'No eligible active members found to distribute pool.' })
    }

    const share = Math.round(totalPool / targets.length)
    if (share <= 0) {
      return res.status(400).json({ ok: false, message: 'Pool amount is too small to split among selected members.' })
    }

    const createdDocs = []
    for (const m of targets) {
      const doc = await Commission.create({
        memberId: m._id,
        memberCode: m.memberCode,
        memberName: m.fullName,
        type: poolType,
        package: m.package || 'Standard',
        amount: share,
        status: 'Approved',
        note: String(note || `${poolType} equal share distribution`).trim(),
      })
      createdDocs.push(formatCommission(doc.toObject()))
      await Member.updateOne(
        { _id: m._id },
        { $inc: { totalEarnings: share, walletBalance: share } },
      )
    }

    return res.status(201).json({
      ok: true,
      message: `Distributed ₹${totalPool.toLocaleString('en-IN')} (${poolType}) across ${targets.length} member(s).`,
      commissions: createdDocs,
    })
  } catch (err) {
    return next(err)
  }
}
