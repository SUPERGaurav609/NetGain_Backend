import mongoose from 'mongoose'

const packageSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    pv: {
      type: Number,
      required: true,
      min: 0,
    },
    levelIncomeDepth: {
      type: Number,
      required: true,
      min: 1,
      max: 30,
      default: 7,
    },
    directPercent: {
      type: Number,
      default: 20,
      min: 0,
      max: 100,
    },
    matchingPercent: {
      type: Number,
      default: 10,
      min: 0,
      max: 100,
    },
    dailyCapping: {
      type: Number,
      default: 2500,
      min: 0,
    },
    idealFor: {
      type: String,
      default: '',
      trim: true,
    },
    features: {
      type: [String],
      default: [],
    },
    theme: {
      type: String,
      enum: ['blue', 'gold'],
      default: 'blue',
    },
    popular: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
)

const Package = mongoose.model('Package', packageSchema)

export default Package
