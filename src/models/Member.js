import mongoose from 'mongoose'

const memberSchema = new mongoose.Schema(
  {
    memberCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    referralCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      default: null,
      index: true,
    },
    parentCode: {
      type: String,
      default: '',
      uppercase: true,
      trim: true,
    },
    placement: {
      type: String,
      enum: ['L1 - Left', 'L1 - Right', 'L2 - Left', 'L2 - Right'],
      default: 'L1 - Left',
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    mobile: {
      type: String,
      required: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    dob: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    city: {
      type: String,
      default: '',
      trim: true,
    },
    state: {
      type: String,
      default: '',
      trim: true,
    },
    pincode: {
      type: String,
      default: '',
      trim: true,
    },
    package: {
      type: String,
      enum: ['Basic', 'Standard', 'Premium'],
      default: 'Standard',
    },
    profileImage: {
      type: String,
      default: '',
    },
    kyc: {
      pan: { type: String, default: '', uppercase: true, trim: true },
      aadhaar: { type: String, default: '', trim: true },
      bankName: { type: String, default: '', trim: true },
      accountNo: { type: String, default: '', trim: true },
      ifsc: { type: String, default: '', uppercase: true, trim: true },
      holderName: { type: String, default: '', trim: true },
      documentImage: { type: String, default: '' },
      status: {
        type: String,
        enum: ['Pending', 'Verified', 'Rejected'],
        default: 'Pending',
        index: true,
      },
      rejectionReason: { type: String, default: '' },
      reviewedAt: { type: Date, default: null },
    },
    status: {
      type: String,
      enum: ['Pending', 'Active', 'Inactive', 'Blocked'],
      default: 'Pending',
      index: true,
    },
    directsCount: { type: Number, default: 0 },
    leftPv: { type: Number, default: 0 },
    rightPv: { type: Number, default: 0 },
    walletBalance: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 },
    rank: { type: String, default: 'Starter' },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export default mongoose.model('Member', memberSchema)
