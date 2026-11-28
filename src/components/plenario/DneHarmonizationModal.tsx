import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileCheck2,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { usePlenario } from '../../context/PlenarioContext';
import { PresynthesisParagraph, SynthesisChapter } from '../../types/plenario';
import { getParagraphPhaseRank } from '../../utils/dissensusHelpers';
import {
  buildCompiledDneClipboardText,
  buildDefaultHarmonizedChapters
} from '../../utils/motionCompilationHelpers';

interface DneHarmonizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublished?: (version: number) => void;
}

export const DneHarmonizationModal: React.FC<DneHarmonizationModalProps> = ({
  isOpen,
  onClose,
  onPublished
}) => {
  const {
    synthesisChapters,
    motionsHistory,
    isPresynthesisApproved,
    publishHarmonizedVersion
  } = usePlenario();

  const [draftChapters, setDraftChapters] = useState<SynthesisChapter[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [versionNote, setVersionNote] = useState<string>('');
  const [copiedCompiled, setCopiedCompiled] = useState(false);

  const compilationStats = useMemo(() => {
    const allParas = (synthesisChapters || []).flatMap((ch) => ch.paragraphs || []);
    const baseCount = allParas.filter(
      (p) => getParagraphPhaseRank(p) === 0 && p.status !== 'SUPRIMIDO'
    ).length;
    const dissensusResolvedCount = allParas.filter(
      (p) => getParagraphPhaseRank(p) === 1 && p.status !== 'SUPRIMIDO'
    ).length;
    const compiledMotionsCount = allParas.filter(
      (p) => getParagraphPhaseRank(p) === 2 && p.status !== 'SUPRIMIDO'
    ).length;
    const allDissensus = (synthesisChapters || []).flatMap((ch) => ch.dissensusItems || []);
    const pendingDissensus = allDissensus.filter((d) => d.status !== 'RESUELTO').length;
    const pendingMotions = motionsHistory.filter(
      (m) =>
        (m.status === 'DRAFT' || m.status === 'VOTING') &&
        (m.motionKind === 'MOCION_EXTENSIVA' ||
          m.motionKind === 'MOCION_SUPRESIVA' ||
          m.motionKind === 'MOCION_ORDINARIA')
    ).length;
    const currentVersion = (synthesisChapters || []).reduce(
      (max, ch) => Math.max(max, ch.harmonizedVersion || 0),
      0
    );

    return {
      baseCount,
      dissensusResolvedCount,
      compiledMotionsCount,
      pendingDissensus,
      pendingMotions,
      currentVersion
    };
  }, [synthesisChapters, motionsHistory]);

  useEffect(() => {
    if (!isOpen) return;
    const initialDraft = buildDefaultHarmonizedChapters(
      synthesisChapters,
      isPresynthesisApproved
    );
    setDraftChapters(initialDraft);
    setSelectedChapterId(initialDraft[0]?.id || '');
    setVersionNote('');
    setCopiedCompiled(false);
  }, [isOpen, synthesisChapters, isPresynthesisApproved]);

  if (!isOpen) return null;

  const activeChapter =
    draftChapters.find((ch) => ch.id === selectedChapterId) || draftChapters[0];

  const handleCopyCompiled = async () => {
    try {
      const txt = buildCompiledDneClipboardText(
        synthesisChapters,
        isPresynthesisApproved
      );
      await navigator.clipboard.writeText(txt);
      setCopiedCompiled(true);
      setTimeout(() => setCopiedCompiled(false), 2500);
    } catch {
      setCopiedCompiled(false);
    }
  };

  const handleRegenerateDraft = () => {
    const regenerated = buildDefaultHarmonizedChapters(
      synthesisChapters,
      isPresynthesisApproved
    );
    setDraftChapters(regenerated);
    if (!regenerated.some((c) => c.id === selectedChapterId)) {
      setSelectedChapterId(regenerated[0]?.id || '');
    }
  };

  const handleUpdateParagraph = (
    chapterId: string,
    paragraphId: string,
    patch: Partial<PresynthesisParagraph>
  ) => {
    setDraftChapters((prev) =>
      prev.map((ch) =>
        ch.id === chapterId
          ? {
              ...ch,
              paragraphs: (ch.paragraphs || []).map((p) =>
                p.id === paragraphId ? { ...p, ...patch } : p
              )
            }
          : ch
      )
    );
  };

  const handleAddParagraph = (chapterId: string) => {
    setDraftChapters((prev) =>
      prev.map((ch) => {
        if (ch.id !== chapterId) return ch;
        const current = ch.paragraphs || [];
        const newPara: PresynthesisParagraph = {
          id: `par-arm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          chapterId: ch.id,
          number: `${ch.number}.${current.length + 1}`,
          title: '',
          originalText: '',
          status: 'ACTIVO',
          sourcePhase: 'ARMONIZADO'
        };
        return {
          ...ch,
          paragraphs: [...current, newPara]
        };
      })
    );
  };

  const handleRemoveParagraph = (chapterId: string, paragraphId: string) => {
    setDraftChapters((prev) =>
      prev.map((ch) =>
        ch.id === chapterId
          ? {
              ...ch,
              paragraphs: (ch.paragraphs || []).filter((p) => p.id !== paragraphId)
            }
          : ch
      )
    );
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftChapters.map((ch) => ({
      ...ch,
      paragraphs: (ch.paragraphs || []).filter((p) => p.originalText.trim().length > 0)
    }));
    const newVersion = publishHarmonizedVersion(cleaned, versionNote.trim() || undefined);
    if (newVersion && onPublished) {
      onPublished(newVersion);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <form
        onSubmit={handlePublish}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-5xl my-auto shadow-2xl text-slate-900 dark:text-slate-100 flex flex-col max-h-[92vh] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0 bg-gradient-to-r from-purple-50/80 via-white to-emerald-50/60 dark:from-purple-950/35 dark:via-slate-900 dark:to-emerald-950/25">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/70 text-[#4A154B] dark:text-purple-200 text-[10px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Armonización DNE · Nueva Versión</span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              Consolidar y Presentar Versión Armonizada (v{compilationStats.currentVersion + 1})
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Integra el compilado completo (Presíntesis base + Disensos resueltos + Mociones aprobadas) en una redacción limpia lista para presentar ante el Plenario.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer shrink-0"
            aria-label="Cerrar modal de armonización"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Readiness & Stats Bar */}
        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                1. Base: <strong>{compilationStats.baseCount}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                2. Disensos resueltos: <strong>{compilationStats.dissensusResolvedCount}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-[#4A154B] dark:text-purple-200">
                3. Mociones aprobadas en compilado: <strong>{compilationStats.compiledMotionsCount}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCompiled}
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCompiled ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Compilado copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#4A154B] dark:text-purple-300" />
                    <span>Copiar Compilado DNE</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleRegenerateDraft}
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-white dark:bg-slate-900 border border-purple-300 dark:border-purple-700 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-[#4A154B] dark:text-purple-200 flex items-center gap-1.5 cursor-pointer"
                title="Reconstruir el borrador automático desde el compilado actual"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Prearmar automáticamente</span>
              </button>
            </div>
          </div>

          {(compilationStats.pendingDissensus > 0 || compilationStats.pendingMotions > 0 || !isPresynthesisApproved) && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                Aviso previo: aún hay{' '}
                {!isPresynthesisApproved ? 'presíntesis pendiente de votación general · ' : ''}
                {compilationStats.pendingDissensus > 0
                  ? `${compilationStats.pendingDissensus} disenso(s) sin resolver · `
                  : ''}
                {compilationStats.pendingMotions > 0
                  ? `${compilationStats.pendingMotions} moción(es) sin cerrar votación`
                  : ''}
                . Puedes previsualizar o publicar igual cuando la DNE lo disponga.
              </span>
            </div>
          )}
        </div>

        {/* Body: Chapter Selector + Editable Harmonized Paragraphs */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {draftChapters.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-xs text-slate-500 dark:text-slate-400">
              No hay capítulos o acuerdos vigentes aún para armonizar.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {draftChapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChapterId(ch.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeChapter?.id === ch.id
                        ? 'bg-[#4A154B] dark:bg-purple-700 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>
                      Cap. {ch.number} ({(ch.paragraphs || []).length})
                    </span>
                  </button>
                ))}
              </div>

              {activeChapter && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase text-purple-800 dark:text-purple-300">
                        Capítulo {activeChapter.number}
                      </span>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white">
                        {activeChapter.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddParagraph(activeChapter.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar Párrafo Armonizado</span>
                    </button>
                  </div>

                  {(activeChapter.paragraphs || []).length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 dark:bg-slate-800/60 rounded-2xl text-xs text-slate-500 dark:text-slate-400">
                      Este capítulo quedó sin párrafos en el borrador armonizado (por ejemplo, si todos sus párrafos fueron suprimidos).
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(activeChapter.paragraphs || []).map((p) => (
                        <div
                          key={p.id}
                          className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
                              <input
                                type="text"
                                value={p.number}
                                onChange={(e) =>
                                  handleUpdateParagraph(activeChapter.id, p.id, {
                                    number: e.target.value
                                  })
                                }
                                className="w-20 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-xs font-black text-[#4A154B] dark:text-purple-300"
                                title="Numeración del párrafo"
                              />
                              <input
                                type="text"
                                value={p.title || ''}
                                onChange={(e) =>
                                  handleUpdateParagraph(activeChapter.id, p.id, {
                                    title: e.target.value
                                  })
                                }
                                placeholder="Título o epígrafe (opcional)"
                                className="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-slate-100"
                              />
                              {p.fromDissensusId && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-[10px] font-bold">
                                  Disenso Opción {p.fromDissensusWinner}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveParagraph(activeChapter.id, p.id)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                              title="Eliminar párrafo de esta versión armonizada"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <textarea
                            rows={3}
                            value={p.originalText}
                            onChange={(e) =>
                              handleUpdateParagraph(activeChapter.id, p.id, {
                                originalText: e.target.value
                              })
                            }
                            placeholder="Redacción armonizada del párrafo..."
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 leading-relaxed focus:outline-none focus:border-[#4A154B]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex-1">
            <input
              type="text"
              value={versionNote}
              onChange={(e) => setVersionNote(e.target.value)}
              placeholder="Nota de versión (opcional, ej: Armonización DNE tras votación de mociones)"
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={draftChapters.length === 0}
              className="px-5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-[#4A154B] to-emerald-700 hover:brightness-110 disabled:opacity-50 text-white shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4 text-emerald-200" />
              <span>Presentar Nueva Versión Armonizada (v{compilationStats.currentVersion + 1})</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
