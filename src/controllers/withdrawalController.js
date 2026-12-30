import Member from '../models/Member.js'
import Withdrawal, { WITHDRAWAL_STATUSES } from '../models/Withdrawal.js'

const TDS_RATE = 0.02 // 2% TDS per NetGain PDF

function formatWithdrawal(w) {
  return {
    _id: w._id.toString(),
    id: w._id.toString(),
    memberId: w.memberId?.toString() || '',
    memberCode: w.memberCode,
    memberName: w.memberName,
    grossAmount: Number(w.grossAmount || 0),
    tdsAmount: Number(w.tdsAmount || 0),
    netAmount: Number(w.netAmount || 0),
    accountInfo: w.accountInfo || '',
    referenceId: w.referenceId || '',
    status: w.status || 'Pending',
    note: w.note || '',
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  }
}

export async function adminListWithdrawals(req, res, next) {
  try {
    const items = await Withdrawal.find().sort({ createdAt: -1 }).lean()
    return res.json({
      ok: true,
      withdrawals: items.map(formatWithdrawal),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminCreateWithdrawal(req, res, next) {
  try {
    const { memberId, grossAmount, accountInfo, referenceId, status, note } = req.body
    if (!memberId) {
      return res.status(400).json({ ok: false, message: 'Member is required.' })
    }

    const gross = Number(grossAmount)
    if (Number.isNaN(gross) || gross < 100) {
      return res.status(400).json({
        ok: false,
        message: 'Minimum withdrawal amount is ₹100 per NetGain PDF rules.',
      })
    }

    const member = await Member.findById(memberId).lean()
    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const tds = Math.round(gross * TDS_RATE)
    const net = Math.max(0, gross - tds)
    const cleanStatus = WITHDRAWAL_STATUSES.includes(status) ? status : 'Pending'
    const fallbackAccount = member.kyc?.bankName
      ? `${member.kyc.bankName}${member.kyc.accountNo ? ` •••• ${member.kyc.accountNo.slice(-4)}` : ''}`
      : 'Bank / UPI'

    const created = await Withdrawal.create({
      memberId: member._id,
      memberCode: member.memberCode,
      memberName: member.fullName,
      grossAmount: gross,
      tdsAmount: tds,
      netAmount: net,
      accountInfo: String(accountInfo || fallbackAccount).trim(),
      referenceId: String(referenceId || '').trim(),
      status: cleanStatus,
      note: String(note || '').trim(),
    })

    if (cleanStatus !== 'Rejected') {
      await Member.updateOne(
        { _id: member._id },
        { $inc: { walletBalance: -gross } },
      )
    }

    return res.status(201).json({
      ok: true,
      message: `Withdrawal ₹${gross.toLocaleString('en-IN')} created (Net: ₹${net.toLocaleString('en-IN')} after 2% TDS).`,
      withdrawal: formatWithdrawal(created.toObject()),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdateWithdrawal(req, res, next) {
  try {
    const existing = await Withdrawal.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Withdrawal request not found.' })
    }

    const { status, accountInfo, referenceId, note, grossAmount } = req.body
    const updates = {}

    if (status !== undefined && WITHDRAWAL_STATUSES.includes(status)) {
      updates.status = status
    }
    if (accountInfo !== undefined) updates.accountInfo = String(accountInfo || '').trim()
    if (referenceId !== undefined) updates.referenceId = String(referenceId || '').trim()
    if (note !== undefined) updates.note = String(note || '').trim()

    if (grossAmount !== undefined) {
      const gross = Number(grossAmount)
      if (Number.isNaN(gross) || gross < 100) {
        return res.status(400).json({ ok: false, message: 'Minimum withdrawal is ₹100.' })
      }
      updates.grossAmount = gross
      updates.tdsAmount = Math.round(gross * TDS_RATE)
      updates.netAmount = Math.max(0, gross - updates.tdsAmount)
    }

    const prevRejected = existing.status === 'Rejected'
    const nextStatus = updates.status || existing.status
    const nextRejected = nextStatus === 'Rejected'

    const updated = await Withdrawal.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean()

    if (!prevRejected && nextRejected) {
      await Member.updateOne(
        { _id: existing.memberId },
        { $inc: { walletBalance: Number(existing.grossAmount || 0) } },
      )
    } else if (prevRejected && !nextRejected) {
      await Member.updateOne(
        { _id: existing.memberId },
        { $inc: { walletBalance: -Number(updated.grossAmount || 0) } },
      )
    }

    return res.json({
      ok: true,
      message: `Withdrawal updated (${nextStatus}).`,
      withdrawal: formatWithdrawal(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDeleteWithdrawal(req, res, next) {
  try {
    const existing = await Withdrawal.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Withdrawal request not found.' })
    }

    await Withdrawal.deleteOne({ _id: existing._id })

    if (existing.status === 'Pending' || existing.status === 'Approved') {
      await Member.updateOne(
        { _id: existing.memberId },
        { $inc: { walletBalance: Number(existing.grossAmount || 0) } },
      )
    }

    return res.json({
      ok: true,
      message: 'Withdrawal record deleted.',
    })
  } catch (err) {
    return next(err)
  }
}
