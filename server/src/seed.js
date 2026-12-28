import { connectDB, disconnectDB } from './config/db.js';
import { User } from './models/User.js';
import { AcademicYear } from './models/AcademicYear.js';
import { Semester } from './models/Semester.js';
import { Student } from './models/Student.js';
import { Subject } from './models/Subject.js';
import { MarkEntry } from './models/MarkEntry.js';
import { AuditLog } from './models/AuditLog.js';
import { Settings } from './models/Settings.js';
import { calculateInternalMarks, DEFAULT_ASSESSMENT_RULES } from './utils/marksCalculator.js';

const shouldReset = process.argv.includes('--reset');

function clamp(num, min, max) {
  return Math.max(min, Math.min(max, num));
}

function makeComponents(basePct, seedIdx) {
  // Deterministic realistic spread with occasional ties and decimals
  const jitter = (offset) => ((seedIdx * 7 + offset * 13) % 11) - 5;
  const cia1 = clamp(Math.round((basePct * 30 + jitter(1) * 0.9) * 2) / 2, 6, 30);
  const cia2 = clamp(Math.round((basePct * 30 + jitter(2) * 1.1) * 2) / 2, 5, 30);
  const cia3 =
    seedIdx % 5 === 0
      ? cia1 // deliberate tie test case
      : clamp(Math.round((basePct * 30 + jitter(3) * 0.8) * 2) / 2, 6, 30);
  const assignment1 = clamp(Math.round((basePct * 5 + jitter(4) * 0.12) * 2) / 2, 1.5, 5);
  const assignment2 = clamp(Math.round((basePct * 5 + jitter(5) * 0.15) * 2) / 2, 1.5, 5);
  const seminar = clamp(Math.round((basePct * 5 + jitter(6) * 0.15) * 2) / 2, 2, 5);
  const modelExam = clamp(Math.round((basePct * 75 + jitter(7) * 1.5) * 2) / 2, 18, 75);
  return { cia1, cia2, cia3, assignment1, assignment2, seminar, modelExam };
}

async function seed() {
  await connectDB();

  if (shouldReset) {
    console.log('Reset flag detected. Clearing existing collections...');
    await Promise.all([
      AuditLog.deleteMany({}),
      MarkEntry.deleteMany({}),
      Subject.deleteMany({}),
      Student.deleteMany({}),
      Semester.deleteMany({}),
      AcademicYear.deleteMany({}),
      User.deleteMany({}),
      Settings.deleteMany({}),
    ]);
  } else {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      console.log('Database already contains data. Run `npm run seed:reset` to wipe and reseed.');
      await disconnectDB();
      return;
    }
  }

  // 1. Settings
  await Settings.create({
    key: 'default',
    collegeName: "St. Xavier's Institute of Engineering & Science",
    collegeCode: 'SXIES',
    collegeSubtitle: 'Autonomous · Affiliated to State University · NAAC Accredited A+',
    departments: [
      'Computer Science',
      'Information Technology',
      'Electronics & Communication',
      'Mathematics',
    ],
    allowStaffEditAfterSubmit: true,
    requireReasonForSubmittedEdit: true,
    assessmentRules: DEFAULT_ASSESSMENT_RULES,
  });

  // 2. Users (Admin + Staff)
  const adminHash = await User.hashPassword('Admin@123');
  const staffHash = await User.hashPassword('Staff@123');

  const [admin, staffPriya, staffArjun, staffKavitha] = await User.create([
    {
      name: 'Dr. Ramesh Krishnan',
      email: 'admin@college.edu',
      employeeId: 'ADM001',
      department: 'Administration',
      designation: 'Controller of Examinations',
      phone: '9840112200',
      role: 'admin',
      passwordHash: adminHash,
      isActive: true,
    },
    {
      name: 'Prof. Priya Nair',
      email: 'priya.nair@college.edu',
      employeeId: 'FAC101',
      department: 'Computer Science',
      designation: 'Associate Professor',
      phone: '9840112201',
      role: 'staff',
      passwordHash: staffHash,
      isActive: true,
    },
    {
      name: 'Prof. Arjun Menon',
      email: 'arjun.menon@college.edu',
      employeeId: 'FAC102',
      department: 'Computer Science',
      designation: 'Assistant Professor',
      phone: '9840112202',
      role: 'staff',
      passwordHash: staffHash,
      isActive: true,
    },
    {
      name: 'Dr. Kavitha Rao',
      email: 'kavitha.rao@college.edu',
      employeeId: 'FAC201',
      department: 'Information Technology',
      designation: 'Professor & HOD',
      phone: '9840112203',
      role: 'staff',
      passwordHash: staffHash,
      isActive: true,
    },
  ]);

  // 3. Academic Years
  const [ayCurrent, ayPrevious] = await AcademicYear.create([
    {
      name: '2025-2026',
      startDate: new Date('2025-07-01'),
      endDate: new Date('2026-05-31'),
      isCurrent: true,
      isActive: true,
      notes: 'Active academic year',
    },
    {
      name: '2024-2025',
      startDate: new Date('2024-07-01'),
      endDate: new Date('2025-05-31'),
      isCurrent: false,
      isActive: true,
      notes: 'Completed academic year archive',
    },
  ]);

  // 4. Semesters
  const [sem3, sem4, sem2Prev] = await Semester.create([
    {
      academicYear: ayCurrent._id,
      number: 3,
      name: 'Semester 3',
      term: 'odd',
      startDate: new Date('2025-07-01'),
      endDate: new Date('2025-11-30'),
      isCurrent: true,
      isActive: true,
    },
    {
      academicYear: ayCurrent._id,
      number: 4,
      name: 'Semester 4',
      term: 'even',
      startDate: new Date('2026-01-05'),
      endDate: new Date('2026-05-20'),
      isCurrent: false,
      isActive: true,
    },
    {
      academicYear: ayPrevious._id,
      number: 2,
      name: 'Semester 2',
      term: 'even',
      startDate: new Date('2025-01-06'),
      endDate: new Date('2025-05-20'),
      isCurrent: false,
      isActive: true,
    },
  ]);

  // 5. Students (12 in CS-A, 6 in IT-A for AY 2025-2026 Sem 3 + 4 historical records in Sem 2)
  const csStudentsData = [
    { registerNumber: '24CS001', name: 'Aarav Subramanian', pct: 0.94 },
    { registerNumber: '24CS002', name: 'Ananya Venkatesh', pct: 0.88 },
    { registerNumber: '24CS003', name: 'Devika Chandran', pct: 0.82 },
    { registerNumber: '24CS004', name: 'Harish Balaji', pct: 0.74 },
    { registerNumber: '24CS005', name: 'Ishaan Kulkarni', pct: 0.91 },
    { registerNumber: '24CS006', name: 'Janani Sundaram', pct: 0.66 },
    { registerNumber: '24CS007', name: 'Karthik Rajendran', pct: 0.58 },
    { registerNumber: '24CS008', name: 'Meera Narayanan', pct: 0.85 },
    { registerNumber: '24CS009', name: 'Nikhil Prakash', pct: 0.44 },
    { registerNumber: '24CS010', name: 'Pooja Srinivasan', pct: 0.79 },
    { registerNumber: '24CS011', name: 'Rohan Deshmukh', pct: 0.69 },
    { registerNumber: '24CS012', name: 'Sneha Raghavan', pct: 0.96 },
  ];

  const itStudentsData = [
    { registerNumber: '24IT001', name: 'Aditya Sharma', pct: 0.89 },
    { registerNumber: '24IT002', name: 'Bhavana Iyer', pct: 0.77 },
    { registerNumber: '24IT003', name: 'Deepak Verma', pct: 0.47 },
    { registerNumber: '24IT004', name: 'Keerthi Mohan', pct: 0.84 },
    { registerNumber: '24IT005', name: 'Pranav Joshi', pct: 0.71 },
    { registerNumber: '24IT006', name: 'Shruti Menon', pct: 0.92 },
  ];

  const csStudents = await Student.create(
    csStudentsData.map((s) => ({
      registerNumber: s.registerNumber,
      name: s.name,
      email: `${s.registerNumber.toLowerCase()}@student.college.edu`,
      department: 'Computer Science',
      className: 'II B.Sc CS - A',
      batch: '2024-2027',
      academicYear: ayCurrent._id,
      semester: sem3._id,
      status: 'active',
    }))
  );

  const itStudents = await Student.create(
    itStudentsData.map((s) => ({
      registerNumber: s.registerNumber,
      name: s.name,
      email: `${s.registerNumber.toLowerCase()}@student.college.edu`,
      department: 'Information Technology',
      className: 'II B.Sc IT - A',
      batch: '2024-2027',
      academicYear: ayCurrent._id,
      semester: sem3._id,
      status: 'active',
    }))
  );

  // Historical semester records demonstrating same registerNumber in a different AY/semester
  const prevStudents = await Student.create(
    csStudentsData.slice(0, 4).map((s) => ({
      registerNumber: s.registerNumber,
      name: s.name,
      email: `${s.registerNumber.toLowerCase()}@student.college.edu`,
      department: 'Computer Science',
      className: 'I B.Sc CS - A',
      batch: '2024-2027',
      academicYear: ayPrevious._id,
      semester: sem2Prev._id,
      status: 'active',
    }))
  );

  // 6. Subjects
  const [cs301, cs302, cs303, it301, it302, cs201Prev] = await Subject.create([
    {
      code: 'CS301',
      name: 'Data Structures & Algorithms',
      department: 'Computer Science',
      className: 'II B.Sc CS - A',
      credits: 4,
      subjectType: 'theory',
      academicYear: ayCurrent._id,
      semester: sem3._id,
      assignedStaff: staffPriya._id,
    },
    {
      code: 'CS302',
      name: 'Database Management Systems',
      department: 'Computer Science',
      className: 'II B.Sc CS - A',
      credits: 4,
      subjectType: 'theory',
      academicYear: ayCurrent._id,
      semester: sem3._id,
      assignedStaff: staffPriya._id,
    },
    {
      code: 'CS303',
      name: 'Operating Systems',
      department: 'Computer Science',
      className: 'II B.Sc CS - A',
      credits: 4,
      subjectType: 'theory',
      academicYear: ayCurrent._id,
      semester: sem3._id,
      assignedStaff: staffArjun._id,
    },
    {
      code: 'IT301',
      name: 'Web Technologies & React',
      department: 'Information Technology',
      className: 'II B.Sc IT - A',
      credits: 4,
      subjectType: 'theory',
      academicYear: ayCurrent._id,
      semester: sem3._id,
      assignedStaff: staffKavitha._id,
    },
    {
      code: 'IT302',
      name: 'Computer Networks',
      department: 'Information Technology',
      className: 'II B.Sc IT - A',
      credits: 3,
      subjectType: 'theory',
      academicYear: ayCurrent._id,
      semester: sem3._id,
      assignedStaff: staffKavitha._id,
    },
    {
      code: 'CS201',
      name: 'Object Oriented Programming',
      department: 'Computer Science',
      className: 'I B.Sc CS - A',
      credits: 4,
      subjectType: 'theory',
      academicYear: ayPrevious._id,
      semester: sem2Prev._id,
      assignedStaff: staffPriya._id,
    },
  ]);

  // 7. Marks Entries
  const now = new Date();
  const markDocs = [];

  function pushMarks(studentList, dataList, subject, staffUser, status = 'submitted', skipLastDraft = false) {
    studentList.forEach((student, idx) => {
      const pct = clamp(dataList[idx].pct + ((idx % 3) - 1) * 0.03, 0.35, 0.99);
      const comps = makeComponents(pct, idx + subject.code.charCodeAt(subject.code.length - 1));
      const isDraftRow = skipLastDraft && idx >= studentList.length - 2;
      if (isDraftRow) {
        comps.modelExam = null;
      }
      const calculated = calculateInternalMarks(comps, DEFAULT_ASSESSMENT_RULES);
      markDocs.push({
        student: student._id,
        subject: subject._id,
        academicYear: subject.academicYear,
        semester: subject.semester,
        components: comps,
        calculated,
        status: isDraftRow ? 'draft' : status,
        remarks: calculated.resultStatus === 'At Risk' ? 'Remedial coaching recommended' : '',
        enteredBy: staffUser._id,
        updatedBy: staffUser._id,
        submittedAt: isDraftRow || status === 'draft' ? null : now,
        submittedBy: isDraftRow || status === 'draft' ? null : staffUser._id,
      });
    });
  }

  pushMarks(csStudents, csStudentsData, cs301, staffPriya, 'submitted', false);
  pushMarks(csStudents, csStudentsData, cs302, staffPriya, 'submitted', true);
  pushMarks(csStudents, csStudentsData, cs303, staffArjun, 'submitted', false);
  pushMarks(itStudents, itStudentsData, it301, staffKavitha, 'submitted', false);
  pushMarks(itStudents, itStudentsData, it302, staffKavitha, 'draft', false);
  pushMarks(prevStudents, csStudentsData.slice(0, 4), cs201Prev, staffPriya, 'locked', false);

  await MarkEntry.insertMany(markDocs);

  // 8. Sample Audit Logs
  await AuditLog.create([
    {
      entityType: 'settings',
      action: 'SETTINGS_UPDATE',
      description: 'Initialized default college assessment rules (Best 2 of 3 CIA, total /120 scaled to /25)',
      performedBy: admin._id,
      performedByName: admin.name,
      performedByRole: admin.role,
    },
    {
      entityType: 'mark',
      entityId: cs301._id,
      action: 'SUBMIT',
      description: 'Submitted final internal marks for 12 student(s) in CS301',
      performedBy: staffPriya._id,
      performedByName: staffPriya.name,
      performedByRole: staffPriya.role,
      subject: cs301._id,
      academicYear: ayCurrent._id,
      semester: sem3._id,
      reason: 'All CIA, Assignment, Seminar & Model scores verified',
    },
    {
      entityType: 'mark',
      entityId: cs303._id,
      action: 'SUBMIT',
      description: 'Submitted final internal marks for 12 student(s) in CS303',
      performedBy: staffArjun._id,
      performedByName: staffArjun.name,
      performedByRole: staffArjun.role,
      subject: cs303._id,
      academicYear: ayCurrent._id,
      semester: sem3._id,
      reason: 'Verified with department HOD',
    },
    {
      entityType: 'mark',
      action: 'UPDATE',
      description: 'Updated Model Exam marks for 24CS004 (Harish Balaji) in CS301 after revaluation',
      performedBy: staffPriya._id,
      performedByName: staffPriya.name,
      performedByRole: staffPriya.role,
      student: csStudents[3]._id,
      subject: cs301._id,
      academicYear: ayCurrent._id,
      semester: sem3._id,
      changes: [
        { field: 'components.modelExam', label: 'Model Exam', oldValue: 51, newValue: 54 },
        { field: 'calculated.finalInternal', label: 'Final Internal (/25)', oldValue: '17.29', newValue: '17.92' },
      ],
      reason: 'Re-totalling correction approved',
    },
  ]);

  console.log('\nSeed completed successfully!');
  console.log('-------------------------------------------');
  console.log('Demo Accounts:');
  console.log('  Admin : admin@college.edu       / Admin@123');
  console.log('  Staff : priya.nair@college.edu  / Staff@123');
  console.log('  Staff : arjun.menon@college.edu / Staff@123');
  console.log('  Staff : kavitha.rao@college.edu / Staff@123');
  console.log('-------------------------------------------');

  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

