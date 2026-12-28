import { AcademicYear } from '../models/AcademicYear.js';
import { Semester } from '../models/Semester.js';
import { Student } from '../models/Student.js';
import { Subject } from '../models/Subject.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { assertObjectId } from '../utils/validators.js';
import { logAudit } from '../utils/audit.js';

export const listAcademicYears = asyncHandler(async (_req, res) => {
  const years = await AcademicYear.find().sort({ startDate: -1, name: -1 }).lean();
  const semesters = await Semester.find().sort({ number: 1 }).lean();

  const semByYear = new Map();
  for (const sem of semesters) {
    const key = sem.academicYear.toString();
    if (!semByYear.has(key)) semByYear.set(key, []);
    semByYear.get(key).push(sem);
  }

  const data = years.map((y) => ({
    ...y,
    semesters: semByYear.get(y._id.toString()) || [],
  }));

  res.json({ success: true, data });
});

export const createAcademicYear = asyncHandler(async (req, res) => {
  const { name, startDate, endDate, isCurrent, isActive, notes } = req.body;
  if (new Date(endDate) <= new Date(startDate)) {
    throw new AppError('End date must be after start date.', 400);
  }

  if (isCurrent) {
    await AcademicYear.updateMany({}, { $set: { isCurrent: false } });
  }

  const year = await AcademicYear.create({ name, startDate, endDate, isCurrent, isActive, notes });

  await logAudit({
    req,
    entityType: 'academic_year',
    entityId: year._id,
    action: 'CREATE',
    description: `Created academic year ${year.name}`,
    academicYear: year._id,
  });

  res.status(201).json({
    success: true,
    message: 'Academic year created.',
    data: year,
  });
});

export const updateAcademicYear = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'academic year ID');
  const year = await AcademicYear.findById(id);
  if (!year) throw new AppError('Academic year not found.', 404);

  const { name, startDate, endDate, isCurrent, isActive, notes } = req.body;
  if (startDate && endDate && new Date(endDate) <= new Date(startDate)) {
    throw new AppError('End date must be after start date.', 400);
  }

  if (isCurrent) {
    await AcademicYear.updateMany({ _id: { $ne: id } }, { $set: { isCurrent: false } });
  }

  if (name !== undefined) year.name = name;
  if (startDate !== undefined) year.startDate = startDate;
  if (endDate !== undefined) year.endDate = endDate;
  if (isCurrent !== undefined) year.isCurrent = isCurrent;
  if (isActive !== undefined) year.isActive = isActive;
  if (notes !== undefined) year.notes = notes;
  await year.save();

  await logAudit({
    req,
    entityType: 'academic_year',
    entityId: year._id,
    action: 'UPDATE',
    description: `Updated academic year ${year.name}`,
    academicYear: year._id,
  });

  res.json({ success: true, message: 'Academic year updated.', data: year });
});

export const deleteAcademicYear = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'academic year ID');
  const [semCount, stuCount, subCount] = await Promise.all([
    Semester.countDocuments({ academicYear: id }),
    Student.countDocuments({ academicYear: id }),
    Subject.countDocuments({ academicYear: id }),
  ]);

  if (semCount > 0 || stuCount > 0 || subCount > 0) {
    throw new AppError(
      'Cannot delete academic year with linked semesters, students, or subjects. Archive it instead.',
      400
    );
  }

  const deleted = await AcademicYear.findByIdAndDelete(id);
  if (!deleted) throw new AppError('Academic year not found.', 404);

  await logAudit({
    req,
    entityType: 'academic_year',
    entityId: deleted._id,
    action: 'DELETE',
    description: `Deleted academic year ${deleted.name}`,
  });

  res.json({ success: true, message: 'Academic year deleted.' });
});

export const listSemesters = asyncHandler(async (req, res) => {
  const { academicYear } = req.query;
  const filter = {};
  if (academicYear && academicYear !== 'all') {
    assertObjectId(academicYear, 'academic year ID');
    filter.academicYear = academicYear;
  }

  const semesters = await Semester.find(filter)
    .populate('academicYear', 'name isCurrent isActive')
    .sort({ number: 1 })
    .lean();

  res.json({ success: true, data: semesters });
});

export const createSemester = asyncHandler(async (req, res) => {
  const { academicYear, number, name, term, startDate, endDate, isCurrent, isActive } = req.body;
  const ayExists = await AcademicYear.exists({ _id: academicYear });
  if (!ayExists) throw new AppError('Selected academic year does not exist.', 404);

  if (isCurrent) {
    await Semester.updateMany({}, { $set: { isCurrent: false } });
  }

  const semester = await Semester.create({
    academicYear,
    number,
    name,
    term,
    startDate: startDate || null,
    endDate: endDate || null,
    isCurrent,
    isActive,
  });

  await logAudit({
    req,
    entityType: 'semester',
    entityId: semester._id,
    action: 'CREATE',
    description: `Created ${semester.name} (${term})`,
    academicYear,
    semester: semester._id,
  });

  const populated = await Semester.findById(semester._id).populate(
    'academicYear',
    'name isCurrent isActive'
  );

  res.status(201).json({
    success: true,
    message: 'Semester created.',
    data: populated,
  });
});

export const updateSemester = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'semester ID');
  const semester = await Semester.findById(id);
  if (!semester) throw new AppError('Semester not found.', 404);

  const { academicYear, number, name, term, startDate, endDate, isCurrent, isActive } = req.body;
  if (isCurrent) {
    await Semester.updateMany({ _id: { $ne: id } }, { $set: { isCurrent: false } });
  }

  if (academicYear !== undefined) semester.academicYear = academicYear;
  if (number !== undefined) semester.number = number;
  if (name !== undefined) semester.name = name;
  if (term !== undefined) semester.term = term;
  if (startDate !== undefined) semester.startDate = startDate || null;
  if (endDate !== undefined) semester.endDate = endDate || null;
  if (isCurrent !== undefined) semester.isCurrent = isCurrent;
  if (isActive !== undefined) semester.isActive = isActive;
  await semester.save();

  await logAudit({
    req,
    entityType: 'semester',
    entityId: semester._id,
    action: 'UPDATE',
    description: `Updated ${semester.name}`,
    academicYear: semester.academicYear,
    semester: semester._id,
  });

  const populated = await Semester.findById(semester._id).populate(
    'academicYear',
    'name isCurrent isActive'
  );

  res.json({ success: true, message: 'Semester updated.', data: populated });
});

export const deleteSemester = asyncHandler(async (req, res) => {
  const id = assertObjectId(req.params.id, 'semester ID');
  const [stuCount, subCount] = await Promise.all([
    Student.countDocuments({ semester: id }),
    Subject.countDocuments({ semester: id }),
  ]);

  if (stuCount > 0 || subCount > 0) {
    throw new AppError(
      'Cannot delete semester with linked students or subjects. Mark it inactive instead.',
      400
    );
  }

  const deleted = await Semester.findByIdAndDelete(id);
  if (!deleted) throw new AppError('Semester not found.', 404);

  await logAudit({
    req,
    entityType: 'semester',
    entityId: deleted._id,
    action: 'DELETE',
    description: `Deleted ${deleted.name}`,
    academicYear: deleted.academicYear,
  });

  res.json({ success: true, message: 'Semester deleted.' });
});

