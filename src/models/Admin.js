import mongoose from 'mongoose'

const adminSchema = new mongoose.Schema(
  {
    adminCode: {
      type: String,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      default: 'Chief Administrator',
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    mobile: {
      type: String,
      default: '',
      trim: true,
    },
    location: {
      type: String,
      default: 'New Delhi, India',
      trim: true,
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    profileImage: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    loginHistory: [
      {
        device: { type: String, default: 'Unknown Device' },
        ip: { type: String, default: '127.0.0.1' },
        loggedInAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export default mongoose.model('Admin', adminSchema)
