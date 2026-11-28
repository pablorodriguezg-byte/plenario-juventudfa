import { jsPDF } from 'jspdf';
import { Motion, SynthesisChapter } from '../types/plenario';
import {
  PDF_PALETTE,
  sanitizePdfText,
  measureTextBlock,
  drawTextBlockLines,
  loadLogoAssets,
  drawInstitutionalInteriorHeader,
  drawInstitutionalDocumentTitleBlock,
  drawInstitutionalInteriorFooters
} from './pdfShared';

export interface ExportVoteBreakdownOptions {
  synthesisChapters?: SynthesisChapter[];
  accreditedDelegatesCount?: number;
}

const getMotionKindLabel = (kind?: Motion['motionKind']): string => {
  switch (kind) {
    case 'GENERAL_PRESINTESIS':
      return 'Votación General de Presíntesis';
    case 'DISENSO_PRIMERA_VUELTA':
      return 'Disenso · 1ª Vuelta Tripartita (A / B / C)';
    case 'DISENSO_SEGUNDA_VUELTA':
      return 'Disenso · 2ª Vuelta (Balotaje)';
    case 'MOCION_EXTENSIVA':
      return 'Moción Extensiva (Aditiva / Modificatoria)';
    case 'MOCION_SUPRESIVA':
      return 'Moción Supresiva (Eliminación Total)';
    case 'GENERAL_SINTESIS_FINAL':
      return 'Ratificación de Síntesis Final';
    case 'MOCION_ORDINARIA':
      return 'Moción General de Sala';
    default:
      return 'Votación Plenaria';
  }
};

const getQuorumLabel = (quorum?: Motion['quorumType']): string => {
  switch (quorum) {
    case 'TWO_THIRDS':
      return 'Quórum 2/3 Calificado (66.7%)';
    case 'ABSOLUTE_MAJORITY':
      return 'Mayoría Absoluta (>50%)';
    default:
      return 'Mayoría Simple (50% + 1)';
  }
};

const getVoteTextAndColor = (
  vote: string
): { label: string; color: [number, number, number] } => {
  const { EMERALD_DARK, ROSE_DARK, MUTED_GRAY, SKY_DARK, AMBER_DARK } = PDF_PALETTE;
  switch (vote) {
    case 'A_FAVOR':
      return { label: 'A FAVOR', color: EMERALD_DARK };
    case 'EN_CONTRA':
      return { label: 'EN CONTRA', color: ROSE_DARK };
    case 'ABSTENCION':
      return { label: 'ABSTENCIÓN', color: MUTED_GRAY };
    case 'OPCION_A':
      return { label: 'OPCIÓN A', color: SKY_DARK };
    case 'OPCION_B':
      return { label: 'OPCIÓN B', color: AMBER_DARK };
    case 'OPCION_C':
      return { label: 'OPCIÓN C', color: EMERALD_DARK };
    default:
      return { label: sanitizePdfText(vote) || '-', color: MUTED_GRAY };
  }
};

export const exportVoteBreakdownPDF = async (
  motion: Motion,
  options?: ExportVoteBreakdownOptions
): Promise<void> => {
  const logos = await loadLogoAssets();

  const {
    PLUM,
    PLUM_MID,
    LAVENDER_TEXT,
    GOLD,
    BODY_GRAY,
    MUTED_GRAY,
    BORDER_GRAY,
    LAVENDER_BG,
    CREAM_BG,
    AMBER_DARK,
    AMBER_BAR,
    EMERALD_DARK,
    EMERALD_BAR,
    EMERALD_BG,
    ROSE_DARK,
    ROSE_BAR,
    ROSE_BG,
    SKY_DARK,
    SKY_BAR,
    SKY_BG
  } = PDF_PALETTE;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageW = pdf.internal.pageSize.getWidth();   // 210 mm
  const pageH = pdf.internal.pageSize.getHeight();  // 297 mm
  const marginX = 21;
  const blockW = pageW - marginX * 2;               // 168 mm
  const topSafeY = 26;
  const footerSafeY = pageH - 22;

  const votesArray = Object.values(motion.votes || {}).sort((a, b) =>
    (a.delegateName || '').localeCompare(b.delegateName || '', 'es')
  );

  const totalCast = motion.resultSummary?.totalCast ?? votesArray.length;
  const totalEligible =
    motion.resultSummary?.totalEligible ??
    Math.max(options?.accreditedDelegatesCount ?? 0, votesArray.length);

  const isDissensusR1 = motion.motionKind === 'DISENSO_PRIMERA_VUELTA';
  const isDissensusR2 = motion.motionKind === 'DISENSO_SEGUNDA_VUELTA';
  const isTripartite = isDissensusR1 || isDissensusR2;

  const countFavor = motion.resultSummary?.aFavor ?? votesArray.filter((v) => v.vote === 'A_FAVOR').length;
  const countContra = motion.resultSummary?.enContra ?? votesArray.filter((v) => v.vote === 'EN_CONTRA').length;
  const countAbstencion =
    motion.resultSummary?.abstencion ?? votesArray.filter((v) => v.vote === 'ABSTENCION').length;
  const countA = motion.resultSummary?.opcionA ?? votesArray.filter((v) => v.vote === 'OPCION_A').length;
  const countB = motion.resultSummary?.opcionB ?? votesArray.filter((v) => v.vote === 'OPCION_B').length;
  const countC = motion.resultSummary?.opcionC ?? votesArray.filter((v) => v.vote === 'OPCION_C').length;

  const validBinary = countFavor + countContra;
  const pctFavor =
    motion.resultSummary?.percentageFavor ?? (validBinary > 0 ? (countFavor / validBinary) * 100 : 0);
  const pctContra = validBinary > 0 ? (countContra / validBinary) * 100 : 0;

  const directTripartite = countA + countB + countC;
  const pctA = motion.resultSummary?.percentageA ?? (directTripartite > 0 ? (countA / directTripartite) * 100 : 0);
  const pctB = motion.resultSummary?.percentageB ?? (directTripartite > 0 ? (countB / directTripartite) * 100 : 0);
  const pctC = motion.resultSummary?.percentageC ?? (directTripartite > 0 ? (countC / directTripartite) * 100 : 0);

  const winnerKey = motion.resultSummary?.winner;
  const winnerPct =
    winnerKey === 'A'
      ? pctA
      : winnerKey === 'B'
        ? pctB
        : winnerKey === 'C'
          ? pctC
          : Math.max(pctA, pctB, pctC);
  const optALabel = motion.dissensusOptions?.a?.label || 'Opción A';
  const optBLabel = motion.dissensusOptions?.b?.label || 'Opción B';
  const optCLabel = motion.dissensusOptions?.c?.label || 'Opción C (Consenso)';
  const winnerOptLabel =
    winnerKey === 'A' ? optALabel : winnerKey === 'B' ? optBLabel : winnerKey === 'C' ? optCLabel : '';

  const isApproved = motion.status === 'APPROVED' || Boolean(motion.resultSummary?.isApproved);
  const isRunoff = motion.status === 'PASSED_TO_RUNOFF';
  const isRejected = motion.status === 'REJECTED';
  const isVoting = motion.status === 'VOTING';

  let verdictTitle = 'VOTACIÓN CERRADA';
  let verdictDetail = 'Escrutinio registrado en actas de Secretaría Técnica.';
  let verdictBg: [number, number, number] = LAVENDER_BG;
  let verdictBorder: [number, number, number] = BORDER_GRAY;
  let verdictColor: [number, number, number] = PLUM;

  if (isApproved) {
    verdictBg = EMERALD_BG;
    verdictBorder = [167, 243, 208];
    verdictColor = EMERALD_DARK;
    verdictTitle =
      isTripartite && winnerKey
        ? `DISENSO RESUELTO · APROBADA OPCIÓN ${winnerKey}`
        : 'MOCIÓN APROBADA Y CERTIFICADA';
    verdictDetail = isTripartite
      ? `Resultó ganadora la Opción ${winnerKey || '-'}${winnerOptLabel ? ` (${winnerOptLabel})` : ''} con ${winnerPct.toFixed(1)}% de los votos válidos (sin abstenciones).`
      : `Alcanzó el quórum sobre presentes con ${pctFavor.toFixed(1)}% de votos válidos favorables (abstenciones no alteran quórum).`;
  } else if (isRunoff) {
    verdictBg = CREAM_BG;
    verdictBorder = [245, 198, 120];
    verdictColor = AMBER_DARK;
    const rOpts = motion.resultSummary?.runoffOptions || motion.runoffOptions;
    verdictTitle = rOpts
      ? `SIN MAYORÍA ABSOLUTA · A 2ª VUELTA (${rOpts[0]} VS ${rOpts[1]})`
      : 'SIN MAYORÍA ABSOLUTA · REQUIERE 2ª VUELTA';
    verdictDetail = `Ninguna opción superó el 50% de los votos válidos emitidos (mayor respaldo: ${winnerPct.toFixed(1)}%).`;
  } else if (isRejected) {
    verdictBg = ROSE_BG;
    verdictBorder = [254, 202, 202];
    verdictColor = ROSE_DARK;
    verdictTitle = 'MOCIÓN RECHAZADA EN SALA';
    verdictDetail = isTripartite
      ? `No alcanzó el quórum requerido de ${getQuorumLabel(motion.quorumType)} (mayor respaldo válido: ${winnerPct.toFixed(1)}%).`
      : `No alcanzó el quórum requerido de ${getQuorumLabel(motion.quorumType)} (${pctFavor.toFixed(1)}% válido favorable).`;
  } else if (isVoting) {
    verdictBg = CREAM_BG;
    verdictBorder = [245, 198, 120];
    verdictColor = AMBER_DARK;
    verdictTitle = 'VOTACIÓN EN CURSO EN SALA';
    verdictDetail = `Corte parcial al momento de emisión del reporte (${totalCast} sufragios recibidos).`;
  }

  // Resolve chapter/paragraph reference if present
  const allChapters = options?.synthesisChapters || [];
  const matchingChapter =
    (motion.targetParagraphId
      ? allChapters.find((ch) => (ch.paragraphs || []).some((p) => p.id === motion.targetParagraphId))
      : undefined) ||
    allChapters.find((ch) => (ch.paragraphs || []).some((p) => p.number === motion.targetParagraphNumber));
  const matchingParagraph =
    (motion.targetParagraphId
      ? matchingChapter?.paragraphs.find((p) => p.id === motion.targetParagraphId)
      : undefined) ||
    matchingChapter?.paragraphs.find((p) => p.number === motion.targetParagraphNumber);

  const kindLabel = getMotionKindLabel(motion.motionKind);
  const quorumLabel = getQuorumLabel(motion.quorumType);

  let y = topSafeY;

  const startNewInteriorPage = () => {
    pdf.addPage();
    drawInstitutionalInteriorHeader(pdf, logos, 'D E S G L O S E   D E   V O T A C I Ó N', marginX, pageW);
    y = topSafeY;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > footerSafeY && y > topSafeY + 0.5) {
      startNewInteriorPage();
    }
  };

  // --- 1. DIRECT INSTITUTIONAL INTERIOR HEADER (sin portada ni contraportada) ---
  drawInstitutionalInteriorHeader(pdf, logos, 'D E S G L O S E   D E   V O T A C I Ó N', marginX, pageW);
  y = drawInstitutionalDocumentTitleBlock(pdf, {
    eyebrow: 'E S C R U T I N I O   O F I C I A L   Y   R E S U L T A D O   E N   S A L A',
    title: 'Resultado y Desglose de Votación',
    subtitle: `${kindLabel}  ·  ${quorumLabel}`,
    codeBadge: motion.code || 'VOT',
    marginX,
    pageW,
    blockW,
    startY: topSafeY
  });

  // --- 2. VERDICT & QUORUM SUMMARY BANNER ---
  const rightColW = 36;
  const bannerPadX = 4.5;
  const bannerTextW = blockW - bannerPadX * 2 - rightColW - 4;
  const vTitleLines = measureTextBlock(pdf, verdictTitle, bannerTextW, 'bold', 9.2);
  const vDetailLines = measureTextBlock(pdf, verdictDetail, bannerTextW, 'normal', 8.3);
  const vTitleStep = 4.2;
  const vDetailStep = 3.9;
  const bannerH = Math.max(
    18,
    5.4 + vTitleLines.length * vTitleStep + 1.2 + vDetailLines.length * vDetailStep + 3.8
  );

  ensureSpace(bannerH + 4);
  pdf.setFillColor(verdictBg[0], verdictBg[1], verdictBg[2]);
  pdf.setDrawColor(verdictBorder[0], verdictBorder[1], verdictBorder[2]);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(marginX, y, blockW, bannerH, 2.0, 2.0, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.2);
  pdf.setTextColor(verdictColor[0], verdictColor[1], verdictColor[2]);
  drawTextBlockLines(pdf, vTitleLines, marginX + bannerPadX, y + 6.0, vTitleStep);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.3);
  pdf.setTextColor(BODY_GRAY[0], BODY_GRAY[1], BODY_GRAY[2]);
  drawTextBlockLines(
    pdf,
    vDetailLines,
    marginX + bannerPadX,
    y + 6.0 + vTitleLines.length * vTitleStep + 1.0,
    vDetailStep
  );

  // Right participation block inside banner
  const divX = pageW - marginX - rightColW - 2;
  pdf.setDrawColor(verdictBorder[0], verdictBorder[1], verdictBorder[2]);
  pdf.setLineWidth(0.25);
  pdf.line(divX, y + 3.2, divX, y + bannerH - 3.2);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(verdictColor[0], verdictColor[1], verdictColor[2]);
  pdf.text(String(totalCast), pageW - marginX - bannerPadX, y + bannerH / 2 - 0.5, { align: 'right' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.8);
  pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
  pdf.text(
    `PRESENTES (PADRÓN ${totalEligible})`,
    pageW - marginX - bannerPadX,
    y + bannerH / 2 + 4.3,
    { align: 'right' }
  );

  y += bannerH + 5.0;

  // --- 3. MOTION ANTECEDENTS CARD ---
  const cardPadX = 4.5;
  const innerW = blockW - cardPadX * 2;
  const labelColW = 38;
  const valueColW = innerW - labelColW - 2;

  const formatTime = (ts?: number) =>
    ts
      ? `${new Date(ts).toLocaleString('es-CL', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })} hrs`
      : '';

  const infoRows: Array<{ label: string; value: string }> = [
    { label: 'Materia / Título', value: motion.title || '-' }
  ];
  if (motion.description) {
    infoRows.push({ label: 'Descripción', value: motion.description });
  }
  if (motion.targetParagraphNumber || matchingChapter) {
    const disTag = matchingParagraph?.fromDissensusId ? ' (Disenso resuelto)' : '';
    infoRows.push({
      label: 'Referencia',
      value: matchingChapter
        ? `Capítulo ${matchingChapter.number}: ${matchingChapter.title} · Párrafo § ${motion.targetParagraphNumber || matchingParagraph?.number || '-'}${disTag}`
        : `Párrafo § ${motion.targetParagraphNumber}${disTag}`
    });
  }
  infoRows.push({ label: 'Presentada por', value: motion.proposedBy || 'Mesa / Secretaría Técnica' });
  infoRows.push({
    label: 'Quórum Exigido',
    value: `${quorumLabel} (sobre presentes; abstenciones no alteran quórum)`
  });
  const timeInfo = motion.closedAt
    ? `Cerrada el ${formatTime(motion.closedAt)}`
    : motion.startedAt
      ? `Iniciada el ${formatTime(motion.startedAt)}`
      : `Registrada el ${formatTime(motion.createdAt || Date.now())}`;
  infoRows.push({ label: 'Registro Horario', value: timeInfo });

  const measuredInfoRows = infoRows.map((row) => {
    const lines = measureTextBlock(pdf, row.value, valueColW, 'normal', 8.6);
    const step = 4.0;
    const rowH = Math.max(6.0, lines.length * step + 2.3);
    return { ...row, lines, step, rowH };
  });

  const infoHeaderH = 8.4;
  const infoBodyH = measuredInfoRows.reduce((sum, r) => sum + r.rowH, 0) + 2.8;
  const infoCardH = infoHeaderH + infoBodyH;

  ensureSpace(infoCardH + 5);
  const infoTop = y;

  pdf.setFillColor(LAVENDER_BG[0], LAVENDER_BG[1], LAVENDER_BG[2]);
  pdf.rect(marginX, infoTop, blockW, infoHeaderH, 'F');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(LAVENDER_TEXT[0], LAVENDER_TEXT[1], LAVENDER_TEXT[2]);
  pdf.text('ANTECEDENTES DE LA VOTACIÓN', marginX + cardPadX, infoTop + 5.5);

  pdf.setFillColor(255, 255, 255);
  pdf.rect(marginX, infoTop + infoHeaderH, blockW, infoBodyH, 'F');
  pdf.setDrawColor(BORDER_GRAY[0], BORDER_GRAY[1], BORDER_GRAY[2]);
  pdf.setLineWidth(0.2);
  pdf.line(marginX, infoTop + infoHeaderH, marginX + blockW, infoTop + infoHeaderH);

  let infoRowY = infoTop + infoHeaderH + 5.0;
  measuredInfoRows.forEach((r, idx) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.6);
    pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
    pdf.text(r.label.toUpperCase(), marginX + cardPadX, infoRowY);

    pdf.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
    pdf.setFontSize(8.6);
    pdf.setTextColor(idx === 0 ? PLUM[0] : BODY_GRAY[0], idx === 0 ? PLUM[1] : BODY_GRAY[1], idx === 0 ? PLUM[2] : BODY_GRAY[2]);
    drawTextBlockLines(pdf, r.lines, marginX + cardPadX + labelColW, infoRowY, r.step);

    if (idx < measuredInfoRows.length - 1) {
      pdf.setDrawColor(238, 240, 244);
      pdf.setLineWidth(0.18);
      pdf.line(marginX + cardPadX, infoRowY + r.rowH - 3.9, marginX + blockW - cardPadX, infoRowY + r.rowH - 3.9);
    }
    infoRowY += r.rowH;
  });

  pdf.setDrawColor(BORDER_GRAY[0], BORDER_GRAY[1], BORDER_GRAY[2]);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(marginX, infoTop, blockW, infoCardH, 2.0, 2.0, 'S');
  y = infoTop + infoCardH + 5.5;

  // --- 4. DISTRIBUCIÓN FINAL DE SUFRAGIOS ---
  interface TallyBox {
    title: string;
    count: number;
    subtext: string;
    bg: [number, number, number];
    border: [number, number, number];
    fg: [number, number, number];
    barColor?: [number, number, number];
    barRatio?: number;
  }

  const tallyBoxes: TallyBox[] = [];
  if (isTripartite) {
    const showA = !isDissensusR2 || !motion.runoffOptions || motion.runoffOptions.includes('A');
    const showB = !isDissensusR2 || !motion.runoffOptions || motion.runoffOptions.includes('B');
    const showC = !isDissensusR2 || !motion.runoffOptions || motion.runoffOptions.includes('C');

    if (showA) {
      tallyBoxes.push({
        title: `Opción A · ${optALabel}`,
        count: countA,
        subtext: `${pctA.toFixed(1)}% válido`,
        bg: SKY_BG,
        border: [186, 230, 253],
        fg: SKY_DARK,
        barColor: SKY_BAR,
        barRatio: directTripartite > 0 ? countA / directTripartite : 0
      });
    }
    if (showB) {
      tallyBoxes.push({
        title: `Opción B · ${optBLabel}`,
        count: countB,
        subtext: `${pctB.toFixed(1)}% válido`,
        bg: CREAM_BG,
        border: [253, 230, 138],
        fg: AMBER_DARK,
        barColor: AMBER_BAR,
        barRatio: directTripartite > 0 ? countB / directTripartite : 0
      });
    }
    if (showC) {
      tallyBoxes.push({
        title: `Opción C · ${optCLabel}`,
        count: countC,
        subtext: `${pctC.toFixed(1)}% válido`,
        bg: EMERALD_BG,
        border: [167, 243, 208],
        fg: EMERALD_DARK,
        barColor: EMERALD_BAR,
        barRatio: directTripartite > 0 ? countC / directTripartite : 0
      });
    }
    tallyBoxes.push({
      title: 'Abstenciones',
      count: countAbstencion,
      subtext: 'No altera quórum',
      bg: [248, 250, 252],
      border: BORDER_GRAY,
      fg: MUTED_GRAY
    });
  } else {
    tallyBoxes.push(
      {
        title: 'A Favor',
        count: countFavor,
        subtext: `${pctFavor.toFixed(1)}% válido`,
        bg: EMERALD_BG,
        border: [167, 243, 208],
        fg: EMERALD_DARK,
        barColor: EMERALD_BAR,
        barRatio: validBinary > 0 ? countFavor / validBinary : 0
      },
      {
        title: 'En Contra',
        count: countContra,
        subtext: `${pctContra.toFixed(1)}% válido`,
        bg: ROSE_BG,
        border: [254, 202, 202],
        fg: ROSE_DARK,
        barColor: ROSE_BAR,
        barRatio: validBinary > 0 ? countContra / validBinary : 0
      },
      {
        title: 'Abstenciones',
        count: countAbstencion,
        subtext: 'No altera quórum',
        bg: [248, 250, 252],
        border: BORDER_GRAY,
        fg: MUTED_GRAY
      }
    );
  }

  const distBlockH = 34;
  ensureSpace(distBlockH + 4);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.0);
  pdf.setTextColor(LAVENDER_TEXT[0], LAVENDER_TEXT[1], LAVENDER_TEXT[2]);
  pdf.text('DISTRIBUCIÓN FINAL DE SUFRAGIOS', marginX, y);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
  pdf.text(`Total escrutado: ${totalCast} votos`, pageW - marginX, y, { align: 'right' });
  y += 3.2;

  // Stacked proportional horizontal bar
  const barH = 3.8;
  pdf.setFillColor(241, 245, 249);
  pdf.roundedRect(marginX, y, blockW, barH, 1.2, 1.2, 'F');

  let curBarX = marginX;
  const barSegments = tallyBoxes.filter((b) => b.barColor && (b.barRatio || 0) > 0);
  if (barSegments.length > 0) {
    barSegments.forEach((seg, sIdx) => {
      const segW =
        sIdx === barSegments.length - 1
          ? Math.max(0, marginX + blockW - curBarX)
          : blockW * (seg.barRatio || 0);
      if (segW > 0.2 && seg.barColor) {
        pdf.setFillColor(seg.barColor[0], seg.barColor[1], seg.barColor[2]);
        pdf.rect(curBarX, y, segW, barH, 'F');
        curBarX += segW;
      }
    });
  } else if (countAbstencion > 0) {
    pdf.setFillColor(203, 213, 225);
    pdf.roundedRect(marginX, y, blockW, barH, 1.2, 1.2, 'F');
  }
  y += barH + 3.4;

  // Tally KPI metric boxes
  const boxGap = 2.6;
  const nBoxes = tallyBoxes.length;
  const boxW = (blockW - boxGap * (nBoxes - 1)) / nBoxes;
  const kpiH = 20.5;

  tallyBoxes.forEach((box, idx) => {
    const bx = marginX + idx * (boxW + boxGap);
    pdf.setFillColor(box.bg[0], box.bg[1], box.bg[2]);
    pdf.setDrawColor(box.border[0], box.border[1], box.border[2]);
    pdf.setLineWidth(0.28);
    pdf.roundedRect(bx, y, boxW, kpiH, 1.8, 1.8, 'FD');

    const titleLines = measureTextBlock(pdf, box.title, boxW - 4, 'bold', 7.3);
    const displayTitle = titleLines[0] || '';
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.3);
    pdf.setTextColor(box.fg[0], box.fg[1], box.fg[2]);
    pdf.text(displayTitle, bx + boxW / 2, y + 5.2, { align: 'center' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13.5);
    pdf.setTextColor(box.fg[0], box.fg[1], box.fg[2]);
    pdf.text(String(box.count), bx + boxW / 2, y + 12.6, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.0);
    pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
    pdf.text(box.subtext, bx + boxW / 2, y + 17.5, { align: 'center' });
  });

  y += kpiH + 7.0;

  // --- 5. REGISTRO DE FE PÚBLICA · ESCRUTINIO NOMINAL ---
  ensureSpace(24);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.0);
  pdf.setTextColor(LAVENDER_TEXT[0], LAVENDER_TEXT[1], LAVENDER_TEXT[2]);
  pdf.text('REGISTRO DE FE PÚBLICA · ESCRUTINIO NOMINAL', marginX, y);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
  pdf.text(`${votesArray.length} sufragios registrados`, pageW - marginX, y, { align: 'right' });
  y += 2.2;

  pdf.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
  pdf.rect(marginX, y, blockW, 0.7, 'F');
  y += 3.5;

  if (votesArray.length === 0) {
    const emptyLines = measureTextBlock(
      pdf,
      'No se registraron sufragios nominales en esta votación.',
      blockW - 8,
      'italic',
      8.8
    );
    const emptyBoxH = Math.max(12, emptyLines.length * 4.2 + 6);
    ensureSpace(emptyBoxH + 3);
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(BORDER_GRAY[0], BORDER_GRAY[1], BORDER_GRAY[2]);
    pdf.roundedRect(marginX, y, blockW, emptyBoxH, 1.8, 1.8, 'FD');
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8.8);
    pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
    drawTextBlockLines(pdf, emptyLines, marginX + 4, y + 6.5, 4.2);
  } else {
    // Column coordinates inside blockW (168mm)
    const colNameX = marginX + 3.0;
    const colNameW = 58;
    const colRegionX = colNameX + colNameW + 2;
    const colRegionW = 42;
    const colVoteX = colRegionX + colRegionW + 2;
    const colVoteW = 32;
    const colHashRightX = pageW - marginX - 3.0;

    const tableHeaderH = 7.4;

    const drawNominalTableHeader = () => {
      pdf.setFillColor(LAVENDER_BG[0], LAVENDER_BG[1], LAVENDER_BG[2]);
      pdf.setDrawColor(BORDER_GRAY[0], BORDER_GRAY[1], BORDER_GRAY[2]);
      pdf.setLineWidth(0.25);
      pdf.rect(marginX, y, blockW, tableHeaderH, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(PLUM[0], PLUM[1], PLUM[2]);
      const hBaseline = y + 5.0;
      pdf.text('DELEGADA / DELEGADO', colNameX, hBaseline);
      pdf.text('REGIÓN', colRegionX, hBaseline);
      pdf.text('SUFRAGIO', colVoteX, hBaseline);
      pdf.text('FIRMA DIGITAL', colHashRightX, hBaseline, { align: 'right' });

      y += tableHeaderH;
    };

    ensureSpace(tableHeaderH + 10);
    drawNominalTableHeader();

    votesArray.forEach((v, idx) => {
      const nameLines = measureTextBlock(pdf, v.delegateName || '-', colNameW, 'bold', 8.1);
      const regionLines = measureTextBlock(pdf, v.region || '-', colRegionW, 'normal', 7.8);
      const voteMeta = getVoteTextAndColor(v.vote);
      const voteLines = measureTextBlock(pdf, voteMeta.label, colVoteW, 'bold', 7.6);

      const maxLines = Math.max(nameLines.length, regionLines.length, voteLines.length, 1);
      const step = 3.7;
      const rowH = Math.max(6.8, maxLines * step + 3.0);

      if (y + rowH > footerSafeY) {
        startNewInteriorPage();
        drawNominalTableHeader();
      }

      if (idx % 2 === 1) {
        pdf.setFillColor(249, 250, 252);
        pdf.rect(marginX, y, blockW, rowH, 'F');
      } else {
        pdf.setFillColor(255, 255, 255);
        pdf.rect(marginX, y, blockW, rowH, 'F');
      }

      pdf.setDrawColor(BORDER_GRAY[0], BORDER_GRAY[1], BORDER_GRAY[2]);
      pdf.setLineWidth(0.18);
      pdf.line(marginX, y, marginX, y + rowH);
      pdf.line(marginX + blockW, y, marginX + blockW, y + rowH);
      pdf.line(marginX, y + rowH, marginX + blockW, y + rowH);

      const textStartY = y + 4.5;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.1);
      pdf.setTextColor(BODY_GRAY[0], BODY_GRAY[1], BODY_GRAY[2]);
      drawTextBlockLines(pdf, nameLines, colNameX, textStartY, step);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.8);
      pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
      drawTextBlockLines(pdf, regionLines, colRegionX, textStartY, step);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.6);
      pdf.setTextColor(voteMeta.color[0], voteMeta.color[1], voteMeta.color[2]);
      drawTextBlockLines(pdf, voteLines, colVoteX, textStartY, step);

      const hashDisplay = sanitizePdfText(
        v.digitalSignatureHash ? `${v.digitalSignatureHash.slice(0, 12)}...` : 'fe4a...sig'
      );
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.3);
      pdf.setTextColor(MUTED_GRAY[0], MUTED_GRAY[1], MUTED_GRAY[2]);
      pdf.text(hashDisplay, colHashRightX, textStartY, { align: 'right' });

      y += rowH;
    });
  }

  // --- 6. FOOTERS ACROSS ALL PAGES ---
  drawInstitutionalInteriorFooters(
    pdf,
    `Desglose de votación ${sanitizePdfText(motion.code || 'VOT')} · Secretaría Técnica Nacional FE-FA · Frente Amplio`,
    marginX,
    pageW,
    pageH
  );

  const safeCode = sanitizePdfText(motion.code || 'VOTACION').replace(/[^a-zA-Z0-9_-]/g, '_');
  pdf.save(`Desglose_${safeCode}_FE-FA.pdf`);
};
