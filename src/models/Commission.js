import mongoose from 'mongoose'

export const COMMISSION_TYPES = [
  'Direct Referral',
  'Matching Income',
  'Level Income',
  'Weekly Bonus',
  'Leadership Bonus',
  'Travel Fund',
  'Rank & Bonus',
]

export const COMMISSION_STATUSES = ['Pending', 'Approved', 'Paid', 'Rejected']

const commissionSchema = new mongoose.Schema(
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
    type: {
      type: String,
      enum: COMMISSION_TYPES,
      default: 'Direct Referral',
      index: true,
    },
    package: {
      type: String,
      enum: ['Basic', 'Standard', 'Premium'],
      default: 'Standard',
    },
    sourceMemberCode: {
      type: String,
      default: '',
      uppercase: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: COMMISSION_STATUSES,
      default: 'Approved',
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

export default mongoose.model('Commission', commissionSchema)
