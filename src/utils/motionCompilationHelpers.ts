import { Motion, PresynthesisParagraph, SynthesisChapter } from '../types/plenario';
import {
  getNextParagraphNumberInChapter,
  getParagraphPhaseRank,
  sortChapterParagraphsByPhase
} from './dissensusHelpers';

export const GENERAL_MOTIONS_CHAPTER_ID = 'cap-mociones-generales';

export const isCompilableApprovedMotion = (motion: Motion): boolean =>
  motion.status === 'APPROVED' &&
  (motion.motionKind === 'MOCION_EXTENSIVA' ||
    motion.motionKind === 'MOCION_SUPRESIVA' ||
    motion.motionKind === 'MOCION_ORDINARIA');

export const makeMotionParagraphId = (motionId: string): string => {
  const safeId = (motionId || 'moc').replace(/[^a-zA-Z0-9_-]/g, '-');
  return `par-moc-${safeId}`.slice(0, 128);
};

export const isGeneralMotionsChapter = (ch: SynthesisChapter): boolean =>
  Boolean(ch.isGeneralMotionsChapter) || ch.id === GENERAL_MOTIONS_CHAPTER_ID;

export const getHarmonizedMotionIdsSet = (chapters: SynthesisChapter[]): Set<string> => {
  const set = new Set<string>();
  (chapters || []).forEach((ch) => {
    (ch.harmonizedMotionIds || []).forEach((id) => {
      if (id) set.add(id);
    });
  });
  return set;
};

export const resolveTargetChapterIdForApprovedMotion = (
  motion: Motion,
  chapters: SynthesisChapter[]
): string | undefined => {
  if (motion.targetChapterId && chapters.some((ch) => ch.id === motion.targetChapterId)) {
    return motion.targetChapterId;
  }
  if (motion.targetParagraphId) {
    const byPar = chapters.find((ch) =>
      (ch.paragraphs || []).some((p) => p.id === motion.targetParagraphId)
    );
    if (byPar) return byPar.id;
  }
  const byLegacyMotion = chapters.find((ch) =>
    (ch.paragraphs || []).some(
      (p) => p.fromMotionId === motion.id || p.appliedMotionId === motion.id
    )
  );
  if (byLegacyMotion) return byLegacyMotion.id;

  if (motion.motionKind === 'MOCION_EXTENSIVA' || motion.motionKind === 'MOCION_SUPRESIVA') {
    const firstRegular = chapters.find((ch) => !isGeneralMotionsChapter(ch));
    return firstRegular?.id || chapters[0]?.id;
  }

  return undefined;
};

export const incorporateApprovedMotionInChapters = (
  chapters: SynthesisChapter[],
  motion: Motion,
  actorName?: string,
  nowMs: number = Date.now(),
  options?: { treatAsApproved?: boolean }
): { chapters: SynthesisChapter[]; changed: boolean } => {
  if (!options?.treatAsApproved && !isCompilableApprovedMotion(motion)) {
    return { chapters, changed: false };
  }
  if (
    motion.motionKind !== 'MOCION_EXTENSIVA' &&
    motion.motionKind !== 'MOCION_SUPRESIVA' &&
    motion.motionKind !== 'MOCION_ORDINARIA'
  ) {
    return { chapters, changed: false };
  }

  const harmonizedSet = getHarmonizedMotionIdsSet(chapters);
  if (harmonizedSet.has(motion.id)) {
    return { chapters, changed: false };
  }

  let nextChapters = [...(chapters || [])];
  let targetChapterId = resolveTargetChapterIdForApprovedMotion(motion, nextChapters);

  if (!targetChapterId && motion.motionKind === 'MOCION_ORDINARIA') {
    const existingGen = nextChapters.find((ch) => isGeneralMotionsChapter(ch));
    if (existingGen) {
      targetChapterId = existingGen.id;
    } else {
      const maxNum = nextChapters.reduce((max, ch) => Math.max(max, ch.number || 0), 0);
      const newGenChapter: SynthesisChapter = {
        id: GENERAL_MOTIONS_CHAPTER_ID,
        number: maxNum + 1,
        title: 'Mociones Generales y Acuerdos de Sala Aprobados',
        motionsEnabled: false,
        isGeneralMotionsChapter: true,
        paragraphs: [],
        dissensusItems: [],
        lastModifiedBy: actorName || 'Secretaría Técnica',
        lastModifiedAt: nowMs
      };
      nextChapters = [...nextChapters, newGenChapter];
      targetChapterId = newGenChapter.id;
    }
  }

  if (!targetChapterId) {
    return { chapters, changed: false };
  }

  const targetChapter = nextChapters.find((ch) => ch.id === targetChapterId);
  if (!targetChapter) {
    return { chapters, changed: false };
  }

  const existingParagraphs = targetChapter.paragraphs || [];
  const baseParagraph = motion.targetParagraphId
    ? existingParagraphs.find((p) => p.id === motion.targetParagraphId)
    : undefined;

  const deterministicId = makeMotionParagraphId(motion.id);
  const existingCompiledIdx = existingParagraphs.findIndex(
    (p) =>
      p.id === deterministicId ||
      p.fromMotionId === motion.id ||
      (p.appliedMotionId === motion.id && !motion.targetParagraphId && p.id.startsWith('par-ext-'))
  );

  let workingParagraphs = existingParagraphs.map((p) => {
    // Restaurar párrafo base o disenso si una versión previa lo mutó in-place al aprobar esta moción
    if (
      motion.targetParagraphId &&
      p.id === motion.targetParagraphId &&
      p.id !== deterministicId &&
      !p.fromMotionId &&
      p.appliedMotionId === motion.id
    ) {
      const restored: PresynthesisParagraph = {
        ...p,
        status: 'ACTIVO',
        sourcePhase: p.fromDissensusId ? 'DISENSO' : 'BASE'
      };
      delete restored.extensionText;
      delete restored.modifiedText;
      delete restored.appliedMotionCode;
      delete restored.appliedMotionId;
      return restored;
    }
    return p;
  });

  const approvedTimestamp = motion.closedAt || motion.createdAt || nowMs;
  const targetNumRef = motion.targetParagraphNumber || baseParagraph?.number;

  let compiledTitle: string | undefined;
  let compiledOriginalText = '';
  let compiledStatus: PresynthesisParagraph['status'] = 'ACTIVO';
  let compiledExtensionText: string | undefined;
  let compiledModifiedText: string | undefined;

  if (motion.motionKind === 'MOCION_EXTENSIVA') {
    if (motion.targetParagraphId) {
      compiledTitle =
        motion.title?.trim() ||
        `Moción Extensiva sobre § ${targetNumRef || ''}`.trim();
      compiledOriginalText =
        motion.originalParagraphText || baseParagraph?.originalText || '';
      compiledExtensionText = motion.proposedExtensionText;
      compiledModifiedText = motion.proposedEditedText || motion.proposedExtensionText;
      compiledStatus = 'EXTENDIDO';
    } else {
      compiledTitle =
        motion.newParagraphTitle?.trim() ||
        motion.title?.trim() ||
        undefined;
      compiledOriginalText =
        motion.proposedExtensionText || motion.proposedEditedText || motion.description || '';
      compiledStatus = 'ACTIVO';
    }
  } else if (motion.motionKind === 'MOCION_SUPRESIVA') {
    compiledTitle =
      motion.title?.trim() ||
      `Supresión aprobada de § ${targetNumRef || ''}`.trim();
    compiledOriginalText =
      motion.originalParagraphText ||
      baseParagraph?.originalText ||
      motion.description ||
      '';
    compiledStatus = 'ACTIVO';
  } else {
    compiledTitle = motion.title?.trim() || 'Moción Aprobada en Sala';
    compiledOriginalText = motion.description?.trim() || motion.title?.trim() || '';
    compiledStatus = 'ACTIVO';
  }

  let didMutate = false;

  if (existingCompiledIdx >= 0) {
    const prevItem = workingParagraphs[existingCompiledIdx];
    const nextItem: PresynthesisParagraph = {
      ...prevItem,
      chapterId: targetChapter.id,
      title: compiledTitle,
      originalText: compiledOriginalText,
      status: compiledStatus,
      ...(compiledExtensionText ? { extensionText: compiledExtensionText } : {}),
      ...(compiledModifiedText ? { modifiedText: compiledModifiedText } : {}),
      appliedMotionCode: motion.code,
      appliedMotionId: motion.id,
      fromMotionId: motion.id,
      fromMotionKind: motion.motionKind,
      ...(targetNumRef ? { targetParagraphNumberRef: targetNumRef } : {}),
      motionProposedBy: motion.proposedBy,
      motionApprovedAt: approvedTimestamp,
      sourcePhase: 'MOCION'
    };

    const isSame =
      prevItem.fromMotionId === nextItem.fromMotionId &&
      prevItem.fromMotionKind === nextItem.fromMotionKind &&
      prevItem.sourcePhase === nextItem.sourcePhase &&
      prevItem.status === nextItem.status &&
      prevItem.originalText === nextItem.originalText &&
      prevItem.modifiedText === nextItem.modifiedText &&
      prevItem.title === nextItem.title &&
      prevItem.targetParagraphNumberRef === nextItem.targetParagraphNumberRef;

    if (!isSame || workingParagraphs !== existingParagraphs) {
      didMutate = true;
      workingParagraphs = workingParagraphs.map((p, idx) =>
        idx === existingCompiledIdx ? nextItem : p
      );
    }
  } else {
    didMutate = true;
    const tempChapter: SynthesisChapter = {
      ...targetChapter,
      paragraphs: workingParagraphs
    };
    const nextNumber = getNextParagraphNumberInChapter(tempChapter);
    const compiledParagraph: PresynthesisParagraph = {
      id: deterministicId,
      chapterId: targetChapter.id,
      number: nextNumber,
      ...(compiledTitle ? { title: compiledTitle } : {}),
      originalText: compiledOriginalText,
      status: compiledStatus,
      ...(compiledExtensionText ? { extensionText: compiledExtensionText } : {}),
      ...(compiledModifiedText ? { modifiedText: compiledModifiedText } : {}),
      appliedMotionCode: motion.code,
      appliedMotionId: motion.id,
      fromMotionId: motion.id,
      fromMotionKind: motion.motionKind,
      ...(targetNumRef ? { targetParagraphNumberRef: targetNumRef } : {}),
      motionProposedBy: motion.proposedBy,
      motionApprovedAt: approvedTimestamp,
      sourcePhase: 'MOCION'
    };
    workingParagraphs = [...workingParagraphs, compiledParagraph];
  }

  const sortedParagraphs = sortChapterParagraphsByPhase(workingParagraphs);
  const orderChanged =
    sortedParagraphs.length !== existingParagraphs.length ||
    sortedParagraphs.some((p, i) => existingParagraphs[i]?.id !== p.id);

  if (!didMutate && !orderChanged) {
    return { chapters, changed: false };
  }

  const updatedChapters = nextChapters.map((ch) =>
    ch.id === targetChapter.id
      ? {
          ...ch,
          paragraphs: sortedParagraphs,
          lastModifiedBy: actorName || ch.lastModifiedBy,
          lastModifiedAt: nowMs
        }
      : ch
  );

  return { chapters: updatedChapters, changed: true };
};

export const syncMissingApprovedMotionParagraphs = (
  chapters: SynthesisChapter[],
  motionsHistory: Motion[],
  actorName?: string
): { chapters: SynthesisChapter[]; changed: boolean } => {
  const approvedMotions = [...(motionsHistory || [])]
    .filter(isCompilableApprovedMotion)
    .sort((a, b) => (a.closedAt || a.createdAt || 0) - (b.closedAt || b.createdAt || 0));

  let working = chapters || [];
  let changed = false;
  const nowMs = Date.now();

  for (const m of approvedMotions) {
    const res = incorporateApprovedMotionInChapters(working, m, actorName, nowMs);
    if (res.changed) {
      working = res.chapters;
      changed = true;
    }
  }

  // Además, asegurar orden estricto 3-capas si un capítulo quedó desordenado
  working = working.map((ch) => {
    const orig = ch.paragraphs || [];
    const sorted = sortChapterParagraphsByPhase(orig);
    const differs = sorted.some((p, idx) => orig[idx]?.id !== p.id);
    if (differs) {
      changed = true;
      return { ...ch, paragraphs: sorted };
    }
    return ch;
  });

  return { chapters: working, changed };
};

export const buildCompiledDneClipboardText = (
  chapters: SynthesisChapter[],
  isPresynthesisApproved: boolean
): string => {
  const ordered = [...(chapters || [])].sort((a, b) => a.number - b.number);
  const lines: string[] = [];
  lines.push('# COMPILADO DEL PLENARIO PARA ARMONIZACIÓN DNE');
  lines.push(
    `Presíntesis general: ${isPresynthesisApproved ? 'Aprobada' : 'Pendiente'}`
  );
  lines.push('');

  ordered.forEach((ch) => {
    const sorted = sortChapterParagraphsByPhase(ch.paragraphs || []);
    const layer0 = sorted.filter((p) => getParagraphPhaseRank(p) === 0 && p.status !== 'SUPRIMIDO');
    const layer1 = sorted.filter((p) => getParagraphPhaseRank(p) === 1 && p.status !== 'SUPRIMIDO');
    const layer2 = sorted.filter((p) => getParagraphPhaseRank(p) === 2 && p.status !== 'SUPRIMIDO');

    lines.push(`## Capítulo ${ch.number}: ${ch.title}`);
    if (ch.harmonizedVersion) {
      lines.push(`(Versión Armonizada DNE v${ch.harmonizedVersion})`);
    }
    lines.push('');

    if (layer0.length > 0) {
      lines.push('### 1. Presíntesis Base / Vigente');
      layer0.forEach((p) => {
        lines.push(`- § ${p.number}${p.title ? ` — ${p.title}` : ''}: ${p.originalText}`);
      });
      lines.push('');
    }

    if (layer1.length > 0) {
      lines.push('### 2. Disensos Resueltos');
      layer1.forEach((p) => {
        lines.push(
          `- § ${p.number}${p.title ? ` — ${p.title}` : ''} (Disenso · Opción ${p.fromDissensusWinner || '-'}): ${p.originalText}`
        );
      });
      lines.push('');
    }

    if (layer2.length > 0) {
      lines.push('### 3. Mociones Aprobadas Cargadas al Compilado');
      layer2.forEach((p) => {
        const kindLabel =
          p.fromMotionKind === 'MOCION_SUPRESIVA'
            ? `SUPRESIVA sobre § ${p.targetParagraphNumberRef || p.number}`
            : p.fromMotionKind === 'MOCION_ORDINARIA'
              ? 'MOCIÓN EN SALA'
              : p.targetParagraphNumberRef
                ? `EXTENSIVA sobre § ${p.targetParagraphNumberRef}`
                : 'EXTENSIVA NUEVO PÁRRAFO';
        const body =
          p.fromMotionKind === 'MOCION_EXTENSIVA' && p.targetParagraphNumberRef
            ? p.modifiedText || p.extensionText || p.originalText
            : p.originalText;
        lines.push(
          `- § ${p.number} [${p.appliedMotionCode || 'MOC'} · ${kindLabel}]${p.title ? ` ${p.title}:` : ''} ${body}`
        );
      });
      lines.push('');
    }
  });

  return lines.join('\n').trim();
};

export const buildDefaultHarmonizedChapters = (
  chapters: SynthesisChapter[],
  isPresynthesisApproved: boolean
): SynthesisChapter[] => {
  const ordered = [...(chapters || [])].sort((a, b) => a.number - b.number);
  const nowMs = Date.now();

  return ordered
    .map((ch) => {
      const sorted = sortChapterParagraphsByPhase(ch.paragraphs || []);
      const baseAndDissensus = sorted.filter(
        (p) =>
          getParagraphPhaseRank(p) < 2 &&
          p.status !== 'SUPRIMIDO' &&
          (isPresynthesisApproved || Boolean(p.fromDissensusId) || p.sourcePhase === 'ARMONIZADO')
      );
      const compiledMotions = sorted.filter((p) => getParagraphPhaseRank(p) === 2);

      // Clonar párrafos base/disenso limpios para armonización
      const workingBase: PresynthesisParagraph[] = baseAndDissensus.map((p) => ({
        ...p,
        status: 'ACTIVO',
        sourcePhase: p.fromDissensusId ? 'DISENSO' : 'ARMONIZADO'
      }));

      const suppressedTargets = new Set<string>();
      const extraNewParagraphs: PresynthesisParagraph[] = [];

      compiledMotions.forEach((mp) => {
        if (mp.fromMotionKind === 'MOCION_SUPRESIVA' && mp.targetParagraphNumberRef) {
          suppressedTargets.add(mp.targetParagraphNumberRef);
        } else if (mp.fromMotionKind === 'MOCION_EXTENSIVA' && mp.targetParagraphNumberRef) {
          const idx = workingBase.findIndex(
            (bp) => bp.number === mp.targetParagraphNumberRef
          );
          const edited = (mp.modifiedText || mp.extensionText || mp.originalText || '').trim();
          if (idx >= 0 && edited) {
            workingBase[idx] = {
              ...workingBase[idx],
              originalText: edited,
              status: 'ACTIVO',
              sourcePhase: workingBase[idx].fromDissensusId ? 'DISENSO' : 'ARMONIZADO'
            };
          } else if (edited) {
            extraNewParagraphs.push({
              id: `par-arm-${mp.fromMotionId || mp.id}`,
              chapterId: ch.id,
              number: mp.number,
              title: mp.title,
              originalText: edited,
              status: 'ACTIVO',
              sourcePhase: 'ARMONIZADO'
            });
          }
        } else {
          const text = (mp.modifiedText || mp.extensionText || mp.originalText || '').trim();
          if (text) {
            extraNewParagraphs.push({
              id: `par-arm-${mp.fromMotionId || mp.id}`,
              chapterId: ch.id,
              number: mp.number,
              title: mp.title,
              originalText: text,
              status: 'ACTIVO',
              sourcePhase: 'ARMONIZADO'
            });
          }
        }
      });

      const remainingBase = workingBase.filter(
        (p) => !suppressedTargets.has(p.number)
      );
      const merged = [...remainingBase, ...extraNewParagraphs].map((p, idx) => {
        const clean: PresynthesisParagraph = {
          id: p.id,
          chapterId: ch.id,
          number: `${ch.number}.${idx + 1}`,
          title: p.title,
          originalText: p.originalText,
          status: 'ACTIVO',
          sourcePhase: p.fromDissensusId ? 'DISENSO' : 'ARMONIZADO',
          ...(p.fromDissensusId ? { fromDissensusId: p.fromDissensusId } : {}),
          ...(p.fromDissensusWinner ? { fromDissensusWinner: p.fromDissensusWinner } : {}),
          ...(p.fromDissensusWinnerLabel ? { fromDissensusWinnerLabel: p.fromDissensusWinnerLabel } : {})
        };
        return clean;
      });

      const consumedMotionIds = new Set<string>(ch.harmonizedMotionIds || []);
      compiledMotions.forEach((mp) => {
        if (mp.fromMotionId) consumedMotionIds.add(mp.fromMotionId);
        else if (mp.appliedMotionId) consumedMotionIds.add(mp.appliedMotionId);
      });

      return {
        ...ch,
        paragraphs: merged,
        harmonizedMotionIds: Array.from(consumedMotionIds),
        lastModifiedAt: nowMs
      };
    })
    .filter((ch) => !(isGeneralMotionsChapter(ch) && (ch.paragraphs || []).length === 0));
};
