import bcrypt from 'bcryptjs'
import Commission from '../models/Commission.js'
import Member from '../models/Member.js'
import Payment from '../models/Payment.js'
import Ticket from '../models/Ticket.js'
import Withdrawal from '../models/Withdrawal.js'

const TDS_RATE = 0.02

function formatSafeMember(m) {
  return {
    _id: m._id.toString(),
    id: m.memberCode,
    memberCode: m.memberCode,
    referralCode: m.referralCode,
    parentId: m.parentId ? m.parentId.toString() : null,
    parentCode: m.parentCode || '',
    placement: m.placement || 'L1 - Left',
    name: m.fullName,
    fullName: m.fullName,
    email: m.email,
    package: m.package || 'Standard',
    profileImage: m.profileImage || '',
    status: m.status || 'Pending',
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

export async function getMemberCommissions(req, res, next) {
  try {
    const items = await Commission.find({ memberId: req.member.id })
      .sort({ createdAt: -1 })
      .lean()
    return res.json({
      ok: true,
      commissions: items.map((c) => ({
        _id: c._id.toString(),
        id: c._id.toString(),
        type: c.type,
        package: c.package || 'Standard',
        sourceMemberCode: c.sourceMemberCode || '',
        amount: Number(c.amount || 0),
        status: c.status || 'Approved',
        note: c.note || '',
        createdAt: c.createdAt,
      })),
    })
  } catch (err) {
    return next(err)
  }
}

export async function getMemberWithdrawals(req, res, next) {
  try {
    const items = await Withdrawal.find({ memberId: req.member.id })
      .sort({ createdAt: -1 })
      .lean()
    return res.json({
      ok: true,
      withdrawals: items.map((w) => ({
        _id: w._id.toString(),
        id: w._id.toString(),
        grossAmount: Number(w.grossAmount || 0),
        tdsAmount: Number(w.tdsAmount || 0),
        netAmount: Number(w.netAmount || 0),
        accountInfo: w.accountInfo || '',
        referenceId: w.referenceId || '',
        status: w.status || 'Pending',
        note: w.note || '',
        createdAt: w.createdAt,
      })),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createMemberWithdrawal(req, res, next) {
  try {
    const { grossAmount, accountInfo, note } = req.body
    const gross = Number(grossAmount)
    if (Number.isNaN(gross) || gross < 100) {
      return res.status(400).json({
        ok: false,
        message: 'Minimum withdrawal amount is ₹100 per NetGain PDF rules.',
      })
    }

    const member = await Member.findById(req.member.id).lean()
    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }
    if (Number(member.walletBalance || 0) < gross) {
      return res.status(400).json({
        ok: false,
        message: `Insufficient wallet balance (Available: ₹${Number(member.walletBalance || 0).toLocaleString('en-IN')}).`,
      })
    }

    const tds = Math.round(gross * TDS_RATE)
    const net = Math.max(0, gross - tds)
    const fallbackAcct = member.kyc?.bankName
      ? `${member.kyc.bankName}${member.kyc.accountNo ? ` •••• ${member.kyc.accountNo.slice(-4)}` : ''}`
      : 'Linked Bank Account'

    const created = await Withdrawal.create({
      memberId: member._id,
      memberCode: member.memberCode,
      memberName: member.fullName,
      grossAmount: gross,
      tdsAmount: tds,
      netAmount: net,
      accountInfo: String(accountInfo || fallbackAcct).trim(),
      status: 'Pending',
      note: String(note || 'Member withdrawal request').trim(),
    })

    const updatedMember = await Member.findByIdAndUpdate(
      member._id,
      { $inc: { walletBalance: -gross } },
      { new: true },
    ).lean()

    return res.status(201).json({
      ok: true,
      message: `Withdrawal request ₹${gross.toLocaleString('en-IN')} submitted (Net: ₹${net.toLocaleString('en-IN')} after 2% TDS).`,
      withdrawal: {
        _id: created._id.toString(),
        id: created._id.toString(),
        grossAmount: created.grossAmount,
        tdsAmount: created.tdsAmount,
        netAmount: created.netAmount,
        accountInfo: created.accountInfo,
        referenceId: created.referenceId || '',
        status: created.status,
        note: created.note || '',
        createdAt: created.createdAt,
      },
      walletBalance: Number(updatedMember?.walletBalance || 0),
    })
  } catch (err) {
    return next(err)
  }
}

export async function getMemberPayments(req, res, next) {
  try {
    const items = await Payment.find({ memberId: req.member.id })
      .sort({ createdAt: -1 })
      .lean()
    return res.json({
      ok: true,
      payments: items.map((p) => ({
        _id: p._id.toString(),
        id: p.txnId,
        txnId: p.txnId,
        utr: p.utr || '-',
        package: p.package || 'Standard',
        method: p.method || 'UPI',
        amount: Number(p.amount || 0),
        status: p.status || 'Success',
        note: p.note || '',
        createdAt: p.createdAt,
      })),
    })
  } catch (err) {
    return next(err)
  }
}

export async function getMemberTickets(req, res, next) {
  try {
    const items = await Ticket.find({ memberId: req.member.id })
      .sort({ createdAt: -1 })
      .lean()
    return res.json({
      ok: true,
      tickets: items.map((t) => ({
        _id: t._id.toString(),
        id: t.ticketCode,
        ticketCode: t.ticketCode,
        title: t.title,
        category: t.category || 'General',
        message: t.message,
        adminReply: t.adminReply || '',
        status: t.status || 'Open',
        createdAt: t.createdAt,
      })),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createMemberTicket(req, res, next) {
  try {
    const { title, category, message } = req.body
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ ok: false, message: 'Subject and message are required.' })
    }

    const member = await Member.findById(req.member.id).lean()
    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const latest = await Ticket.findOne().sort({ createdAt: -1 }).select('ticketCode').lean()
    let nextNum = 1001
    if (latest?.ticketCode) {
      const match = latest.ticketCode.match(/\d+$/)
      if (match) nextNum = Number(match[0]) + 1
    }
    const ticketCode = `#NGT-${nextNum}`

    const created = await Ticket.create({
      ticketCode,
      memberId: member._id,
      memberCode: member.memberCode,
      memberName: member.fullName,
      title: title.trim(),
      category: String(category || 'General').trim(),
      message: message.trim(),
      status: 'Open',
    })

    return res.status(201).json({
      ok: true,
      message: `Support ticket ${ticketCode} created.`,
      ticket: {
        _id: created._id.toString(),
        id: created.ticketCode,
        ticketCode: created.ticketCode,
        title: created.title,
        category: created.category,
        message: created.message,
        adminReply: created.adminReply || '',
        status: created.status,
        createdAt: created.createdAt,
      },
    })
  } catch (err) {
    return next(err)
  }
}

export async function getMemberTeamTree(req, res, next) {
  try {
    const root = await Member.findById(req.member.id).lean()
    if (!root) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const allDownline = []
    let frontier = [root._id]
    for (let depth = 0; depth < 4 && frontier.length > 0; depth += 1) {
      const children = await Member.find({ parentId: { $in: frontier } })
        .sort({ createdAt: 1 })
        .lean()
      if (children.length === 0) break
      allDownline.push(...children)
      frontier = children.map((c) => c._id)
    }

    return res.json({
      ok: true,
      root: formatSafeMember(root),
      downline: allDownline.map(formatSafeMember),
    })
  } catch (err) {
    return next(err)
  }
}

export async function changeMemberPassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        ok: false,
        message: 'Current password and new password (min 6 chars) are required.',
      })
    }

    const member = await Member.findById(req.member.id).select('+passwordHash')
    if (!member) {
      return res.status(404).json({ ok: false, message: 'Member not found.' })
    }

    const valid = await bcrypt.compare(currentPassword, member.passwordHash)
    if (!valid) {
      return res.status(401).json({ ok: false, message: 'Current password is incorrect.' })
    }

    member.passwordHash = await bcrypt.hash(newPassword, 10)
    await member.save()

    return res.json({
      ok: true,
      message: 'Password updated successfully.',
    })
  } catch (err) {
    return next(err)
  }
}
