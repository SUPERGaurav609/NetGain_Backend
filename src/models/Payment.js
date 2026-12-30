import mongoose from 'mongoose'

export const PAYMENT_METHODS = ['UPI', 'Razorpay', 'NetBanking', 'Card', 'Bank Transfer']
export const PAYMENT_STATUSES = ['Success', 'Pending', 'Failed', 'Refunded']

const paymentSchema = new mongoose.Schema(
  {
    txnId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    utr: {
      type: String,
      default: '',
      trim: true,
    },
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
    package: {
      type: String,
      enum: ['Basic', 'Standard', 'Premium'],
      default: 'Standard',
    },
    method: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'UPI',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'Success',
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

export default mongoose.model('Payment', paymentSchema)
