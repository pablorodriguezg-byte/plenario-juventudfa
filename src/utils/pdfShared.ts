import { jsPDF } from 'jspdf';

export interface LogoAssets {
  whiteDataUrl: string | null;
  blueDataUrl: string | null;
  watermarkDataUrl: string | null;
}

const FA_LOGO_URL = '/assets/aistudio/239A2F73-D6B6-456E-A594-91458B73B455_b67ce703.png';

export const PDF_PALETTE = {
  PLUM: [43, 20, 77] as [number, number, number],          // #2B144D
  PLUM_MID: [75, 44, 122] as [number, number, number],     // #4B2C7A
  LAVENDER_TEXT: [91, 56, 134] as [number, number, number],// #5B3886
  GOLD: [245, 166, 35] as [number, number, number],        // #F5A623
  HEADER_BLUE: [37, 83, 158] as [number, number, number],  // #25539E
  BODY_GRAY: [55, 65, 81] as [number, number, number],     // #374151
  MUTED_GRAY: [107, 114, 128] as [number, number, number], // #6B7280
  LIGHT_GRAY: [156, 163, 175] as [number, number, number], // #9CA3AF
  BORDER_GRAY: [217, 221, 227] as [number, number, number],// #D9DDE3
  LAVENDER_BG: [243, 240, 250] as [number, number, number],// #F3F0FA
  CREAM_BG: [253, 246, 233] as [number, number, number],   // #FDF6E9
  AMBER_DARK: [180, 83, 9] as [number, number, number],    // #B45309
  EMERALD_DARK: [4, 120, 87] as [number, number, number],  // #047857
  EMERALD_BAR: [5, 150, 105] as [number, number, number],  // #059669
  EMERALD_BG: [236, 253, 245] as [number, number, number], // #ECFDF5
  ROSE_DARK: [185, 28, 28] as [number, number, number],    // #B91C1C
  ROSE_BAR: [225, 29, 72] as [number, number, number],     // #E11D48
  ROSE_BG: [254, 242, 242] as [number, number, number],    // #FEF2F2
  SKY_DARK: [3, 105, 161] as [number, number, number],     // #0369A1
  SKY_BAR: [2, 132, 199] as [number, number, number],      // #0284C7
  SKY_BG: [240, 249, 255] as [number, number, number],     // #F0F9FF
  AMBER_BAR: [217, 119, 6] as [number, number, number]     // #D97706
};

export const sanitizePdfText = (raw?: string | null): string => {
  if (!raw) return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/✓/g, '')
    .replace(/✕/g, 'x')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/•/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    // Remove emojis / surrogate-pair glyphs unsupported by standard Helvetica in jsPDF
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '')
    .trim();
};

/**
 * Wraps text strictly inside `maxWidth` (mm) AFTER applying the exact font family,
 * style, and size so jsPDF font metrics always match what gets drawn.
 * Guarantees no single line (even unbroken URLs or codes) ever overflows `maxWidth`.
 */
export const measureTextBlock = (
  pdf: jsPDF,
  text: string,
  maxWidth: number,
  fontStyle: 'normal' | 'bold' | 'italic' | 'bolditalic',
  fontSize: number
): string[] => {
  pdf.setFont('helvetica', fontStyle);
  pdf.setFontSize(fontSize);

  const safeW = Math.max(10, maxWidth - 0.5);
  const clean = sanitizePdfText(text);
  if (!clean) return [];

  const initialLines: string[] = pdf.splitTextToSize(clean, safeW);
  const boundedLines: string[] = [];

  for (const rawLine of initialLines) {
    if (pdf.getTextWidth(rawLine) <= safeW) {
      boundedLines.push(rawLine);
      continue;
    }

    let current = '';
    for (const ch of rawLine) {
      const candidate = current + ch;
      if (pdf.getTextWidth(candidate) > safeW && current.length > 0) {
        boundedLines.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current.length > 0) {
      boundedLines.push(current);
    }
  }

  return boundedLines;
};

export const drawTextBlockLines = (
  pdf: jsPDF,
  lines: string[],
  x: number,
  startY: number,
  lineStepMm: number
) => {
  lines.forEach((line, idx) => {
    pdf.text(line, x, startY + idx * lineStepMm);
  });
};

export const loadLogoAssets = async (): Promise<LogoAssets> => {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('No se pudo cargar el emblema'));
      image.src = FA_LOGO_URL;
    });

    const size = 256;

    const blueCanvas = document.createElement('canvas');
    blueCanvas.width = size;
    blueCanvas.height = size;
    const blueCtx = blueCanvas.getContext('2d');
    if (blueCtx) {
      blueCtx.drawImage(img, 0, 0, size, size);
      blueCtx.globalCompositeOperation = 'source-in';
      blueCtx.fillStyle = '#25539E';
      blueCtx.fillRect(0, 0, size, size);
    }

    const whiteCanvas = document.createElement('canvas');
    whiteCanvas.width = size;
    whiteCanvas.height = size;
    const whiteCtx = whiteCanvas.getContext('2d');
    if (whiteCtx) {
      whiteCtx.drawImage(img, 0, 0, size, size);
      whiteCtx.globalCompositeOperation = 'source-in';
      whiteCtx.fillStyle = '#FFFFFF';
      whiteCtx.fillRect(0, 0, size, size);
    }

    const wmCanvas = document.createElement('canvas');
    wmCanvas.width = 420;
    wmCanvas.height = 420;
    const wmCtx = wmCanvas.getContext('2d');
    if (wmCtx) {
      wmCtx.globalAlpha = 0.085;
      wmCtx.drawImage(whiteCanvas, 0, 0, 420, 420);
    }

    return {
      blueDataUrl: blueCanvas.toDataURL('image/png'),
      whiteDataUrl: whiteCanvas.toDataURL('image/png'),
      watermarkDataUrl: wmCanvas.toDataURL('image/png')
    };
  } catch {
    return { whiteDataUrl: null, blueDataUrl: null, watermarkDataUrl: null };
  }
};

export const drawVectorEmblemFallback = (
  pdf: jsPDF,
  cx: number,
  cy: number,
  r: number,
  rgb: [number, number, number]
) => {
  pdf.setDrawColor(rgb[0], rgb[1], rgb[2]);
  pdf.setLineWidth(Math.max(0.35, r * 0.09));
  pdf.circle(cx, cy, r, 'S');
  pdf.line(cx - r * 0.85, cy + r * 0.12, cx - r * 0.25, cy - r * 0.16);
  pdf.line(cx - r * 0.25, cy - r * 0.16, cx + r * 0.85, cy + r * 0.05);
  pdf.line(cx - r * 0.25, cy - r * 0.16, cx - r * 0.45, cy + r * 0.82);
  pdf.line(cx - r * 0.25, cy - r * 0.16, cx + r * 0.05, cy + r * 0.88);
  pdf.line(cx - r * 0.1, cy - r * 0.13, cx + r * 0.45, cy + r * 0.78);
};

export const drawInstitutionalInteriorHeader = (
  pdf: jsPDF,
  logos: LogoAssets,
  leftTitleSpaced: string,
  marginX: number,
  pageW: number
) => {
  const { HEADER_BLUE, LIGHT_GRAY, BORDER_GRAY } = PDF_PALETTE;
  if (logos.blueDataUrl) {
    pdf.addImage(logos.blueDataUrl, 'PNG', marginX, 8.2, 5.4, 5.4);
  } else {
    drawVectorEmblemFallback(pdf, marginX + 2.7, 10.9, 2.7, HEADER_BLUE);
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.2);
  pdf.setTextColor(HEADER_BLUE[0], HEADER_BLUE[1], HEADER_BLUE[2]);
  pdf.text(leftTitleSpaced, marginX + 7.8, 12.1);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.4);
  pdf.setTextColor(LIGHT_GRAY[0], LIGHT_GRAY[1], LIGHT_GRAY[2]);
  pdf.text('F R E N T E   E S T U D I A N T I L   ·   F R E N T E   A M P L I O', pageW - marginX, 12.1, {
    align: 'right'
  });

  pdf.setDrawColor(BORDER_GRAY[0], BORDER_GRAY[1], BORDER_GRAY[2]);
  pdf.setLineWidth(0.25);
  pdf.line(marginX, 16.5, pageW - marginX, 16.5);
};

export const drawInstitutionalDocumentTitleBlock = (
  pdf: jsPDF,
  options: {
    eyebrow: string;
    title: string;
    subtitle?: string;
    codeBadge?: string;
    marginX: number;
    pageW: number;
    blockW: number;
    startY: number;
  }
): number => {
  const { eyebrow, title, subtitle, codeBadge, marginX, pageW, blockW, startY } = options;
  const { PLUM, LAVENDER_TEXT, LAVENDER_BG, GOLD, MUTED_GRAY } = PDF_PALETTE;

  let y = startY;
  const cleanCode = sanitizePdfText(codeBadge);
  let badgeReserve = 0;

  if (cleanCode) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.2);
    const badgeW = Math.max(22, pdf.getTextWidth(cleanCode) + 7);
    badgeReserve = badgeW + 4;
    pdf.setFillColor(LAVENDER_BG[0], LAVENDER_BG[1], LAVENDER_BG[2]);
    pdf.setDrawColor(PLUM[0], PLUM[1], PLUM[2]);
    pdf.setLineWidth(0.28);
    pdf.roundedRect(pageW - marginX - badgeW, y - 4.2, badgeW, 6.6, 1.4, 1.4, 'FD');
    pdf.setTextColor(PLUM[0], PLUM[1], PLUM[2]);
    pdf.text(cleanCode, pageW - marginX - badgeW / 2, y + 0.3, { align: 'center' });
  }

  const eyebrowLines = measureTextBlock(pdf, eyebrow, blockW - badgeReserve, 'bold', 7.5);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(LAVENDER_TEXT[0], LAVENDER_TEXT[1], LAVENDER_TEXT[2]);
  drawTextBlockLines(pdf, eyebrowLines, marginX, y, 3.8);
  y += Math.max(1, eyebrowLines.length) * 3.8 + 2.4;

  const titleLines = measureTextBlock(pdf, title, blockW, 'bold', 17.5);
  const titleStep = 7.2;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(17.5);
  pdf.setTextColor(PLUM[0], PLUM[1], PLUM[2]);
  drawTextBlockLines(pdf, titleLines, marginX, y, titleStep);
  y += Math.max(1, titleLines.length) * titleStep - 1.2;

  if (subtitle) {
    const subLines = measureTextBlock(pdf, subtitle, blockW, 'normal', 9.2);
    const subStep = 4.2;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.2);
    pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
    drawTextBlockLines(pdf, subLines, marginX, y, subStep);
    y += Math.max(1, subLines.length) * subStep + 0.6;
  }

  pdf.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
  pdf.rect(marginX, y, blockW, 1.0, 'F');
  return y + 6.0;
};

export const drawInstitutionalInteriorFooters = (
  pdf: jsPDF,
  leftText: string,
  marginX: number,
  pageW: number,
  pageH: number
) => {
  const { BORDER_GRAY, LIGHT_GRAY, BODY_GRAY } = PDF_PALETTE;
  const totalPages = pdf.getNumberOfPages();
  for (let pNum = 1; pNum <= totalPages; pNum++) {
    pdf.setPage(pNum);
    pdf.setDrawColor(BORDER_GRAY[0], BORDER_GRAY[1], BORDER_GRAY[2]);
    pdf.setLineWidth(0.25);
    pdf.line(marginX, pageH - 17, pageW - marginX, pageH - 17);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.6);
    pdf.setTextColor(LIGHT_GRAY[0], LIGHT_GRAY[1], LIGHT_GRAY[2]);
    pdf.text(sanitizePdfText(leftText), marginX, pageH - 11.5);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.2);
    pdf.setTextColor(BODY_GRAY[0], BODY_GRAY[1], BODY_GRAY[2]);
    pdf.text(`${pNum} / ${totalPages}`, pageW - marginX, pageH - 11.5, { align: 'right' });
  }
};
