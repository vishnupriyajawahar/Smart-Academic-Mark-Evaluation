import { connectDB, disconnectDB } from '../src/config/db.js';
import { AcademicYear } from '../src/models/AcademicYear.js';
import { Semester } from '../src/models/Semester.js';
import { Student } from '../src/models/Student.js';
import { AuditLog } from '../src/models/AuditLog.js';

// Exact 41 students in the exact order provided (25MC2433 is intentionally not in the list)
const STUDENTS_25MC = [
  { registerNumber: '25MC2401', name: 'BABY M' },
  { registerNumber: '25MC2402', name: 'BRINDHA SRI V M' },
  { registerNumber: '25MC2403', name: 'KAVIYA P' },
  { registerNumber: '25MC2404', name: 'MAHALAKSHMI A' },
  { registerNumber: '25MC2405', name: 'RUKSHANA PARVEEN M' },
  { registerNumber: '25MC2406', name: 'VAISHNAVI M' },
  { registerNumber: '25MC2407', name: 'VISHNUPRIYA J' },
  { registerNumber: '25MC2408', name: 'ABUBAKER SIDDIQ J' },
  { registerNumber: '25MC2409', name: 'ATHIPATHI P' },
  { registerNumber: '25MC2410', name: 'BUVANESHWARAN P' },
  { registerNumber: '25MC2411', name: 'DEVAKALYAN K' },
  { registerNumber: '25MC2412', name: 'DHARANIDHARAN S' },
  { registerNumber: '25MC2413', name: 'DINESH KARTHICK K' },
  { registerNumber: '25MC2414', name: 'ESWARA MOORTHY V' },
  { registerNumber: '25MC2415', name: 'GOKUL BALAJI S' },
  { registerNumber: '25MC2416', name: 'GOWTHAAMAN' },
  { registerNumber: '25MC2417', name: 'HARISHKUMAR S' },
  { registerNumber: '25MC2418', name: 'INBARAJA V' },
  { registerNumber: '25MC2419', name: 'LAKSHMANAN G' },
  { registerNumber: '25MC2420', name: 'LOKESH M' },
  { registerNumber: '25MC2421', name: 'MATHANRAM A' },
  { registerNumber: '25MC2422', name: 'MOHAMMED SUHAIL A' },
  { registerNumber: '25MC2423', name: 'MOHANKUMAR A' },
  { registerNumber: '25MC2424', name: 'MUNUSAMY T' },
  { registerNumber: '25MC2425', name: 'NIHIL D' },
  { registerNumber: '25MC2426', name: 'PARTHIBAN N' },
  { registerNumber: '25MC2427', name: 'PREMKUMAR S' },
  { registerNumber: '25MC2428', name: 'RAJAMAHESH S' },
  { registerNumber: '25MC2429', name: 'ROHITH R' },
  { registerNumber: '25MC2430', name: 'SAMUVEL S' },
  { registerNumber: '25MC2431', name: 'SELVA B' },
  { registerNumber: '25MC2432', name: 'SUTHEEFLOHES J R' },
  { registerNumber: '25MC2434', name: 'THIRUMURUGAN R' },
  { registerNumber: '25MC2435', name: 'VEERAVEL M' },
  { registerNumber: '25MC2436', name: 'VIGNESH R' },
  { registerNumber: '25MC2437', name: 'VIGNESH S' },
  { registerNumber: '25MC2438', name: 'YOGANANDHAN S' },
  { registerNumber: '25MC2439', name: 'YOSHWA Y' },
  { registerNumber: '25MC2440', name: 'YUVARAJ L' },
  { registerNumber: '25MC2441', name: 'SARAVANAKUMAR M' },
  { registerNumber: '25MC2442', name: 'SARANYA G' },
];

function getArg(name, fallback) {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length).trim() : fallback;
}

async function run() {
  const department = getArg('department', 'Computer Applications');
  const className = getArg('className', 'I MCA');
  const batch = getArg('batch', '2025-2027');
  const yearNameArg = getArg('year', '');
  const semesterNumArg = getArg('semester', '');

  await connectDB();

  const academicYear = yearNameArg
    ? await AcademicYear.findOne({ name: yearNameArg }).lean()
    : (await AcademicYear.findOne({ isCurrent: true }).lean()) ||
      (await AcademicYear.findOne().sort({ startDate: -1 }).lean());

  if (!academicYear) {
    throw new Error('No academic year found in database. Create one in Admin -> Years & Semesters first.');
  }

  let semester = null;
  if (semesterNumArg) {
    semester = await Semester.findOne({
      academicYear: academicYear._id,
      number: Number(semesterNumArg),
    }).lean();
  } else {
    semester =
      (await Semester.findOne({ academicYear: academicYear._id, isCurrent: true }).lean()) ||
      (await Semester.findOne({ isCurrent: true }).lean()) ||
      (await Semester.findOne({ academicYear: academicYear._id }).sort({ number: 1 }).lean());
  }

  if (!semester) {
    throw new Error(
      `No semester found for academic year "${academicYear.name}". Create one in Admin -> Years & Semesters first.`
    );
  }

  console.log('\n[Import 25MC Students]');
  console.log(`  Academic Year : ${academicYear.name}`);
  console.log(`  Semester      : ${semester.name}`);
  console.log(`  Department    : ${department}`);
  console.log(`  Class         : ${className}`);
  console.log(`  Batch         : ${batch}`);
  console.log(`  Target Count  : ${STUDENTS_25MC.length}\n`);

  let addedCount = 0;
  let existingCount = 0;
  const skipped = [];

  for (let i = 0; i < STUDENTS_25MC.length; i += 1) {
    const item = STUDENTS_25MC[i];
    const registerNumber = item.registerNumber.trim().toUpperCase();
    const name = item.name.trim();

    const existing = await Student.findOne({
      registerNumber,
      academicYear: academicYear._id,
      semester: semester._id,
    }).lean();

    if (existing) {
      existingCount += 1;
      skipped.push(`${registerNumber} (already exists as "${existing.name}")`);
      continue;
    }

    await Student.create({
      registerNumber,
      name,
      email: '',
      phone: '',
      department,
      className,
      batch,
      academicYear: academicYear._id,
      semester: semester._id,
      status: 'active',
    });
    addedCount += 1;
    console.log(`  [+] ${String(i + 1).padStart(2, '0')}. ${registerNumber} - ${name}`);
  }

  if (addedCount > 0) {
    await AuditLog.create({
      entityType: 'student',
      action: 'CREATE',
      description: `Bulk imported ${addedCount} student(s) (25MC2401–25MC2442) into ${department} · ${className} (${academicYear.name}, ${semester.name})`,
      performedByName: 'Admin Import Script',
      performedByRole: 'admin',
      academicYear: academicYear._id,
      semester: semester._id,
    });
  }

  const [classCount, totalStudentsCount] = await Promise.all([
    Student.countDocuments({
      academicYear: academicYear._id,
      semester: semester._id,
      department,
      className,
    }),
    Student.countDocuments(),
  ]);

  console.log('\n--------------------------------------------');
  console.log(`  Added            : ${addedCount}`);
  console.log(`  Already Existed  : ${existingCount}`);
  console.log(`  Count in Class   : ${classCount} (${className})`);
  console.log(`  Total Students   : ${totalStudentsCount} (all terms)`);
  console.log('--------------------------------------------');
  if (skipped.length > 0) {
    console.log('Skipped existing records:');
    skipped.forEach((line) => console.log(`  - ${line}`));
  }

  await disconnectDB();
}

run().catch(async (err) => {
  console.error('\n[Import Error]', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});

