/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { PlenarioProvider, usePlenario } from './context/PlenarioContext';
import { Header } from './components/Header';
import { VotacionBox } from './components/plenario/VotacionBox';
import { HemicicloMiniBox } from './components/plenario/HemicicloMiniBox';
import { SintesisBox } from './components/plenario/SintesisBox';
import { TextoFinalView } from './components/plenario/TextoFinalView';
import { MesaVotacionesView } from './components/plenario/MesaVotacionesView';
import { AdminActasView } from './components/admin/AdminActasView';
import { PadronManager } from './components/admin/PadronManager';
import { LoginModal } from './components/LoginModal';
import { PublicInicioView } from './components/public/PublicInicioView';
import { FIRESTORE_PRICING_URL, FIRESTORE_QUOTA_UPGRADE_URL } from './firebase';
import { Vote, AlertTriangle, RefreshCw, ExternalLink, X } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMsg = error instanceof Error ? error.message : String(error || 'Error inesperado');
    let readable = rawMsg;
    try {
      const parsed = JSON.parse(rawMsg) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed === 'object' && parsed.error) {
        readable = `${parsed.error}${parsed.path ? ` (${parsed.operationType || 'op'}: ${parsed.path})` : ''}`;
      }
    } catch {
      // keep rawMsg
    }
    return { hasError: true, errorMessage: readable };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo) {
    console.error('Error capturado por ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex items-center justify-center p-4 font-sans">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 rounded-2xl p-6 shadow-md space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-black text-slate-900 dark:text-slate-100">
                Se produjo un error de conexión o permisos en sala
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {this.state.errorMessage || 'No fue posible completar la operación solicitada.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Recargar plataforma</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PlenarioAppContent: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab, 
    currentUser, 
    activeVotingMotion,
    showLoginModal,
    setShowLoginModal,
    quotaExceeded
  } = usePlenario();

  const [dismissedQuotaBanner, setDismissedQuotaBanner] = React.useState(false);

  const isPublicInicio = !currentUser || activeTab === 'inicio';

  return (
    <div className={`bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col font-sans selection:bg-[#4A154B] selection:text-white transition-colors ${
      currentUser && activeTab === 'plenario' ? 'min-h-screen lg:h-screen lg:overflow-hidden' : 'min-h-screen'
    }`}>
      
      {/* Header Bar */}
      <Header />

      {/* Non-blocking Firestore Daily Quota Notice */}
      {quotaExceeded && !dismissedQuotaBanner && (
        <div className="no-print shrink-0 bg-amber-50 dark:bg-amber-950/70 border-b border-amber-300 dark:border-amber-800">
          <div className="max-w-7xl mx-auto w-full px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-100">
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
              <div className="leading-snug">
                <strong className="font-black">Cuota diaria de Firestore alcanzada:</strong>{' '}
                La base de datos gratuita (Spark · Enterprise Edition) agotó sus lecturas diarias y se restablecerá mañana. Se muestra el último respaldo en caché local.{' '}
                <a
                  href={FIRESTORE_PRICING_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold inline-flex items-center gap-0.5 hover:text-amber-800 dark:hover:text-amber-200"
                >
                  <span>Ver cuotas Spark</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {' · '}
                <a
                  href={FIRESTORE_QUOTA_UPGRADE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold inline-flex items-center gap-0.5 hover:text-amber-800 dark:hover:text-amber-200"
                >
                  <span>Administrar en Firebase Console</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDismissedQuotaBanner(true)}
              aria-label="Cerrar aviso de cuota"
              className="p-1 rounded-lg hover:bg-amber-200/60 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Global Voting Alert Banner when logged in and outside plenario/mesa */}
      {currentUser && (
        <div className="no-print shrink-0">
          {activeVotingMotion && activeTab !== 'plenario' && activeTab !== 'mesa-votaciones' && (
            <div className="bg-purple-100 dark:bg-purple-950/80 border-b border-purple-300 dark:border-purple-800">
              <div className="max-w-7xl mx-auto w-full px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-purple-950 dark:text-purple-100 font-bold">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                  <span className="truncate sm:whitespace-normal">
                    Votación en Curso: <strong>{activeVotingMotion.code} - {activeVotingMotion.title}</strong>
                  </span>
                </div>
                <button
                  onClick={() => setActiveTab('plenario')}
                  className="px-3 py-1.5 bg-[#4A154B] hover:bg-[#5E1B5F] dark:bg-purple-700 dark:hover:bg-purple-600 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  <Vote className="w-3.5 h-3.5" />
                  <span>{activeVotingMotion.votes[currentUser.id] ? 'Ver Votación en Sala' : 'Ir a Votar'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      {isPublicInicio ? (
        <main className="flex-1 w-full min-w-0">
          <PublicInicioView />
        </main>
      ) : (
        <main className={`flex-1 w-full mx-auto min-w-0 min-h-0 ${
          activeTab === 'plenario' 
            ? 'max-w-[1720px] p-2.5 md:p-3 lg:p-3.5 overflow-y-auto lg:overflow-hidden flex flex-col' 
            : 'max-w-7xl p-4 lg:p-6 overflow-y-auto'
        }`}>
          
          {/* Tab 1: Plenario Deliberativo y Votación Metodológica */}
          {activeTab === 'plenario' && (
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0 lg:h-full lg:overflow-hidden">
              
              {/* Columna Deliberación Documental (en Celular/Tablet va después de la Cabina de Votación para acceso inmediato al marcador) */}
              <div className="order-2 lg:order-1 lg:col-span-7 lg:h-full min-h-[460px] lg:min-h-0 flex flex-col lg:overflow-hidden">
                <SintesisBox />
              </div>

              {/* Columna Cabina de Votación + Hemiciclo (primero en Celular/Tablet, columna derecha en PC) */}
              <div className="order-1 lg:order-2 lg:col-span-5 lg:h-full min-h-0 flex flex-col gap-3 lg:overflow-y-auto lg:pr-0.5">
                
                {/* Superior: Cabina de Votación y Escrutinio */}
                <div className="shrink-0">
                  <VotacionBox />
                </div>

                {/* Inferior: Hemiciclo Plenario en Tiempo Real */}
                <div className="shrink-0">
                  <HemicicloMiniBox />
                </div>

              </div>

            </div>
          )}

          {/* Tab 2: Texto Final en Construcción y Registro de Mociones */}
          {activeTab === 'texto-final' && (
            <div className="w-full min-w-0">
              <TextoFinalView />
            </div>
          )}

          {/* Tab 3: Secretaría Técnica & Repositorio de Actas Oficiales */}
          {activeTab === 'actas' && (
            <div className="w-full min-w-0">
              <AdminActasView />
            </div>
          )}

          {/* Tab 4: Padrón Electoral y Administración (Exclusivo para Secretaría Técnica) */}
          {activeTab === 'padron' && (
            <div className="w-full min-w-0">
              <PadronManager />
            </div>
          )}

          {/* Tab 5: Mesa y Centro de Votaciones (Exclusivo para Secretaría Técnica) */}
          {activeTab === 'mesa-votaciones' && (
            <div className="w-full min-w-0">
              <MesaVotacionesView />
            </div>
          )}

        </main>
      )}

      {/* Login / Acreditación Modal */}
      <LoginModal 
        isOpen={showLoginModal} 
        onClose={() => setShowLoginModal(false)} 
      />

    </div>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <PlenarioProvider>
        <PlenarioAppContent />
      </PlenarioProvider>
    </AppErrorBoundary>
  );
}
