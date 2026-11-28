import React, { useState } from 'react';
import { usePlenario } from '../../context/PlenarioContext';
import { 
  Vote, 
  CheckCircle2, 
  XCircle, 
  MinusCircle, 
  Lock, 
  RotateCcw, 
  Plus, 
  TrendingUp, 
  ShieldCheck,
  ChevronRight,
  X,
  AlertCircle,
  FileText,
  RotateCw,
  Scale,
  Clock,
  BarChart3,
  ArrowLeft,
  Edit2,
  Trash2
} from 'lucide-react';
import { VoteOption, Motion } from '../../types/plenario';
import { VotingTimeline, VoteBreakdownModal } from './VotingTimeline';
import { useVotoConfirmation } from '../../hooks/useVotoConfirmation';
import { VotoConfirmationModal } from './VotoConfirmationModal';
import { EditDelegateMotionModal, WithdrawDelegateMotionModal } from './DelegateMotionModals';

export const VotacionBox: React.FC = () => {
  const { 
    currentUser, 
    activeMotion, 
    activeMotionId,
    setActiveMotionId,
    motionsHistory,
    castVote, 
    closeVotingForMotion, 
    openVotingForMotion,
    passDissensusToRound2,
    createNewMotion,
    isSecretariaTecnica,
    isPresynthesisApproved,
    canVote,
    isAnyVotingOpen,
    activeOpenVotingMotion,
    canDelegateModifyMotion,
    isChapterOpenForMotion,
    setShowLoginModal,
    setActiveTab
  } = usePlenario();

  const [elapsedVotingTime, setElapsedVotingTime] = useState<string>('00:00');
  const [breakdownMotion, setBreakdownMotion] = useState<Motion | null>(null);
  const [showBreakdownModal, setShowBreakdownModal] = useState<boolean>(false);
  const [editingMotion, setEditingMotion] = useState<Motion | null>(null);
  const [withdrawingMotion, setWithdrawingMotion] = useState<Motion | null>(null);
  const [launchErrorMsg, setLaunchErrorMsg] = useState<string | null>(null);

  const {
    isOpen: isConfirmOpen,
    pendingVote,
    isSubmitting: isConfirmingVote,
    requestConfirmation,
    confirmVote,
    cancelConfirmation
  } = useVotoConfirmation({
    onConfirmVote: (option) => {
      castVote(option);
    }
  });

  const selectableMotions = React.useMemo(() => {
    return motionsHistory;
  }, [motionsHistory]);

  // Auto-close confirmation modal if the motion stops being open for voting
  React.useEffect(() => {
    if (
      isConfirmOpen &&
      pendingVote &&
      (!activeMotion || activeMotion.id !== pendingVote.motion.id || activeMotion.status !== 'VOTING')
    ) {
      cancelConfirmation();
    }
  }, [isConfirmOpen, pendingVote, activeMotion, cancelConfirmation]);

  React.useEffect(() => {
    if (!activeMotion || activeMotion.status !== 'VOTING') {
      setElapsedVotingTime('00:00');
      return;
    }
    const started = activeMotion.startedAt || activeMotion.createdAt || Date.now();
    const update = () => {
      const diffSec = Math.max(0, Math.floor((Date.now() - started) / 1000));
      const mins = Math.floor(diffSec / 60);
      const secs = diffSec % 60;
      setElapsedVotingTime(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [activeMotion?.status, activeMotion?.startedAt, activeMotion?.createdAt, activeMotion?.id]);

  if (!activeMotion) {
    return (
      <div className="flex flex-col h-full w-full min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-5 overflow-hidden justify-center items-center text-center">
        <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-[#4A154B] dark:text-purple-300 flex items-center justify-center mb-3">
          <Vote className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider mb-1">
          Sin votaciones abiertas
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mb-4">
          No hay votaciones registradas en el Plenario en este momento. La Secretaría Técnica puede abrir o tramitar mociones.
        </p>
        {isSecretariaTecnica && (
          <button
            onClick={() => setActiveTab('mesa-votaciones')}
            className="px-4 py-2 bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Abrir Mesa de Votaciones</span>
          </button>
        )}
      </div>
    );
  }

  const hasVoted = currentUser && !!activeMotion.votes[currentUser.id];
  const userVote = currentUser ? activeMotion.votes[currentUser.id] : null;

  // Tally counts
  const votesArray = Object.values(activeMotion.votes || {});
  const totalCast = votesArray.length;

  const countFavor = votesArray.filter(v => v.vote === 'A_FAVOR').length;
  const countContra = votesArray.filter(v => v.vote === 'EN_CONTRA').length;
  const countAbstencion = votesArray.filter(v => v.vote === 'ABSTENCION').length;
  const countOpcionA = votesArray.filter(v => v.vote === 'OPCION_A').length;
  const countOpcionB = votesArray.filter(v => v.vote === 'OPCION_B').length;
  const countOpcionC = votesArray.filter(v => v.vote === 'OPCION_C').length;

  const isDissensusR1 = activeMotion.motionKind === 'DISENSO_PRIMERA_VUELTA';
  const isDissensusR2 = activeMotion.motionKind === 'DISENSO_SEGUNDA_VUELTA';

  // Quorum badge label
  const getQuorumBadge = () => {
    switch (activeMotion.motionKind) {
      case 'MOCION_EXTENSIVA':
        return { text: 'Moción Extensiva · Quórum 50% + 1', color: 'bg-purple-100 dark:bg-purple-950/60 text-purple-900 dark:text-purple-200 border-purple-200 dark:border-purple-800' };
      case 'MOCION_SUPRESIVA':
        return { text: 'Moción Supresiva · Quórum 2/3', color: 'bg-rose-100 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-800' };
      case 'DISENSO_PRIMERA_VUELTA':
        return { text: 'Disenso 1ª Vuelta · Mayoría Absoluta (>50%)', color: 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800' };
      case 'DISENSO_SEGUNDA_VUELTA':
        return { text: 'Disenso 2ª Vuelta (Balotaje) · Quórum 50% + 1', color: 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 border-indigo-200 dark:border-indigo-800' };
      case 'GENERAL_PRESINTESIS':
        return { text: 'Votación General Presíntesis · 50% + 1', color: 'bg-blue-100 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800' };
      case 'GENERAL_SINTESIS_FINAL':
        return { text: 'Votación General Síntesis Final · 50% + 1', color: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800' };
      case 'MOCION_ORDINARIA':
        return {
          text: activeMotion.quorumType === 'TWO_THIRDS' ? 'Moción General · Quórum 2/3' : 'Moción General · Quórum 50% + 1',
          color: 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-200 border-slate-300 dark:border-slate-700'
        };
      default:
        return { text: 'Quórum 50% + 1', color: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700' };
    }
  };

  const quorumInfo = getQuorumBadge();


  const validBinaryVotes = countFavor + countContra;
  const pctFavorValid = validBinaryVotes > 0 ? Math.round((countFavor / validBinaryVotes) * 1000) / 10 : 0;
  const directTripartiteVotes = countOpcionA + countOpcionB + countOpcionC;
  const pctAValid = directTripartiteVotes > 0 ? Math.round((countOpcionA / directTripartiteVotes) * 1000) / 10 : 0;
  const pctBValid = directTripartiteVotes > 0 ? Math.round((countOpcionB / directTripartiteVotes) * 1000) / 10 : 0;
  const pctCValid = directTripartiteVotes > 0 ? Math.round((countOpcionC / directTripartiteVotes) * 1000) / 10 : 0;

  return (
    <div className="flex flex-col w-full min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs p-3.5">
      
      {/* Header corresponding to Sketch [H] [VOTACIÓN] */}
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded-lg bg-[#4A154B] dark:bg-purple-700 text-white text-[11px] font-black flex items-center justify-center shadow-xs shrink-0 select-none"
            title="Cabina de votación plenaria"
          >
            H
          </div>
          
          <div className="flex items-center gap-1.5 truncate">
            <h3 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider truncate">
              VOTACIÓN
            </h3>
            <span className="text-[11px] text-purple-950 dark:text-purple-300 font-mono font-bold shrink-0">
              ({activeMotion.code})
            </span>
          </div>
        </div>

        {/* Motion Switcher & Status */}
        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={activeMotion.id}
            onChange={(e) => setActiveMotionId(e.target.value)}
            className="text-[10px] font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 focus:outline-none cursor-pointer max-w-[130px] truncate"
            title="Seleccionar votación para visualizar o votar"
          >
            {selectableMotions.map(m => (
              <option key={m.id} value={m.id}>
                {m.status === 'DRAFT' ? `${m.code} (Ingresada)` : m.code}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
              activeMotion.status === 'VOTING' 
                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800' 
                : activeMotion.status === 'APPROVED' 
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200' 
                  : activeMotion.status === 'REJECTED'
                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200'
                    : activeMotion.status === 'PASSED_TO_RUNOFF'
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}>
              {activeMotion.status === 'VOTING'
                ? '● En Votación'
                : activeMotion.status === 'APPROVED'
                  ? '✓ Aprobada'
                  : activeMotion.status === 'REJECTED'
                    ? '✕ Rechazada'
                    : activeMotion.status === 'PASSED_TO_RUNOFF'
                      ? 'Balotaje'
                      : 'Cerrada'}
            </span>

            {activeMotion.status === 'VOTING' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-center gap-1 shrink-0 animate-pulse" title="Tiempo que lleva abierta esta votación en sala">
                <Clock className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{elapsedVotingTime} min</span>
              </span>
            )}
          </div>

          {isSecretariaTecnica && (
            <button
              onClick={() => setActiveTab('mesa-votaciones')}
              className="px-2 py-1 rounded-lg border shadow-2xs transition-all bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/70 text-purple-900 dark:text-purple-200 border-purple-200 dark:border-purple-800 cursor-pointer flex items-center gap-1"
              title="Ir a Mesa de Votaciones para tramitar mociones y lanzar votaciones"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="text-[10px] font-bold hidden sm:inline">Mesa / Lanzar</span>
            </button>
          )}
        </div>
      </div>

      {/* Quórum & Active indicator */}
      <div className="mb-2 shrink-0 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-bold">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`px-2 py-0.5 rounded-md border ${quorumInfo.color}`}>
            {quorumInfo.text}
          </span>
          <span className="text-[9.5px] font-semibold text-slate-500 dark:text-slate-400">
            Sobre presentes (abs. no altera quórum)
          </span>
        </div>
        {activeMotion.targetParagraphNumber ? (
          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
            § {activeMotion.targetParagraphNumber}
          </span>
        ) : activeMotion.targetChapterNumber ? (
          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-purple-900 dark:text-purple-300 font-mono">
            Cap. {activeMotion.targetChapterNumber} · Nuevo Párrafo
          </span>
        ) : null}
      </div>

      {/* Return to ongoing in-room vote banner if user is viewing a historical motion */}
      {activeOpenVotingMotion && activeOpenVotingMotion.id !== activeMotion.id && (
        <div className="mb-2.5 p-2.5 bg-purple-100 dark:bg-purple-950/75 border border-purple-300 dark:border-purple-700 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 shadow-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
            <span className="text-[11px] text-purple-950 dark:text-purple-100 font-bold truncate">
              Votación abierta en sala: <strong>{activeOpenVotingMotion.code}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveMotionId(activeOpenVotingMotion.id)}
            className="px-3 py-1.5 bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 text-white rounded-lg text-[11px] font-bold shrink-0 cursor-pointer transition-all flex items-center gap-1"
            title="Volver a la votación en curso en sala"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ir al Marcador para Votar</span>
          </button>
        </div>
      )}

      {/* TIMELINE sits BELOW voting marker when a voting is open, and ABOVE when viewing history */}
      {activeMotion.status !== 'VOTING' && (
        <div className="shrink-0 mb-1.5">
          <VotingTimeline 
            motionsHistory={motionsHistory}
            activeMotionId={activeMotionId}
            onSelectMotion={(id) => {
              if (!isAnyVotingOpen) setActiveMotionId(id);
            }}
            onOpenBreakdown={(motion) => {
              setBreakdownMotion(motion);
              setShowBreakdownModal(true);
            }}
          />
        </div>
      )}

      {/* VOTING BOOTH / SELECTION BUTTONS */}
      <div className="flex flex-col justify-start my-1 space-y-2 shrink-0">
        {/* Materia exacta en votación (siempre visible en cabina para evitar confusión entre disensos y mociones) */}
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700/80 text-left space-y-0.5 shrink-0">
          <div className="text-[9.5px] font-black uppercase tracking-wider text-purple-900 dark:text-purple-300">
            Materia en Cabina · {activeMotion.code}
          </div>
          <div className="text-xs font-black text-slate-900 dark:text-slate-100 leading-snug">
            {activeMotion.title}
          </div>
          {activeMotion.description && (
            <p className="text-[10.5px] text-slate-600 dark:text-slate-400 leading-snug line-clamp-2">
              {activeMotion.description}
            </p>
          )}
        </div>

        {activeMotion.status === 'VOTING' ? (
          canVote ? (
            /* Voting booth for accredited regional delegates */
            <div className="space-y-1.5">
              {hasVoted && userVote && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100 flex items-center gap-2 text-[11px]">
                  <Lock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div className="leading-snug">
                    <strong>Voto emitido y confirmado:</strong> su sufragio quedó registrado de forma definitiva y no puede modificarse.
                  </div>
                </div>
              )}
              
              {/* CASE 1: DISENSO PRIMERA VUELTA (A, B, C, Abstención) */}
              {isDissensusR1 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    {hasVoted ? 'Sufragio registrado en este disenso:' : 'Emita su voto por una opción de disenso:'}
                  </div>

                  {/* Option A */}
                  <button
                    type="button"
                    disabled={Boolean(hasVoted)}
                    onClick={() => requestConfirmation(activeMotion, 'OPCION_A', userVote?.vote)}
                    className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between gap-2 border ${
                      userVote?.vote === 'OPCION_A'
                        ? 'bg-[#0284C7] text-white border-sky-800 dark:border-sky-400 shadow-xs ring-2 ring-sky-200 dark:ring-sky-900 cursor-default'
                        : hasVoted
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                          : 'bg-white dark:bg-slate-800 hover:bg-sky-50/60 dark:hover:bg-sky-950/50 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-left min-w-0">
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        userVote?.vote === 'OPCION_A' ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                      }`}>
                        {userVote?.vote === 'OPCION_A' && <span className="w-1.5 h-1.5 rounded-full bg-[#0284C7]" />}
                      </span>
                      <span className="text-xs font-black truncate">
                        Opción A: {activeMotion.dissensusOptions?.a?.label || activeMotion.dissensusOptions?.a?.title || 'Visión Uno'}
                      </span>
                    </div>
                    {userVote?.vote === 'OPCION_A' && (
                      <span className="text-[9px] bg-sky-900 text-white px-1.5 py-0.5 rounded font-mono shrink-0">
                        Confirmado ✓
                      </span>
                    )}
                  </button>

                  {/* Option B */}
                  <button
                    type="button"
                    disabled={Boolean(hasVoted)}
                    onClick={() => requestConfirmation(activeMotion, 'OPCION_B', userVote?.vote)}
                    className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between gap-2 border ${
                      userVote?.vote === 'OPCION_B'
                        ? 'bg-[#D97706] text-white border-amber-800 dark:border-amber-400 shadow-xs ring-2 ring-amber-200 dark:ring-amber-900 cursor-default'
                        : hasVoted
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                          : 'bg-white dark:bg-slate-800 hover:bg-amber-50/60 dark:hover:bg-amber-950/50 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-left min-w-0">
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        userVote?.vote === 'OPCION_B' ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                      }`}>
                        {userVote?.vote === 'OPCION_B' && <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />}
                      </span>
                      <span className="text-xs font-black truncate">
                        Opción B: {activeMotion.dissensusOptions?.b?.label || activeMotion.dissensusOptions?.b?.title || 'Visión Dos'}
                      </span>
                    </div>
                    {userVote?.vote === 'OPCION_B' && (
                      <span className="text-[9px] bg-amber-900 text-white px-1.5 py-0.5 rounded font-mono shrink-0">
                        Confirmado ✓
                      </span>
                    )}
                  </button>

                  {/* Option C (Consenso) */}
                  <button
                    type="button"
                    disabled={Boolean(hasVoted)}
                    onClick={() => requestConfirmation(activeMotion, 'OPCION_C', userVote?.vote)}
                    className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between gap-2 border ${
                      userVote?.vote === 'OPCION_C'
                        ? 'bg-[#059669] text-white border-emerald-800 dark:border-emerald-400 shadow-xs ring-2 ring-emerald-200 dark:ring-emerald-900 cursor-default'
                        : hasVoted
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                          : 'bg-white dark:bg-slate-800 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/50 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-left min-w-0">
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        userVote?.vote === 'OPCION_C' ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                      }`}>
                        {userVote?.vote === 'OPCION_C' && <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />}
                      </span>
                      <span className="text-xs font-black truncate">
                        Opción C: {activeMotion.dissensusOptions?.c?.label || activeMotion.dissensusOptions?.c?.title || 'Visión de Consenso'}
                      </span>
                    </div>
                    {userVote?.vote === 'OPCION_C' && (
                      <span className="text-[9px] bg-emerald-900 text-white px-1.5 py-0.5 rounded font-mono shrink-0">
                        Confirmado ✓
                      </span>
                    )}
                  </button>

                  {/* Abstención */}
                  <button
                    type="button"
                    disabled={Boolean(hasVoted)}
                    onClick={() => requestConfirmation(activeMotion, 'ABSTENCION', userVote?.vote)}
                    className={`w-full min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between border ${
                      userVote?.vote === 'ABSTENCION'
                        ? 'bg-slate-700 text-white border-slate-900 dark:border-slate-500 shadow-xs cursor-default'
                        : hasVoted
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                          : 'bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-3 h-3 rounded-full border-2 flex items-center justify-center ${
                        userVote?.vote === 'ABSTENCION' ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                      }`}>
                        {userVote?.vote === 'ABSTENCION' && <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />}
                      </span>
                      <span className="text-[11px] font-bold">ABSTENERSE</span>
                    </div>
                    {userVote?.vote === 'ABSTENCION' && (
                      <span className="text-[9px] bg-slate-900 text-white px-1.5 py-0.2 rounded font-mono">
                        Confirmado ✓
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* CASE 2: DISENSO SEGUNDA VUELTA (Balotaje entre las 2 primeras opciones) */}
              {isDissensusR2 && activeMotion.runoffOptions && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wide">
                    Balotaje de 2ª Vuelta (Quórum 50% + 1):
                  </div>

                  {/* Runoff Option 1 */}
                  {(() => {
                    const optKey = activeMotion.runoffOptions[0];
                    const voteKey: VoteOption = optKey === 'A' ? 'OPCION_A' : optKey === 'B' ? 'OPCION_B' : 'OPCION_C';
                    const optObj = optKey === 'A' ? activeMotion.dissensusOptions?.a : optKey === 'B' ? activeMotion.dissensusOptions?.b : activeMotion.dissensusOptions?.c;

                    return (
                      <button
                        type="button"
                        disabled={Boolean(hasVoted)}
                        onClick={() => requestConfirmation(activeMotion, voteKey, userVote?.vote)}
                        className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between border ${
                          userVote?.vote === voteKey
                            ? 'bg-[#4A154B] dark:bg-purple-700 text-white border-purple-950 dark:border-purple-400 shadow-xs ring-2 ring-purple-200 dark:ring-purple-900 cursor-default'
                            : hasVoted
                              ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                              : 'bg-white dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/50 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-left min-w-0">
                          <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            userVote?.vote === voteKey ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                          }`}>
                            {userVote?.vote === voteKey && <span className="w-1.5 h-1.5 rounded-full bg-[#4A154B]" />}
                          </span>
                          <span className="text-xs font-black truncate">Opción {optKey}: {optObj ? (optObj.label || optObj.title || 'Propuesta') : ''}</span>
                        </div>
                        {userVote?.vote === voteKey && (
                          <span className="text-[9px] bg-purple-900 text-white px-1.5 py-0.5 rounded font-mono shrink-0">
                            Confirmado ✓
                          </span>
                        )}
                      </button>
                    );
                  })()}

                  {/* Runoff Option 2 */}
                  {(() => {
                    const optKey = activeMotion.runoffOptions[1];
                    const voteKey: VoteOption = optKey === 'A' ? 'OPCION_A' : optKey === 'B' ? 'OPCION_B' : 'OPCION_C';
                    const optObj = optKey === 'A' ? activeMotion.dissensusOptions?.a : optKey === 'B' ? activeMotion.dissensusOptions?.b : activeMotion.dissensusOptions?.c;

                    return (
                      <button
                        type="button"
                        disabled={Boolean(hasVoted)}
                        onClick={() => requestConfirmation(activeMotion, voteKey, userVote?.vote)}
                        className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between border ${
                          userVote?.vote === voteKey
                            ? 'bg-[#4A154B] dark:bg-purple-700 text-white border-purple-950 dark:border-purple-400 shadow-xs ring-2 ring-purple-200 dark:ring-purple-900 cursor-default'
                            : hasVoted
                              ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                              : 'bg-white dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/50 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-left min-w-0">
                          <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            userVote?.vote === voteKey ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                          }`}>
                            {userVote?.vote === voteKey && <span className="w-1.5 h-1.5 rounded-full bg-[#4A154B]" />}
                          </span>
                          <span className="text-xs font-black truncate">Opción {optKey}: {optObj ? (optObj.label || optObj.title || 'Propuesta') : ''}</span>
                        </div>
                        {userVote?.vote === voteKey && (
                          <span className="text-[9px] bg-purple-900 text-white px-1.5 py-0.5 rounded font-mono shrink-0">
                            Confirmado ✓
                          </span>
                        )}
                      </button>
                    );
                  })()}

                  {/* Abstención */}
                  <button
                    type="button"
                    disabled={Boolean(hasVoted)}
                    onClick={() => requestConfirmation(activeMotion, 'ABSTENCION', userVote?.vote)}
                    className={`w-full min-h-[44px] py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between border ${
                      userVote?.vote === 'ABSTENCION'
                        ? 'bg-slate-700 text-white border-slate-900 dark:border-slate-500 shadow-xs cursor-default'
                        : hasVoted
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                          : 'bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-3 h-3 rounded-full border-2 flex items-center justify-center ${
                        userVote?.vote === 'ABSTENCION' ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                      }`}>
                        {userVote?.vote === 'ABSTENCION' && <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />}
                      </span>
                      <span className="text-[11px] font-bold">ABSTENERSE</span>
                    </div>
                    {userVote?.vote === 'ABSTENCION' && (
                      <span className="text-[9px] bg-slate-900 text-white px-1.5 py-0.2 rounded font-mono">
                        Confirmado ✓
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* CASE 3: BINARY VOTES (Extensiva, Supresiva, General Presíntesis, General Síntesis Final) */}
              {!isDissensusR1 && !isDissensusR2 && (
                <div className="space-y-1.5">
                  {/* Option A FAVOR */}
                  <button
                    type="button"
                    disabled={Boolean(hasVoted)}
                    onClick={() => requestConfirmation(activeMotion, 'A_FAVOR', userVote?.vote)}
                    className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between border ${
                      userVote?.vote === 'A_FAVOR'
                        ? 'bg-emerald-600 dark:bg-emerald-700 text-white border-emerald-800 dark:border-emerald-400 shadow-xs ring-2 ring-emerald-200 dark:ring-emerald-900 cursor-default'
                        : hasVoted
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                          : 'bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/50 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                        userVote?.vote === 'A_FAVOR' ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                      }`}>
                        {userVote?.vote === 'A_FAVOR' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />}
                      </span>
                      <span className="text-xs tracking-wide">A FAVOR</span>
                    </div>
                    {userVote?.vote === 'A_FAVOR' && (
                      <span className="text-[9px] bg-emerald-900 text-white px-1.5 py-0.2 rounded font-mono">
                        Confirmado ✓
                      </span>
                    )}
                  </button>

                  {/* Option EN CONTRA */}
                  <button
                    type="button"
                    disabled={Boolean(hasVoted)}
                    onClick={() => requestConfirmation(activeMotion, 'EN_CONTRA', userVote?.vote)}
                    className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between border ${
                      userVote?.vote === 'EN_CONTRA'
                        ? 'bg-rose-600 text-white border-rose-800 dark:border-rose-400 shadow-xs ring-2 ring-rose-200 dark:ring-rose-900 cursor-default'
                        : hasVoted
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                          : 'bg-slate-50 dark:bg-slate-800 hover:bg-rose-50/60 dark:hover:bg-rose-950/50 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                        userVote?.vote === 'EN_CONTRA' ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                      }`}>
                        {userVote?.vote === 'EN_CONTRA' && <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />}
                      </span>
                      <span className="text-xs tracking-wide">EN CONTRA</span>
                    </div>
                    {userVote?.vote === 'EN_CONTRA' && (
                      <span className="text-[9px] bg-rose-800 text-white px-1.5 py-0.2 rounded font-mono">
                        Confirmado ✓
                      </span>
                    )}
                  </button>

                  {/* Option ABSTENERSE */}
                  <button
                    type="button"
                    disabled={Boolean(hasVoted)}
                    onClick={() => requestConfirmation(activeMotion, 'ABSTENCION', userVote?.vote)}
                    className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between border ${
                      userVote?.vote === 'ABSTENCION'
                        ? 'bg-slate-700 text-white border-slate-900 dark:border-slate-500 shadow-xs ring-2 ring-slate-200 dark:ring-slate-800 cursor-default'
                        : hasVoted
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800 opacity-65 cursor-not-allowed'
                          : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                        userVote?.vote === 'ABSTENCION' ? 'border-white bg-white' : 'border-slate-400 dark:border-slate-500'
                      }`}>
                        {userVote?.vote === 'ABSTENCION' && <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />}
                      </span>
                      <span className="text-xs tracking-wide">ABSTENERSE</span>
                    </div>
                    {userVote?.vote === 'ABSTENCION' && (
                      <span className="text-[9px] bg-slate-900 text-white px-1.5 py-0.2 rounded font-mono">
                        Confirmado ✓
                      </span>
                    )}
                  </button>
                </div>
              )}

            </div>
          ) : isSecretariaTecnica ? (
            /* Banner para Secretaría Técnica */
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800 text-xs text-left space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200 text-[11px]">
                <ShieldCheck className="w-4 h-4 text-amber-800 dark:text-amber-400 shrink-0" />
                <span>Secretaría Técnica: Mesa y Fe Pública</span>
              </div>
              <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-snug">
                Encargada de certificar quórums reglamentarios, redactar actas oficiales y articular disensos. No emite sufragio.
              </p>
            </div>
          ) : (
            <div className="p-3 text-center bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2">
              <p className="text-xs text-slate-600 dark:text-slate-300">Acreditación requerida para emitir sufragio vinculante</p>
              <button
                onClick={() => setShowLoginModal(true)}
                className="px-3 py-1 bg-[#4A154B] dark:bg-purple-700 hover:bg-[#5E1B5F] dark:hover:bg-purple-600 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Acreditarse Ahora
              </button>
            </div>
          )
        ) : (
          /* When voting is closed */
          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700 text-center space-y-1.5">
            <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              {activeMotion.status === 'APPROVED' ? (
                <span className="text-emerald-700 dark:text-emerald-400 flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {(isDissensusR1 || isDissensusR2) && activeMotion.resultSummary?.winner
                      ? `Disenso Resuelto · Aprobada Opción ${activeMotion.resultSummary.winner}`
                      : 'Moción Aprobada y Promulgada'}
                  </span>
                </span>
              ) : activeMotion.status === 'REJECTED' ? (
                <span className="text-rose-700 dark:text-rose-400 flex items-center justify-center gap-1">
                  <XCircle className="w-4 h-4" />
                  <span>Moción Rechazada en Sala</span>
                </span>
              ) : activeMotion.status === 'PASSED_TO_RUNOFF' ? (
                <span className="text-amber-700 dark:text-amber-400 flex items-center justify-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  <span>Sin Mayoría Absoluta (&gt;50%) · Requiere Balotaje</span>
                </span>
              ) : activeMotion.status === 'DRAFT' ? (
                <span className="text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1">
                  <Clock className="w-4 h-4" />
                  <span>Moción Ingresada (Pendiente de Votación)</span>
                </span>
              ) : (
                <span className="text-slate-700 dark:text-slate-300">Votación Cerrada</span>
              )}
            </div>

            {activeMotion.status === 'DRAFT' && canDelegateModifyMotion(activeMotion) && (
              <div className="pt-1.5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMotion(activeMotion)}
                  className="px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-purple-50 dark:hover:bg-purple-950/60 text-[#4A154B] dark:text-purple-200 border border-purple-300 dark:border-purple-700 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Editar Moción</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWithdrawingMotion(activeMotion)}
                  className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Retirar Moción</span>
                </button>
              </div>
            )}

            {/* View Final Vote Breakdown button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setBreakdownMotion(activeMotion);
                  setShowBreakdownModal(true);
                }}
                className="w-full py-1.5 px-3 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/70 text-[#4A154B] dark:text-purple-200 border border-purple-200 dark:border-purple-800 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                title="Ver desglose detallado de sufragios y nómina de delegados"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Ver Desglose de Votación (Escrutinio Nominal)</span>
              </button>
            </div>

            {/* Runoff trigger button for Mesa / Secretaria if applicable */}
            {activeMotion.status === 'PASSED_TO_RUNOFF' && activeMotion.runoffOptions && activeMotion.dissensusId && isSecretariaTecnica && (
              <div className="pt-1.5">
                <button
                  onClick={() => passDissensusToRound2(activeMotion.dissensusId!, activeMotion.runoffOptions![0], activeMotion.runoffOptions![1])}
                  disabled={isAnyVotingOpen}
                  className="w-full py-1.5 bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 disabled:bg-slate-300 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-lg text-xs font-black shadow-xs flex items-center justify-center gap-1.5 cursor-pointer animate-pulse"
                  title={isAnyVotingOpen ? `Ya existe la votación ${activeOpenVotingMotion?.code} activa en sala. Solo se puede tener una abierta a la vez.` : 'Lanzar 2ª Vuelta'}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Lanzar 2ª Vuelta: Opción {activeMotion.runoffOptions[0]} vs Opción {activeMotion.runoffOptions[1]}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* REAL-TIME TALLY PROGRESS STRIP */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
        
        {/* Tally text summary (porcentajes sobre votos válidos excluyendo abstenciones) */}
        {isDissensusR1 ? (
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono mb-1 text-slate-700 dark:text-slate-300">
            <span>Presentes: <strong>{totalCast}</strong></span>
            <div className="flex flex-wrap items-center gap-2 font-bold tabular-nums">
              <span className="text-[#0284C7] dark:text-sky-400">A: {countOpcionA} ({pctAValid}%)</span>
              <span className="text-[#D97706] dark:text-amber-400">B: {countOpcionB} ({pctBValid}%)</span>
              <span className="text-[#059669] dark:text-emerald-400">C: {countOpcionC} ({pctCValid}%)</span>
              <span className="text-slate-500 dark:text-slate-400">Abs: {countAbstencion}</span>
            </div>
          </div>
        ) : isDissensusR2 && activeMotion.runoffOptions ? (
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono mb-1 text-slate-700 dark:text-slate-300">
            <span>Presentes: <strong>{totalCast}</strong></span>
            <div className="flex flex-wrap items-center gap-2 font-bold tabular-nums">
              {activeMotion.runoffOptions.map((optKey) => {
                const count = optKey === 'A' ? countOpcionA : optKey === 'B' ? countOpcionB : countOpcionC;
                const pct = optKey === 'A' ? pctAValid : optKey === 'B' ? pctBValid : pctCValid;
                const colorCls = optKey === 'A' ? 'text-[#0284C7] dark:text-sky-400' : optKey === 'B' ? 'text-[#D97706] dark:text-amber-400' : 'text-[#059669] dark:text-emerald-400';
                return (
                  <span key={optKey} className={colorCls}>
                    Op. {optKey}: {count} ({pct}%)
                  </span>
                );
              })}
              <span className="text-slate-500 dark:text-slate-400">Abs: {countAbstencion}</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono mb-1 text-slate-700 dark:text-slate-300">
            <span>Presentes: <strong>{totalCast}</strong></span>
            <div className="flex flex-wrap items-center gap-2 font-bold tabular-nums">
              <span className="text-emerald-700 dark:text-emerald-400">{countFavor} Fav ({pctFavorValid}%)</span>
              <span className="text-rose-700 dark:text-rose-400">{countContra} Con</span>
              <span className="text-slate-500 dark:text-slate-400">{countAbstencion} Abs</span>
            </div>
          </div>
        )}

        {/* Multi-segment progress bar (basado en votos válidos para reflejar quórum real; si solo hay abstenciones se muestra neutro) */}
        <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full flex overflow-hidden">
          {isDissensusR1 || isDissensusR2 ? (
            directTripartiteVotes > 0 ? (
              <>
                <div 
                  style={{ width: `${(countOpcionA / directTripartiteVotes) * 100}%` }}
                  className="bg-[#0284C7] h-full transition-all duration-300"
                  title={`Opción A: ${countOpcionA} (${pctAValid}% válido)`}
                />
                <div 
                  style={{ width: `${(countOpcionB / directTripartiteVotes) * 100}%` }}
                  className="bg-[#D97706] h-full transition-all duration-300"
                  title={`Opción B: ${countOpcionB} (${pctBValid}% válido)`}
                />
                <div 
                  style={{ width: `${(countOpcionC / directTripartiteVotes) * 100}%` }}
                  className="bg-[#059669] h-full transition-all duration-300"
                  title={`Opción C: ${countOpcionC} (${pctCValid}% válido)`}
                />
              </>
            ) : countAbstencion > 0 ? (
              <div
                style={{ width: '100%' }}
                className="bg-slate-300 dark:bg-slate-600 h-full transition-all duration-300"
                title={`Solo abstenciones (${countAbstencion})`}
              />
            ) : null
          ) : validBinaryVotes > 0 ? (
            <>
              <div 
                style={{ width: `${(countFavor / validBinaryVotes) * 100}%` }}
                className="bg-emerald-600 dark:bg-emerald-500 h-full transition-all duration-300"
                title={`A Favor: ${countFavor} (${pctFavorValid}% válido)`}
              />
              <div 
                style={{ width: `${(countContra / validBinaryVotes) * 100}%` }}
                className="bg-rose-600 h-full transition-all duration-300"
                title={`En Contra: ${countContra}`}
              />
            </>
          ) : countAbstencion > 0 ? (
            <div
              style={{ width: '100%' }}
              className="bg-slate-300 dark:bg-slate-600 h-full transition-all duration-300"
              title={`Solo abstenciones (${countAbstencion})`}
            />
          ) : null}
        </div>

        {/* Secretaría Técnica Escrutinio Actions */}
        {isSecretariaTecnica && (
          <div className="mt-2 flex items-center gap-1.5">
            {activeMotion.status === 'VOTING' ? (
              <button
                onClick={() => closeVotingForMotion(activeMotion.id)}
                className="flex-1 min-h-[40px] py-2 bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 text-white rounded-lg font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Cerrar Votación y Escrutar</span>
              </button>
            ) : activeMotion.motionKind === 'GENERAL_PRESINTESIS' && isPresynthesisApproved ? (
              <div className="flex-1 min-h-[40px] px-3 py-2 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 rounded-lg font-bold text-[11px] flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Presíntesis Aprobada (Votación Única)</span>
              </div>
            ) : (
              <div className="flex-1 flex flex-col gap-1.5">
                {(() => {
                  const isChapterBlocked = isChapterOpenForMotion(activeMotion);
                  const isDisabled = isAnyVotingOpen || isChapterBlocked;
                  return (
                    <>
                      <button
                        onClick={() => {
                          setLaunchErrorMsg(null);
                          const res = openVotingForMotion(activeMotion.id);
                          if (!res.success && res.error) {
                            setLaunchErrorMsg(res.error);
                          }
                        }}
                        disabled={isDisabled}
                        className="w-full min-h-[40px] py-2 bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-lg font-bold text-xs transition-all flex items-center justify-center gap-1 cursor-pointer"
                        title={
                          isChapterBlocked
                            ? 'El ingreso de mociones para este capítulo sigue abierto (ON). Ciérrelo (OFF) antes de lanzar la moción a votación.'
                            : isAnyVotingOpen
                              ? `Ya existe la votación ${activeOpenVotingMotion?.code} activa en sala. Solo se puede tener una abierta a la vez.`
                              : activeMotion.status === 'DRAFT'
                                ? 'Lanzar moción a votación'
                                : 'Reabrir votación'
                        }
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          {isChapterBlocked
                            ? 'Cierre Mociones Cap. (OFF) para Lanzar'
                            : isAnyVotingOpen
                              ? 'Votación Bloqueada (Sala Ocupada)'
                              : activeMotion.status === 'DRAFT'
                                ? 'Lanzar a Votación'
                                : 'Reabrir Votación'}
                        </span>
                      </button>
                      {launchErrorMsg && (
                        <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-[10.5px] font-bold text-rose-700 dark:text-rose-300">
                          {launchErrorMsg}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        )}
      </div>

      {/* TIMELINE sits BELOW voting marker when a voting is currently open */}
      {activeMotion.status === 'VOTING' && (
        <div className="shrink-0 mt-2.5 pt-1 border-t border-slate-100 dark:border-slate-800">
          <VotingTimeline 
            motionsHistory={motionsHistory}
            activeMotionId={activeMotionId}
            onSelectMotion={(id) => {
              if (!isAnyVotingOpen) setActiveMotionId(id);
            }}
            onOpenBreakdown={(motion) => {
              setBreakdownMotion(motion);
              setShowBreakdownModal(true);
            }}
          />
        </div>
      )}

      {/* Vote Breakdown Modal */}
      <VoteBreakdownModal
        motion={breakdownMotion}
        isOpen={showBreakdownModal}
        onClose={() => setShowBreakdownModal(false)}
      />

      {/* Vote Confirmation Modal */}
      <VotoConfirmationModal
        isOpen={isConfirmOpen}
        pendingVote={pendingVote}
        isSubmitting={isConfirmingVote}
        onConfirm={confirmVote}
        onCancel={cancelConfirmation}
      />

      <EditDelegateMotionModal
        motion={editingMotion}
        isOpen={Boolean(editingMotion)}
        onClose={() => setEditingMotion(null)}
      />

      <WithdrawDelegateMotionModal
        motion={withdrawingMotion}
        isOpen={Boolean(withdrawingMotion)}
        onClose={() => setWithdrawingMotion(null)}
      />

    </div>
  );
};
