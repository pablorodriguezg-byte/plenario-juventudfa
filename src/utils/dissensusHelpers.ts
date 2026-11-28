import { DissensusItem, PresynthesisParagraph, SynthesisChapter } from '../types/plenario';

export const makeDissensusParagraphId = (dissensusId: string): string => {
  const safeDisId = (dissensusId || 'dis').replace(/[^a-zA-Z0-9_-]/g, '-');
  return `par-dis-${safeDisId}`.slice(0, 128);
};

/**
 * 3-Layer Compilation Ranking:
 * 0 -> Base Presíntesis (o Versión Armonizada DNE)
 * 1 -> Disensos Resueltos
 * 2 -> Mociones Aprobadas Cargadas al Compilado (posterior a Presíntesis y Disensos)
 */
export const getParagraphPhaseRank = (p: PresynthesisParagraph): 0 | 1 | 2 => {
  if (p.sourcePhase === 'MOCION') return 2;
  if (p.sourcePhase === 'DISENSO') return 1;
  if (p.sourcePhase === 'BASE' || p.sourcePhase === 'ARMONIZADO') return 0;

  if (p.fromMotionId) return 2;
  if (p.status === 'ACTIVO' && Boolean(p.appliedMotionId) && !p.fromDissensusId) return 2;
  if (p.fromDissensusId) return 1;
  return 0;
};

export const compareParagraphNumbers = (
  a: Pick<PresynthesisParagraph, 'number'>,
  b: Pick<PresynthesisParagraph, 'number'>
): number => {
  const partsA = (a.number || '').split(/[^0-9]+/).filter(Boolean).map(Number);
  const partsB = (b.number || '').split(/[^0-9]+/).filter(Boolean).map(Number);
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    const na = partsA[i] ?? 0;
    const nb = partsB[i] ?? 0;
    if (na !== nb) return na - nb;
  }
  return (a.number || '').localeCompare(b.number || '', 'es', { numeric: true });
};

export const sortChapterParagraphsByPhase = (
  paragraphs: PresynthesisParagraph[]
): PresynthesisParagraph[] => {
  return [...(paragraphs || [])].sort((a, b) => {
    const rankA = getParagraphPhaseRank(a);
    const rankB = getParagraphPhaseRank(b);
    if (rankA !== rankB) return rankA - rankB;

    if (rankA === 2 && (a.motionApprovedAt || b.motionApprovedAt)) {
      const tA = a.motionApprovedAt || 0;
      const tB = b.motionApprovedAt || 0;
      if (tA !== tB) return tA - tB;
    }

    return compareParagraphNumbers(a, b);
  });
};

export const getNextParagraphNumberInChapter = (
  chapter: SynthesisChapter,
  options?: { excludeCompiledMotions?: boolean }
): string => {
  const allParagraphs = chapter.paragraphs || [];
  const paragraphs = options?.excludeCompiledMotions
    ? allParagraphs.filter((p) => getParagraphPhaseRank(p) < 2)
    : allParagraphs;
  let maxSub = 0;

  for (const p of paragraphs) {
    const parts = (p.number || '')
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map(Number);

    if (parts.length >= 2 && parts[0] === chapter.number) {
      if (!Number.isNaN(parts[1]) && parts[1] > maxSub) {
        maxSub = parts[1];
      }
    } else if (parts.length >= 1) {
      const last = parts[parts.length - 1];
      if (!Number.isNaN(last) && last > maxSub) {
        maxSub = last;
      }
    }
  }

  if (maxSub === 0 && paragraphs.length > 0) {
    maxSub = paragraphs.length;
  }

  return `${chapter.number}.${maxSub + 1}`.slice(0, 32);
};

export const resolveWinnerOption = (
  dis: DissensusItem,
  winner: 'A' | 'B' | 'C'
) => {
  return winner === 'A' ? dis.optionA : winner === 'B' ? dis.optionB : dis.optionC;
};

export const incorporateResolvedDissensusInChapter = (
  chapter: SynthesisChapter,
  dissensusId: string,
  winner: 'A' | 'B' | 'C',
  actorName?: string,
  nowMs: number = Date.now()
): SynthesisChapter => {
  const targetDis = (chapter.dissensusItems || []).find((d) => d.id === dissensusId);
  if (!targetDis) return chapter;

  const updatedDissensusItems = (chapter.dissensusItems || []).map((dis) =>
    dis.id === dissensusId ? { ...dis, status: 'RESUELTO' as const, winner } : dis
  );

  const winObj = resolveWinnerOption(targetDis, winner);
  const approvedText = (winObj?.text || '').trim();
  const parId = makeDissensusParagraphId(dissensusId);
  const existingParagraphs = chapter.paragraphs || [];
  const existingIdx = existingParagraphs.findIndex(
    (p) => p.fromDissensusId === dissensusId || p.id === parId
  );

  let nextParagraphs: PresynthesisParagraph[];
  if (existingIdx >= 0) {
    nextParagraphs = existingParagraphs.map((p, idx) => {
      if (idx !== existingIdx) return p;
      return {
        ...p,
        title: targetDis.title.trim() || p.title,
        originalText: p.status === 'ACTIVO' && approvedText ? approvedText : p.originalText,
        fromDissensusId: dissensusId,
        fromDissensusWinner: winner,
        sourcePhase: p.sourcePhase || 'DISENSO',
        ...(winObj?.label ? { fromDissensusWinnerLabel: winObj.label } : {})
      };
    });
  } else {
    const nextNumber = getNextParagraphNumberInChapter(chapter, { excludeCompiledMotions: true });
    const newParagraph: PresynthesisParagraph = {
      id: parId,
      chapterId: chapter.id,
      number: nextNumber,
      title: targetDis.title.trim() || `Disenso resuelto § ${nextNumber}`,
      originalText: approvedText || '(Sin redacción registrada)',
      status: 'ACTIVO',
      fromDissensusId: dissensusId,
      fromDissensusWinner: winner,
      sourcePhase: 'DISENSO',
      ...(winObj?.label ? { fromDissensusWinnerLabel: winObj.label } : {})
    };
    nextParagraphs = sortChapterParagraphsByPhase([...existingParagraphs, newParagraph]);
  }

  return {
    ...chapter,
    dissensusItems: updatedDissensusItems,
    paragraphs: sortChapterParagraphsByPhase(nextParagraphs),
    lastModifiedBy: actorName || chapter.lastModifiedBy,
    lastModifiedAt: nowMs
  };
};

export const syncMissingResolvedDissensusParagraphs = (
  chapters: SynthesisChapter[],
  actorName?: string
): { chapters: SynthesisChapter[]; changed: boolean } => {
  let changed = false;
  const nowMs = Date.now();

  const nextChapters = (chapters || []).map((ch) => {
    const resolved = (ch.dissensusItems || []).filter(
      (d) => d.status === 'RESUELTO' && (d.winner === 'A' || d.winner === 'B' || d.winner === 'C')
    );
    if (resolved.length === 0) return ch;

    let updatedChapter = ch;
    for (const dis of resolved) {
      const parId = makeDissensusParagraphId(dis.id);
      const alreadyHasParagraph = (updatedChapter.paragraphs || []).some(
        (p) => p.fromDissensusId === dis.id || p.id === parId
      );
      if (!alreadyHasParagraph && dis.winner) {
        updatedChapter = incorporateResolvedDissensusInChapter(
          updatedChapter,
          dis.id,
          dis.winner,
          actorName,
          nowMs
        );
        changed = true;
      }
    }
    return updatedChapter;
  });

  return { chapters: nextChapters, changed };
};
