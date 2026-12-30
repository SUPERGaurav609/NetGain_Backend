import mongoose from 'mongoose'

export const TICKET_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed']

const ticketSchema = new mongoose.Schema(
  {
    ticketCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      default: null,
    },
    memberCode: {
      type: String,
      default: 'ADMIN',
      uppercase: true,
      trim: true,
    },
    memberName: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    adminReply: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: 'Open',
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export default mongoose.model('Ticket', ticketSchema)
