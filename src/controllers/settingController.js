import Setting, { DEFAULT_PLATFORM_SETTINGS } from '../models/Setting.js'

async function getOrCreateSettings() {
  let doc = await Setting.findOne({ key: 'platform_settings' }).lean()
  if (!doc) {
    const created = await Setting.create(DEFAULT_PLATFORM_SETTINGS)
    doc = created.toObject()
  }
  return doc
}

export async function adminGetSettings(req, res, next) {
  try {
    const settings = await getOrCreateSettings()
    return res.json({ ok: true, settings })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdateSettings(req, res, next) {
  try {
    await getOrCreateSettings()
    const { general, mlm, security, notifications } = req.body
    const updates = {}

    if (general && typeof general === 'object') {
      if (general.platformName !== undefined) updates['general.platformName'] = String(general.platformName).trim()
      if (general.supportEmail !== undefined) updates['general.supportEmail'] = String(general.supportEmail).trim()
      if (general.supportPhone !== undefined) updates['general.supportPhone'] = String(general.supportPhone).trim()
      if (general.currency !== undefined) updates['general.currency'] = String(general.currency).trim()
      if (general.maintenanceMode !== undefined) updates['general.maintenanceMode'] = Boolean(general.maintenanceMode)
    }

    if (mlm && typeof mlm === 'object') {
      const numericKeys = [
        'directPct',
        'matchingPct',
        'levelMaxPct',
        'weeklyBonusPct',
        'leadershipBonusPct',
        'tdsPct',
        'adminChargePct',
        'minWithdrawal',
        'rankDirectsRequired',
      ]
      for (const k of numericKeys) {
        if (mlm[k] !== undefined && !Number.isNaN(Number(mlm[k]))) {
          updates[`mlm.${k}`] = Math.max(0, Number(mlm[k]))
        }
      }
      if (mlm.autoApprovePayout !== undefined) {
        updates['mlm.autoApprovePayout'] = Boolean(mlm.autoApprovePayout)
      }
    }

    if (security && typeof security === 'object') {
      if (security.otpLogin !== undefined) updates['security.otpLogin'] = Boolean(security.otpLogin)
      if (security.sessionTimeout !== undefined) updates['security.sessionTimeout'] = String(security.sessionTimeout).trim()
    }

    if (notifications && typeof notifications === 'object') {
      for (const k of ['emailAlerts', 'smsAlerts', 'newMemberAlert', 'withdrawalAlert']) {
        if (notifications[k] !== undefined) updates[`notifications.${k}`] = Boolean(notifications[k])
      }
    }

    const updated = await Setting.findOneAndUpdate(
      { key: 'platform_settings' },
      { $set: updates },
      { new: true },
    ).lean()

    return res.json({
      ok: true,
      message: 'Settings saved to MongoDB.',
      settings: updated,
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminResetSettings(req, res, next) {
  try {
    const reset = await Setting.findOneAndUpdate(
      { key: 'platform_settings' },
      { $set: DEFAULT_PLATFORM_SETTINGS },
      { new: true, upsert: true },
    ).lean()

    return res.json({
      ok: true,
      message: 'Settings reset to official NetGain PDF defaults.',
      settings: reset,
    })
  } catch (err) {
    return next(err)
  }
}
