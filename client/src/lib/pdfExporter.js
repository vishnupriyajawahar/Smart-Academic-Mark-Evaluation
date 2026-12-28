import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatScore } from './utils';

const HEADER_INDIGO = [91, 33, 182];    // Deep Purple #5B21B6
const ACCENT_BLUE = [109, 40, 217];     // Violet #6D28D9
const LAVENDER_SOFT = [237, 233, 254];  // Soft Lavender #EDE9FE
const TEXT_DARK = [27, 24, 48];         // Dark Navy #1B1830
const TEXT_MUTED = [110, 107, 138];     // Muted Charcoal #6E6B8A

function addHeaderBanner(doc, collegeName, subtitle, reportTitle) {
  const width = doc.internal.pageSize.getWidth();
  doc.setFillColor(...HEADER_INDIGO);
  doc.rect(0, 0, width, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(collegeName || 'College Internal Marks System', width / 2, 10, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(subtitle || 'Internal Assessment Cell', width / 2, 16, { align: 'center' });

  doc.setFillColor(...LAVENDER_SOFT);
  doc.rect(0, 24, width, 8, 'F');
  doc.setTextColor(...HEADER_INDIGO);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(reportTitle, width / 2, 29.5, { align: 'center' });
}

function addPageFooters(doc, label) {
  const total = doc.internal.getNumberOfPages();
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(...TEXT_MUTED);
    doc.text(
      `${label}  |  Generated: ${new Date().toLocaleString()}`,
      14,
      height - 7
    );
    doc.text(`Page ${i} of ${total}`, width - 14, height - 7, { align: 'right' });
  }
}

export function exportMarksheetPdf(marksheet) {
  const { college, student, rules, subjectResults, summary } = marksheet;
  const dp = rules?.decimalPlaces ?? 2;
  const finalMax = rules?.finalMax ?? 25;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  addHeaderBanner(
    doc,
    college?.name,
    college?.subtitle,
    'INTERNAL ASSESSMENT CONSOLIDATED MARKSHEET'
  );

  // Student info card
  doc.setDrawColor(214, 211, 240);
  doc.setFillColor(248, 247, 255);
  doc.roundedRect(14, 37, 182, 28, 2, 2, 'FD');

  doc.setTextColor(...TEXT_DARK);
  doc.setFontSize(9);
  const leftCol = [
    ['Register No', student.registerNumber],
    ['Student Name', student.name],
    ['Department', student.department],
  ];
  const rightCol = [
    ['Class / Section', student.className],
    ['Academic Year', student.academicYear?.name || '—'],
    ['Semester', student.semester?.name || '—'],
  ];

  leftCol.forEach(([lbl, val], idx) => {
    const y = 45 + idx * 7;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`${lbl}:`, 19, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...TEXT_DARK);
    doc.text(String(val), 48, y);
  });

  rightCol.forEach(([lbl, val], idx) => {
    const y = 45 + idx * 7;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...TEXT_MUTED);
    doc.text(`${lbl}:`, 112, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...TEXT_DARK);
    doc.text(String(val), 144, y);
  });

  // Main marks table (single row per subject; Practical /40 beside Final /25)
  const isLab = (s) => String(s?.subjectType || '').trim().toLowerCase() === 'lab';
  const body = subjectResults.map((row) => {
    const c = row.components || {};
    const calc = row.calculated || {};
    const best = (calc.bestCiaKeys || []).map((k) => k.replace('cia', 'C')).join(',');
    const isPracticalOnly = isLab(row.subject) && !calc.isComplete;
    return [
      `${row.subject.code}\n${row.subject.name}`,
      isPracticalOnly ? '—' : formatScore(c.cia1, dp),
      isPracticalOnly ? '—' : formatScore(c.cia2, dp),
      isPracticalOnly ? '—' : formatScore(c.cia3, dp),
      isPracticalOnly ? '—' : best || '—',
      isPracticalOnly ? '—' : formatScore(calc.ciaAverage, dp),
      isPracticalOnly ? '—' : formatScore(c.assignment1, dp),
      isPracticalOnly ? '—' : formatScore(c.assignment2, dp),
      isPracticalOnly ? '—' : formatScore(c.seminar, dp),
      isPracticalOnly ? '—' : formatScore(c.modelExam, dp),
      isPracticalOnly ? '—' : formatScore(calc.rawTotal, dp),
      isPracticalOnly ? '—' : formatScore(calc.finalInternal, dp),
      isLab(row.subject) ? formatScore(row.practicalMarks, dp) : '—',
      isPracticalOnly ? '—' : calc.grade || '—',
      isPracticalOnly ? 'Practical' : calc.resultStatus || 'Pending',
    ];
  });

  autoTable(doc, {
    startY: 70,
    head: [
      [
        'Subject',
        'C1\n(30)',
        'C2\n(30)',
        'C3\n(30)',
        'Best\n2',
        'CIA\nAvg',
        'A1\n(5)',
        'A2\n(5)',
        'Sem\n(5)',
        'Mod\n(75)',
        'Total\n(120)',
        `Final\n(${finalMax})`,
        'Prac\n(40)',
        'Grd',
        'Status',
      ],
    ],
    body,
    theme: 'grid',
    styles: {
      fontSize: 6.8,
      cellPadding: 1.8,
      textColor: TEXT_DARK,
      lineColor: [214, 211, 240],
      valign: 'middle',
      halign: 'center',
    },
    headStyles: {
      fillColor: ACCENT_BLUE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'left', cellWidth: 38 },
      11: { fontStyle: 'bold', textColor: HEADER_INDIGO },
      12: { fontStyle: 'bold', textColor: [30, 64, 175] },
    },
    alternateRowStyles: {
      fillColor: [248, 247, 255],
    },
  });

  let y = doc.lastAutoTable.finalY + 8;

  // Formula & Calculation Breakdown Box
  doc.setFillColor(245, 243, 255);
  doc.setDrawColor(221, 214, 254);
  doc.roundedRect(14, y, 182, 26, 2, 2, 'FD');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...ACCENT_BLUE);
  doc.text('Calculation Formula:', 18, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...TEXT_DARK);
  doc.text(
    '1. CIA Average = (Best CIA + Second Best CIA) / 2   |   2. Raw Total = CIA Average + A1 + A2 + Seminar + Model Exam (out of 120)',
    18,
    y + 12
  );
  doc.text(
    `3. Final Internal Mark = (Raw Total / 120) × ${finalMax}   |   Rounded half-up to ${dp} decimal places`,
    18,
    y + 17.5
  );
  doc.text(
    `4. Practical Marks (/40) are shown separately for Theory + Practical subjects and are NOT added to Final Internal (/${finalMax}).`,
    18,
    y + 22.8
  );

  y += 32;

  // Summary strip (including separate Practical totals when applicable)
  const hasPractical =
    (summary.practicalSubjectCount ?? 0) > 0 || (summary.maxPossiblePractical ?? 0) > 0;
  const summaryHead = [
    'Subjects Evaluated',
    'Internal Total',
    'Internal Avg',
    ...(hasPractical ? ['Practical Total', 'Practical Avg'] : []),
    'Class Rank',
    'Result',
  ];
  const summaryBody = [
    `${summary.evaluatedSubjects} / ${summary.totalSubjects}`,
    `${formatScore(summary.totalInternal, dp)} / ${summary.maxPossibleTotal}`,
    `${formatScore(summary.averageInternal, dp)} / ${finalMax}`,
    ...(hasPractical
      ? [
          summary.practicalEvaluatedCount > 0
            ? `${formatScore(summary.totalPractical, dp)} / ${summary.maxPossiblePractical}`
            : '—',
          summary.practicalEvaluatedCount > 0
            ? `${formatScore(summary.averagePractical, dp)} / 40`
            : '—',
        ]
      : []),
    summary.classRank ? `#${summary.classRank} of ${summary.classSize}` : '—',
    summary.atRiskCount > 0
      ? `${summary.atRiskCount} At Risk`
      : summary.evaluatedSubjects > 0
        ? 'All Pass'
        : 'Pending',
  ];

  autoTable(doc, {
    startY: y,
    head: [summaryHead],
    body: [summaryBody],
    theme: 'grid',
    styles: {
      fontSize: hasPractical ? 7.6 : 8.5,
      halign: 'center',
      fontStyle: 'bold',
      textColor: TEXT_DARK,
      lineColor: [214, 211, 240],
      cellPadding: 3,
    },
    headStyles: {
      fillColor: LAVENDER_SOFT,
      textColor: HEADER_INDIGO,
      fontSize: 7.2,
    },
  });

  // Signatures
  const sigY = Math.min(265, doc.lastAutoTable.finalY + 26);
  doc.setDrawColor(148, 163, 184);
  doc.line(20, sigY, 65, sigY);
  doc.line(83, sigY, 128, sigY);
  doc.line(146, sigY, 191, sigY);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...TEXT_MUTED);
  doc.text('Class Advisor', 42.5, sigY + 5, { align: 'center' });
  doc.text('Head of Department', 105.5, sigY + 5, { align: 'center' });
  doc.text('Controller of Examinations', 168.5, sigY + 5, { align: 'center' });

  addPageFooters(doc, `${student.registerNumber} — Internal Marksheet`);
  doc.save(`${student.registerNumber}_Internal_Marksheet.pdf`);
}

export function exportSubjectReportPdf({ settings, subject, rows, summary }) {
  const dp = settings?.assessmentRules?.decimalPlaces ?? 2;
  const finalMax = settings?.assessmentRules?.finalMax ?? 25;
  const isLab = String(subject?.subjectType || '').trim().toLowerCase() === 'lab';

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  addHeaderBanner(
    doc,
    settings?.collegeName,
    settings?.collegeSubtitle,
    `SUBJECT-WISE INTERNAL MARKS REPORT — ${subject.code}: ${subject.name}`
  );

  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_DARK);
  doc.text(
    `Type: ${isLab ? 'Theory + Practical' : 'Elective (Theory Only)'}   |   Department: ${subject.department}   |   Class: ${subject.className}   |   AY: ${subject.academicYear?.name || ''}   |   Sem: ${subject.semester?.name || ''}   |   Faculty: ${subject.assignedStaff?.name || 'Unassigned'}`,
    14,
    39
  );
  doc.setTextColor(...TEXT_MUTED);
  const pracStat =
    isLab && summary.practicalAverage !== null && summary.practicalAverage !== undefined
      ? `   |   Practical Avg: ${formatScore(summary.practicalAverage, dp)}/40`
      : '';
  doc.text(
    `Students: ${summary.totalStudents}   |   Average: ${formatScore(summary.average, dp)}/${finalMax}   |   Highest: ${formatScore(summary.highest, dp)}   |   Lowest: ${formatScore(summary.lowest, dp)}   |   Pass Rate: ${summary.passRate}%${pracStat}`,
    14,
    44.5
  );

  const body = rows.map((r) => {
    const c = r.components || {};
    const calc = r.calculated || {};
    return [
      r.rank ?? '—',
      r.student.registerNumber,
      r.student.name,
      formatScore(c.cia1, dp),
      formatScore(c.cia2, dp),
      formatScore(c.cia3, dp),
      formatScore(calc.ciaAverage, dp),
      formatScore(c.assignment1, dp),
      formatScore(c.assignment2, dp),
      formatScore(c.seminar, dp),
      formatScore(c.modelExam, dp),
      formatScore(calc.rawTotal, dp),
      formatScore(calc.finalInternal, dp),
      isLab ? formatScore(r.practicalMarks, dp) : '—',
      calc.grade || 'Pending',
      calc.resultStatus || 'Pending',
    ];
  });

  autoTable(doc, {
    startY: 49,
    head: [
      [
        'Rank',
        'Register No',
        'Student Name',
        'CIA 1',
        'CIA 2',
        'CIA 3',
        'CIA Avg',
        'A1',
        'A2',
        'Sem',
        'Model',
        'Total',
        `Final (/${finalMax})`,
        'Practical (/40)',
        'Grade',
        'Status',
      ],
    ],
    body,
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      halign: 'center',
      textColor: TEXT_DARK,
      lineColor: [214, 211, 240],
    },
    headStyles: { fillColor: ACCENT_BLUE, textColor: [255, 255, 255] },
    columnStyles: {
      2: { halign: 'left' },
      12: { fontStyle: 'bold', textColor: HEADER_INDIGO },
      13: { fontStyle: 'bold', textColor: [30, 64, 175] },
    },
    alternateRowStyles: { fillColor: [248, 247, 255] },
  });

  addPageFooters(doc, `${subject.code} — Subject Report`);
  doc.save(`${subject.code}_${subject.className}_Report.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_'));
}

export function exportClassReportPdf({ settings, meta, subjects, rows }) {
  const dp = settings?.assessmentRules?.decimalPlaces ?? 2;
  const finalMax = settings?.assessmentRules?.finalMax ?? 25;
  const isLab = (s) => String(s?.subjectType || '').trim().toLowerCase() === 'lab';
  const subjectColumns = [];
  subjects.forEach((s) => {
    subjectColumns.push({ subject: s, kind: 'internal' });
    if (isLab(s)) subjectColumns.push({ subject: s, kind: 'practical' });
  });
  const hasPractical = subjects.some(isLab);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  addHeaderBanner(
    doc,
    settings?.collegeName,
    settings?.collegeSubtitle,
    `CLASS-WISE CONSOLIDATED INTERNAL MARKS REPORT — ${meta.className}`
  );

  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_DARK);
  doc.text(
    `Academic Year: ${meta.academicYear}   |   Semester: ${meta.semester}   |   Department: ${meta.department}   |   Class: ${meta.className}`,
    14,
    39
  );

  const head = [
    [
      'Rank',
      'Register No',
      'Student Name',
      ...subjectColumns.map((col) =>
        col.kind === 'practical'
          ? `${col.subject.code}\nPrac (/40)`
          : `${col.subject.code}\n(/${finalMax})`
      ),
      'Int\nTotal',
      `Int Avg\n(/${finalMax})`,
      ...(hasPractical ? ['Prac\nTotal', 'Prac Avg\n(/40)'] : []),
      'Result',
    ],
  ];
  const body = rows.map((r) => [
    r.rank ?? '—',
    r.student.registerNumber,
    r.student.name,
    ...subjectColumns.map((col) =>
      col.kind === 'practical'
        ? formatScore(r.subjectPracticals?.[col.subject._id], dp)
        : formatScore(r.subjectMarks?.[col.subject._id], dp)
    ),
    formatScore(r.totalMarks, dp),
    formatScore(r.averageMarks, dp),
    ...(hasPractical
      ? [
          r.totalPractical !== null && r.totalPractical !== undefined
            ? `${formatScore(r.totalPractical, dp)}/${r.maxPossiblePractical}`
            : '—',
          formatScore(r.averagePractical, dp),
        ]
      : []),
    r.resultStatus,
  ]);

  autoTable(doc, {
    startY: 44,
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: hasPractical ? 7.2 : 8,
      cellPadding: 1.8,
      halign: 'center',
      textColor: TEXT_DARK,
      lineColor: [214, 211, 240],
    },
    headStyles: { fillColor: ACCENT_BLUE, textColor: [255, 255, 255] },
    columnStyles: { 2: { halign: 'left' } },
    alternateRowStyles: { fillColor: [248, 247, 255] },
  });

  addPageFooters(doc, `${meta.className} — Class Report`);
  doc.save(`Class_Report_${meta.className}.pdf`.replace(/[^a-zA-Z0-9._-]/g, '_'));
}

