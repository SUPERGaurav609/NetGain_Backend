import { PDF_DEFAULT_COURSES } from '../constants/defaultCourses.js'
import Course from '../models/Course.js'

function toSlug(title) {
  return String(title || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function normalizeBannerImage(value) {
  if (value === undefined || value === null) return ''
  const trimmed = String(value).trim()
  if (!trimmed) return ''
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed)) {
    return trimmed
  }
  const err = new Error('Banner image must be a valid base64 image (PNG, JPG, WebP, or GIF).')
  err.statusCode = 400
  throw err
}

function formatCourse(course) {
  const lessonsArr = Array.isArray(course.lessons) ? course.lessons : []
  return {
    _id: course._id.toString(),
    id: course._id.toString(),
    slug: course.slug,
    title: course.title,
    tagline: course.tagline || '',
    description: course.description || '',
    package: course.package || 'Basic',
    icon: course.icon || 'ai',
    bannerImage: course.bannerImage || '',
    status: course.status || 'Published',
    lessonsCount: lessonsArr.length,
    lessons: lessonsArr.map((l) => ({
      _id: l._id ? l._id.toString() : undefined,
      title: l.title,
      duration: l.duration || '15 min',
      videoUrl: l.videoUrl || '',
    })),
    sortOrder: Number(course.sortOrder || 0),
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  }
}

let seedingPromise = null

export async function ensureDefaultCourses() {
  if (seedingPromise) return seedingPromise

  seedingPromise = (async () => {
    const count = await Course.countDocuments()
    if (count === 0) {
      await Course.bulkWrite(
        PDF_DEFAULT_COURSES.map((course) => ({
          updateOne: {
            filter: { slug: course.slug },
            update: { $setOnInsert: course },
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

export async function listCourses(req, res, next) {
  try {
    await ensureDefaultCourses()
    const courses = await Course.find({ status: 'Published' })
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean()

    return res.json({
      ok: true,
      courses: courses.map(formatCourse),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminListCourses(req, res, next) {
  try {
    await ensureDefaultCourses()
    const courses = await Course.find()
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean()

    return res.json({
      ok: true,
      courses: courses.map(formatCourse),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminCreateCourse(req, res, next) {
  try {
    const { title, tagline, description, package: pkg, icon, bannerImage, status, lessons, sortOrder } = req.body
    if (!title?.trim()) {
      return res.status(400).json({ ok: false, message: 'Course title is required.' })
    }

    const cleanTitle = title.trim()
    const slug = toSlug(cleanTitle)
    const exists = await Course.findOne({ $or: [{ title: cleanTitle }, { slug }] })
      .select('_id')
      .lean()

    if (exists) {
      return res.status(409).json({
        ok: false,
        message: `Course "${cleanTitle}" already exists.`,
      })
    }

    const cleanLessons = Array.isArray(lessons)
      ? lessons
          .filter((l) => l?.title?.trim())
          .map((l) => ({
            title: l.title.trim(),
            duration: l.duration?.trim() || '15 min',
            videoUrl: l.videoUrl?.trim() || '',
          }))
      : []

    const created = await Course.create({
      slug,
      title: cleanTitle,
      tagline: String(tagline || '').trim(),
      description: String(description || '').trim(),
      package: ['Basic', 'Standard', 'Premium'].includes(pkg) ? pkg : 'Basic',
      icon: icon || 'ai',
      bannerImage: normalizeBannerImage(bannerImage),
      status: status === 'Draft' ? 'Draft' : 'Published',
      lessons: cleanLessons,
      sortOrder: Number(sortOrder || 99),
    })

    return res.status(201).json({
      ok: true,
      message: `Course "${created.title}" created in MongoDB.`,
      course: formatCourse(created.toObject()),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminUpdateCourse(req, res, next) {
  try {
    const existing = await Course.findById(req.params.id).lean()
    if (!existing) {
      return res.status(404).json({ ok: false, message: 'Course not found.' })
    }

    const { title, tagline, description, package: pkg, icon, bannerImage, status, sortOrder } = req.body
    const updates = {}
    if (title !== undefined && title.trim()) {
      updates.title = title.trim()
      updates.slug = toSlug(title.trim())
    }
    if (tagline !== undefined) updates.tagline = String(tagline).trim()
    if (description !== undefined) updates.description = String(description).trim()
    if (pkg !== undefined && ['Basic', 'Standard', 'Premium'].includes(pkg)) {
      updates.package = pkg
    }
    if (icon !== undefined) updates.icon = icon
    if (bannerImage !== undefined) updates.bannerImage = normalizeBannerImage(bannerImage)
    if (status !== undefined && ['Published', 'Draft'].includes(status)) {
      updates.status = status
    }
    if (sortOrder !== undefined) updates.sortOrder = Number(sortOrder)

    const updated = await Course.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    ).lean()

    return res.json({
      ok: true,
      message: `Course "${updated.title}" updated.`,
      course: formatCourse(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminAddLesson(req, res, next) {
  try {
    const { title, duration, videoUrl } = req.body
    if (!title?.trim()) {
      return res.status(400).json({ ok: false, message: 'Lesson title is required.' })
    }

    const updated = await Course.findByIdAndUpdate(
      req.params.id,
      {
        $push: {
          lessons: {
            title: title.trim(),
            duration: duration?.trim() || '15 min',
            videoUrl: videoUrl?.trim() || '',
          },
        },
      },
      { new: true },
    ).lean()

    if (!updated) {
      return res.status(404).json({ ok: false, message: 'Course not found.' })
    }

    return res.status(201).json({
      ok: true,
      message: 'Lesson added to course.',
      course: formatCourse(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDeleteLesson(req, res, next) {
  try {
    const updated = await Course.findByIdAndUpdate(
      req.params.id,
      { $pull: { lessons: { _id: req.params.lessonId } } },
      { new: true },
    ).lean()

    if (!updated) {
      return res.status(404).json({ ok: false, message: 'Course not found.' })
    }

    return res.json({
      ok: true,
      message: 'Lesson removed.',
      course: formatCourse(updated),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminDeleteCourse(req, res, next) {
  try {
    const course = await Course.findById(req.params.id).lean()
    if (!course) {
      return res.status(404).json({ ok: false, message: 'Course not found.' })
    }
    await Course.deleteOne({ _id: course._id })
    return res.json({
      ok: true,
      message: `Course "${course.title}" deleted from MongoDB.`,
      deletedId: course._id.toString(),
    })
  } catch (err) {
    return next(err)
  }
}

export async function adminSyncPdfCourses(req, res, next) {
  try {
    for (const def of PDF_DEFAULT_COURSES) {
      await Course.findOneAndUpdate(
        { slug: def.slug },
        { $set: def },
        { upsert: true, new: true },
      )
    }

    const courses = await Course.find()
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean()

    return res.json({
      ok: true,
      message: 'Synced all 9 official NetGain PDF courses to MongoDB.',
      courses: courses.map(formatCourse),
    })
  } catch (err) {
    return next(err)
  }
}
