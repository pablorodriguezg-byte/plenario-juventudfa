import React, { useEffect, useState } from 'react';
import { Edit2, Trash2, AlertCircle, Plus } from 'lucide-react';
import { Motion } from '../../types/plenario';
import { usePlenario } from '../../context/PlenarioContext';
import { InlineDiffViewer, validateExtensiveEdit } from '../../utils/textDiff';

interface EditDelegateMotionModalProps {
  motion: Motion | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const EditDelegateMotionModal: React.FC<EditDelegateMotionModalProps> = ({
  motion,
  isOpen,
  onClose,
  onSuccess
}) => {
  const { updateDelegateMotion, synthesisChapters } = usePlenario();

  const [title, setTitle] = useState('');
  const [newParagraphTitle, setNewParagraphTitle] = useState('');
  const [proposedText, setProposedText] = useState('');
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !motion) return;
    setTitle(motion.title || '');
    setNewParagraphTitle(motion.newParagraphTitle || '');
    setProposedText(motion.proposedEditedText || motion.proposedExtensionText || '');
    setDescription(motion.description || '');
    setErrorMsg(null);
  }, [isOpen, motion]);

  if (!isOpen || !motion) return null;

  const isExtensive = motion.motionKind === 'MOCION_EXTENSIVA';
  const isParagraphEdit = isExtensive && Boolean(motion.targetParagraphId);
  const isNewParagraph = isExtensive && !motion.targetParagraphId;

  const baseParagraphText = (() => {
    if (motion.originalParagraphText) return motion.originalParagraphText;
    if (!motion.targetParagraphId) return '';
    for (const ch of synthesisChapters) {
      const found = (ch.paragraphs || []).find((p) => p.id === motion.targetParagraphId);
      if (found) return found.originalText;
    }
    return '';
  })();

  const validation = isParagraphEdit
    ? validateExtensiveEdit(baseParagraphText, proposedText)
    : null;

  const canSubmit = (() => {
    if (!title.trim()) return false;
    if (isParagraphEdit) {
      return Boolean(validation?.isValid);
    }
    if (isNewParagraph) {
      return proposedText.trim().length > 0;
    }
    return true;
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('El título de la moción no puede quedar vacío.');
      return;
    }

    if (isParagraphEdit && validation && !validation.isValid) {
      setErrorMsg(validation.error || 'Revise la redacción propuesta.');
      return;
    }

    if (isNewParagraph && !proposedText.trim()) {
      setErrorMsg('Debe ingresar la redacción del nuevo párrafo.');
      return;
    }

    const res = updateDelegateMotion(motion.id, {
      title: title.trim(),
      proposedText: isExtensive ? proposedText.trim() : undefined,
      newParagraphTitle: isNewParagraph ? newParagraphTitle.trim() : undefined,
      description: description.trim()
    });

    if (!res.success) {
      setErrorMsg(res.error || 'No fue posible guardar los cambios en la moción.');
      return;
    }

    onSuccess?.(`Moción ${motion.code} actualizada correctamente.`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 shadow-2xl text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-950/70 text-[#4A154B] dark:text-purple-200 flex items-center justify-center">
              <Edit2 className="w-3.5 h-3.5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                Editar Moción {motion.code}
              </h3>
              <span className="text-[10px] text-purple-900 dark:text-purple-300 font-mono">
                {isParagraphEdit
                  ? `Moción Extensiva sobre Párrafo § ${motion.targetParagraphNumber || ''}`
                  : isNewParagraph
                    ? `Moción Extensiva · Nuevo Párrafo en Capítulo ${motion.targetChapterNumber || ''}`
                    : `Moción Supresiva sobre Párrafo § ${motion.targetParagraphNumber || ''}`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isParagraphEdit && baseParagraphText && (
            <div className="p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 max-h-24 overflow-y-auto">
              <span className="font-bold text-slate-800 dark:text-slate-100 block text-[10px] uppercase">
                Texto Base del Párrafo Aprobado:
              </span>
              "{baseParagraphText}"
            </div>
          )}

          {isNewParagraph && (
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Epígrafe o Título del Nuevo Párrafo (Opcional)
              </label>
              <input
                type="text"
                value={newParagraphTitle}
                onChange={(e) => setNewParagraphTitle(e.target.value)}
                placeholder="Ej: Mecanismo de Transparencia Territorial"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4A154B]"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Título de la Moción *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4A154B]"
            />
          </div>

          {isParagraphEdit && (
            <>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Edición Propuesta del Párrafo *
                  </label>
                  <span className="text-[10px] text-purple-900 dark:text-purple-300 font-mono">
                    Párrafo § {motion.targetParagraphNumber}
                  </span>
                </div>
                <textarea
                  rows={4}
                  required
                  value={proposedText}
                  onChange={(e) => setProposedText(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4A154B] leading-relaxed"
                />
                {validation && !validation.isValid && validation.error && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-bold mt-1">
                    {validation.error}
                  </p>
                )}
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-purple-900 dark:text-purple-300 uppercase">
                  <span>Vista Previa Inline:</span>
                  {validation && (
                    <span className="text-slate-500 dark:text-slate-400 font-normal">
                      +{validation.addedCount} agregadas · -{validation.removedCount} reemplazadas
                    </span>
                  )}
                </div>
                <InlineDiffViewer
                  original={baseParagraphText}
                  modified={proposedText}
                  showLegend={true}
                  className="text-xs"
                />
              </div>
            </>
          )}

          {isNewParagraph && (
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Redacción Propuesta del Nuevo Párrafo *
              </label>
              <textarea
                rows={4}
                required
                value={proposedText}
                onChange={(e) => setProposedText(e.target.value)}
                placeholder="Redacte el texto completo del nuevo párrafo que se agregará al capítulo..."
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4A154B] leading-relaxed"
              />
            </div>
          )}

          {!isExtensive && (
            <>
              {baseParagraphText && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-slate-700 dark:text-slate-200 italic max-h-28 overflow-y-auto">
                  <span className="font-bold text-rose-800 dark:text-rose-300 block text-[10px] uppercase not-italic mb-0.5">
                    Párrafo cuya supresión solicita:
                  </span>
                  "{baseParagraphText}"
                </div>
              )}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Fundamentación o Descripción de la Supresión
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#4A154B] leading-relaxed"
                />
              </div>
            </>
          )}

          <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 text-[11px] text-purple-950 dark:text-purple-200">
            Mientras el ingreso de mociones del capítulo siga abierto (ON), puede actualizar o retirar su moción antes de que sea lanzada a votación.
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`px-4 py-1.5 text-xs font-bold rounded-xl shadow flex items-center gap-1.5 transition-all ${
                !canSubmit
                  ? 'bg-slate-300 dark:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                  : 'bg-[#4A154B] hover:bg-[#5E1B5F] text-white cursor-pointer'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Guardar Cambios</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface WithdrawDelegateMotionModalProps {
  motion: Motion | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const WithdrawDelegateMotionModal: React.FC<WithdrawDelegateMotionModalProps> = ({
  motion,
  isOpen,
  onClose,
  onSuccess
}) => {
  const { withdrawDelegateMotion } = usePlenario();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
    }
  }, [isOpen, motion?.id]);

  if (!isOpen || !motion) return null;

  const handleConfirm = () => {
    setErrorMsg(null);
    const res = withdrawDelegateMotion(motion.id);
    if (!res.success) {
      setErrorMsg(res.error || 'No fue posible retirar la moción.');
      return;
    }
    onSuccess?.(`Moción ${motion.code} retirada de la Mesa de Votaciones.`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-2xl text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 flex items-center justify-center">
              <Trash2 className="w-3.5 h-3.5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-rose-900 dark:text-rose-200">
                Retirar Moción {motion.code}
              </h3>
              <span className="text-[10px] text-rose-700 dark:text-rose-300 font-mono">
                {motion.targetParagraphNumber
                  ? `Sobre Párrafo § ${motion.targetParagraphNumber}`
                  : motion.targetChapterNumber
                    ? `Capítulo ${motion.targetChapterNumber}`
                    : 'Moción de Delegación'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            ¿Confirma que desea <strong>retirar</strong> su moción mientras el capítulo mantiene abierto el ingreso de mociones? Se eliminará de forma permanente de la bandeja de la Mesa de Votaciones y no será votada en sala.
          </p>

          <div className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs space-y-1">
            <div className="font-mono font-black text-[#4A154B] dark:text-purple-300">
              {motion.code}
            </div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              {motion.title}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow cursor-pointer flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Confirmar Retiro</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
