// server/clubeIngressoParser.ts
// Extrator especializado de dados de eventos do Clube do Ingresso (clubedoingresso.com)

export interface ParsedClubeIngressoEvent {
  origem: 'clube_ingresso';
  urlOrigem: string;
  titulo: string;
  descricao: string;
  categoriaSugerida: string;
  dataEvento: string; // YYYY-MM-DD
  horario: string; // HH:MM
  horarioFim?: string;
  localNome: string;
  endereco: string;
  cidade: string;
  estado: string; // UF
  latitude?: string;
  longitude?: string;
  imagemUrl: string;
  organizador: string;
  preco?: number;
  isGratuito: boolean;
  linkIngressos: string;
}

const ALLOWED_CLUBE_INGRESSO_HOSTS = new Set([
  'clubedoingresso.com',
  'www.clubedoingresso.com',
]);

const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7',
  Referer: 'https://www.clubedoingresso.com/',
};

export function validateClubeIngressoUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('URL do evento do Clube do Ingresso é obrigatória.');
  }
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    throw new Error('URL inválida. Informe um link completo do Clube do Ingresso.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Protocolo não permitido. Use um link HTTPS do Clube do Ingresso.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_CLUBE_INGRESSO_HOSTS.has(host)) {
    throw new Error('Somente links oficiais de clubedoingresso.com são permitidos.');
  }

  parsed.protocol = 'https:';
  parsed.username = '';
  parsed.password = '';
  return parsed.toString();
}

export function isValidClubeIngressoImage(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return false;
  if (
    trimmed.includes('logo.svg') ||
    trimmed.includes('placeholder') ||
    trimmed.includes('calendar.svg') ||
    trimmed.includes('location-marker.svg')
  ) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function decodeHtmlEntities(text: string): string {
  if (!text) return '';
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&aacute;/gi, 'á')
    .replace(/&agrave;/gi, 'à')
    .replace(/&atilde;/gi, 'ã')
    .replace(/&acirc;/gi, 'â')
    .replace(/&eacute;/gi, 'é')
    .replace(/&ecirc;/gi, 'ê')
    .replace(/&iacute;/gi, 'í')
    .replace(/&oacute;/gi, 'ó')
    .replace(/&otilde;/gi, 'õ')
    .replace(/&ocirc;/gi, 'ô')
    .replace(/&uacute;/gi, 'ú')
    .replace(/&ccedil;/gi, 'ç')
    .replace(/&Aacute;/gi, 'Á')
    .replace(/&Atilde;/gi, 'Ã')
    .replace(/&Eacute;/gi, 'É')
    .replace(/&Iacute;/gi, 'Í')
    .replace(/&Oacute;/gi, 'Ó')
    .replace(/&Otilde;/gi, 'Õ')
    .replace(/&Uacute;/gi, 'Ú')
    .replace(/&Ccedil;/gi, 'Ç')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 32 && n <= 65535 ? String.fromCharCode(n) : ' ';
    });
}

export function stripHtmlClube(html: string): string {
  if (!html) return '';
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function inferClubeIngressoCategory(title: string, desc: string = '', local: string = ''): string {
  const text = `${title} ${desc} ${local}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    text.includes('samba') ||
    text.includes('pagode') ||
    text.includes('feijoada') ||
    text.includes('cavaquinho') ||
    text.includes('partido alto') ||
    text.includes('fundo de quintal') ||
    text.includes('jorge arag') ||
    text.includes('pericles') ||
    text.includes('turma do pagode') ||
    text.includes('ferrugem') ||
    text.includes('thiaguinho') ||
    text.includes('dilsinho') ||
    text.includes('sorriso maroto') ||
    text.includes('terreirao') ||
    text.includes('bar templo') ||
    text.includes('carnaval') ||
    text.includes('escola de samba')
  ) {
    return 'Samba e Pagode';
  }

  if (
    text.includes('baile nostalgia') ||
    text.includes('nostalgia') ||
    text.includes('flashback') ||
    text.includes('flash back') ||
    text.includes('das antigas') ||
    text.includes('anos 70') ||
    text.includes('anos 80') ||
    text.includes('anos 90') ||
    text.includes('anos 2000') ||
    text.includes('disco dance') ||
    text.includes('the history') ||
    text.includes('limelight') ||
    text.includes('charme') ||
    text.includes('rod hanna') ||
    text.includes('kasino') ||
    text.includes('retro')
  ) {
    return 'Baile Nostalgia';
  }

  if (
    text.includes('terceira idade') ||
    text.includes('melhor idade') ||
    text.includes('danca de salao') ||
    text.includes('bolero') ||
    text.includes('seresta') ||
    text.includes('baile da saudade')
  ) {
    return 'Baile Terceira Idade';
  }

  if (
    text.includes('pe de serra') ||
    text.includes('triangulo') ||
    text.includes('zabumba') ||
    text.includes('sanfona') ||
    text.includes('luiz gonzaga') ||
    text.includes('rastape')
  ) {
    return 'Forró Pé de Serra';
  }

  if (
    text.includes('forro') ||
    text.includes('piseiro') ||
    text.includes('pisadinha') ||
    text.includes('calcinha preta') ||
    text.includes('mastruz') ||
    text.includes('ct n') ||
    text.includes('ctn')
  ) {
    return 'Forró';
  }

  if (
    text.includes('sertanejo') ||
    text.includes('modao') ||
    text.includes('rodeio') ||
    text.includes('rancho') ||
    text.includes('country') ||
    text.includes('villa country')
  ) {
    return 'Sertanejo';
  }

  if (
    text.includes('teatro') ||
    text.includes('stand up') ||
    text.includes('stand-up') ||
    text.includes('comedia') ||
    text.includes('comedy') ||
    text.includes('espetaculo') ||
    text.includes('musical') ||
    text.includes('peca teatral')
  ) {
    return 'Teatro';
  }

  if (
    text.includes('baile') ||
    text.includes('balada') ||
    text.includes('noite de gala') ||
    text.includes('sunset') ||
    text.includes('matine')
  ) {
    return 'Bailes';
  }

  if (
    text.includes('festa') ||
    text.includes('reveillon') ||
    text.includes('camarote') ||
    text.includes('open bar')
  ) {
    return 'Festas';
  }

  return 'Shows';
}

const MONTH_NAMES_PT: Record<string, string> = {
  janeiro: '01',
  jan: '01',
  fevereiro: '02',
  fev: '02',
  marco: '03',
  mar: '03',
  abril: '04',
  abr: '04',
  maio: '05',
  mai: '05',
  junho: '06',
  jun: '06',
  julho: '07',
  jul: '07',
  agosto: '08',
  ago: '08',
  setembro: '09',
  set: '09',
  outubro: '10',
  out: '10',
  novembro: '11',
  nov: '11',
  dezembro: '12',
  dez: '12',
};

export function getTodayIsoSp(): string {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

export function parseClubeDateString(rawText: string): { date: string; time?: string } {
  const todayIso = getTodayIsoSp();
  const currentYear = parseInt(todayIso.slice(0, 4), 10) || new Date().getFullYear();
  if (!rawText) return { date: todayIso };

  let time: string | undefined;
  const timeMatch = rawText.match(/(?:abertura|in[ií]cio|hor[aá]rio)?[:\s-]*(\d{1,2})[:h](\d{2})/i);
  if (timeMatch) {
    const hh = timeMatch[1].padStart(2, '0');
    const mm = timeMatch[2];
    if (Number(hh) <= 23 && Number(mm) <= 59) {
      time = `${hh}:${mm}`;
    }
  }

  // ISO: YYYY-MM-DD
  const isoMatch = rawText.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return { date: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`, time };
  }

  // BR: DD/MM/YYYY or DD/MM/YY
  const brMatch = rawText.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (brMatch) {
    const day = brMatch[1].padStart(2, '0');
    const month = brMatch[2].padStart(2, '0');
    let year = currentYear;
    if (brMatch[3]) {
      year = brMatch[3].length === 2 ? 2000 + parseInt(brMatch[3], 10) : parseInt(brMatch[3], 10);
    } else {
      const candidate = `${currentYear}-${month}-${day}`;
      if (candidate < todayIso) {
        year = currentYear + 1;
      }
    }
    return { date: `${year}-${month}-${day}`, time };
  }

  // Extenso: "Quinta, 31 de Dezembro de 2026"
  const norm = rawText
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const extMatch = norm.match(
    /(\d{1,2})\s*(?:de\s+)?(janeiro|jan|fevereiro|fev|marco|mar|abril|abr|maio|mai|junho|jun|julho|jul|agosto|ago|setembro|set|outubro|out|novembro|nov|dezembro|dez)(?:\s*(?:de\s+)?(20\d{2}))?/i
  );
  if (extMatch) {
    const day = extMatch[1].padStart(2, '0');
    const month = MONTH_NAMES_PT[extMatch[2].toLowerCase()] || '01';
    let year = extMatch[3] ? parseInt(extMatch[3], 10) : currentYear;
    if (!extMatch[3]) {
      const candidate = `${currentYear}-${month}-${day}`;
      if (candidate < todayIso) {
        year = currentYear + 1;
      }
    }
    return { date: `${year}-${month}-${day}`, time };
  }

  return { date: todayIso, time };
}

export function extractCityAndStateFromAddress(rawAddress: string): {
  address: string;
  city: string;
  state: string;
} {
  const clean = decodeHtmlEntities(rawAddress || '').replace(/\s+/g, ' ').trim();
  if (!clean) {
    return { address: '', city: 'São Paulo', state: 'SP' };
  }

  // Exemplos reais do Clube do Ingresso:
  // "Rua Severa, 212 - Vila Maria Baixa - São Paulo, SP"
  // "Avenida Atlântica, 4200 - Interlagos - São Paulo, SP"
  // "Estr. Armando Barbosa De Almeida, 6621 - Caceia - Mairiporã, SP"
  const cityUfMatch = clean.match(/(?:[-–—,]\s*|^)([^,\-–—]+?)\s*[,/-]\s*([A-Z]{2})\b\s*$/);
  if (cityUfMatch) {
    const cityPart = cityUfMatch[1].trim();
    const ufPart = cityUfMatch[2].trim().toUpperCase();
    return {
      address: clean,
      city: cityPart || 'São Paulo',
      state: ufPart || 'SP',
    };
  }

  const trailingCityMatch = clean.match(/[-–—]\s*([^,\-–—]+?)\s*$/);
  if (trailingCityMatch) {
    const candidate = trailingCityMatch[1].trim();
    if (candidate.length >= 3 && candidate.length <= 45) {
      return {
        address: clean,
        city: candidate,
        state: 'SP',
      };
    }
  }

  return { address: clean, city: 'São Paulo', state: 'SP' };
}

export async function parseClubeIngressoEventUrl(rawUrl: string): Promise<ParsedClubeIngressoEvent> {
  const safeUrl = validateClubeIngressoUrl(rawUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  let response: Response;
  try {
    response = await fetch(safeUrl, {
      headers: DEFAULT_HEADERS,
      redirect: 'follow',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error(
      `Não foi possível acessar a página do Clube do Ingresso (HTTP ${response.status}).`
    );
  }

  if (response.url) {
    validateClubeIngressoUrl(response.url);
  }

  const html = await response.text();

  const getMeta = (prop: string): string => {
    const escaped = prop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const r1 = new RegExp(`<meta\\s+[^>]*property=["']${escaped}["'][^>]*content=["']([^"']*)["']`, 'i');
    const r2 = new RegExp(`<meta\\s+[^>]*content=["']([^"']*)["'][^>]*property=["']${escaped}["']`, 'i');
    const r3 = new RegExp(`<meta\\s+[^>]*name=["']${escaped}["'][^>]*content=["']([^"']*)["']`, 'i');
    const r4 = new RegExp(`<meta\\s+[^>]*content=["']([^"']*)["'][^>]*name=["']${escaped}["']`, 'i');
    const m = html.match(r1) || html.match(r2) || html.match(r3) || html.match(r4);
    return m ? decodeHtmlEntities(m[1].trim()) : '';
  };

  // 1. Título
  const nameDivMatch = html.match(/class=["']nome["'][^>]*data-nome=["']([^"']+)["']/i)
    || html.match(/class=["']PageEvent__nameEvent["'][\s\S]*?<div[^>]*>([\s\S]*?)<\/div>/i);
  const ogTitle = getMeta('og:title');
  const titulo = stripHtmlClube(nameDivMatch?.[1] || ogTitle || '')
    .replace(/\s*[-|—]\s*Clube do Ingresso\s*$/i, '')
    .trim();

  // 2. Data e Horário
  const dateSelectMatch = html.match(
    /class=["']PageEvent__select["'][\s\S]*?class=["']PageEvent__desc["'][^>]*>([\s\S]*?)<\/div>/i
  );
  const rawDateBlock = stripHtmlClube(dateSelectMatch?.[1] || '');
  const parsedDate = parseClubeDateString(rawDateBlock || getMeta('og:description') || titulo);
  const dataEvento = parsedDate.date;
  let horario = parsedDate.time || '20:00';
  if (!parsedDate.time) {
    const fallbackTime = html.match(/(?:Abertura|In[ií]cio|Show)[:\s]+(\d{1,2})[:h](\d{2})/i);
    if (fallbackTime) {
      horario = `${fallbackTime[1].padStart(2, '0')}:${fallbackTime[2]}`;
    }
  }

  // 3. Local e Endereço
  const localBlockMatch = html.match(
    /class=["']PageEvent__local["'][\s\S]*?class=["']PageEvent__subTitle["'][^>]*>([\s\S]*?)<\/div>[\s\S]*?class=["']PageEvent__desc["'][^>]*>([\s\S]*?)<\/div>/i
  );
  const localNome = stripHtmlClube(localBlockMatch?.[1] || '') || 'Local a confirmar';
  const rawAddress = stripHtmlClube(localBlockMatch?.[2] || '');
  const { address: endereco, city: cidade, state: estado } = extractCityAndStateFromAddress(rawAddress);

  // 4. Organizador
  const orgMatch = html.match(
    /class=["']PageEvent__organizer[^"']*["'][\s\S]*?class=["']PageEvent__desc["'][^>]*>([\s\S]*?)<\/div>/i
  );
  const organizador = stripHtmlClube(orgMatch?.[1] || '') || localNome || 'Clube do Ingresso';

  // 5. Descrição
  const descBlockMatch = html.match(/class=["']EventDescricao["'][^>]*>([\s\S]*?)<\/div>/i);
  const rawDesc = stripHtmlClube(descBlockMatch?.[1] || getMeta('og:description') || '');
  const descricao = rawDesc.slice(0, 2400);

  // 6. Imagem (prioriza og:image que é 640x640 de alta qualidade)
  let imagemUrl = getMeta('og:image:secure_url') || getMeta('og:image');
  if (!isValidClubeIngressoImage(imagemUrl)) {
    const imgMatch = html.match(
      /class=["']PageEvent__image["'][\s\S]*?<img[^>]+src=["'](https?:\/\/[^"']+)["']/i
    );
    if (imgMatch && isValidClubeIngressoImage(imgMatch[1])) {
      imagemUrl = imgMatch[1].trim();
    }
  }

  // 7. Preço (meta product:price:amount, JSON-LD Product offers, ou texto R$)
  let preco = 0;
  let isGratuito = false;
  const metaPrice = getMeta('product:price:amount');
  if (metaPrice) {
    const pNum = parseFloat(metaPrice.replace(',', '.'));
    if (!isNaN(pNum) && pNum > 0) preco = pNum;
  }

  if (preco === 0) {
    const ldMatches = html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
    for (const m of ldMatches) {
      try {
        const parsedLd = JSON.parse(m[1].trim());
        const items = Array.isArray(parsedLd?.['@graph'])
          ? parsedLd['@graph']
          : Array.isArray(parsedLd)
            ? parsedLd
            : [parsedLd];
        const prices: number[] = [];
        for (const item of items) {
          const offer = item?.offers;
          const offerArr = Array.isArray(offer) ? offer : offer ? [offer] : [];
          for (const o of offerArr) {
            const pVal = parseFloat(String(o?.lowPrice ?? o?.price ?? '').replace(',', '.'));
            if (!isNaN(pVal) && pVal > 0) prices.push(pVal);
          }
        }
        if (prices.length > 0) {
          preco = Math.min(...prices);
          break;
        }
      } catch {
        // ignore malformed json-ld
      }
    }
  }

  const lowerSummary = `${titulo} ${descricao}`.toLowerCase();
  if (
    lowerSummary.includes('entrada gratuita') ||
    lowerSummary.includes('entrada franca') ||
    lowerSummary.includes('evento gratuito')
  ) {
    isGratuito = true;
    preco = 0;
  }

  const categoriaSugerida = inferClubeIngressoCategory(titulo, descricao, localNome);

  return {
    origem: 'clube_ingresso',
    urlOrigem: safeUrl,
    titulo: titulo || 'Evento Clube do Ingresso',
    descricao,
    categoriaSugerida,
    dataEvento,
    horario,
    localNome,
    endereco,
    cidade,
    estado,
    imagemUrl: isValidClubeIngressoImage(imagemUrl) ? imagemUrl : '',
    organizador,
    preco,
    isGratuito,
    linkIngressos: safeUrl,
  };
}
