import mongoose from 'mongoose'

export const DEFAULT_PLATFORM_SETTINGS = {
  key: 'platform_settings',
  general: {
    platformName: 'NetGain Affiliate',
    supportEmail: 'support@netgainaffiliate.com',
    supportPhone: '+91 91409 12345',
    currency: 'INR (₹)',
    maintenanceMode: false,
  },
  mlm: {
    directPct: 20,
    matchingPct: 10,
    levelMaxPct: 10,
    weeklyBonusPct: 2,
    leadershipBonusPct: 5,
    tdsPct: 2,
    adminChargePct: 0,
    minWithdrawal: 100,
    rankDirectsRequired: 10,
    autoApprovePayout: false,
  },
  security: {
    otpLogin: true,
    sessionTimeout: '30 mins',
  },
  notifications: {
    emailAlerts: true,
    smsAlerts: true,
    newMemberAlert: true,
    withdrawalAlert: true,
  },
}

const settingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'platform_settings',
    },
    general: {
      platformName: { type: String, default: 'NetGain Affiliate' },
      supportEmail: { type: String, default: 'support@netgainaffiliate.com' },
      supportPhone: { type: String, default: '+91 91409 12345' },
      currency: { type: String, default: 'INR (₹)' },
      maintenanceMode: { type: Boolean, default: false },
    },
    mlm: {
      directPct: { type: Number, default: 20 },
      matchingPct: { type: Number, default: 10 },
      levelMaxPct: { type: Number, default: 10 },
      weeklyBonusPct: { type: Number, default: 2 },
      leadershipBonusPct: { type: Number, default: 5 },
      tdsPct: { type: Number, default: 2 },
      adminChargePct: { type: Number, default: 0 },
      minWithdrawal: { type: Number, default: 100 },
      rankDirectsRequired: { type: Number, default: 10 },
      autoApprovePayout: { type: Boolean, default: false },
    },
    security: {
      otpLogin: { type: Boolean, default: true },
      sessionTimeout: { type: String, default: '30 mins' },
    },
    notifications: {
      emailAlerts: { type: Boolean, default: true },
      smsAlerts: { type: Boolean, default: true },
      newMemberAlert: { type: Boolean, default: true },
      withdrawalAlert: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export default mongoose.model('Setting', settingSchema)
