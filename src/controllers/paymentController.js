import Member from '../models/Member.js'
import Payment, { PAYMENT_METHODS, PAYMENT_STATUSES } from '../models/Payment.js'

const PACKAGE_PRICES = {
  Basic: 2499,
  Standard: 4999,
  Premium: 9999,
}

async function generateNextTxnId() {
  const latest = await Payment.findOne().sort({ createdAt: -1 }).select('txnId').lean()
  let nextNum = 9001
  if (latest?.txnId) {
    const match = latest.txnId.match(/\d+$/)
    if (match) nextNum = Number(match[0]) + 1
  }
  return `PAY-${nextNum}`
}

function formatPayment(p) {
  return {
    _id: p._id.toString(),
    id: p.txnId,
    txnId: p.txnId,
    utr: p.utr || '-',
    memberId: p.memberId?.toString() || '',
    memberCode: p.memberCode,
    memberName: p.memberName,
    package: p.package || 'Standard',
    method: p.method || 'UPI',
    amount: Number(p.amount || 0),
    status: p.status || 'Success',
    note: p.note || '',
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }
}

export async function adminListPayments(req, res, next) {
  try {
    const items = await Payment.find().sort({ createdAt: -1 }).lean()
    return res.json({
      ok: true,
      payments: items.map(formatPayment),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminCreatePayment(req, res, next) {
  try {
    const { memberId, package: pkg, method, amount, utr, status, note } = req.body
    if (!memberId) {
      return res.status(400).json({ ok: false, message: 'Member is required.' })
    }

    const member = await Member.findById(memberId).lean()
    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const cleanPkg = ['Basic', 'Standard', 'Premium'].includes(pkg) ? pkg : (member.package || 'Standard')
    const numericAmount = amount !== undefined ? Number(amount) : (PACKAGE_PRICES[cleanPkg] || 4999)
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ ok: false, message: 'Amount must be greater than 0.' })
    }

    const txnId = await generateNextTxnId()
    const created = await Payment.create({
      txnId,
      utr: String(utr || `UTR${Date.now().toString().slice(-10)}`).trim(),
      memberId: member._id,
      memberCode: member.memberCode,
      memberName: member.fullName,
      package: cleanPkg,
      method: PAYMENT_METHODS.includes(method) ? method : 'UPI',
      amount: numericAmount,
      status: PAYMENT_STATUSES.includes(status) ? status : 'Success',
      note: String(note || `${cleanPkg} Package Purchase`).trim(),
    })

    return res.status(201).json({
      ok: true,
      message: `Payment ${txnId} recorded in MongoDB.`,
      payment: formatPayment(created.toObject()),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdatePayment(req, res, next) {
  try {
    const existing = await Payment.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Payment record not found.' })
    }

    const { package: pkg, method, amount, utr, status, note } = req.body
    const updates = {}

    if (pkg !== undefined && ['Basic', 'Standard', 'Premium'].includes(pkg)) updates.package = pkg
    if (method !== undefined && PAYMENT_METHODS.includes(method)) updates.method = method
    if (status !== undefined && PAYMENT_STATUSES.includes(status)) updates.status = status
    if (utr !== undefined) updates.utr = String(utr || '').trim()
    if (note !== undefined) updates.note = String(note || '').trim()
    if (amount !== undefined) {
      const parsed = Number(amount)
      if (Number.isNaN(parsed) || parsed < 0) {
        return res.status(400).json({ ok: false, message: 'Invalid amount.' })
      }
      updates.amount = parsed
    }

    const updated = await Payment.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean()

    return res.json({
      ok: true,
      message: `Payment ${updated.txnId} updated.`,
      payment: formatPayment(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDeletePayment(req, res, next) {
  try {
    const existing = await Payment.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Payment record not found.' })
    }
    await Payment.deleteOne({ _id: existing._id })
    return res.json({
      ok: true,
      message: `Payment ${existing.txnId} deleted.`,
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminSyncMemberPayments(req, res, next) {
  try {
    const members = await Member.find().sort({ createdAt: 1 }).lean()
    let synced = 0

    for (const m of members) {
      const exists = await Payment.findOne({ memberId: m._id }).select('_id').lean()
      if (exists) continue

      const pkg = m.package || 'Standard'
      const price = PACKAGE_PRICES[pkg] || 4999
      const txnId = await generateNextTxnId()
      await Payment.create({
        txnId,
        utr: `UTR${m.memberCode}${Date.now().toString().slice(-4)}`,
        memberId: m._id,
        memberCode: m.memberCode,
        memberName: m.fullName,
        package: pkg,
        method: 'UPI',
        amount: price,
        status: m.status === 'Active' ? 'Success' : 'Pending',
        note: `${pkg} Package Enrollment`,
      })
      synced += 1
    }

    const all = await Payment.find().sort({ createdAt: -1 }).lean()
    return res.json({
      ok: true,
      message:
        synced > 0
          ? `Synced ${synced} member package payment(s) from MongoDB.`
          : 'All member package payments are already synced.',
      payments: all.map(formatPayment),
    })
  } catch (err) {
    return next(err)
  }
}
