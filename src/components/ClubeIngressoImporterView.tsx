import React, { useState, useEffect } from 'react';
import {
  Download,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Search,
  Calendar,
  MapPin,
  Link2,
  ShieldCheck,
  X,
  ArrowLeft,
  Ticket,
  CheckSquare,
  Square,
  Filter,
  Sparkles,
  Ban,
} from 'lucide-react';
import { ImportedEventItem, EventItem } from '../types';
import { saveEventToFirestore } from '../lib/firestoreSync';
import { BRAZILIAN_STATES, TOP_CITIES_BY_STATE } from './SymplaImporterView';

interface ClubeIngressoImporterViewProps {
  categories: string[];
  cities: { id: string; name: string; state: string }[];
  onBackToMenu: () => void;
  onEventApproved?: (event: EventItem) => void;
  onNavigateToLiberarEventos?: (countAdded?: number) => void;
}

const RHYTHM_OPTIONS = [
  'Todos',
  'Baile Nostalgia',
  'Samba e Pagode',
  'Baile Terceira Idade',
  'Forró',
  'Forró Pé de Serra',
  'Bailes',
  'Shows',
  'Festas',
  'Teatro',
  'Sertanejo',
];

export const ClubeIngressoImporterView: React.FC<ClubeIngressoImporterViewProps> = ({
  categories,
  onBackToMenu,
  onEventApproved,
  onNavigateToLiberarEventos,
}) => {
  // Busca ao vivo com seleção manual obedecendo o Filtro de Importação
  const [liveSearchQuery, setLiveSearchQuery] = useState('');
  const [liveSearchState, setLiveSearchState] = useState('SP');
  const [liveSearchCity, setLiveSearchCity] = useState('Todas');
  const [liveSearchRhythm, setLiveSearchRhythm] = useState('Todos');
  const [searchTargetCategory, setSearchTargetCategory] = useState('auto');
  const [liveSearchResults, setLiveSearchResults] = useState<any[]>([]);
  const [liveSearchTotal, setLiveSearchTotal] = useState<number | null>(null);
  const [liveSearchPage, setLiveSearchPage] = useState<number>(0);
  const [liveSearchPages, setLiveSearchPages] = useState<number>(0);
  const [blockedByFilterCount, setBlockedByFilterCount] = useState<number>(0);
  const [ignoredWordsCount, setIgnoredWordsCount] = useState<number>(0);
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const [isLoadingMoreSearch, setIsLoadingMoreSearch] = useState(false);
  const [hasSearchedOnce, setHasSearchedOnce] = useState(false);
  const [selectedSearchIds, setSelectedSearchIds] = useState<string[]>([]);
  const [isImportingSearchBatch, setIsImportingSearchBatch] = useState(false);
  const [isImportingAllQuery, setIsImportingAllQuery] = useState(false);

  // Importação por link individual ou lote de URLs
  const [clubeUrl, setClubeUrl] = useState('');
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [batchUrls, setBatchUrls] = useState('');
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [previewEvent, setPreviewEvent] = useState<Partial<ImportedEventItem> | null>(null);

  // Feedback
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage(null);
    }, 5500);
  };

  useEffect(() => {
    const loadIgnoredWordsCount = async () => {
      try {
        const res = await fetch('/api/ignored-words');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) setIgnoredWordsCount(data.length);
        }
      } catch {
        // ignore
      }
    };
    loadIgnoredWordsCount();
  }, []);

  // Carrega a primeira página de eventos de SP automaticamente ao abrir
  useEffect(() => {
    handleSearchLive(0, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchLive = async (pageToLoad: number = 0, append: boolean = false, forceRefresh: boolean = false) => {
    if (append) {
      setIsLoadingMoreSearch(true);
    } else {
      setIsSearchingLive(true);
    }

    try {
      const params = new URLSearchParams();
      if (liveSearchQuery.trim()) params.set('q', liveSearchQuery.trim());
      if (liveSearchState && liveSearchState !== 'Todos') params.set('state', liveSearchState);
      if (liveSearchCity && liveSearchCity !== 'Todas' && liveSearchCity !== 'Todos') {
        params.set('city', liveSearchCity);
      }
      if (liveSearchRhythm && liveSearchRhythm !== 'Todos') {
        params.set('rhythm', liveSearchRhythm);
      }
      params.set('limit', '24');
      params.set('page', String(pageToLoad));
      if (forceRefresh) params.set('refresh', 'true');

      const res = await fetch(`/api/clube-ingresso/search?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Erro ao buscar eventos no Clube do Ingresso');
      }

      const incoming: any[] = Array.isArray(json.events) ? json.events : [];
      setLiveSearchResults((prev) => (append ? [...prev, ...incoming] : incoming));
      setLiveSearchTotal(typeof json.total === 'number' ? json.total : incoming.length);
      setLiveSearchPage(pageToLoad);
      setLiveSearchPages(typeof json.pages === 'number' ? json.pages : 1);
      setBlockedByFilterCount(typeof json.blockedByFilterCount === 'number' ? json.blockedByFilterCount : 0);
      setHasSearchedOnce(true);
      if (!append) {
        setSelectedSearchIds([]);
      }
    } catch (err: any) {
      showToast(err.message || 'Falha ao consultar o Clube do Ingresso.', 'error');
    } finally {
      setIsSearchingLive(false);
      setIsLoadingMoreSearch(false);
    }
  };

  const toggleSearchSelection = (key: string) => {
    setSelectedSearchIds((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const selectableResults = liveSearchResults.filter((ev) => !ev.alreadyImported);

  const toggleSelectAllSearch = () => {
    if (selectedSearchIds.length >= selectableResults.length && selectableResults.length > 0) {
      setSelectedSearchIds([]);
    } else {
      setSelectedSearchIds(selectableResults.map((ev) => ev.ticketUrl || ev.title));
    }
  };

  const handleImportSelectedBatch = async () => {
    const selectedEvents = liveSearchResults.filter((ev) =>
      selectedSearchIds.includes(ev.ticketUrl || ev.title)
    );
    if (selectedEvents.length === 0) {
      showToast('Selecione ao menos um evento da lista para importar.', 'info');
      return;
    }

    setIsImportingSearchBatch(true);
    try {
      const res = await fetch('/api/clube-ingresso/import-live-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          events: selectedEvents,
          defaultCategory: searchTargetCategory !== 'auto' ? searchTargetCategory : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Erro ao importar lote do Clube do Ingresso');
      }

      setSelectedSearchIds([]);
      showToast(json.message || `${json.addedCount} eventos importados para a Quarentena!`);
      if (onNavigateToLiberarEventos && (json.addedCount ?? 0) > 0) {
        setTimeout(() => onNavigateToLiberarEventos(json.addedCount), 450);
      } else {
        await handleSearchLive(0, false);
      }
    } catch (err: any) {
      showToast(err.message || 'Erro ao importar selecionados.', 'error');
    } finally {
      setIsImportingSearchBatch(false);
    }
  };

  const handleImportAllQuery = async () => {
    setIsImportingAllQuery(true);
    try {
      const res = await fetch('/api/clube-ingresso/import-all-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: liveSearchQuery.trim() || undefined,
          state: liveSearchState !== 'Todos' ? liveSearchState : 'SP',
          city: liveSearchCity !== 'Todas' && liveSearchCity !== 'Todos' ? liveSearchCity : undefined,
          rhythm: liveSearchRhythm !== 'Todos' ? liveSearchRhythm : undefined,
          defaultCategory: searchTargetCategory !== 'auto' ? searchTargetCategory : undefined,
          maxEvents: 80,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Erro ao importar eventos da busca');
      }

      showToast(json.message || `${json.addedCount} eventos adicionados à Quarentena!`);
      if (onNavigateToLiberarEventos && (json.addedCount ?? 0) > 0) {
        setTimeout(() => onNavigateToLiberarEventos(json.addedCount), 450);
      } else {
        await handleSearchLive(0, false);
      }
    } catch (err: any) {
      showToast(err.message || 'Erro ao importar eventos.', 'error');
    } finally {
      setIsImportingAllQuery(false);
    }
  };

  const handleParseUrl = async (urlToParse?: string) => {
    const targetUrl = (urlToParse || clubeUrl).trim();
    if (!targetUrl) {
      setParseError('Informe o link do evento do Clube do Ingresso.');
      return;
    }

    setIsLoadingUrl(true);
    setParseError(null);
    try {
      const res = await fetch('/api/clube-ingresso/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Não foi possível extrair os dados do evento');
      }

      const p = json.data;
      setPreviewEvent({
        id: `imp-cdi-${Date.now()}`,
        origem: 'clube_ingresso',
        urlOrigem: p.urlOrigem,
        title: p.titulo,
        description: p.descricao,
        category: p.categoriaSugerida || 'Shows',
        date: p.dataEvento,
        time: p.horario || '20:00',
        locationName: p.localNome,
        address: p.endereco,
        city: p.cidade,
        state: p.estado,
        imageUrl: p.imagemUrl,
        organizer: p.organizador,
        price: p.preco,
        isGratuito: p.isGratuito,
        ticketUrl: p.linkIngressos,
        status: 'quarentena',
      });
      showToast('Dados do Clube do Ingresso extraídos! Revise abaixo e salve na Quarentena.');
    } catch (err: any) {
      setParseError(err.message || 'Erro ao extrair dados do Clube do Ingresso');
    } finally {
      setIsLoadingUrl(false);
    }
  };

  const handleProcessBatchUrls = async () => {
    const urls = batchUrls
      .split('\n')
      .map((u) => u.trim())
      .filter((u) => u.startsWith('http://') || u.startsWith('https://'));

    if (urls.length === 0) {
      setParseError('Cole ao menos um link válido do Clube do Ingresso (um por linha).');
      return;
    }

    setIsLoadingUrl(true);
    setParseError(null);
    let successCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < urls.length; i++) {
      setBatchProgress(`Processando ${i + 1} de ${urls.length}...`);
      try {
        const res = await fetch('/api/clube-ingresso/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: urls[i] }),
        });
        const json = await res.json();
        if (res.ok && json.success && json.data) {
          const p = json.data;
          const saveRes = await fetch('/api/imported-events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: `imp-cdi-${Date.now()}-${i}`,
              origem: 'clube_ingresso',
              urlOrigem: p.urlOrigem,
              title: p.titulo,
              description: p.descricao,
              category: p.categoriaSugerida || 'Shows',
              date: p.dataEvento,
              time: p.horario || '20:00',
              locationName: p.localNome,
              address: p.endereco,
              city: p.cidade,
              state: p.estado,
              imageUrl: p.imagemUrl,
              organizer: p.organizador,
              price: p.preco,
              isGratuito: p.isGratuito,
              ticketUrl: p.linkIngressos,
            }),
          });
          if (saveRes.ok) {
            successCount++;
          } else {
            skippedCount++;
          }
        } else {
          skippedCount++;
        }
      } catch {
        skippedCount++;
      }
    }

    setIsLoadingUrl(false);
    setBatchProgress(null);
    setBatchUrls('');
    setIsBatchMode(false);
    showToast(
      `Importação por links concluída! ${successCount} adicionados à Quarentena${skippedCount > 0 ? ` (${skippedCount} ignorados/bloqueados pelo filtro)` : ''}.`
    );
    if (onNavigateToLiberarEventos && successCount > 0) {
      setTimeout(() => onNavigateToLiberarEventos(successCount), 450);
    }
  };

  const handleSavePreviewToQuarantine = async () => {
    if (!previewEvent || !previewEvent.title) return;
    try {
      const res = await fetch('/api/imported-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...previewEvent, origem: 'clube_ingresso' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao salvar na quarentena');

      setPreviewEvent(null);
      setClubeUrl('');
      showToast(
        json.count === 0 && json.skippedCount > 0
          ? 'Este evento já existia ou foi bloqueado pelo Filtro de Importação.'
          : 'Evento do Clube do Ingresso enviado para a Quarentena!',
        json.count === 0 ? 'info' : 'success'
      );
      if (onNavigateToLiberarEventos && (json.count ?? 0) > 0) {
        setTimeout(() => onNavigateToLiberarEventos(json.count), 450);
      }
    } catch (err: any) {
      showToast(err.message || 'Erro ao salvar evento.', 'error');
    }
  };

  const handleSaveAndApprovePreview = async () => {
    if (!previewEvent || !previewEvent.title) return;
    try {
      const resSave = await fetch('/api/imported-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...previewEvent, origem: 'clube_ingresso' }),
      });
      const saveJson = await resSave.json();
      if (!resSave.ok) throw new Error(saveJson.error || 'Erro ao registrar evento');
      const realId = saveJson.items?.[0]?.id;
      if (!realId) {
        showToast('Evento bloqueado pelo Filtro de Importação ou já existente.', 'info');
        return;
      }

      const resApprove = await fetch(`/api/imported-events/${realId}/approve`, {
        method: 'POST',
      });
      const approveJson = await resApprove.json();
      if (!resApprove.ok || !approveJson.success) {
        throw new Error(approveJson.error || 'Erro ao aprovar evento');
      }

      if (approveJson.event) {
        saveEventToFirestore(approveJson.event).catch(() => {});
        onEventApproved?.(approveJson.event);
      }

      setPreviewEvent(null);
      setClubeUrl('');
      showToast('Evento do Clube do Ingresso liberado no aplicativo!');
    } catch (err: any) {
      showToast(err.message || 'Erro ao liberar evento.', 'error');
    }
  };

  const availableCities = TOP_CITIES_BY_STATE[liveSearchState] || ['Todas'];
  const allCategories = Array.from(
    new Set([...categories, ...RHYTHM_OPTIONS.filter((r) => r !== 'Todos')])
  );

  return (
    <div className="max-w-6xl mx-auto py-2 sm:py-4 space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-200">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/80 border border-fuchsia-500/35 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-2xl bg-fuchsia-500/15 border border-fuchsia-500/35 flex items-center justify-center text-fuchsia-300 shrink-0">
            <Ticket className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              Importar Clube do Ingresso
            </h3>
            <p className="text-xs sm:text-sm text-slate-400">
              Busque eventos reais de São Paulo no Clube do Ingresso obedecendo automaticamente o Filtro de Importação.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-rose-300 font-semibold">
                <Ban className="w-3 h-3" />
                <span>Filtro de Importação ativo ({ignoredWordsCount} termos bloqueados)</span>
              </span>
              {blockedByFilterCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 font-semibold">
                  <Filter className="w-3 h-3" />
                  <span>{blockedByFilterCount} ocultados pelo filtro nesta busca</span>
                </span>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer self-start sm:self-center"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar ao Menu</span>
        </button>
      </div>

      {/* Toast de feedback */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : statusMessage.type === 'error'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* BLOCO 1: Busca ao Vivo e Seleção Manual */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-fuchsia-400" />
              <span>Busca ao Vivo no Clube do Ingresso</span>
            </h4>
            <p className="text-xs text-slate-400">
              Todos os resultados já vêm filtrados pelas palavras ignoradas cadastradas no Filtro de Importação.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleSearchLive(0, false, true)}
            disabled={isSearchingLive}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer disabled:opacity-50 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSearchingLive ? 'animate-spin' : ''}`} />
            <span>Atualizar lista</span>
          </button>
        </div>

        {/* Filtros de busca */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={liveSearchQuery}
              onChange={(e) => setLiveSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearchLive(0, false);
              }}
              placeholder="Buscar artista, local ou estilo (ex: pagode, samba, flashback)..."
              className="w-full h-10 pl-9 pr-3 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-fuchsia-500/60"
            />
          </div>

          <select
            value={liveSearchRhythm}
            onChange={(e) => setLiveSearchRhythm(e.target.value)}
            className="h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-fuchsia-500/60"
            title="Ritmo / Categoria"
          >
            {RHYTHM_OPTIONS.map((r) => (
              <option key={r} value={r} className="bg-slate-950 text-white">
                {r === 'Todos' ? 'Todos os Ritmos' : r}
              </option>
            ))}
          </select>

          <select
            value={liveSearchState}
            onChange={(e) => {
              setLiveSearchState(e.target.value);
              setLiveSearchCity('Todas');
            }}
            className="h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-fuchsia-500/60"
            title="Estado"
          >
            {BRAZILIAN_STATES.map((st) => (
              <option key={st.uf} value={st.uf} className="bg-slate-950 text-white">
                {st.uf === 'Todos' ? 'Todos os Estados' : `${st.uf} - ${st.name}`}
              </option>
            ))}
          </select>

          <select
            value={liveSearchCity}
            onChange={(e) => setLiveSearchCity(e.target.value)}
            className="h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-fuchsia-500/60"
            title="Cidade"
          >
            <option value="Todas" className="bg-slate-950 text-white">
              Todas as Cidades
            </option>
            {availableCities
              .filter((c) => c !== 'Todas')
              .map((c) => (
                <option key={c} value={c} className="bg-slate-950 text-white">
                  {c}
                </option>
              ))}
          </select>
        </div>

        {/* Barra de ações */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSearchLive(0, false)}
              disabled={isSearchingLive}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {isSearchingLive ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>{isSearchingLive ? 'Buscando...' : 'Buscar no Clube do Ingresso'}</span>
            </button>

            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <span>Salvar como:</span>
              <select
                value={searchTargetCategory}
                onChange={(e) => setSearchTargetCategory(e.target.value)}
                className="h-9 px-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-200"
              >
                <option value="auto">Categoria Automática</option>
                {allCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectableResults.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAllSearch}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                {selectedSearchIds.length >= selectableResults.length ? (
                  <CheckSquare className="w-3.5 h-3.5 text-fuchsia-400" />
                ) : (
                  <Square className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>
                  {selectedSearchIds.length >= selectableResults.length
                    ? 'Desmarcar Todos'
                    : `Selecionar Visíveis (${selectableResults.length})`}
                </span>
              </button>
            )}

            {selectedSearchIds.length > 0 && (
              <button
                type="button"
                onClick={handleImportSelectedBatch}
                disabled={isImportingSearchBatch}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isImportingSearchBatch ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>
                  {isImportingSearchBatch
                    ? 'Importando...'
                    : `Importar Selecionados (${selectedSearchIds.length})`}
                </span>
              </button>
            )}

            {hasSearchedOnce && (liveSearchTotal ?? 0) > 0 && (
              <button
                type="button"
                onClick={handleImportAllQuery}
                disabled={isImportingAllQuery}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isImportingAllQuery ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{isImportingAllQuery ? 'Importando...' : 'Importar Todos da Busca'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Resumo dos resultados */}
        {hasSearchedOnce && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1 border-t border-slate-800/80">
            <span>
              Encontrados <strong className="text-white">{liveSearchTotal ?? 0}</strong> eventos liberados pelo Filtro de Importação
              {blockedByFilterCount > 0 ? ` (${blockedByFilterCount} bloqueados automaticamente)` : ''}.
            </span>
            <span>
              Exibindo {liveSearchResults.length} de {liveSearchTotal ?? liveSearchResults.length}
            </span>
          </div>
        )}

        {/* Grade de resultados */}
        {isSearchingLive ? (
          <div className="py-12 text-center text-slate-400 text-sm flex flex-col items-center gap-2">
            <RefreshCw className="w-6 h-6 text-fuchsia-400 animate-spin" />
            <span>Consultando eventos no Clube do Ingresso e aplicando Filtro de Importação...</span>
          </div>
        ) : liveSearchResults.length === 0 ? (
          <div className="py-10 text-center text-slate-400 text-sm bg-slate-950/50 rounded-xl border border-slate-800/80">
            Nenhum evento encontrado com esses filtros após aplicar o Filtro de Importação.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {liveSearchResults.map((ev) => {
                const key = ev.ticketUrl || ev.title;
                const isSelected = selectedSearchIds.includes(key);
                const alreadyInDb = Boolean(ev.alreadyImported);

                return (
                  <div
                    key={key}
                    onClick={() => {
                      if (!alreadyInDb) toggleSearchSelection(key);
                    }}
                    className={`rounded-xl border overflow-hidden transition-all flex flex-col ${
                      alreadyInDb
                        ? 'bg-slate-950/60 border-slate-800/70 opacity-75'
                        : isSelected
                          ? 'bg-fuchsia-950/30 border-fuchsia-400 shadow-md shadow-fuchsia-500/15 cursor-pointer'
                          : 'bg-slate-950/80 border-slate-800 hover:border-fuchsia-500/50 cursor-pointer'
                    }`}
                  >
                    <div className="relative h-40 bg-slate-900 overflow-hidden">
                      <img
                        src={ev.imageUrl}
                        alt={ev.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                      <div className="absolute top-2 left-2 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-slate-950/90 border border-fuchsia-500/40 text-fuchsia-300 text-[10px] font-bold">
                          {ev.category || ev.rhythm || 'Shows'}
                        </span>
                      </div>
                      <div className="absolute top-2 right-2">
                        {alreadyInDb ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/90 text-slate-950 text-[10px] font-black uppercase">
                            {ev.statusInDb === 'aprovado' ? 'Já no App' : 'Na Quarentena'}
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center justify-center w-6 h-6 rounded-lg border ${
                              isSelected
                                ? 'bg-fuchsia-500 border-fuchsia-300 text-slate-950'
                                : 'bg-slate-950/80 border-slate-600 text-slate-300'
                            }`}
                          >
                            {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <h5 className="text-xs sm:text-sm font-bold text-white line-clamp-2 mb-1.5">
                          {ev.title}
                        </h5>
                        <div className="space-y-1 text-[11px] text-slate-400">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                            <span>
                              {ev.date ? ev.date.split('-').reverse().join('/') : 'Data a confirmar'}
                              {ev.time ? ` • ${ev.time}` : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span className="truncate">
                              {ev.locationName}
                              {ev.city ? ` (${ev.city} - ${ev.state || 'SP'})` : ''}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">Clube do Ingresso</span>
                        <a
                          href={ev.ticketUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-fuchsia-400 hover:underline font-semibold"
                        >
                          <span>Abrir</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {liveSearchPage + 1 < liveSearchPages && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={isLoadingMoreSearch}
                  onClick={() => handleSearchLive(liveSearchPage + 1, true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMoreSearch ? 'animate-spin' : ''}`} />
                  <span>{isLoadingMoreSearch ? 'Carregando mais...' : 'Carregar mais eventos'}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* BLOCO 2: Importação por Link Individual ou Lote de Links */}
      <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <Link2 className="w-4 h-4 text-fuchsia-400" />
            <span>Importar por Link do Clube do Ingresso</span>
          </h4>
          <button
            type="button"
            onClick={() => setIsBatchMode((prev) => !prev)}
            className="text-xs font-semibold text-fuchsia-400 hover:underline cursor-pointer"
          >
            {isBatchMode ? 'Voltar para link único' : 'Importar vários links (lote)'}
          </button>
        </div>

        {!isBatchMode ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={clubeUrl}
              onChange={(e) => setClubeUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleParseUrl();
              }}
              placeholder="https://www.clubedoingresso.com/evento/..."
              className="flex-1 h-10 px-3 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-fuchsia-500/60"
            />
            <button
              type="button"
              onClick={() => handleParseUrl()}
              disabled={isLoadingUrl || !clubeUrl.trim()}
              className="h-10 px-5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isLoadingUrl ? 'Extraindo...' : 'Ler Link'}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <textarea
              rows={4}
              value={batchUrls}
              onChange={(e) => setBatchUrls(e.target.value)}
              placeholder={'Cole um link por linha:\nhttps://www.clubedoingresso.com/evento/...'}
              className="w-full p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-fuchsia-500/60"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">{batchProgress || 'Links bloqueados pelo Filtro de Importação serão ignorados automaticamente.'}</span>
              <button
                type="button"
                onClick={handleProcessBatchUrls}
                disabled={isLoadingUrl || !batchUrls.trim()}
                className="h-10 px-5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {isLoadingUrl ? 'Importando...' : 'Importar Links'}
              </button>
            </div>
          </div>
        )}

        {parseError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-300 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {/* Pré-visualização de link extraído */}
        {previewEvent && (
          <div className="rounded-2xl bg-slate-950/90 border border-fuchsia-500/40 p-4 space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              {previewEvent.imageUrl && (
                <img
                  src={previewEvent.imageUrl}
                  alt={previewEvent.title || 'Cartaz'}
                  referrerPolicy="no-referrer"
                  className="w-full sm:w-40 h-44 object-cover rounded-xl border border-slate-800 shrink-0"
                />
              )}
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">Título</label>
                  <input
                    type="text"
                    value={previewEvent.title || ''}
                    onChange={(e) => setPreviewEvent({ ...previewEvent, title: e.target.value })}
                    className="w-full h-9 px-3 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Categoria</label>
                  <select
                    value={previewEvent.category || 'Shows'}
                    onChange={(e) => setPreviewEvent({ ...previewEvent, category: e.target.value })}
                    className="w-full h-9 px-2.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                  >
                    {allCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Data</label>
                    <input
                      type="date"
                      value={previewEvent.date || ''}
                      onChange={(e) => setPreviewEvent({ ...previewEvent, date: e.target.value })}
                      className="w-full h-9 px-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white [color-scheme:dark]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Horário</label>
                    <input
                      type="text"
                      value={previewEvent.time || '20:00'}
                      onChange={(e) => setPreviewEvent({ ...previewEvent, time: e.target.value })}
                      className="w-full h-9 px-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Local</label>
                  <input
                    type="text"
                    value={previewEvent.locationName || ''}
                    onChange={(e) => setPreviewEvent({ ...previewEvent, locationName: e.target.value })}
                    className="w-full h-9 px-3 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Cidade / UF</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={previewEvent.city || 'São Paulo'}
                      onChange={(e) => setPreviewEvent({ ...previewEvent, city: e.target.value })}
                      className="flex-1 h-9 px-3 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white"
                    />
                    <input
                      type="text"
                      value={previewEvent.state || 'SP'}
                      onChange={(e) => setPreviewEvent({ ...previewEvent, state: e.target.value.toUpperCase().slice(0, 2) })}
                      className="w-14 h-9 px-2 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white text-center"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setPreviewEvent(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSavePreviewToQuarantine}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Enviar para Quarentena</span>
              </button>
              <button
                type="button"
                onClick={handleSaveAndApprovePreview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Liberar Agora no App</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
