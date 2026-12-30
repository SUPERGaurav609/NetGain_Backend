import { PDF_DEFAULT_PACKAGES } from '../constants/defaultPackages.js'
import Member from '../models/Member.js'
import Package from '../models/Package.js'

function toSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function formatPackage(pkg, memberCount = 0) {
  const priceNum = Number(pkg.price || 0)
  const directPercent = Number(pkg.directPercent ?? 20)
  const matchingPercent = Number(pkg.matchingPercent ?? 10)
  const dailyCappingNum = Number(pkg.dailyCapping ?? 2500)
  const directAmount = Math.round((priceNum * directPercent) / 100)
  const matchingAmount = Math.round((priceNum * matchingPercent) / 100)

  return {
    _id: pkg._id.toString(),
    id: pkg.slug,
    slug: pkg.slug,
    name: pkg.name,
    priceValue: priceNum,
    price: `₹${priceNum.toLocaleString('en-IN')}`,
    pvValue: Number(pkg.pv || 0),
    pv: `${pkg.pv} PV`,
    levelIncomeDepth: Number(pkg.levelIncomeDepth || 7),
    levels: `${pkg.levelIncomeDepth} Levels Income`,
    directPercent,
    directIncome: `${directPercent}% (₹${directAmount.toLocaleString('en-IN')})`,
    matchingPercent,
    matchingIncome: `${matchingPercent}% (₹${matchingAmount.toLocaleString('en-IN')})`,
    dailyCappingValue: dailyCappingNum,
    dailyCapping: `₹${dailyCappingNum.toLocaleString('en-IN')} / Day`,
    idealFor: pkg.idealFor || '',
    features: Array.isArray(pkg.features) ? pkg.features : [],
    theme: pkg.theme || 'blue',
    popular: Boolean(pkg.popular),
    isActive: pkg.isActive !== false,
    sortOrder: Number(pkg.sortOrder || 0),
    memberCount,
    createdAt: pkg.createdAt,
    updatedAt: pkg.updatedAt,
  }
}

let seedingPromise = null

export async function ensureDefaultPackages() {
  if (seedingPromise) return seedingPromise

  seedingPromise = (async () => {
    const count = await Package.countDocuments()
    if (count === 0) {
      await Package.bulkWrite(
        PDF_DEFAULT_PACKAGES.map((pkg) => ({
          updateOne: {
            filter: { slug: pkg.slug },
            update: { $setOnInsert: pkg },
            upsert: true,
          },
        })),
        { ordered: false },
      )
    }
  })().finally(() => {
    seedingPromise = null
  })

  return seedingPromise
}

async function getMemberCountsByPackage() {
  const agg = await Member.aggregate([
    { $group: { _id: '$package', count: { $sum: 1 } } },
  ])
  const map = new Map()
  for (const item of agg) {
    if (item._id) map.set(item._id, item.count)
  }
  return map
}

export async function listPackages(req, res, next) {
  try {
    await ensureDefaultPackages()
    const includeInactive = req.query.includeInactive === 'true'
    const filter = includeInactive ? {} : { isActive: true }

    const [packages, counts] = await Promise.all([
      Package.find(filter).sort({ sortOrder: 1, price: 1, createdAt: 1 }).lean(),
      getMemberCountsByPackage(),
    ])

    return res.json({
      ok: true,
      packages: packages.map((pkg) => formatPackage(pkg, counts.get(pkg.name) || 0)),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminListPackages(req, res, next) {
  try {
    await ensureDefaultPackages()
    const [packages, counts] = await Promise.all([
      Package.find().sort({ sortOrder: 1, price: 1, createdAt: 1 }).lean(),
      getMemberCountsByPackage(),
    ])

    return res.json({
      ok: true,
      packages: packages.map((pkg) => formatPackage(pkg, counts.get(pkg.name) || 0)),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminCreatePackage(req, res, next) {
  try {
    const {
      name,
      price,
      pv,
      levelIncomeDepth,
      directPercent,
      matchingPercent,
      dailyCapping,
      idealFor,
      features,
      theme,
      popular,
      isActive,
      sortOrder,
    } = req.body

    if (!name?.trim() || price === undefined || pv === undefined) {
      return res.status(400).json({
        ok: false,
        message: 'Package name, price, and PV are required.',
      })
    }

    const cleanName = name.trim()
    const slug = toSlug(cleanName)
    const exists = await Package.findOne({
      $or: [{ name: cleanName }, { slug }],
    })
      .select('_id')
      .lean()

    if (exists) {
      return res.status(409).json({
        ok: false,
        message: `Package "${cleanName}" already exists.`,
      })
    }

    const cleanFeatures = Array.isArray(features)
      ? features.map((f) => String(f).trim()).filter(Boolean)
      : String(features || '')
          .split(',')
          .map((f) => f.trim())
          .filter(Boolean)

    const created = await Package.create({
      slug,
      name: cleanName,
      price: Number(price),
      pv: Number(pv),
      levelIncomeDepth: Number(levelIncomeDepth || 7),
      directPercent: Number(directPercent ?? 20),
      matchingPercent: Number(matchingPercent ?? 10),
      dailyCapping: Number(dailyCapping ?? 2500),
      idealFor: String(idealFor || '').trim(),
      features: cleanFeatures,
      theme: theme === 'gold' ? 'gold' : 'blue',
      popular: Boolean(popular),
      isActive: isActive !== false,
      sortOrder: Number(sortOrder || 99),
    })

    return res.status(201).json({
      ok: true,
      message: `Package "${created.name}" created in database.`,
      package: formatPackage(created.toObject(), 0),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdatePackage(req, res, next) {
  try {
    const existing = await Package.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Package not found.' })
    }

    const {
      name,
      price,
      pv,
      levelIncomeDepth,
      directPercent,
      matchingPercent,
      dailyCapping,
      idealFor,
      features,
      theme,
      popular,
      isActive,
      sortOrder,
    } = req.body

    const updates = {}
    if (name !== undefined && name.trim()) {
      updates.name = name.trim()
      updates.slug = toSlug(name.trim())
    }
    if (price !== undefined) updates.price = Number(price)
    if (pv !== undefined) updates.pv = Number(pv)
    if (levelIncomeDepth !== undefined) updates.levelIncomeDepth = Number(levelIncomeDepth)
    if (directPercent !== undefined) updates.directPercent = Number(directPercent)
    if (matchingPercent !== undefined) updates.matchingPercent = Number(matchingPercent)
    if (dailyCapping !== undefined) updates.dailyCapping = Number(dailyCapping)
    if (idealFor !== undefined) updates.idealFor = String(idealFor).trim()
    if (features !== undefined) {
      updates.features = Array.isArray(features)
        ? features.map((f) => String(f).trim()).filter(Boolean)
        : String(features || '')
            .split(',')
            .map((f) => f.trim())
            .filter(Boolean)
    }
    if (theme !== undefined) updates.theme = theme === 'gold' ? 'gold' : 'blue'
    if (popular !== undefined) updates.popular = Boolean(popular)
    if (isActive !== undefined) updates.isActive = Boolean(isActive)
    if (sortOrder !== undefined) updates.sortOrder = Number(sortOrder)

    const updated = await Package.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean()

    const counts = await getMemberCountsByPackage()
    return res.json({
      ok: true,
      message: `Package "${updated.name}" updated.`,
      package: formatPackage(updated, counts.get(updated.name) || 0),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDeletePackage(req, res, next) {
  try {
    const pkg = await Package.findById(req.params.id).lean()
    if (!pkg) {
      return res.status(404).json({ ok: false, message: 'Package not found.' })
    }

    await Package.deleteOne({ _id: pkg._id })
    return res.json({
      ok: true,
      message: `Package "${pkg.name}" deleted.`,
      deletedId: pkg._id.toString(),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminSyncPdfPackages(req, res, next) {
  try {
    for (const def of PDF_DEFAULT_PACKAGES) {
      await Package.findOneAndUpdate(
        { slug: def.slug },
        { $set: def },
        { upsert: true, new: true },
      )
    }

    const [packages, counts] = await Promise.all([
      Package.find().sort({ sortOrder: 1, price: 1, createdAt: 1 }).lean(),
      getMemberCountsByPackage(),
    ])

    return res.json({
      ok: true,
      message: 'Synced official NetGain PDF packages (Basic, Standard, Premium) to MongoDB.',
      packages: packages.map((pkg) => formatPackage(pkg, counts.get(pkg.name) || 0)),
    })
  } catch (err) {
    return next(err)
  }
}
