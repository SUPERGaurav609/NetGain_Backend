import Member from '../models/Member.js'
import Ticket, { TICKET_STATUSES } from '../models/Ticket.js'

async function generateNextTicketCode() {
  const latest = await Ticket.findOne().sort({ createdAt: -1 }).select('ticketCode').lean()
  let nextNum = 1001
  if (latest?.ticketCode) {
    const match = latest.ticketCode.match(/\d+$/)
    if (match) nextNum = Number(match[0]) + 1
  }
  return `#NGT-${nextNum}`
}

function formatTicket(t) {
  return {
    _id: t._id.toString(),
    id: t.ticketCode,
    ticketCode: t.ticketCode,
    memberId: t.memberId?.toString() || '',
    memberCode: t.memberCode || 'ADMIN',
    memberName: t.memberName,
    title: t.title,
    category: t.category || 'General',
    message: t.message,
    adminReply: t.adminReply || '',
    status: t.status || 'Open',
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  }
}

export async function adminListTickets(req, res, next) {
  try {
    const items = await Ticket.find().sort({ createdAt: -1 }).lean()
    return res.json({
      ok: true,
      tickets: items.map(formatTicket),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminCreateTicket(req, res, next) {
  try {
    const { memberId, memberName, title, category, message, status } = req.body
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ ok: false, message: 'Subject and message are required.' })
    }

    let resolvedMember = null
    if (memberId) {
      resolvedMember = await Member.findById(memberId).select('_id memberCode fullName').lean()
    }

    const ticketCode = await generateNextTicketCode()
    const created = await Ticket.create({
      ticketCode,
      memberId: resolvedMember ? resolvedMember._id : null,
      memberCode: resolvedMember ? resolvedMember.memberCode : 'ADMIN',
      memberName: resolvedMember ? resolvedMember.fullName : (memberName?.trim() || 'Super Admin'),
      title: title.trim(),
      category: String(category || 'General').trim(),
      message: message.trim(),
      status: TICKET_STATUSES.includes(status) ? status : 'Open',
    })

    return res.status(201).json({
      ok: true,
      message: `Ticket ${ticketCode} created in MongoDB.`,
      ticket: formatTicket(created.toObject()),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdateTicket(req, res, next) {
  try {
    const existing = await Ticket.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Ticket not found.' })
    }

    const { title, category, message, adminReply, status } = req.body
    const updates = {}
    if (title !== undefined && title.trim()) updates.title = title.trim()
    if (category !== undefined) updates.category = String(category || 'General').trim()
    if (message !== undefined && message.trim()) updates.message = message.trim()
    if (adminReply !== undefined) updates.adminReply = String(adminReply || '').trim()
    if (status !== undefined && TICKET_STATUSES.includes(status)) updates.status = status

    const updated = await Ticket.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean()

    return res.json({
      ok: true,
      message: `Ticket ${updated.ticketCode} updated.`,
      ticket: formatTicket(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDeleteTicket(req, res, next) {
  try {
    const existing = await Ticket.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Ticket not found.' })
    }
    await Ticket.deleteOne({ _id: existing._id })
    return res.json({
      ok: true,
      message: `Ticket ${existing.ticketCode} deleted.`,
    })
  } catch (err) {
    return next(err)
  }
}
