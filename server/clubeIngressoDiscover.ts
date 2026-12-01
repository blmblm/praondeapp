// server/clubeIngressoDiscover.ts
// Varredura e busca ao vivo de eventos reais no Clube do Ingresso (clubedoingresso.com)

import {
  decodeHtmlEntities,
  inferClubeIngressoCategory,
  isValidClubeIngressoImage,
  parseClubeDateString,
  parseClubeIngressoEventUrl,
  stripHtmlClube,
} from './clubeIngressoParser.ts';

export interface ClubeIngressoLiveItem {
  id?: string;
  origem: 'clube_ingresso';
  rhythm: string;
  category: string;
  title: string;
  description: string;
  date: string;
  time: string;
  endTime?: string;
  locationName: string;
  address: string;
  city: string;
  state: string;
  price?: number;
  isGratuito: boolean;
  imageUrl: string;
  organizer: string;
  ticketUrl: string;
  urlOrigem: string;
  alreadyImported?: boolean;
  statusInDb?: 'quarentena' | 'aprovado' | 'descartado' | 'nenhum';
}

export interface ClubeIngressoSearchParams {
  query?: string;
  city?: string;
  state?: string;
  rhythm?: string;
  hitsPerPage?: number;
  page?: number;
}

export interface ClubeIngressoSearchResult {
  total: number;
  page: number;
  pages: number;
  hitsPerPage: number;
  events: ClubeIngressoLiveItem[];
}

const VALID_UFS = new Set([
  'ALL',
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS',
  'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC',
  'SP', 'SE', 'TO',
]);

const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
};

// Cache em memória curto (3 minutos) por UF para buscas rápidas na Central de Gerenciamento
const catalogCache = new Map<string, { fetchedAt: number; items: ClubeIngressoLiveItem[] }>();
const CACHE_TTL_MS = 3 * 60 * 1000;

function normalizeForMatch(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function guessCityFromCardText(localName: string, title: string, fallbackState: string): string {
  const combined = `${localName} ${title}`.toLowerCase();
  const knownSpCities: Array<[string, string]> = [
    ['campinas', 'Campinas'],
    ['guarulhos', 'Guarulhos'],
    ['santo andre', 'Santo André'],
    ['santo andré', 'Santo André'],
    ['sao bernardo', 'São Bernardo do Campo'],
    ['são bernardo', 'São Bernardo do Campo'],
    ['sao caetano', 'São Caetano do Sul'],
    ['são caetano', 'São Caetano do Sul'],
    ['osasco', 'Osasco'],
    ['sorocaba', 'Sorocaba'],
    ['santos', 'Santos'],
    ['praia grande', 'Praia Grande'],
    ['guaruja', 'Guarujá'],
    ['guarujá', 'Guarujá'],
    ['mairipora', 'Mairiporã'],
    ['mairiporã', 'Mairiporã'],
    ['itapecerica', 'Itapecerica da Serra'],
    ['barueri', 'Barueri'],
    ['alphaville', 'Barueri'],
    ['jundiai', 'Jundiaí'],
    ['jundiaí', 'Jundiaí'],
    ['ribeirao preto', 'Ribeirão Preto'],
    ['ribeirão preto', 'Ribeirão Preto'],
    ['sao jose dos campos', 'São José dos Campos'],
    ['são josé dos campos', 'São José dos Campos'],
    ['sao jose do rio preto', 'São José do Rio Preto'],
    ['são josé do rio preto', 'São José do Rio Preto'],
    ['piracicaba', 'Piracicaba'],
    ['bauru', 'Bauru'],
    ['atibaia', 'Atibaia'],
    ['mogi das cruzes', 'Mogi das Cruzes'],
    ['suzano', 'Suzano'],
    ['maua', 'Mauá'],
    ['mauá', 'Mauá'],
    ['diadema', 'Diadema'],
    ['cotia', 'Cotia'],
    ['taboao', 'Taboão da Serra'],
    ['taboão', 'Taboão da Serra'],
    ['indaiatuba', 'Indaiatuba'],
    ['americana', 'Americana'],
    ['jaguariuna', 'Jaguariúna'],
    ['jaguariúna', 'Jaguariúna'],
    ['itu', 'Itu'],
    ['braganca paulista', 'Bragança Paulista'],
    ['bragança paulista', 'Bragança Paulista'],
  ];

  for (const [needle, cityName] of knownSpCities) {
    if (combined.includes(needle)) {
      return cityName;
    }
  }

  return fallbackState === 'SP' ? 'São Paulo' : '';
}

function parseCardsFromHtml(html: string, stateUf: string): ClubeIngressoLiveItem[] {
  const items: ClubeIngressoLiveItem[] = [];
  const seenUrls = new Set<string>();
  const blocks = html.split('class="ItemCarrousel__content"');

  for (let i = 1; i < blocks.length; i++) {
    const chunk = blocks[i].slice(0, 2600);
    const hrefMatch = chunk.match(/href=["'](\/evento\/[^"']+)["']/i);
    if (!hrefMatch) continue;

    const relHref = hrefMatch[1].trim();
    const fullUrl = `https://www.clubedoingresso.com${relHref}`;
    if (seenUrls.has(fullUrl)) continue;
    seenUrls.add(fullUrl);

    const imgMatch =
      chunk.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["'][^>]*class=["'][^"']*ItemCarrousel__img/i) ||
      chunk.match(/class=["'][^"']*ItemCarrousel__img[^"']*["'][^>]*src=["'](https?:\/\/[^"']+)["']/i) ||
      chunk.match(/class=["']ItemCarrousel__imagem["'][\s\S]*?<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
    const imageUrl = imgMatch ? decodeHtmlEntities(imgMatch[1].trim()) : '';
    if (!isValidClubeIngressoImage(imageUrl)) continue;

    const altMatch = chunk.match(/<img[^>]+alt=["']([^"']+)["']/i);
    const nomeMatch = chunk.match(/class=["'][^"']*ItemCarrousel__nome[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const rawTitle = stripHtmlClube(nomeMatch?.[1] || altMatch?.[1] || '');
    if (!rawTitle) continue;

    const dataMatch = chunk.match(/class=["'][^"']*ItemCarrousel__data[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const rawData = stripHtmlClube(dataMatch?.[1] || '');
    const parsedDate = parseClubeDateString(rawData || rawTitle);

    const localMatch = chunk.match(/class=["'][^"']*ItemCarrousel__local[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const localName = stripHtmlClube(localMatch?.[1] || '') || 'Local a confirmar';

    const uf = stateUf === 'ALL' ? 'SP' : stateUf;
    const city = guessCityFromCardText(localName, rawTitle, uf) || (uf === 'SP' ? 'São Paulo' : '');
    const category = inferClubeIngressoCategory(rawTitle, '', localName);

    items.push({
      origem: 'clube_ingresso',
      rhythm: category,
      category,
      title: rawTitle,
      description: '',
      date: parsedDate.date,
      time: parsedDate.time || '20:00',
      locationName: localName,
      address: localName,
      city,
      state: uf,
      price: 0,
      isGratuito: false,
      imageUrl,
      organizer: localName || 'Produção',
      ticketUrl: fullUrl,
      urlOrigem: fullUrl,
    });
  }

  return items;
}

export async function fetchClubeIngressoCatalog(rawState?: string, forceRefresh: boolean = false): Promise<ClubeIngressoLiveItem[]> {
  const normalizedUf =
    rawState && rawState !== 'Todos' && rawState !== 'Todas'
      ? rawState.trim().toUpperCase()
      : 'SP';
  const safeUf = VALID_UFS.has(normalizedUf) ? normalizedUf : 'SP';

  const cached = catalogCache.get(safeUf);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.items;
  }

  let cookieHeader = '';
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 10000);
    try {
      const filterRes = await fetch('https://www.clubedoingresso.com/hotsite/filtrarEstados', {
        method: 'POST',
        headers: {
          ...DEFAULT_HEADERS,
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Requested-With': 'XMLHttpRequest',
          Referer: 'https://www.clubedoingresso.com/',
        },
        body: `filtrar_estado=${encodeURIComponent(safeUf)}`,
        signal: controller.signal,
      });

      const getSetCookieFn = (filterRes.headers as any).getSetCookie;
      const setCookies: string[] =
        typeof getSetCookieFn === 'function'
          ? getSetCookieFn.call(filterRes.headers)
          : [filterRes.headers.get('set-cookie')].filter(Boolean) as string[];
      if (setCookies.length > 0) {
        cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
      }
    } finally {
      clearTimeout(t);
    }
  } catch (err) {
    console.warn('[Clube do Ingresso] Aviso ao configurar filtro de estado:', err);
  }

  const listController = new AbortController();
  const listTimeout = setTimeout(() => listController.abort(), 15000);
  let html = '';
  try {
    const listRes = await fetch('https://www.clubedoingresso.com/todoseventos', {
      headers: {
        ...DEFAULT_HEADERS,
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      signal: listController.signal,
    });
    if (!listRes.ok) {
      throw new Error(`Clube do Ingresso respondeu HTTP ${listRes.status}`);
    }
    html = await listRes.text();
  } finally {
    clearTimeout(listTimeout);
  }

  const parsed = parseCardsFromHtml(html, safeUf);
  catalogCache.set(safeUf, { fetchedAt: Date.now(), items: parsed });
  return parsed;
}

export function filterClubeIngressoItems(
  items: ClubeIngressoLiveItem[],
  params: { query?: string; city?: string; rhythm?: string }
): ClubeIngressoLiveItem[] {
  const qNorm = normalizeForMatch(params.query || '');
  const cityNorm =
    params.city && params.city !== 'Todas' && params.city !== 'Todos'
      ? normalizeForMatch(params.city)
      : '';
  const rhythmNorm =
    params.rhythm && params.rhythm !== 'Todos' && params.rhythm !== 'Todas' && params.rhythm !== 'auto'
      ? normalizeForMatch(params.rhythm)
      : '';

  return items.filter((ev) => {
    if (rhythmNorm) {
      const evCat = normalizeForMatch(ev.rhythm || ev.category);
      const isShowMatch = (rhythmNorm === 'show' || rhythmNorm === 'shows') && (evCat === 'show' || evCat === 'shows');
      const isBaileMatch = (rhythmNorm === 'baile' || rhythmNorm === 'bailes') && (evCat === 'baile' || evCat === 'bailes');
      if (evCat !== rhythmNorm && !isShowMatch && !isBaileMatch) {
        return false;
      }
    }

    if (cityNorm) {
      const haystackCity = normalizeForMatch(`${ev.city} ${ev.locationName} ${ev.address} ${ev.title}`);
      if (!haystackCity.includes(cityNorm)) {
        return false;
      }
    }

    if (qNorm) {
      const haystack = normalizeForMatch(
        `${ev.title} ${ev.description} ${ev.locationName} ${ev.city} ${ev.category}`
      );
      const tokens = qNorm.split(/\s+/).filter((t) => t.length >= 2);
      if (tokens.length > 0 && !tokens.every((tok) => haystack.includes(tok))) {
        return false;
      }
    }

    return true;
  });
}

// Enriquece eventos com os dados completos da página individual (/evento/...) com concorrência limitada
export async function enrichClubeIngressoItems(
  items: ClubeIngressoLiveItem[],
  maxToEnrich: number = 40
): Promise<ClubeIngressoLiveItem[]> {
  const toProcess = items.slice(0, maxToEnrich);
  const untouched = items.slice(maxToEnrich);
  const enriched: ClubeIngressoLiveItem[] = new Array(toProcess.length);
  const CONCURRENCY = 5;
  let cursor = 0;

  const worker = async () => {
    while (cursor < toProcess.length) {
      const idx = cursor++;
      const base = toProcess[idx];
      try {
        const detail = await parseClubeIngressoEventUrl(base.ticketUrl);
        enriched[idx] = {
          ...base,
          title: detail.titulo || base.title,
          description: detail.descricao || base.description,
          category: detail.categoriaSugerida || base.category,
          rhythm: detail.categoriaSugerida || base.rhythm,
          date: detail.dataEvento || base.date,
          time: detail.horario || base.time,
          locationName: detail.localNome || base.locationName,
          address: detail.endereco || base.address,
          city: detail.cidade || base.city,
          state: detail.estado || base.state,
          price: detail.preco ?? base.price,
          isGratuito: detail.isGratuito,
          imageUrl: detail.imagemUrl || base.imageUrl,
          organizer: detail.organizador || base.organizer,
          ticketUrl: detail.linkIngressos || base.ticketUrl,
          urlOrigem: detail.urlOrigem || base.urlOrigem,
        };
      } catch {
        enriched[idx] = base;
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, toProcess.length) }, () => worker()));
  return [...enriched, ...untouched];
}

export async function searchClubeIngressoLiveEvents(
  params: ClubeIngressoSearchParams
): Promise<ClubeIngressoSearchResult> {
  const hitsPerPage = Math.min(Math.max(Number(params.hitsPerPage) || 20, 1), 100);
  const page = Math.max(Number(params.page) || 0, 0);

  const catalog = await fetchClubeIngressoCatalog(params.state || 'SP');
  const filtered = filterClubeIngressoItems(catalog, {
    query: params.query,
    city: params.city,
    rhythm: params.rhythm,
  });

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / hitsPerPage));
  const start = page * hitsPerPage;
  const slice = filtered.slice(start, start + hitsPerPage);

  return {
    total,
    page,
    pages,
    hitsPerPage,
    events: slice,
  };
}
