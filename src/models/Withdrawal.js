import mongoose from 'mongoose'

export const WITHDRAWAL_STATUSES = ['Pending', 'Approved', 'Paid', 'Rejected']

const withdrawalSchema = new mongoose.Schema(
  {
    memberId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: true,
      index: true,
    },
    memberCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    memberName: {
      type: String,
      required: true,
      trim: true,
    },
    grossAmount: {
      type: Number,
      required: true,
      min: 100,
    },
    tdsAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    netAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    accountInfo: {
      type: String,
      default: '',
      trim: true,
    },
    referenceId: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: WITHDRAWAL_STATUSES,
      default: 'Pending',
      index: true,
    },
    note: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export default mongoose.model('Withdrawal', withdrawalSchema)
