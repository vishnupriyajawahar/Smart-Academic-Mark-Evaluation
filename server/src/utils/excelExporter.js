import ExcelJS from 'exceljs';
import { getRawTotalMax, normalizeRules } from './marksCalculator.js';

const THEME = {
  headerBg: 'FF5B21B6',    // CampusMarks Deep Purple
  subHeaderBg: 'FFEDE9FE', // Soft Lavender
  zebraBg: 'FFF8F6FE',     // Very Light Lavender Tint
  summaryBg: 'FFF0EBFE',   // Lavender Summary Row
  border: 'FFE2D8FD',      // Light Lavender Border
  textDark: 'FF1B1830',    // Dark Navy
  textMuted: 'FF6E6B8A',   // Muted Charcoal
  accentBlue: 'FF6D28D9',  // Violet Column Header
  passText: 'FF15803D',    // Soft Green
  riskText: 'FFBE123C',    // Soft Red
};

function thinBorder() {
  return {
    top: { style: 'thin', color: { argb: THEME.border } },
    left: { style: 'thin', color: { argb: THEME.border } },
    bottom: { style: 'thin', color: { argb: THEME.border } },
    right: { style: 'thin', color: { argb: THEME.border } },
  };
}

export async function generateSubjectExcel({
  collegeName,
  collegeSubtitle,
  subject,
  rows,
  summary,
  rules: rawRules,
}) {
  const rules = normalizeRules(rawRules);
  const rawMax = getRawTotalMax(rules);
  const dp = rules.decimalPlaces;
  const numFmt = dp > 0 ? `0.${'0'.repeat(dp)}` : '0';

  const workbook = new ExcelJS.Workbook();
  workbook.creator = collegeName;
  workbook.created = new Date();

  const sheetName = `${subject.code} Marks`.slice(0, 31).replace(/[\\/?*[\]:]/g, '_');
  const ws = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 6 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const isLab = String(subject?.subjectType || '').trim().toLowerCase() === 'lab';
  const totalCols = 17;

  // Title banner
  ws.mergeCells(1, 1, 1, totalCols);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = collegeName;
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.headerBg } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, totalCols);
  const subCell = ws.getCell(2, 1);
  subCell.value = `${collegeSubtitle || 'Internal Assessment Report'} — Subject-wise Marks Statement`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: THEME.textDark } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.subHeaderBg } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 20;

  ws.mergeCells(3, 1, 3, totalCols);
  const metaCell = ws.getCell(3, 1);
  metaCell.value = `Subject: ${subject.code} - ${subject.name} (${isLab ? 'Theory + Practical' : 'Elective - Theory Only'})   |   Dept: ${subject.department}   |   Class: ${subject.className}   |   AY: ${subject.academicYear?.name || ''}   |   Sem: ${subject.semester?.name || ''}   |   Faculty: ${subject.assignedStaff?.name || 'Unassigned'}`;
  metaCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: THEME.textDark } };
  metaCell.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(3).height = 22;

  ws.mergeCells(4, 1, 4, totalCols);
  const statsCell = ws.getCell(4, 1);
  const practicalStats =
    isLab && summary.practicalAverage !== null && summary.practicalAverage !== undefined
      ? `   |   Practical Avg: ${summary.practicalAverage.toFixed(dp)} / 40`
      : '';
  statsCell.value = `Students: ${summary.totalStudents}   |   Average: ${summary.average.toFixed(dp)} / ${rules.finalMax}   |   Highest: ${summary.highest.toFixed(dp)}   |   Lowest: ${summary.lowest.toFixed(dp)}   |   Pass Rate: ${summary.passRate.toFixed(1)}%${practicalStats}   |   Generated: ${new Date().toLocaleString()}`;
  statsCell.font = { name: 'Calibri', size: 9, color: { argb: THEME.textMuted } };
  statsCell.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(4).height = 18;

  ws.getRow(5).height = 6;

  const headers = [
    'Rank',
    'Register No',
    'Student Name',
    'CIA 1\n(/30)',
    'CIA 2\n(/30)',
    'CIA 3\n(/30)',
    'Best 2\nCIA',
    'CIA Avg\n(/30)',
    'Assign 1\n(/5)',
    'Assign 2\n(/5)',
    'Seminar\n(/5)',
    'Model\n(/75)',
    `Total\n(/${rawMax})`,
    `Final\n(/${rules.finalMax})`,
    'Practical\n(/40)',
    'Grade',
    'Status',
  ];

  const headerRow = ws.getRow(6);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.accentBlue } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = thinBorder();
  });
  headerRow.height = 30;

  const startDataRow = 7;
  rows.forEach((r, idx) => {
    const rowNum = startDataRow + idx;
    const row = ws.getRow(rowNum);
    const comps = r.components || {};
    const calc = r.calculated || {};
    const bestLabel = (calc.bestCiaKeys || []).map((k) => k.toUpperCase().replace('CIA', 'C')).join(', ');
    const pracVal = isLab
      ? r.practicalMarks !== null && r.practicalMarks !== undefined
        ? Number(r.practicalMarks)
        : ''
      : '—';

    const values = [
      r.rank ?? idx + 1,
      r.student.registerNumber,
      r.student.name,
      comps.cia1 ?? '',
      comps.cia2 ?? '',
      comps.cia3 ?? '',
      bestLabel || '—',
      calc.ciaAverage ?? 0,
      comps.assignment1 ?? '',
      comps.assignment2 ?? '',
      comps.seminar ?? '',
      comps.modelExam ?? '',
      calc.rawTotal ?? 0,
      calc.finalInternal ?? 0,
      pracVal,
      calc.grade || 'Pending',
      calc.resultStatus || 'Pending',
    ];

    values.forEach((val, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = val;
      cell.border = thinBorder();
      cell.font = { name: 'Calibri', size: 10, color: { argb: THEME.textDark } };
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.zebraBg } };
      }

      if (colIdx === 2) {
        cell.alignment = { horizontal: 'left', vertical: 'middle' };
      } else {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }

      if ([3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14].includes(colIdx) && typeof val === 'number') {
        cell.numFmt = numFmt;
      }

      if (colIdx === 13 || (colIdx === 14 && typeof val === 'number')) {
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: THEME.headerBg } };
      }
      if (colIdx === 16) {
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: true,
          color: { argb: val === 'Pass' ? THEME.passText : val === 'At Risk' ? THEME.riskText : THEME.textMuted },
        };
      }
    });
    row.height = 20;
  });

  if (rows.length > 0) {
    const endDataRow = startDataRow + rows.length - 1;
    const avgRow = ws.getRow(endDataRow + 1);
    avgRow.getCell(1).value = '';
    avgRow.getCell(2).value = 'CLASS AVG';
    avgRow.getCell(3).value = `${rows.length} Students`;
    avgRow.getCell(8).value = { formula: `AVERAGE(H${startDataRow}:H${endDataRow})` };
    avgRow.getCell(13).value = { formula: `AVERAGE(M${startDataRow}:M${endDataRow})` };
    avgRow.getCell(14).value = { formula: `AVERAGE(N${startDataRow}:N${endDataRow})` };
    avgRow.getCell(15).value = isLab
      ? { formula: `IFERROR(AVERAGE(O${startDataRow}:O${endDataRow}),"—")` }
      : '—';
    for (let c = 1; c <= totalCols; c += 1) {
      const cell = avgRow.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.summaryBg } };
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: THEME.textDark } };
      cell.border = thinBorder();
      cell.alignment = { horizontal: c === 3 ? 'left' : 'center', vertical: 'middle' };
      if ([8, 13, 14].includes(c) || (c === 15 && isLab)) cell.numFmt = numFmt;
    }
    avgRow.height = 22;
  }

  const widths = [7, 15, 26, 9, 9, 9, 10, 11, 9, 9, 9, 9, 11, 11, 12, 8, 11];
  widths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  return workbook;
}

export async function generateClassExcel({
  collegeName,
  collegeSubtitle,
  meta,
  subjects,
  rows,
  rules: rawRules,
}) {
  const rules = normalizeRules(rawRules);
  const dp = rules.decimalPlaces;
  const numFmt = dp > 0 ? `0.${'0'.repeat(dp)}` : '0';

  const workbook = new ExcelJS.Workbook();
  workbook.creator = collegeName;
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Class Consolidated', {
    views: [{ state: 'frozen', ySplit: 5, xSplit: 3 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  const isLab = (s) => String(s?.subjectType || '').trim().toLowerCase() === 'lab';
  const subjectColumns = [];
  subjects.forEach((s) => {
    subjectColumns.push({ subject: s, kind: 'internal' });
    if (isLab(s)) {
      subjectColumns.push({ subject: s, kind: 'practical' });
    }
  });
  const hasPractical = subjects.some(isLab);
  const totalCols = 6 + subjectColumns.length + (hasPractical ? 2 : 0);

  ws.mergeCells(1, 1, 1, totalCols);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = collegeName;
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.headerBg } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, totalCols);
  const subCell = ws.getCell(2, 1);
  subCell.value = `${collegeSubtitle || 'Consolidated Internal Marks Report'} — Class-wise Statement`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: THEME.textDark } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.subHeaderBg } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 20;

  ws.mergeCells(3, 1, 3, totalCols);
  const metaCell = ws.getCell(3, 1);
  metaCell.value = `AY: ${meta.academicYear || 'All'}   |   Semester: ${meta.semester || 'All'}   |   Dept: ${meta.department || 'All'}   |   Class: ${meta.className || 'All'}   |   Generated: ${new Date().toLocaleString()}`;
  metaCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: THEME.textDark } };
  metaCell.alignment = { horizontal: 'left', vertical: 'middle' };
  ws.getRow(3).height = 22;

  ws.getRow(4).height = 6;

  const headers = [
    'Rank',
    'Register No',
    'Student Name',
    ...subjectColumns.map((col) =>
      col.kind === 'practical'
        ? `${col.subject.code}\nPrac (/40)`
        : `${col.subject.code}\n(/${rules.finalMax})`
    ),
    `Internal\nTotal`,
    `Internal\nAvg (/${rules.finalMax})`,
    ...(hasPractical ? ['Practical\nTotal', 'Practical\nAvg (/40)'] : []),
    'Result',
  ];

  const headerRow = ws.getRow(5);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.accentBlue } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = thinBorder();
  });
  headerRow.height = 30;

  rows.forEach((r, idx) => {
    const row = ws.getRow(6 + idx);
    const values = [
      r.rank ?? idx + 1,
      r.student.registerNumber,
      r.student.name,
      ...subjectColumns.map((col) => {
        const sid = col.subject._id.toString();
        const score =
          col.kind === 'practical'
            ? r.subjectPracticals?.[sid]
            : r.subjectMarks?.[sid];
        return score !== undefined && score !== null ? score : '';
      }),
      r.totalMarks,
      r.averageMarks,
      ...(hasPractical
        ? [
            r.totalPractical !== null && r.totalPractical !== undefined ? r.totalPractical : '—',
            r.averagePractical !== null && r.averagePractical !== undefined ? r.averagePractical : '—',
          ]
        : []),
      r.resultStatus,
    ];
    values.forEach((val, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = val;
      cell.border = thinBorder();
      cell.font = { name: 'Calibri', size: 10, color: { argb: THEME.textDark } };
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: THEME.zebraBg } };
      }
      cell.alignment = { horizontal: colIdx === 2 ? 'left' : 'center', vertical: 'middle' };
      if (colIdx >= 3 && colIdx < totalCols - 1 && typeof val === 'number') {
        cell.numFmt = numFmt;
      }
      if (colIdx === 3 + subjectColumns.length + 1) {
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: THEME.headerBg } };
      }
      if (colIdx === totalCols - 1) {
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: true,
          color: { argb: val === 'Pass' ? THEME.passText : val === 'At Risk' ? THEME.riskText : THEME.textMuted },
        };
      }
    });
    row.height = 20;
  });

  ws.getColumn(1).width = 7;
  ws.getColumn(2).width = 16;
  ws.getColumn(3).width = 28;
  for (let i = 0; i < totalCols - 3; i += 1) {
    ws.getColumn(4 + i).width = 12;
  }

  return workbook;
}

