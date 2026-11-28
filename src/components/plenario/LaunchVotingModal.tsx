import React, { useState } from 'react';
import { usePlenario } from '../../context/PlenarioContext';
import { 
  Vote, 
  X, 
  Layers, 
  Plus, 
  Trash2, 
  Scale, 
  Check, 
  AlertCircle,
  HelpCircle,
  Sparkles,
  Lock,
  Download,
  FileCheck
} from 'lucide-react';
import { ChileanRegion, Motion } from '../../types/plenario';
import { InlineDiffViewer, validateExtensiveEdit } from '../../utils/textDiff';
import { exportMotionCertificatePDF } from '../../utils/exportMotionCertificatePDF';

interface LaunchVotingModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'ABC' | 'EXTENSIVA' | 'SUPRESIVA' | 'GENERAL';
  preselectedParagraph?: { chapterId: string; paragraphId: string };
  preselectedChapterId?: string;
  defaultExtensiveMode?: 'EDIT' | 'NEW_PARAGRAPH';
}

export const LaunchVotingModal: React.FC<LaunchVotingModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'ABC',
  preselectedParagraph,
  preselectedChapterId,
  defaultExtensiveMode = 'EDIT'
}) => {
  const { 
    synthesisChapters,
    isPresynthesisApproved,
    isChapterMotionsEnabled,
    launchABCVote,
    proposeExtensiveMotion,
    proposeNewParagraphMotion,
    proposeSuppressiveMotion,
    createNewMotion,
    currentUser,
    isSecretariaTecnica,
    isDelegate,
    hasActiveVoting,
    activeVotingMotion
  } = usePlenario();

  const initialTab = React.useMemo(() => {
    if (isSecretariaTecnica && (defaultTab === 'EXTENSIVA' || defaultTab === 'SUPRESIVA')) {
      return 'ABC';
    }
    if (isDelegate && (defaultTab === 'ABC' || defaultTab === 'GENERAL')) {
      return 'EXTENSIVA';
    }
    return defaultTab;
  }, [isSecretariaTecnica, isDelegate, defaultTab]);

  const [activeTab, setActiveTab] = useState<'ABC' | 'EXTENSIVA' | 'SUPRESIVA' | 'GENERAL'>(initialTab);

  // Tab 1: ABC State
  const [abcTitle, setAbcTitle] = useState('');
  const [abcDesc, setAbcDesc] = useState('');
  const [optALabel, setOptALabel] = useState('Visión Uno');
  const [optAText, setOptAText] = useState('');
  const [optARegion, setOptARegion] = useState('Bancada Regional');
  const [optBLabel, setOptBLabel] = useState('Visión Dos');
  const [optBText, setOptBText] = useState('');
  const [optBRegion, setOptBRegion] = useState('Bancada Metropolitana');
  const [optCLabel, setOptCLabel] = useState('Visión de Consenso');
  const [optCText, setOptCText] = useState('');
  const [optCRegion, setOptCRegion] = useState('Mesa de Síntesis / Secretaría Técnica');

  // Tab 2 & 3: Extensiva & Supresiva on Approved Paragraphs (Presíntesis aprobada o Disenso resuelto)
  const allApprovedParagraphs = React.useMemo(() => {
    const list: Array<{
      chapterId: string;
      chapterNumber: number;
      chapterTitle: string;
      motionsEnabled: boolean;
      paragraphId: string;
      number: string;
      title?: string;
      originalText: string;
      status: string;
      fromDissensusId?: string;
    }> = [];

    const sortedChapters = [...(synthesisChapters || [])].sort((a, b) => a.number - b.number);
    sortedChapters.forEach(ch => {
      const chEnabled = isChapterMotionsEnabled(ch.id);
      (ch.paragraphs || []).forEach(p => {
        const isCompiledMetaRecord =
          Boolean(p.fromMotionId) &&
          (p.fromMotionKind !== 'MOCION_EXTENSIVA' || Boolean(p.targetParagraphNumberRef));
        if (isCompiledMetaRecord) return;
        if (p.status !== 'SUPRIMIDO' && (isPresynthesisApproved || Boolean(p.fromDissensusId))) {
          list.push({
            chapterId: ch.id,
            chapterNumber: ch.number,
            chapterTitle: ch.title,
            motionsEnabled: chEnabled,
            paragraphId: p.id,
            number: p.number,
            title: p.title,
            originalText: p.originalText,
            status: p.status,
            fromDissensusId: p.fromDissensusId
          });
        }
      });
    });

    return list;
  }, [synthesisChapters, isPresynthesisApproved, isChapterMotionsEnabled]);

  const orderedChaptersWithStatus = React.useMemo(() => {
    return [...(synthesisChapters || [])]
      .sort((a, b) => a.number - b.number)
      .map((ch) => ({
        ...ch,
        motionsEnabled: isChapterMotionsEnabled(ch.id)
      }));
  }, [synthesisChapters, isChapterMotionsEnabled]);

  const firstEnabledChapter =
    orderedChaptersWithStatus.find((ch) => ch.motionsEnabled) || orderedChaptersWithStatus[0];

  const firstEnabledPar = allApprovedParagraphs.find(p => p.motionsEnabled) || allApprovedParagraphs[0];
  const initialPar = preselectedParagraph 
    ? allApprovedParagraphs.find(p => p.chapterId === preselectedParagraph.chapterId && p.paragraphId === preselectedParagraph.paragraphId)
    : firstEnabledPar;

  const [extMode, setExtMode] = useState<'EDIT' | 'NEW_PARAGRAPH'>(defaultExtensiveMode);
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    preselectedChapterId || firstEnabledChapter?.id || ''
  );
  const [newParaTitle, setNewParaTitle] = useState('');
  const [newParaText, setNewParaText] = useState('');

  const [selectedParagraphKey, setSelectedParagraphKey] = useState<string>(
    initialPar ? `${initialPar.chapterId}::${initialPar.paragraphId}` : (firstEnabledPar ? `${firstEnabledPar.chapterId}::${firstEnabledPar.paragraphId}` : '')
  );

  React.useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setExtMode(defaultExtensiveMode);
    setExtTitle('');
    setNewParaTitle('');
    setNewParaText('');
    setSupTitle('');
    if (preselectedChapterId) {
      setSelectedChapterId(preselectedChapterId);
    } else if (firstEnabledChapter) {
      setSelectedChapterId(firstEnabledChapter.id);
    } else {
      setSelectedChapterId('');
    }
    if (preselectedParagraph) {
      setSelectedParagraphKey(`${preselectedParagraph.chapterId}::${preselectedParagraph.paragraphId}`);
    } else if (firstEnabledPar) {
      setSelectedParagraphKey(`${firstEnabledPar.chapterId}::${firstEnabledPar.paragraphId}`);
    } else {
      setSelectedParagraphKey('');
    }
  }, [
    isOpen,
    initialTab,
    defaultExtensiveMode,
    preselectedChapterId,
    firstEnabledChapter?.id,
    preselectedParagraph?.chapterId,
    preselectedParagraph?.paragraphId,
    firstEnabledPar?.chapterId,
    firstEnabledPar?.paragraphId
  ]);

  const selectedParagraph = allApprovedParagraphs.find(p => `${p.chapterId}::${p.paragraphId}` === selectedParagraphKey) || firstEnabledPar;
  const isSelectedChapterEnabled = selectedParagraph ? selectedParagraph.motionsEnabled : false;

  const selectedNewParaChapter =
    orderedChaptersWithStatus.find((ch) => ch.id === selectedChapterId) || firstEnabledChapter;
  const isSelectedNewParaChapterEnabled = selectedNewParaChapter ? selectedNewParaChapter.motionsEnabled : false;

  const [extTitle, setExtTitle] = useState('');
  const [extText, setExtText] = useState(selectedParagraph ? selectedParagraph.originalText : '');
  const [supTitle, setSupTitle] = useState('');

  // Sincronizar texto base cuando se cambia de párrafo
  React.useEffect(() => {
    if (selectedParagraph) {
      setExtText(selectedParagraph.originalText);
    } else {
      setExtText('');
    }
  }, [selectedParagraphKey, selectedParagraph?.originalText]);

  // Tab 4: General State
  const [genTitle, setGenTitle] = useState('');
  const [genDesc, setGenDesc] = useState('');
  const [genQuorum, setGenQuorum] = useState<'SIMPLE_MAJORITY' | 'TWO_THIRDS'>('SIMPLE_MAJORITY');
  const [genTargetChapterId, setGenTargetChapterId] = useState<string>('');

  const [submittedCertMotion, setSubmittedCertMotion] = useState<Motion | null>(null);
  const [isExportingCert, setIsExportingCert] = useState(false);

  React.useEffect(() => {
    if (!isOpen) {
      setSubmittedCertMotion(null);
      setIsExportingCert(false);
    }
  }, [isOpen]);

  const handleCloseModal = () => {
    setSubmittedCertMotion(null);
    onClose();
  };

  const handleDownloadCert = async (motion: Motion) => {
    setIsExportingCert(true);
    try {
      await exportMotionCertificatePDF(motion, {
        synthesisChapters,
        delegateOrganization: currentUser?.organization
      });
    } finally {
      setIsExportingCert(false);
    }
  };

  if (!isOpen) return null;

  // Handlers
  const handleLaunchABC = (e: React.FormEvent) => {
    e.preventDefault();
    if (!abcTitle.trim() || !optAText.trim() || !optBText.trim() || !optCText.trim()) return;

    launchABCVote(
      abcTitle.trim(),
      abcDesc.trim(),
      { label: optALabel.trim() || 'Visión Uno', text: optAText.trim(), region: optARegion.trim() || 'Regional' },
      { label: optBLabel.trim() || 'Visión Dos', text: optBText.trim(), region: optBRegion.trim() || 'Regional' },
      { label: optCLabel.trim() || 'Visión de Consenso', text: optCText.trim(), region: optCRegion.trim() || 'Mesa / Consenso' }
    );
    handleCloseModal();
  };

  const handleLaunchExtensive = (e: React.FormEvent) => {
    e.preventDefault();
    if (extMode === 'NEW_PARAGRAPH') {
      if (!selectedNewParaChapter || !isPresynthesisApproved || !isSelectedNewParaChapterEnabled || !newParaText.trim()) {
        return;
      }
      const created = proposeNewParagraphMotion(
        selectedNewParaChapter.id,
        newParaText.trim(),
        newParaTitle.trim() || undefined,
        extTitle.trim() || undefined
      );
      if (created) {
        setSubmittedCertMotion(created);
      } else {
        handleCloseModal();
      }
      return;
    }

    if (!selectedParagraph || (!isPresynthesisApproved && !selectedParagraph.fromDissensusId) || !isSelectedChapterEnabled || !extText.trim()) return;

    const created = proposeExtensiveMotion(
      selectedParagraph.chapterId,
      selectedParagraph.paragraphId,
      extText.trim(),
      extTitle.trim() || `Moción Extensiva: Párrafo § ${selectedParagraph.number}`
    );
    if (created) {
      setSubmittedCertMotion(created);
    } else {
      handleCloseModal();
    }
  };

  const handleLaunchSuppressive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParagraph || (!isPresynthesisApproved && !selectedParagraph.fromDissensusId) || !isSelectedChapterEnabled) return;

    const created = proposeSuppressiveMotion(
      selectedParagraph.chapterId,
      selectedParagraph.paragraphId,
      supTitle.trim() || `Moción Supresiva: Eliminar Párrafo § ${selectedParagraph.number}`
    );
    if (created) {
      setSubmittedCertMotion(created);
    } else {
      handleCloseModal();
    }
  };

  const handleLaunchGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    if (!genTitle.trim()) return;

    createNewMotion(
      genTitle.trim(),
      genDesc.trim() || genTitle.trim(),
      genQuorum,
      true,
      300,
      genTargetChapterId || undefined
    );
    setGenTargetChapterId('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl my-auto p-4 sm:p-6 shadow-2xl text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#4A154B] to-[#D32F2F] text-white flex items-center justify-center shadow-xs">
              <Vote className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100">
                {isDelegate ? 'Presentar Moción Reglamentaria' : 'Lanzar Votación Oficial (Secretaría Técnica)'}
              </h3>
              <p className="text-[11px] text-purple-950 dark:text-purple-300 font-medium">
                {isDelegate ? 'Delegada/o Regional · Iniciativa Parlamentaria Vinculante' : 'Mesa Directiva & Fe Pública · Plenario Nacional'}
              </p>
            </div>
          </div>
          <button 
            onClick={handleCloseModal} 
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedCertMotion ? (
          <div className="py-5 space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <FileCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 font-mono text-[10px] font-black text-emerald-900 dark:text-emerald-200">
                    {submittedCertMotion.code}
                  </span>
                  <span className="text-[11px] font-black uppercase tracking-wide text-emerald-900 dark:text-emerald-200">
                    {submittedCertMotion.motionKind === 'MOCION_SUPRESIVA' ? 'Moción Supresiva Registrada' : 'Moción Extensiva Registrada'}
                  </span>
                </div>
                <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                  {submittedCertMotion.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {submittedCertMotion.targetParagraphNumber ? (
                    <>
                      Tu moción sobre el párrafo <strong>§ {submittedCertMotion.targetParagraphNumber}</strong> quedó ingresada oficialmente en la Mesa Directiva. Descarga tu certificado institucional en PDF para conservar un respaldo compartible.
                    </>
                  ) : (
                    <>
                      Tu moción para agregar un <strong>nuevo párrafo al Capítulo {submittedCertMotion.targetChapterNumber ?? ''}</strong> quedó ingresada oficialmente en la Mesa Directiva. Descarga tu certificado institucional en PDF para conservar un respaldo compartible.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Listo y Cerrar
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCert(submittedCertMotion)}
                disabled={isExportingCert}
                className="px-5 py-2 bg-gradient-to-r from-[#4A154B] to-[#6A1B6B] hover:brightness-110 text-white text-xs font-black rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Download className="w-4 h-4 text-amber-300" />
                <span>{isExportingCert ? 'Generando PDF...' : 'Descargar Certificado (PDF)'}</span>
              </button>
            </div>
          </div>
        ) : (
        <>

        {/* Tab switcher: filtered by role permissions */}
        <div className="pt-3 pb-2 shrink-0">
          <div className={`grid gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold ${
            isDelegate || isSecretariaTecnica ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
          }`}>
            
            {/* Opciones ABC (Secretaría Técnica) */}
            {isSecretariaTecnica && (
              <button
                type="button"
                onClick={() => setActiveTab('ABC')}
                className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer ${
                  activeTab === 'ABC' 
                    ? 'bg-[#4A154B] dark:bg-purple-700 text-white shadow-xs' 
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Opciones A / B / C</span>
                </div>
                <div className="text-[9.5px] opacity-80 font-normal">Mayoría (&gt;50%) / Balotaje</div>
              </button>
            )}

            {/* Moción Extensiva (Delegados) */}
            {isDelegate && (
              <button
                type="button"
                onClick={() => setActiveTab('EXTENSIVA')}
                className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer ${
                  activeTab === 'EXTENSIVA' 
                    ? 'bg-[#4A154B] dark:bg-purple-700 text-white shadow-xs' 
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <Plus className="w-3 h-3 text-purple-300" />
                  <span>Moción Extensiva</span>
                </div>
                <div className="text-[9.5px] opacity-80 font-normal">Editar o Nuevo Párrafo (50%+1)</div>
              </button>
            )}

            {/* Moción Supresiva (Delegados) */}
            {isDelegate && (
              <button
                type="button"
                onClick={() => setActiveTab('SUPRESIVA')}
                className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer ${
                  activeTab === 'SUPRESIVA' 
                    ? 'bg-rose-700 text-white shadow-xs' 
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <Trash2 className="w-3 h-3 text-rose-300" />
                  <span>Moción Supresiva</span>
                </div>
                <div className="text-[9.5px] opacity-80 font-normal">Párrafo Aprobado (2/3)</div>
              </button>
            )}

            {/* Votación General (Secretaría Técnica) */}
            {isSecretariaTecnica && (
              <button
                type="button"
                onClick={() => setActiveTab('GENERAL')}
                className={`py-2 px-2 rounded-lg transition-all text-center cursor-pointer ${
                  activeTab === 'GENERAL' 
                    ? 'bg-slate-800 dark:bg-slate-700 text-white shadow-xs' 
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/60'
                }`}
              >
                <div className="flex items-center justify-center gap-1">
                  <Scale className="w-3 h-3 text-amber-300" />
                  <span>Votación General</span>
                </div>
                <div className="text-[9.5px] opacity-80 font-normal">A Favor / Contra / Abs</div>
              </button>
            )}
          </div>
        </div>

        {/* Warning banner when a voting is already open (only relevant for direct launchers ABC/GENERAL) */}
        {hasActiveVoting && (activeTab === 'ABC' || activeTab === 'GENERAL') && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl flex items-start gap-2.5 text-xs text-rose-900 dark:text-rose-200 mb-2 shrink-0 animate-in fade-in duration-150">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-black block uppercase text-[11px] tracking-wide text-rose-800 dark:text-rose-200">
                Votación en Curso en el Plenario ({activeVotingMotion?.code || 'Activa'})
              </span>
              <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed mt-0.5">
                Por reglamento de la asamblea, <strong>solo se puede tener una votación abierta a la vez</strong>. La Secretaría Técnica debe cerrar la votación actual antes de abrir un nuevo proceso de sufragio.
              </p>
            </div>
          </div>
        )}

        {/* Form Body with Smooth Scrolling */}
        <div className="flex-1 overflow-y-auto pr-1 py-2">
          
          {/* TAB 1: VOTACIÓN POR OPCIONES A / B / C */}
          {activeTab === 'ABC' && (
            <form onSubmit={handleLaunchABC} className="space-y-3.5">
              
              <div className="p-3 bg-purple-50/80 dark:bg-purple-950/45 border border-purple-200 dark:border-purple-800 rounded-xl text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-purple-950 dark:text-purple-200 text-[11px]">
                  <Scale className="w-3.5 h-3.5 text-[#4A154B] dark:text-purple-400" />
                  <span>Metodología de Disensos Tripartitos (A, B y C)</span>
                </div>
                <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug">
                  Se presentan 3 visiones simultáneas. Requiere <strong>Mayoría Absoluta (&gt;50%)</strong> en primera vuelta. Si ninguna opción alcanza más del 50%, las dos primeras mayorías pasan automáticamente a balotaje de segunda vuelta dirimente (50%+1).
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Título del Asunto o Disenso a Dirimir *
                </label>
                <input
                  type="text"
                  required
                  value={abcTitle}
                  onChange={(e) => setAbcTitle(e.target.value)}
                  placeholder="Ej: Régimen de Aranceles Diferenciados en Planteles Estatales"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Contexto Político o Justificación (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={abcDesc}
                  onChange={(e) => setAbcDesc(e.target.value)}
                  placeholder="Explique el disenso entre las bancadas regionales..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500"
                />
              </div>

              {/* The 3 Options Config */}
              <div className="space-y-3 pt-1">
                
                {/* Opción A */}
                <div className="p-3 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50/40 dark:bg-sky-950/35 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#0284C7] dark:text-sky-400 uppercase flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
                      <span>Opción A: Visión Uno</span>
                    </span>
                    <input
                      type="text"
                      value={optARegion}
                      onChange={(e) => setOptARegion(e.target.value)}
                      placeholder="Región/Bancada de origen"
                      className="text-[10px] bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-800 rounded-lg px-2 py-0.5 text-slate-700 dark:text-slate-200 font-mono w-44"
                    />
                  </div>
                  <input
                    type="text"
                    value={optALabel}
                    onChange={(e) => setOptALabel(e.target.value)}
                    placeholder="Etiqueta breve de la propuesta (Ej: Visión Centralizada)"
                    className="w-full bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-800 rounded-lg p-1.5 text-xs text-slate-900 dark:text-slate-100 font-bold"
                  />
                  <textarea
                    rows={2}
                    required
                    value={optAText}
                    onChange={(e) => setOptAText(e.target.value)}
                    placeholder="Redacción concreta de la propuesta A..."
                    className="w-full bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-800 rounded-lg p-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                </div>

                {/* Opción B */}
                <div className="p-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/35 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#D97706] dark:text-amber-400 uppercase flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                      <span>Opción B: Visión Dos</span>
                    </span>
                    <input
                      type="text"
                      value={optBRegion}
                      onChange={(e) => setOptBRegion(e.target.value)}
                      placeholder="Región/Bancada de origen"
                      className="text-[10px] bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 rounded-lg px-2 py-0.5 text-slate-700 dark:text-slate-200 font-mono w-44"
                    />
                  </div>
                  <input
                    type="text"
                    value={optBLabel}
                    onChange={(e) => setOptBLabel(e.target.value)}
                    placeholder="Etiqueta breve de la propuesta (Ej: Visión Descentralizada)"
                    className="w-full bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 rounded-lg p-1.5 text-xs text-slate-900 dark:text-slate-100 font-bold"
                  />
                  <textarea
                    rows={2}
                    required
                    value={optBText}
                    onChange={(e) => setOptBText(e.target.value)}
                    placeholder="Redacción concreta de la propuesta B..."
                    className="w-full bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 rounded-lg p-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Opción C */}
                <div className="p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/35 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#059669] dark:text-emerald-400 uppercase flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#059669]" />
                      <span>Opción C: Visión de Consenso</span>
                    </span>
                    <input
                      type="text"
                      value={optCRegion}
                      onChange={(e) => setOptCRegion(e.target.value)}
                      placeholder="Región/Mesa de origen"
                      className="text-[10px] bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 rounded-lg px-2 py-0.5 text-slate-700 dark:text-slate-200 font-mono w-44"
                    />
                  </div>
                  <input
                    type="text"
                    value={optCLabel}
                    onChange={(e) => setOptCLabel(e.target.value)}
                    placeholder="Etiqueta breve de la propuesta (Ej: Visión Mixta Progresiva)"
                    className="w-full bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 rounded-lg p-1.5 text-xs text-slate-900 dark:text-slate-100 font-bold"
                  />
                  <textarea
                    rows={2}
                    required
                    value={optCText}
                    onChange={(e) => setOptCText(e.target.value)}
                    placeholder="Redacción de la propuesta de consenso C..."
                    className="w-full bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 rounded-lg p-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={hasActiveVoting}
                  title={hasActiveVoting ? 'Ya existe una votación activa en sala' : undefined}
                  className={`px-5 py-2 text-white text-xs font-black rounded-xl shadow flex items-center gap-1.5 ${
                    hasActiveVoting 
                      ? 'bg-slate-400 dark:bg-slate-700 cursor-not-allowed opacity-60' 
                      : 'bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 cursor-pointer'
                  }`}
                >
                  <Vote className="w-3.5 h-3.5" />
                  <span>Lanzar Votación Opciones A/B/C (&gt;50%)</span>
                </button>
              </div>

            </form>
          )}

          {/* TAB 2: MOCIÓN EXTENSIVA (50% + 1) — EDITAR PÁRRAFO O AGREGAR NUEVO PÁRRAFO A CAPÍTULO */}
          {activeTab === 'EXTENSIVA' && (() => {
            const isNewParaMode = extMode === 'NEW_PARAGRAPH';
            const validation = !isNewParaMode && selectedParagraph 
              ? validateExtensiveEdit(selectedParagraph.originalText, extText)
              : { isValid: false, error: 'Seleccione un párrafo aprobado', addedCount: 0, removedCount: 0, unchangedCount: 0 };

            const canSubmitNewPara =
              Boolean(selectedNewParaChapter) &&
              isPresynthesisApproved &&
              isSelectedNewParaChapterEnabled &&
              newParaText.trim().length > 0;

            const canSubmitEdit =
              validation.isValid &&
              Boolean(selectedParagraph) &&
              (isPresynthesisApproved || Boolean(selectedParagraph?.fromDissensusId)) &&
              isSelectedChapterEnabled;

            return (
              <form onSubmit={handleLaunchExtensive} className="space-y-3.5">

                {/* Selector de modalidad de Moción Extensiva */}
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/80 rounded-xl text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setExtMode('EDIT')}
                    className={`py-1.5 px-2.5 rounded-lg transition-all cursor-pointer ${
                      !isNewParaMode
                        ? 'bg-[#4A154B] dark:bg-purple-700 text-white shadow-2xs'
                        : 'text-purple-950 dark:text-purple-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    Ampliar / Editar Párrafo
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtMode('NEW_PARAGRAPH')}
                    className={`py-1.5 px-2.5 rounded-lg transition-all cursor-pointer ${
                      isNewParaMode
                        ? 'bg-[#4A154B] dark:bg-purple-700 text-white shadow-2xs'
                        : 'text-purple-950 dark:text-purple-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    + Agregar Nuevo Párrafo a Capítulo
                  </button>
                </div>

                {isNewParaMode ? (
                  <>
                    <div className="p-3 bg-purple-50 dark:bg-purple-950/45 border border-purple-200 dark:border-purple-800 rounded-xl text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-purple-950 dark:text-purple-200 text-[11px]">
                        <Plus className="w-3.5 h-3.5 text-[#4A154B] dark:text-purple-400 stroke-[3]" />
                        <span>Moción Extensiva de Nuevo Párrafo en Capítulo (50% + 1)</span>
                      </div>
                      <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug">
                        Las mociones extensivas también permiten <strong>incorporar un párrafo nuevo</strong> a un capítulo de la Presíntesis ya aprobada. Si el Plenario la aprueba por mayoría simple (<strong>50% + 1</strong>), se añadirá automáticamente al capítulo con numeración correlativa.
                      </p>
                    </div>

                    {!isPresynthesisApproved ? (
                      <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                        <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <span className="font-black uppercase text-[11px] block">
                          Mociones deshabilitadas — Pendiente votación general de Presíntesis
                        </span>
                      </div>
                    ) : selectedNewParaChapter && !isSelectedNewParaChapterEnabled && (
                      <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                        <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <span className="font-black uppercase text-[11px] block">
                          Mociones deshabilitadas — Capítulo {selectedNewParaChapter.number}
                        </span>
                      </div>
                    )}

                    {/* Selector de Capítulo */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Seleccione el Capítulo donde Agregar el Nuevo Párrafo *
                      </label>
                      <select
                        value={selectedNewParaChapter?.id || ''}
                        onChange={(e) => setSelectedChapterId(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500"
                      >
                        {orderedChaptersWithStatus.length === 0 ? (
                          <option value="">No hay capítulos disponibles todavía</option>
                        ) : (
                          orderedChaptersWithStatus.map((ch) => (
                            <option
                              key={ch.id}
                              value={ch.id}
                              disabled={!ch.motionsEnabled}
                            >
                              {!ch.motionsEnabled ? '[OFF · Cerrado] ' : ''}Capítulo {ch.number}: {ch.title} ({(ch.paragraphs || []).length} párrafos)
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Epígrafe o Título del Nuevo Párrafo (Opcional)
                        </label>
                        <input
                          type="text"
                          value={newParaTitle}
                          onChange={(e) => setNewParaTitle(e.target.value)}
                          placeholder="Ej: Salud Mental y Bienestar Estudiantil"
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Título de la Moción Extensiva (Opcional)
                        </label>
                        <input
                          type="text"
                          value={extTitle}
                          onChange={(e) => setExtTitle(e.target.value)}
                          placeholder={`Ej: Nuevo Párrafo en Cap. ${selectedNewParaChapter?.number || ''}`}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          Redacción Íntegra del Nuevo Párrafo Propuesto *
                        </label>
                        {selectedNewParaChapter && (
                          <span className="text-[10px] text-purple-900 dark:text-purple-300 font-mono">
                            Destino: Cap. {selectedNewParaChapter.number}
                          </span>
                        )}
                      </div>
                      <textarea
                        rows={5}
                        required
                        value={newParaText}
                        onChange={(e) => setNewParaText(e.target.value)}
                        placeholder="Redacte el nuevo párrafo que solicita incorporar al capítulo seleccionado..."
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500 leading-relaxed"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={!canSubmitNewPara}
                        className={`px-5 py-2 text-xs font-black rounded-xl shadow flex items-center gap-1.5 transition-all ${
                          !canSubmitNewPara
                            ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed'
                            : 'bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 text-white cursor-pointer'
                        }`}
                        title={!isPresynthesisApproved ? 'La Presíntesis debe aprobarse primero en general' : !isSelectedNewParaChapterEnabled ? 'El ingreso de mociones está cerrado (OFF) para este capítulo' : !newParaText.trim() ? 'Ingrese el texto del nuevo párrafo' : 'Presentar moción de nuevo párrafo a la Mesa Directiva'}
                      >
                        {isSelectedNewParaChapterEnabled && isPresynthesisApproved ? <Plus className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>{!isPresynthesisApproved ? 'Presíntesis Pendiente' : isSelectedNewParaChapterEnabled ? 'Presentar Nuevo Párrafo a la Mesa' : 'Capítulo Cerrado (OFF)'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="p-3 bg-purple-50 dark:bg-purple-950/45 border border-purple-200 dark:border-purple-800 rounded-xl text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-purple-950 dark:text-purple-200 text-[11px]">
                        <Check className="w-3.5 h-3.5 text-[#4A154B] dark:text-purple-400 stroke-[3]" />
                        <span>Moción Extensiva de Reemplazo sobre Párrafo Aprobado</span>
                      </div>
                      <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug">
                        Edite el texto base del párrafo: las palabras que agregue en cualquier parte se mostrarán en <strong>morado</strong> y las palabras que sustituya/suprima se mostrarán en <strong>rojo tachado</strong>. No se puede borrar todo el texto original. Quórum: <strong>50% + 1</strong>.
                      </p>
                    </div>

                    {!isPresynthesisApproved && allApprovedParagraphs.length === 0 ? (
                      <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                        <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <span className="font-black uppercase text-[11px] block">
                          Mociones deshabilitadas — Pendiente votación general de Presíntesis
                        </span>
                      </div>
                    ) : selectedParagraph && !isSelectedChapterEnabled && (
                      <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                        <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <span className="font-black uppercase text-[11px] block">
                          Mociones deshabilitadas — Capítulo {selectedParagraph.chapterNumber}
                        </span>
                      </div>
                    )}

                    {/* Selector de Párrafo Aprobado */}
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Seleccione el Párrafo Aprobado a Modificar *
                      </label>
                      <select
                        value={selectedParagraphKey}
                        onChange={(e) => setSelectedParagraphKey(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500"
                      >
                        {allApprovedParagraphs.length === 0 ? (
                          <option value="">No hay párrafos aprobados disponibles todavía</option>
                        ) : (
                          allApprovedParagraphs.map(p => (
                            <option
                              key={`${p.chapterId}::${p.paragraphId}`}
                              value={`${p.chapterId}::${p.paragraphId}`}
                              disabled={!p.motionsEnabled}
                            >
                              {!p.motionsEnabled ? '[OFF · Cerrado] ' : ''}Cap. {p.chapterNumber} · § {p.number}{p.fromDissensusId ? ' (Disenso resuelto)' : ''}: {p.originalText.slice(0, 75)}...
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Título de la Moción Extensiva
                      </label>
                      <input
                        type="text"
                        value={extTitle}
                        onChange={(e) => setExtTitle(e.target.value)}
                        placeholder={`Ej: Moción Extensiva: Edición Párrafo ${selectedParagraph?.number || ''}`}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          Edición del Párrafo (Conservando texto base) *
                        </label>
                        <span className="text-[10px] text-purple-900 dark:text-purple-300 font-mono">
                          Cap. {selectedParagraph?.chapterNumber} · § {selectedParagraph?.number}
                        </span>
                      </div>
                      <textarea
                        rows={4}
                        required
                        value={extText}
                        onChange={(e) => setExtText(e.target.value)}
                        placeholder="Edite las palabras del párrafo base aprobado..."
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500 leading-relaxed"
                      />
                      {!validation.isValid && validation.error && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 font-bold mt-1">
                          ⚠️ {validation.error}
                        </p>
                      )}
                    </div>

                    {/* Vista Previa en Vivo del Reemplazo (Diff morado / rojo) */}
                    {selectedParagraph && (
                      <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold text-purple-900 dark:text-purple-300 uppercase">
                          <span>Vista Previa del Reemplazo Inline:</span>
                          <span className="text-slate-500 dark:text-slate-400 font-normal">
                            +{validation.addedCount} agregadas · -{validation.removedCount} reemplazadas
                          </span>
                        </div>
                        <InlineDiffViewer
                          original={selectedParagraph.originalText}
                          modified={extText}
                          showLegend={true}
                          className="text-xs"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={!canSubmitEdit}
                        className={`px-5 py-2 text-xs font-black rounded-xl shadow flex items-center gap-1.5 transition-all ${
                          !canSubmitEdit
                            ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed'
                            : 'bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 text-white cursor-pointer'
                        }`}
                        title={!isSelectedChapterEnabled ? 'El ingreso de mociones está cerrado (OFF) para este capítulo' : !validation.isValid ? (validation.error || 'Complete las modificaciones') : 'Presentar moción a la Mesa Directiva para su revisión reglamentaria'}
                      >
                        {isSelectedChapterEnabled ? <Plus className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>{isSelectedChapterEnabled ? 'Presentar Moción a la Mesa' : 'Capítulo Cerrado (OFF)'}</span>
                      </button>
                    </div>
                  </>
                )}

              </form>
            );
          })()}

          {/* TAB 3: MOCIÓN SUPRESIVA (2/3) SOBRE PÁRRAFO APROBADO */}
          {activeTab === 'SUPRESIVA' && (
            <form onSubmit={handleLaunchSuppressive} className="space-y-3.5">
              
              <div className="p-3 bg-rose-50 dark:bg-rose-950/45 border border-rose-200 dark:border-rose-800 rounded-xl text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-rose-950 dark:text-rose-200 text-[11px]">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                  <span>Regla Metodológica: Supresión sobre Párrafos Aprobados (Quórum 2/3)</span>
                </div>
                <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug">
                  Las mociones supresivas para eliminar texto aplican <strong>exclusivamente a párrafos que ya fueron aprobados</strong>. Para ser efectiva requiere <strong>dos tercios (2/3) calificados</strong> de los votos válidos.
                </p>
              </div>

              {!isPresynthesisApproved && allApprovedParagraphs.length === 0 ? (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                  <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span className="font-black uppercase text-[11px] block">
                    Mociones deshabilitadas — Pendiente votación general de Presíntesis
                  </span>
                </div>
              ) : selectedParagraph && !isSelectedChapterEnabled && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-xl flex items-start gap-2 text-xs text-rose-900 dark:text-rose-200">
                  <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span className="font-black uppercase text-[11px] block">
                    Mociones deshabilitadas — Capítulo {selectedParagraph.chapterNumber}
                  </span>
                </div>
              )}

              {/* Selector de Párrafo Aprobado */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Seleccione el Párrafo Aprobado a Suprimir *
                </label>
                <select
                  value={selectedParagraphKey}
                  onChange={(e) => setSelectedParagraphKey(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 font-medium focus:outline-none focus:border-rose-600"
                >
                  {allApprovedParagraphs.length === 0 ? (
                    <option value="">No hay párrafos aprobados disponibles todavía</option>
                  ) : (
                    allApprovedParagraphs.map(p => (
                      <option
                        key={`${p.chapterId}::${p.paragraphId}`}
                        value={`${p.chapterId}::${p.paragraphId}`}
                        disabled={!p.motionsEnabled}
                      >
                        {!p.motionsEnabled ? '[OFF · Cerrado] ' : ''}Cap. {p.chapterNumber} · § {p.number}{p.fromDissensusId ? ' (Disenso resuelto)' : ''}: {p.originalText.slice(0, 75)}...
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Preview del Párrafo Aprobado a Suprimir */}
              {selectedParagraph && (
                <div className="p-3 bg-rose-50/60 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800 rounded-xl text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono text-rose-900 dark:text-rose-300 font-bold">
                    <span>Capítulo {selectedParagraph.chapterNumber}: {selectedParagraph.chapterTitle}</span>
                    <div className="flex items-center gap-1.5">
                      {selectedParagraph.fromDissensusId && (
                        <span className="bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700 px-1.5 py-0.2 rounded font-sans">
                          (Disenso resuelto)
                        </span>
                      )}
                      <span className="bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 px-1.5 py-0.2 rounded">Párrafo a Suprimir § {selectedParagraph.number}</span>
                    </div>
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 line-through leading-relaxed">
                    "{selectedParagraph.originalText}"
                  </p>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Título de la Moción Supresiva
                </label>
                <input
                  type="text"
                  value={supTitle}
                  onChange={(e) => setSupTitle(e.target.value)}
                  placeholder={`Ej: Moción Supresiva: Eliminación Párrafo ${selectedParagraph?.number || ''}`}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-rose-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!selectedParagraph || !isSelectedChapterEnabled}
                  className={`px-5 py-2 text-xs font-black rounded-xl shadow flex items-center gap-1.5 transition-all ${
                    !selectedParagraph || !isSelectedChapterEnabled
                      ? 'bg-slate-300 dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed'
                      : 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
                  }`}
                  title={isSelectedChapterEnabled ? 'Presentar moción supresiva a la Mesa Directiva para su revisión reglamentaria' : 'El ingreso de mociones está cerrado (OFF) para este capítulo'}
                >
                  {isSelectedChapterEnabled ? <Trash2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{isSelectedChapterEnabled ? 'Presentar Moción a la Mesa' : 'Capítulo Cerrado (OFF)'}</span>
                </button>
              </div>

            </form>
          )}

          {/* TAB 4: VOTACIÓN GENERAL U ORDINARIA */}
          {activeTab === 'GENERAL' && (
            <form onSubmit={handleLaunchGeneral} className="space-y-3.5">
              
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Título de la Votación *
                </label>
                <input
                  type="text"
                  required
                  value={genTitle}
                  onChange={(e) => setGenTitle(e.target.value)}
                  placeholder="Ej: Aprobación de Resolución sobre Financiamiento Universitario"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Inciso Resolutivo a Votar
                </label>
                <textarea
                  rows={3}
                  value={genDesc}
                  onChange={(e) => setGenDesc(e.target.value)}
                  placeholder="Detalle el contenido vinculante que se somete a sufragio..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#4A154B] dark:focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Régimen de Quórum
                  </label>
                  <select
                    value={genQuorum}
                    onChange={(e) => setGenQuorum(e.target.value as any)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 font-bold"
                  >
                    <option value="SIMPLE_MAJORITY">Mayoría Simple (50% + 1)</option>
                    <option value="TWO_THIRDS">Dos Tercios Calificado (2/3)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Capítulo Destino al Aprobarse (Opcional)
                  </label>
                  <select
                    value={genTargetChapterId}
                    onChange={(e) => setGenTargetChapterId(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 font-medium"
                  >
                    <option value="">Sección de Mociones Generales de Sala</option>
                    {orderedChaptersWithStatus.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        Capítulo {ch.number}: {ch.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={hasActiveVoting}
                  title={hasActiveVoting ? 'Ya existe una votación activa en sala' : undefined}
                  className={`px-5 py-2 text-white text-xs font-black rounded-xl shadow ${
                    hasActiveVoting 
                      ? 'bg-slate-400 dark:bg-slate-700 cursor-not-allowed opacity-60' 
                      : 'bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 cursor-pointer'
                  }`}
                >
                  Lanzar a Sala
                </button>
              </div>

            </form>
          )}

        </div>
        </>
        )}

      </div>
    </div>
  );
};
