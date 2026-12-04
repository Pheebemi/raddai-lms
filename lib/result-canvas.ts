/**
 * Shared canvas drawing utility for student result PNGs.
 * Used by both the student results page and the management batch download.
 */

export interface ResultRow {
  sn: number;
  subjectName: string;
  ca1: number;
  ca2: number;
  ca3: number;
  ca4: number;
  exam: number;
  total: number;
  grade: string;
  remarks?: string;
}

export interface AttendanceSummary {
  totalDays: number;
  present: number;
  absent: number;
  percentage: number;
}

export interface NextTermInfo {
  /** "Second Term" */
  label: string;
  /** Set after the third term: the session the next term belongs to. */
  session?: string | null;
  /** ISO date the next term begins; blank prints "To be announced". */
  resumption?: string | null;
  /** Next term's fee for this student; null prints "To be announced". */
  fee: number | null;
  className?: string;
  /** The final class has no next term. */
  graduating?: boolean;
}

/** Who signs a class's report card (from reportApi.getSignatories). */
export interface Signatories {
  /** ISO date printed beside the signatures; blank prints today's date. */
  reportDate?: string | null;
  classTeachers: { name: string; signature: string | null }[];
  head: { title: string; name: string; signature: string | null };
}

export interface SignatureImages {
  classTeachers: (HTMLImageElement | null)[];
  head: HTMLImageElement | null;
}

const loadImage = (src: string | null): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** Decode the signatures once per class so every card can draw them quickly. */
export async function loadSignatureImages(s?: Signatories): Promise<SignatureImages> {
  if (!s) return { classTeachers: [], head: null };
  const [head, ...teachers] = await Promise.all([
    loadImage(s.head.signature),
    ...s.classTeachers.map((t) => loadImage(t.signature)),
  ]);
  return { classTeachers: teachers, head };
}

const formatReportDate = (iso?: string | null): string => {
  const d = iso ? new Date(`${iso}T00:00:00`) : new Date();
  return d.toLocaleDateString('en-GB'); // 14/09/2026
};

/**
 * The two comment boxes at the foot of the report card: the class teacher's
 * and the Headmaster's (below JSS 1) or Principal's, each with signature,
 * name and date. Returns the y below the boxes.
 */
export function drawSignatureSection(
  ctx: CanvasRenderingContext2D,
  startY: number,
  marginLeft: number,
  contentWidth: number,
  o: {
    signatories?: Signatories;
    images?: SignatureImages;
    classComment?: string;
    headComment?: string;
  }
): number {
  const y = startY;
  const boxW = (contentWidth - 60) / 2;
  const boxH = 270;
  const date = formatReportDate(o.signatories?.reportDate);
  const headTitle = o.signatories?.head.title || 'Principal';
  const boxes = [
    {
      title: "CLASS TEACHER'S COMMENT",
      comment: o.classComment,
      people: (o.signatories?.classTeachers || []).map((t, i) => ({ name: t.name, img: o.images?.classTeachers[i] || null })),
    },
    {
      title: `${headTitle.toUpperCase()}'S COMMENT`,
      comment: o.headComment,
      people: o.signatories?.head.name || o.images?.head
        ? [{ name: o.signatories?.head.name || '', img: o.images?.head || null }]
        : [],
    },
  ];

  boxes.forEach((box, i) => {
    const bx = marginLeft + i * (boxW + 60);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, y, boxW, boxH);

    ctx.font = 'bold 24px serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(box.title, bx + boxW / 2, y + 30);

    if (box.comment) {
      ctx.font = '22px serif';
      ctx.fillStyle = '#222';
      ctx.textAlign = 'left';
      const words = box.comment.split(' ');
      let line = '';
      let lineY = y + 70;
      const maxW = boxW - 40;
      for (const word of words) {
        const test = line + (line ? ' ' : '') + word;
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, bx + 20, lineY);
          lineY += 28;
          line = word;
          if (lineY > y + boxH - 110) break;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, bx + 20, lineY);
    }

    // Signature(s) side by side above the dashed line, names under it.
    const lineY = y + boxH - 58;
    const people = box.people.length ? box.people : [{ name: '', img: null }];
    const slotW = (boxW - 60) / people.length;
    people.forEach((p, k) => {
      const sx = bx + 30 + k * slotW;
      if (p.img) {
        const maxH = 70;
        const scale = Math.min((slotW - 20) / p.img.width, maxH / p.img.height, 1);
        const w = p.img.width * scale;
        const h = p.img.height * scale;
        ctx.drawImage(p.img, sx + (slotW - w) / 2, lineY - h - 2, w, h);
      }
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = '#000';
      ctx.beginPath();
      ctx.moveTo(sx, lineY);
      ctx.lineTo(sx + slotW - 12, lineY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '20px serif';
      ctx.fillStyle = '#333';
      ctx.textAlign = 'center';
      ctx.fillText(p.name || 'Sign.', sx + (slotW - 12) / 2, lineY + 24);
    });

    ctx.font = '22px serif';
    ctx.fillStyle = '#000';
    ctx.textAlign = 'left';
    ctx.fillText(`Date: ${date}`, bx + 30, y + boxH - 10);
  });
  return y + boxH + 40;
}

export interface ResultCanvasOptions {
  studentName: string;
  studentId: string;
  className: string;
  term: string;
  academicYear: string;
  position: string;
  rows: ResultRow[];
  attendance?: AttendanceSummary;
  nextTerm?: NextTermInfo;
  autoComment?: string;
  /** Pre-Nursery to Nursery 2 have no 3rd CA: leave that column off the table. */
  hideCa3?: boolean;
  /** Headmaster's / Principal's comment, from the average. */
  headComment?: string;
  signatories?: Signatories;
  signatureImages?: SignatureImages;
}

/**
 * Draws the "Next term school fees" box under the attendance record and
 * returns the y to carry on from. Shared by every report-card renderer.
 */
export function drawNextTermSection(
  ctx: CanvasRenderingContext2D,
  startY: number,
  marginLeft: number,
  contentWidth: number,
  info: NextTermInfo
): number {
  let y = startY;
  ctx.fillStyle = '#000';
  ctx.textAlign = 'left';
  ctx.font = 'bold 34px serif';
  ctx.fillText('NEXT TERM SCHOOL FEES', marginLeft, y);
  y += 40;

  const boxH = 140;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  ctx.strokeRect(marginLeft, y, contentWidth, boxH);

  if (info.graduating) {
    ctx.font = 'bold 28px serif';
    ctx.textAlign = 'center';
    ctx.fillText('Final class: there are no school fees for next term.', marginLeft + contentWidth / 2, y + boxH / 2 + 10);
    return y + boxH + 50;
  }

  const date = info.resumption
    ? new Date(`${info.resumption}T00:00:00`).toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : 'To be announced';
  const fee = info.fee != null ? `₦${info.fee.toLocaleString()}` : 'To be announced';
  const half = contentWidth / 2;
  const cells = [
    { label: info.session ? `Next term (${info.session})` : 'Next term', value: info.label, sub: `Resumes: ${date}` },
    { label: info.className ? `School fees (${info.className})` : 'School fees', value: fee, sub: '' },
  ];
  cells.forEach(({ label, value, sub }, i) => {
    const cx = marginLeft + i * half + 30;
    ctx.textAlign = 'left';
    ctx.font = 'bold 24px serif';
    ctx.fillText(label, cx, y + 36);
    ctx.font = 'bold 36px serif';
    ctx.fillText(value, cx, y + 80);
    if (sub) {
      ctx.font = '24px serif';
      ctx.fillText(sub, cx, y + 118);
    }
  });
  ctx.beginPath(); ctx.moveTo(marginLeft + half, y); ctx.lineTo(marginLeft + half, y + boxH); ctx.stroke();
  y += boxH;

  return y + 40;
}

export async function drawResultCanvas(opts: ResultCanvasOptions): Promise<Blob> {
  const canvas = document.createElement('canvas');
  const width = 2480;
  const height = 3508;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d')!;
  const marginLeft = 160;
  const marginRight = 160;
  const contentWidth = width - marginLeft - marginRight;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#000000';
  let y = 100;

  // Logo
  const logoSize = 260;
  await new Promise<void>(resolve => {
    const img = new window.Image();
    img.onload = () => { ctx.drawImage(img, width / 2 - logoSize / 2, y, logoSize, logoSize); resolve(); };
    img.onerror = () => {
      ctx.font = 'bold 40px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LA', width / 2, y + logoSize / 2);
      resolve();
    };
    img.src = '/logo.png';
  });
  y += logoSize + 80;

  // School name
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 72px serif';
  ctx.fillStyle = '#000000';
  ctx.fillText('LAAZEERE ACADEMY', width / 2, y);
  y += 60;
  ctx.font = '40px serif';
  ctx.fillText('Samunaka Sabon Gari, Jalingo, Taraba State', width / 2, y);
  y += 44;
  ctx.font = '36px serif';
  ctx.fillText('Tel: 08066115707 | 09060405589', width / 2, y);
  y += 50;
  ctx.font = 'italic 38px serif';
  ctx.fillText(`(${opts.className})`, width / 2, y);
  y += 70;

  ctx.font = 'bold 52px serif';
  ctx.fillText('STUDENT ACADEMIC RESULT', width / 2, y);
  y += 80;

  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(marginLeft, y); ctx.lineTo(width - marginRight, y); ctx.stroke();
  y += 50;

  ctx.font = '36px serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SESSION: ${opts.academicYear}`, marginLeft, y);
  ctx.textAlign = 'right';
  ctx.fillText(`TERM: ${opts.term.toUpperCase()}`, width - marginRight, y);
  y += 50;

  ctx.textAlign = 'left';
  ctx.fillText(`NAME: ${opts.studentName.toUpperCase()}`, marginLeft, y);
  ctx.textAlign = 'right';
  ctx.fillText(`ID. NO: ${opts.studentId}`, width - marginRight, y);
  y += 10;

  ctx.beginPath(); ctx.moveTo(marginLeft, y); ctx.lineTo(width - marginRight, y); ctx.stroke();
  y += 20;

  ctx.textAlign = 'left';
  ctx.font = '34px serif';
  ctx.fillText(`POSITION IN CLASS: ${opts.position}`, marginLeft, y + 30);
  y += 60;

  // Table
  const withoutCa3 = <T,>(cells: T[]): T[] => (opts.hideCa3 ? cells.filter((_, i) => i !== 4) : cells);
  const colWidths = withoutCa3([80, 560, 120, 120, 120, 220, 240, 160]);
  const headers = withoutCa3(['SN', 'SUBJECT', 'CA1', 'CA2', 'CA3', 'EXAM', 'TOTAL', 'GRADE']);
  const rowHeight = 60;
  const totalColWidth = colWidths.reduce((a, b) => a + b, 0);
  const scaledColWidths = colWidths.map(w => (w / totalColWidth) * contentWidth);

  const drawTableRow = (rowY: number, data: string[], isHeader: boolean) => {
    let cellX = marginLeft;
    for (let i = 0; i < data.length; i++) {
      const cellW = scaledColWidths[i];
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.strokeRect(cellX, rowY, cellW, rowHeight);
      ctx.fillStyle = '#000000';
      ctx.font = isHeader ? 'bold 28px serif' : '28px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(data[i], cellX + cellW / 2, rowY + rowHeight / 2);
      cellX += cellW;
    }
  };

  drawTableRow(y, headers, true);
  y += rowHeight;

  opts.rows.forEach((row, i) => {
    drawTableRow(y, withoutCa3([
      (i + 1).toString(),
      row.subjectName.toUpperCase(),
      row.ca1.toString(),
      row.ca2.toString(),
      row.ca3.toString(),
      row.exam.toString(),
      row.total.toString(),
      row.grade,
    ]), false);
    y += rowHeight;
  });

  y += 10;
  const totalMarks = opts.rows.reduce((s, r) => s + r.total, 0);
  const avg = opts.rows.length > 0 ? (totalMarks / opts.rows.length).toFixed(1) : '0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '34px serif';
  ctx.fillStyle = '#000000';
  ctx.fillText(`Total Marks Obtained: ${totalMarks}  |  Average Score: ${avg}%`, marginLeft, y + 30);
  y += 80;

  y += 20;

  // Remarks
  const remarks = opts.rows.filter(r => r.remarks).map(r => `${r.subjectName}: ${r.remarks}`).join(', ');
  if (remarks) {
    ctx.font = 'bold 30px serif';
    ctx.fillText('REMARKS:', marginLeft, y);
    y += 40;
    ctx.font = '28px serif';
    const words = remarks.split(' ');
    let line = '';
    for (const word of words) {
      const testLine = line + (line ? ' ' : '') + word;
      if (ctx.measureText(testLine).width > contentWidth) {
        ctx.fillText(line, marginLeft, y);
        y += 36;
        line = word;
      } else {
        line = testLine;
      }
    }
    if (line) { ctx.fillText(line, marginLeft, y); y += 50; }
  }

  // Attendance section
  y += 30;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(marginLeft, y); ctx.lineTo(width - marginRight, y); ctx.stroke();
  y += 40;

  ctx.font = 'bold 34px serif';
  ctx.fillStyle = '#000';
  ctx.textAlign = 'left';
  ctx.fillText('ATTENDANCE RECORD', marginLeft, y);
  y += 50;

  const att = opts.attendance;
  const attData = [
    { label: 'Total School Days', value: att ? att.totalDays.toString() : '' },
    { label: 'Days Present',      value: att ? att.present.toString() : '' },
    { label: 'Days Absent',       value: att ? att.absent.toString() : '' },
    { label: '% Attendance',      value: att ? `${att.percentage}%` : '' },
  ];
  const attColW = contentWidth / attData.length;
  attData.forEach(({ label, value }, i) => {
    const ax = marginLeft + i * attColW;
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
    ctx.strokeRect(ax, y, attColW, 90);
    ctx.font = 'bold 24px serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#000';
    ctx.fillText(label, ax + attColW / 2, y + 26);
    if (value) {
      ctx.font = 'bold 34px serif';
      ctx.fillText(value, ax + attColW / 2, y + 68);
    } else {
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(ax + 20, y + 68);
      ctx.lineTo(ax + attColW - 20, y + 68);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });
  y += 110;

  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(marginLeft, y); ctx.lineTo(width - marginRight, y); ctx.stroke();
  y += 50;

  if (opts.nextTerm) y = drawNextTermSection(ctx, y, marginLeft, contentWidth, opts.nextTerm);

  // Comment and signature boxes
  y = drawSignatureSection(ctx, y, marginLeft, contentWidth, {
    signatories: opts.signatories,
    images: opts.signatureImages,
    classComment: opts.autoComment,
    headComment: opts.headComment,
  });

  // Footer
  y += 30;
  ctx.font = '22px serif';
  ctx.fillStyle = '#555555';
  ctx.textAlign = 'center';
  ctx.fillText(`Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`, width / 2, y);
  y += 35;
  ctx.fillText('This is an official academic result document from Laazeere Academy, Jalingo', width / 2, y);

  return new Promise(resolve => canvas.toBlob(b => resolve(b!), 'image/png'));
}
