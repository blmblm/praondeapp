import React from 'react';
import {
  CheckCircle2,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { EventItem, ActiveScreen } from '../types';
import { HomeUpcomingEventsFeed } from './HomeUpcomingEventsFeed';

// Backup integral da tela inicial original guardado em PresentationScreen.original.tsx
const SHOW_HOME_UPCOMING_EVENTS = true;

interface PresentationScreenProps {
  onNavigate: (screen: ActiveScreen) => void;
  events: EventItem[];
  onSelectEvent: (event: EventItem) => void;
  onSearchRedirect: (term: string) => void;
  onOpenAdmin?: () => void;
  categories?: string[];
  cidadesList?: any[];
  onDiscoverySearch?: (filters: { category: string; estado: string; date: string; sortByProximity: boolean }) => void;
  onOpenInstall?: (skipQuestion?: boolean) => void;
  onPromptInstall?: () => Promise<'accepted' | 'dismissed' | 'manual'>;
  hasNativePrompt?: boolean;
  isAppInstalled?: boolean;
  isHomeMenuOpen?: boolean;
  onToggleHomeMenu?: () => void;
  homeFeedEvents?: EventItem[];
  isHomeFeedLoaded?: boolean;
}

const POPULAR_VIBES = [
  { label: 'Baile Nostalgia', categoryMatch: 'Baile Nostalgia' },
  { label: 'Samba e Pagode', categoryMatch: 'Samba e Pagode' },
  { label: 'Baile Melhor Idade', categoryMatch: 'Baile Terceira Idade' },
  { label: 'Forró', categoryMatch: 'Forró' },
  { label: 'Forró Pé de Serra', categoryMatch: 'Forró Pé de Serra' },
  { label: 'Bailes', categoryMatch: 'Bailes' },
  { label: 'Shows', categoryMatch: 'Shows' },
  { label: 'Festas', categoryMatch: 'Festas' },
  { label: 'Teatro', categoryMatch: 'Teatro' },
  { label: 'Sertanejo', categoryMatch: 'Sertanejo' },
];

export const PresentationScreen: React.FC<PresentationScreenProps> = (props) => {
  const {
    onNavigate,
    onSearchRedirect,
    onOpenAdmin,
    isHomeMenuOpen = false,
    onToggleHomeMenu,
  } = props;

  const handleVibeClick = (vibeMatchOrLabel: string) => {
    if (props.onDiscoverySearch) {
      props.onDiscoverySearch({
        category: vibeMatchOrLabel,
        estado: 'Todos',
        date: new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }),
        sortByProximity: true,
      });
    } else {
      onSearchRedirect(vibeMatchOrLabel);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0d17] text-slate-100">
      {/* Cabeçalho limpo e familiar de portal de eventos */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0b0d17]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              id="btn-home-menu-toggle"
              type="button"
              onClick={() => onToggleHomeMenu?.()}
              aria-label="Abrir menu de navegação"
              title="Menu de navegação"
              className="shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-slate-200 hover:text-white transition-colors cursor-pointer active:scale-95"
            >
              {isHomeMenuOpen ? (
                <X className="w-5 h-5 text-amber-400" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            <span className="text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap truncate">
              Pra onde eu <span className="text-amber-400">vou</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4 text-slate-400" />
              <span>Buscar eventos</span>
            </button>

            <button
              id="btn-hero-cadastrar-evento"
              type="button"
              onClick={() => onNavigate('register')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Divulgar evento</span>
            </button>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-8 w-full flex-1 flex flex-col">
        {/* Apresentação clara e acolhedora + aviso direto de segurança */}
        <section className="max-w-3xl mb-6 sm:mb-7">
          <p className="text-xs sm:text-sm font-semibold text-amber-400 mb-1.5">
            Guia de eventos no Estado de São Paulo
          </p>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight [text-wrap:balance] mb-2">
            Encontre shows, bailes e festas perto de você
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed mb-3.5">
            A vida é feita de momentos que aquecem o coração.
          </p>

          <div className="flex items-start sm:items-center gap-2 text-xs sm:text-sm text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              Consulta 100% gratuita · Não pedimos cadastro, senha nem dados do seu celular.
            </span>
          </div>
        </section>

        {/* Grade limpa de categorias / ritmos */}
        <section aria-label="Escolher por ritmo" className="mb-7 sm:mb-8">
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-sm sm:text-base font-bold text-white">
              Escolha por ritmo
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-xs sm:text-sm font-semibold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Filtrar por cidade ou data
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {POPULAR_VIBES.map((vibe) => (
              <button
                key={vibe.label}
                type="button"
                onClick={() => handleVibeClick(vibe.categoryMatch || vibe.label)}
                className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800/95 border border-slate-800 hover:border-amber-400/70 text-slate-100 hover:text-amber-200 font-semibold text-xs sm:text-sm text-center transition-colors cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 truncate"
              >
                {vibe.label}
              </button>
            ))}
          </div>
        </section>

        {/* Cartazes dos próximos eventos */}
        {SHOW_HOME_UPCOMING_EVENTS && (
          <div className="w-full">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-3">
              <h2 className="text-base sm:text-lg font-bold text-white">
                Próximos eventos em São Paulo
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Toque no cartaz para ver endereço, horário e detalhes
              </p>
            </div>

            <HomeUpcomingEventsFeed
              onSelectEvent={props.onSelectEvent}
              onExploreAll={() => {
                onNavigate('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              preloadedEvents={props.homeFeedEvents}
              isPreloaded={props.isHomeFeedLoaded}
            />
          </div>
        )}
      </div>

      {/* Rodapé limpo, transparente e discreto */}
      <footer className="border-t border-slate-800/80 bg-slate-950/90 py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-semibold text-slate-200">
              Pra onde eu vou · Guia gratuito de eventos em São Paulo (SP)
            </p>
            <p className="text-xs text-slate-400">
              Saia, divirta-se, conheça gente nova. Não solicitamos senhas, dados bancários ou permissões do aparelho.
            </p>
          </div>

          {onOpenAdmin && (
            <button
              id="btn-hero-administracao"
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-amber-300 hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>Central de Gerenciamento</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
