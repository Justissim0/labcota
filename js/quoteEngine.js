/**
 * LabCota — Motor de Cotação, Comparação e Compliance (Pure Vanilla JS)
 * Compatível com navegadores (`window.LabCotaEngine`) e Node.js (`module.exports`).
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'labcota_state_v1';
  const COLD_STORAGE = new Set(['2a8', 'menos20', 'menos80']);
  const VALID_TABS = new Set(['catalog', 'quote', 'suppliers', 'compliance']);
  const VALID_SCENARIOS = new Set(['optimized', 'fastest', 'singleSupplier']);
  const STOPWORDS = new Set([
    'de', 'da', 'do', 'das', 'dos', 'para', 'com', 'sem', 'em', 'na', 'no',
    'nas', 'nos', 'por', 'um', 'uma', 'os', 'as', 'e', 'ou', 'ao', 'a', 'o'
  ]);
  const STORAGE_LABELS = {
    ambiente: 'Temperatura ambiente (15°C a 25°C)',
    '2a8': 'Refrigerado (2°C a 8°C)',
    menos20: 'Congelado (-20°C)',
    menos80: 'Ultracongelado (-80°C)',
    na: 'Não se aplica'
  };
  const CONTROLLED_LABELS = {
    nenhum: '',
    PF: 'Polícia Federal (PF)',
    EB: 'Exército Brasileiro (EB)',
    ANVISA: 'ANVISA'
  };

  let memoryStorageFallback = null;

  const round2 = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0;
  };
  const isCold = (storage) => COLD_STORAGE.has(storage);
  const arr = (x) => (Array.isArray(x) ? x : []);

  const VALID_CATEGORIES = new Set(['reagentes', 'biologia', 'vidraria', 'insumos', 'equipamentos', 'servicos']);
  const VALID_STORAGE = new Set(['ambiente', '2a8', 'menos20', 'menos80', 'na']);
  const VALID_CONTROLLED = new Set(['nenhum', 'PF', 'EB', 'ANVISA']);
  const CATEGORY_VISUAL_DEFAULTS = {
    reagentes: 'bottle',
    biologia: 'dna-kit',
    vidraria: 'beaker',
    insumos: 'microtubes',
    equipamentos: 'balance',
    servicos: 'calibration'
  };

  function toSupplierMap(suppliers) {
    if (suppliers && !Array.isArray(suppliers)) return suppliers;
    const map = Object.create(null);
    for (const s of arr(suppliers)) {
      if (s && s.id) map[s.id] = s;
    }
    return map;
  }

  function slugifySupplier(str) {
    return String(str || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'fornecedor';
  }

  function buildCustomSupplier(offer) {
    const name = String(offer.customSupplierName || '').trim();
    if (!name) return null;
    const id = offer.supplierId || `custom-sup-${slugifySupplier(name)}`;
    const lead = Number(offer.leadDays);
    return {
      id,
      name,
      tradeName: name,
      cnpj: 'A confirmar',
      city: 'Brasil',
      state: 'BR',
      rating: 0,
      reviewCount: 0,
      avgLeadDays: Number.isFinite(lead) && lead > 0 ? lead : 5,
      freeShippingAbove: null,
      baseFreight: 0,
      coldChainFee: 0,
      minOrder: 0,
      certifications: [],
      contactEmail: '',
      contactWhatsapp: '',
      verified: false
    };
  }

  function resolveOfferSupplier(offer, supMap) {
    if (!offer || typeof offer !== 'object') return null;
    if (offer.supplierId && supMap[offer.supplierId]) return supMap[offer.supplierId];
    if (offer.customSupplierName && String(offer.customSupplierName).trim()) {
      return buildCustomSupplier(offer);
    }
    return null;
  }

  /** 1. Formata número em moeda brasileira (`R$ 1.234,56`) com segurança. */
  function formatBRL(value) {
    let n = Number(value);
    if (value === null || value === undefined || value === '' || !Number.isFinite(n)) n = 0;
    if (Object.is(n, -0) || Math.abs(n) < 0.005) n = 0;
    const neg = n < 0;
    const abs = Math.abs(n);
    let formatted;
    try {
      formatted = abs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch {
      const [intPart, decPart] = abs.toFixed(2).split('.');
      formatted = `${intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${decPart}`;
    }
    return `${neg ? '-R$ ' : 'R$ '}${formatted}`;
  }

  /** 2. Remove acentos/diacríticos (NFD), converte para minúsculas e faz trim. */
  function normalizeText(str) {
    if (str === null || str === undefined) return '';
    return String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  /** Normaliza unidades científicas (µ->u, vírgula decimal->ponto, `4 l`->`4l`). */
  function normalizeSci(str) {
    return normalizeText(str)
      .replace(/[µμ]/g, 'u')
      .replace(/(\d),(\d)/g, '$1.$2')
      .replace(/(\d)\s+(l|ml|ul|g|mg|kg|um|nm|bp)\b/g, '$1$2');
  }

  const tokenize = (str) => normalizeSci(str)
    .replace(/[^a-z0-9./-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  /** 3. Enriquece item de catálogo com objetos `supplier`, ordenação e métricas. */
  function getEnrichedItem(item, suppliers) {
    if (!item || typeof item !== 'object') return null;
    const supMap = toSupplierMap(suppliers);

    const offers = [];
    for (const o of arr(item.offers)) {
      if (!o || typeof o !== 'object') continue;
      const supplier = resolveOfferSupplier(o, supMap);
      if (!supplier) continue;
      offers.push({
        ...o,
        supplierId: o.supplierId || supplier.id,
        price: Number.isFinite(Number(o.price)) ? round2(o.price) : 0,
        leadDays: Number.isFinite(Number(o.leadDays)) ? Number(o.leadDays) : 0,
        inStock: Boolean(o.inStock),
        supplier
      });
    }

    offers.sort((a, b) =>
      (a.price - b.price) ||
      (a.leadDays - b.leadDays) ||
      ((b.inStock ? 1 : 0) - (a.inStock ? 1 : 0))
    );

    const offerCount = offers.length;
    const minPrice = offerCount ? offers[0].price : 0;
    const maxPrice = offerCount ? offers[offerCount - 1].price : 0;
    const sumPrice = offers.reduce((acc, o) => acc + o.price, 0);
    const avgPrice = offerCount ? round2(sumPrice / offerCount) : 0;
    const minLeadDays = offerCount ? Math.min(...offers.map((o) => o.leadDays)) : null;
    const maxSupplierRating = offerCount
      ? Math.max(...offers.map((o) => (Number.isFinite(Number(o.supplier.rating)) ? Number(o.supplier.rating) : 0)))
      : 0;
    const savingsPct = maxPrice > 0 && maxPrice > minPrice
      ? round2(((maxPrice - minPrice) / maxPrice) * 100)
      : 0;

    return {
      ...item,
      offers,
      bestOffer: offers[0] || null,
      minPrice,
      maxPrice,
      avgPrice,
      minLeadDays,
      offerCount,
      maxSupplierRating,
      savingsPct
    };
  }

  /** 4. Filtra e ordena itens do catálogo. */
  function filterCatalog(items, suppliers, filters) {
    const f = filters && typeof filters === 'object' ? filters : {};
    const supMap = toSupplierMap(suppliers);
    const q = normalizeSci(f.query || '');
    const qTokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const category = f.category || 'all';
    const grade = f.grade || 'all';
    const stockOnly = Boolean(f.stockOnly);
    const coldChain = Boolean(f.coldChain);
    const controlledFilter = f.controlledFilter || 'all';
    const supplierId = f.supplierId || 'all';
    const sortBy = f.sortBy || 'popular';

    const out = [];
    for (const raw of arr(items)) {
      const item = getEnrichedItem(raw, supMap);
      if (!item) continue;
      if (category !== 'all' && item.category !== category) continue;
      if (grade !== 'all' && item.grade !== grade) continue;
      if (stockOnly && !item.offers.some((o) => o.inStock === true)) continue;
      if (coldChain && !isCold(item.storage)) continue;

      const ctrl = item.controlled || 'nenhum';
      if (controlledFilter === 'none' && ctrl !== 'nenhum') continue;
      if (controlledFilter === 'controlled' && ctrl === 'nenhum') continue;
      if ((controlledFilter === 'PF' || controlledFilter === 'EB' || controlledFilter === 'ANVISA') && ctrl !== controlledFilter) continue;
      if (supplierId !== 'all' && !item.offers.some((o) => o.supplierId === supplierId)) continue;

      if (q) {
        const hay = normalizeSci([
          item.name, item.cas, item.catalogCode, item.subcategory, item.grade, item.summary,
          arr(item.tags).join(' '),
          arr(item.brandOptions).join(' '),
          ...item.offers.flatMap((o) => [o.sku, o.brand, o.supplier.name, o.supplier.tradeName])
        ].filter(Boolean).join(' '));
        if (!hay.includes(q) && !qTokens.every((t) => hay.includes(t))) continue;
      }
      out.push(item);
    }

    const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const qWordRe = q ? new RegExp(`(?:^|[^a-z0-9])${escRe(q)}(?:$|[^a-z0-9])`) : null;
    const relevanceCache = new Map();
    const getRelevance = (item) => {
      if (!q) return { tier: 0, pos: 0 };
      let cached = relevanceCache.get(item.id);
      if (cached) return cached;
      const casNorm = normalizeText(item.cas || '');
      const codeNorm = normalizeSci(item.catalogCode || '');
      const nameNorm = normalizeSci(item.name || '');
      let tier = 10;
      let pos = 9999;
      if (casNorm && casNorm === q) { tier = 100; pos = 0; }
      else if (codeNorm && codeNorm === q) { tier = 90; pos = 0; }
      else if (nameNorm === q) { tier = 80; pos = 0; }
      else if (nameNorm.startsWith(q)) { tier = 70; pos = 0; }
      else if (qWordRe && qWordRe.test(nameNorm)) { tier = 60; pos = nameNorm.indexOf(q); }
      else if (nameNorm.includes(q)) { tier = 50; pos = nameNorm.indexOf(q); }
      else if (qTokens.length > 1 && qTokens.every((t) => nameNorm.includes(t))) {
        tier = 40;
        pos = Math.min(...qTokens.map((t) => nameNorm.indexOf(t)));
      } else if (qTokens.length > 0 && qTokens.some((t) => nameNorm.includes(t))) {
        tier = 30;
        pos = Math.min(...qTokens.map((t) => { const idx = nameNorm.indexOf(t); return idx >= 0 ? idx : 9999; }));
      }
      cached = { tier, pos };
      relevanceCache.set(item.id, cached);
      return cached;
    };

    out.sort((a, b) => {
      if (sortBy === 'price_asc') {
        const d = (a.offerCount ? a.minPrice : Infinity) - (b.offerCount ? b.minPrice : Infinity);
        if (d) return d;
      } else if (sortBy === 'price_desc') {
        const d = (b.offerCount ? b.minPrice : -Infinity) - (a.offerCount ? a.minPrice : -Infinity);
        if (d) return d;
      } else if (sortBy === 'lead_asc') {
        const d = (a.minLeadDays ?? Infinity) - (b.minLeadDays ?? Infinity);
        if (d) return d;
        if (a.minPrice !== b.minPrice) return a.minPrice - b.minPrice;
      } else if (sortBy === 'rating_desc') {
        const d = (b.maxSupplierRating || 0) - (a.maxSupplierRating || 0);
        if (d) return d;
      } else if (q) {
        const ra = getRelevance(a);
        const rb = getRelevance(b);
        if (rb.tier !== ra.tier) return rb.tier - ra.tier;
        if (ra.pos !== rb.pos) return ra.pos - rb.pos;
      }
      return ((Number(b.popularScore) || 0) - (Number(a.popularScore) || 0)) ||
        String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
    });

    return out;
  }

  /** 5. Estado padrão da aplicação. */
  function createDefaultState() {
    return {
      activeTab: 'catalog',
      activeScenario: 'optimized',
      projectMeta: {
        title: '', researcher: '', institution: '', cep: '',
        agency: 'FAPESP', processNumber: '', rubric: '', budget: 15000
      },
      basket: [],
      userProducts: [],
      complianceChecks: {},
      activeComplianceAgency: 'FAPESP',
      filters: {
        query: '', category: 'all', grade: 'all', stockOnly: false,
        coldChain: false, controlledFilter: 'all', supplierId: 'all', sortBy: 'popular'
      }
    };
  }

  /** Cesta inicial com 4 itens realistas (prioriza protocolo `hplc-rp`). */
  function getStarterBasket(catalogItems, protocols) {
    const items = arr(catalogItems);
    const byId = Object.create(null);
    for (const it of items) if (it && it.id) byId[it.id] = it;

    const chosen = [];
    const seen = new Set();
    const push = (itemId, qty = 1) => {
      if (!itemId || seen.has(itemId) || (items.length && !byId[itemId])) return;
      seen.add(itemId);
      chosen.push({ id: `starter-${itemId}`, itemId, qty: Math.max(1, parseInt(qty, 10) || 1), selectedSupplierId: null, justification: '' });
    };

    const hplc = arr(protocols).find((p) => p && p.id === 'hplc-rp');
    if (hplc && Array.isArray(hplc.items)) {
      for (const entry of hplc.items) {
        if (chosen.length >= 4) break;
        if (entry && entry.itemId) push(entry.itemId, entry.qty);
      }
    }

    if (chosen.length < 4 && items.length) {
      for (const cas of ['75-05-8', '67-56-1', '7732-18-5']) {
        if (chosen.length >= 4) break;
        const found = items.find((it) => it && it.cas === cas);
        if (found) push(found.id, cas === '75-05-8' ? 2 : 1);
      }
      for (const it of items) {
        if (chosen.length >= 4) break;
        if (it && it.id) push(it.id, 1);
      }
    } else if (!chosen.length) {
      [['reag-acn-hplc', 2], ['reag-meoh-hplc', 2], ['reag-h2o-lcms', 2], ['ins-filtro-ptfe', 1]]
        .forEach(([id, q]) => push(id, q));
    }
    return chosen;
  }

  function mergeState(raw) {
    const def = createDefaultState();
    if (!raw || typeof raw !== 'object') return def;
    const pm = raw.projectMeta && typeof raw.projectMeta === 'object' ? raw.projectMeta : {};
    const fl = raw.filters && typeof raw.filters === 'object' ? raw.filters : {};
    const budget = Number(pm.budget);
    return {
      activeTab: VALID_TABS.has(raw.activeTab) ? raw.activeTab : def.activeTab,
      activeScenario: VALID_SCENARIOS.has(raw.activeScenario) ? raw.activeScenario : def.activeScenario,
      projectMeta: {
        title: typeof pm.title === 'string' ? pm.title : '',
        researcher: typeof pm.researcher === 'string' ? pm.researcher : '',
        institution: typeof pm.institution === 'string' ? pm.institution : '',
        cep: typeof pm.cep === 'string' ? pm.cep : '',
        agency: typeof pm.agency === 'string' ? pm.agency : def.projectMeta.agency,
        processNumber: typeof pm.processNumber === 'string' ? pm.processNumber : '',
        rubric: typeof pm.rubric === 'string' ? pm.rubric : '',
        budget: Number.isFinite(budget) && budget >= 0 ? budget : def.projectMeta.budget
      },
      basket: Array.isArray(raw.basket)
        ? raw.basket.filter((e) => e && typeof e === 'object' && (e.isCustom || e.itemId))
        : [],
      userProducts: Array.isArray(raw.userProducts)
        ? raw.userProducts.filter((p) => p && typeof p === 'object' && p.id && p.name)
        : [],
      complianceChecks: raw.complianceChecks && typeof raw.complianceChecks === 'object' && !Array.isArray(raw.complianceChecks)
        ? { ...raw.complianceChecks }
        : {},
      activeComplianceAgency: typeof raw.activeComplianceAgency === 'string' && raw.activeComplianceAgency.trim()
        ? raw.activeComplianceAgency.trim()
        : def.activeComplianceAgency,
      filters: {
        query: typeof fl.query === 'string' ? fl.query : '',
        category: typeof fl.category === 'string' ? fl.category : 'all',
        grade: typeof fl.grade === 'string' ? fl.grade : 'all',
        stockOnly: Boolean(fl.stockOnly),
        coldChain: Boolean(fl.coldChain),
        controlledFilter: typeof fl.controlledFilter === 'string' ? fl.controlledFilter : 'all',
        supplierId: typeof fl.supplierId === 'string' ? fl.supplierId : 'all',
        sortBy: typeof fl.sortBy === 'string' ? fl.sortBy : 'popular'
      }
    };
  }

  /** 6. Carrega/salva estado em `localStorage` com `try/catch` e fallback em memória. */
  function loadState() {
    let raw = null;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        raw = window.localStorage.getItem(STORAGE_KEY);
      }
    } catch { raw = null; }
    if (!raw) raw = memoryStorageFallback;
    if (!raw) return createDefaultState();
    try { return mergeState(JSON.parse(raw)); } catch { return createDefaultState(); }
  }

  function saveState(state) {
    let serialized;
    try { serialized = JSON.stringify(mergeState(state)); } catch { return false; }
    memoryStorageFallback = serialized;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, serialized);
        return true;
      }
    } catch { return false; }
    return false;
  }

  function inferUnit(text) {
    const n = normalizeSci(text);
    if (/\b(kit|kits)\b/.test(n)) return 'kit';
    if (/\b(cx|caixa|caixas)\b/.test(n)) return 'cx';
    if (/\b(pct|pacote|pacotes)\b/.test(n)) return 'pct';
    if (/\b(fr|frasco|frascos)\b/.test(n)) return 'fr';
    if (/\b(calibracao|manutencao|servico|sequenciamento|coleta)\b/.test(n)) return 'serviço';
    return 'un';
  }

  function parseLineQty(rawLine) {
    const line = String(rawLine || '').trim().replace(/^(?:[-*•]+|\d+[.)])\s+/, '').trim();
    if (!line) return { text: '', qty: 1 };
    const clamp = (n) => Math.max(1, Math.min(9999, parseInt(n, 10) || 1));
    let m;
    if ((m = line.match(/^(\d{1,4})\s*(?:un|und|unid|fr|cx|pct|kit)?\s*[xX×]\s+(.+)$/))) {
      return { text: m[2].trim(), qty: clamp(m[1]) };
    }
    if ((m = line.match(/^(.+?)\s+[xX×]\s*(\d{1,4})\s*(?:un|und|unid|fr|cx|pct|pcts|kit|kits|pcs|pçs)?$/i))) {
      return { text: m[1].trim(), qty: clamp(m[2]) };
    }
    if ((m = line.match(/^(.+?)(?:\s+[-–—]\s*|\s*[;|,]\s*)(?:qtd\.?|qty\.?|qte\.?)?\s*[:=]?\s*(\d{1,4})\s*(?:un|und|unid|fr|cx|pct|pcts|kit|kits|pcs|pçs)?$/i))) {
      return { text: m[1].trim(), qty: clamp(m[2]) };
    }
    if ((m = line.match(/^(.+?)\s+(?:qtd|qty|qte)\.?\s*[:=]?\s*(\d{1,4})\s*$/i))) {
      return { text: m[1].trim(), qty: clamp(m[2]) };
    }
    if ((m = line.match(/^(.+?)\s*\(\s*(\d{1,4})\s*(?:un|und|unid|fr|cx|pct|kit)?\s*\)\s*$/i))) {
      return { text: m[1].trim(), qty: clamp(m[2]) };
    }
    if ((m = line.match(/^(.+\S)\s+(\d{1,4})\s*(?:un|und|unid|fr|cx|pct|pcts|kit|kits|pcs|pçs|pc)\.?$/i))) {
      const txt = m[1].trim();
      if (/[a-zA-ZÀ-ÿ]/.test(txt) && !/[-–—/:.,#]$/.test(txt)) {
        return { text: txt, qty: clamp(m[2]) };
      }
    }
    if ((m = line.match(/^(.+\S)\s+(\d{1,2})$/))) {
      const txt = m[1].trim();
      const n = parseInt(m[2], 10);
      const lastWord = normalizeText((txt.split(/\s+/).pop() || '').replace(/\.$/, ''));
      const specPrefixes = /^(?:iso|nbr|astm|usp|acs|ph|ref|cod|cat|lote|modelo|mod|serie|lei|rdc|portaria|placa|microplaca|elisa|pcr|tubo|frasco|balao|classe|tipo|grau|no|nr|nº)$/;
      if (
        n >= 1 && n <= 50 &&
        /[a-zA-ZÀ-ÿ]/.test(txt) &&
        !/[-–—/:.,#]$/.test(txt) &&
        !specPrefixes.test(lastWord)
      ) {
        return { text: txt, qty: clamp(n) };
      }
    }
    return { text: line, qty: 1 };
  }

  /** 7. Interpreta listas coladas e faz matching contra o catálogo. */
  function parseQuickList(rawText, catalogItems) {
    const matched = [];
    const custom = [];
    if (typeof rawText !== 'string' || !rawText.trim()) return { matched, custom };

    const prepared = arr(catalogItems).map((item) => {
      const nameNorm = normalizeSci(item.name || '');
      const codeNorm = normalizeSci(item.catalogCode || '');
      return {
        item,
        casNorm: normalizeText(item.cas || ''),
        codeNorm,
        nameNorm,
        nameTokens: tokenize(nameNorm),
        haystack: normalizeSci([
          item.name, item.catalogCode, item.subcategory, item.grade,
          arr(item.tags).join(' '), item.cas, arr(item.brandOptions).join(' '), item.unit
        ].filter(Boolean).join(' '))
      };
    });

    for (const orig of rawText.split(/\r?\n/)) {
      const rawLine = orig.trim();
      if (!rawLine || rawLine.startsWith('//') || rawLine.startsWith('#')) continue;
      const { text: queryText, qty } = parseLineQty(rawLine);
      if (!queryText) continue;

      const queryNorm = normalizeSci(queryText);
      const casMatch = queryText.match(/\b(\d{2,7}-\d{2}-\d)\b/);
      const casValue = casMatch ? casMatch[1] : null;
      const qTokens = tokenize(queryText);

      let bestScore = 0;
      let bestItem = null;

      for (const p of prepared) {
        let score = 0;
        if (casValue && p.casNorm && p.casNorm === casValue) {
          score = 100;
        } else if (p.codeNorm && queryNorm === p.codeNorm) {
          score = 95;
        } else if (p.codeNorm && p.codeNorm.length >= 4 && queryNorm.includes(p.codeNorm)) {
          score = 88;
        } else if (p.nameNorm && queryNorm === p.nameNorm) {
          score = 95;
        } else {
          if (p.nameNorm && queryNorm.length >= 4) {
            if (p.nameNorm.includes(queryNorm)) score += 52;
            else if (queryNorm.includes(p.nameNorm)) score += 48;
          }
          if (qTokens.length) {
            let nameHits = 0;
            let anyHits = 0;
            for (const t of qTokens) {
              const inName = p.nameNorm.includes(t) ||
                (t.length >= 4 && p.nameTokens.some((nt) => t.includes(nt)));
              if (inName) { nameHits++; anyHits++; }
              else if (p.haystack.includes(t)) { anyHits++; }
            }
            score += (nameHits / qTokens.length) * 46 + (anyHits / qTokens.length) * 20;
            if (p.nameTokens.length && nameHits > 0) {
              score += Math.min(1, nameHits / p.nameTokens.length) * 16;
            }
          }
        }
        if (score > bestScore) { bestScore = score; bestItem = p.item; }
      }

      const finalScore = Math.min(100, Math.round(bestScore));
      if (bestItem && finalScore >= 32) {
        matched.push({
          itemId: bestItem.id, qty, rawLine, score: finalScore,
          confidence: finalScore >= 75 ? 'high' : finalScore >= 52 ? 'medium' : 'low'
        });
      } else {
        custom.push({ customName: queryText, customUnit: inferUnit(queryText), qty, rawLine });
      }
    }
    return { matched, custom };
  }

  const pickFastest = (offers) => offers.reduce((best, o) => {
    if (!best) return o;
    if (o.leadDays !== best.leadDays) return o.leadDays < best.leadDays ? o : best;
    if (o.inStock !== best.inStock) return o.inStock ? o : best;
    return o.price < best.price ? o : best;
  }, null);

  const findOffer = (offers, supId) => (supId ? offers.find((o) => o.supplierId === supId) || null : null);

  function finalizeScenario(key, label, subtitle, assignments, extra = {}) {
    const bySup = Object.create(null);
    const lines = [];
    let subtotal = 0;
    let avgGrandTotal = 0;
    let maxLeadDays = 0;
    let customCount = 0;

    for (const a of assignments) {
      if (a.isCustom) {
        customCount++;
        const est = round2(a.unitPrice);
        const lineTotal = round2(est * a.qty);
        subtotal += lineTotal;
        avgGrandTotal += lineTotal;
        lines.push({
          basketId: a.basketId, itemId: null, isCustom: true, name: a.name, unit: a.unit,
          qty: a.qty, chosenOffer: null, supplier: null, unitPrice: est, lineTotal,
          leadDays: 0, userOverride: false, uncoveredFallback: false,
          justification: a.justification || '', avgUnitPrice: est, lineSavings: 0
        });
        continue;
      }

      const offer = a.chosenOffer;
      const sup = offer ? offer.supplier : null;
      const unitPrice = offer ? round2(offer.price) : 0;
      const lineTotal = round2(unitPrice * a.qty);
      const avgUnitPrice = round2(a.item.avgPrice || unitPrice);
      const avgLineTotal = round2(avgUnitPrice * a.qty);
      const leadDays = offer ? offer.leadDays : 0;

      subtotal += lineTotal;
      avgGrandTotal += avgLineTotal;
      if (leadDays > maxLeadDays) maxLeadDays = leadDays;

      if (sup && sup.id) {
        if (!bySup[sup.id]) {
          bySup[sup.id] = { supplierId: sup.id, supplier: sup, itemCount: 0, subtotal: 0, hasColdChain: false, leadDaysMax: 0 };
        }
        const b = bySup[sup.id];
        b.itemCount++;
        b.subtotal += lineTotal;
        if (isCold(a.item.storage)) b.hasColdChain = true;
        if (leadDays > b.leadDaysMax) b.leadDaysMax = leadDays;
      }

      lines.push({
        basketId: a.basketId, itemId: a.item.id, isCustom: false, name: a.item.name,
        unit: a.item.unit || 'un', qty: a.qty, chosenOffer: offer, supplier: sup,
        unitPrice, lineTotal, leadDays, userOverride: Boolean(a.userOverride),
        uncoveredFallback: Boolean(a.uncoveredFallback), justification: a.justification || '',
        avgUnitPrice, lineSavings: round2(avgLineTotal - lineTotal)
      });
    }

    let freight = 0;
    let coldChain = 0;
    const supplierBreakdown = Object.values(bySup).map((b) => {
      const sup = b.supplier;
      const sub = round2(b.subtotal);
      const rawThresh = sup.freeShippingAbove;
      const thresh = (rawThresh === null || rawThresh === undefined || rawThresh === '') ? NaN : Number(rawThresh);
      const freeShippingApplied = Number.isFinite(thresh) && thresh >= 0 && sub >= thresh;
      const supFreight = freeShippingApplied ? 0 : round2(Number.isFinite(Number(sup.baseFreight)) ? Number(sup.baseFreight) : 0);
      const missingForFreeShipping = freeShippingApplied ? 0 : round2(Math.max(0, (Number.isFinite(thresh) ? thresh : 0) - sub));
      const coldChainFee = b.hasColdChain ? round2(Number(sup.coldChainFee) || 0) : 0;
      const minOrder = round2(Number(sup.minOrder) || 0);
      const total = round2(sub + supFreight + coldChainFee);
      freight += supFreight;
      coldChain += coldChainFee;
      return {
        supplierId: b.supplierId, supplier: sup, itemCount: b.itemCount, subtotal: sub,
        freight: supFreight, coldChainFee, total, freeShippingApplied, missingForFreeShipping,
        hasColdChain: b.hasColdChain, belowMinOrder: minOrder > 0 && sub < minOrder,
        minOrder, leadDaysMax: b.leadDaysMax
      };
    }).sort((a, b) => b.total - a.total);

    subtotal = round2(subtotal);
    freight = round2(freight);
    coldChain = round2(coldChain);
    avgGrandTotal = round2(avgGrandTotal);
    const grandTotal = round2(subtotal + freight + coldChain);
    const savingsVsAvg = round2(avgGrandTotal - grandTotal);

    return {
      key, label, subtitle, lines, subtotal, freight, coldChain, grandTotal, avgGrandTotal,
      savingsVsAvg, savingsPct: avgGrandTotal > 0 ? round2((savingsVsAvg / avgGrandTotal) * 100) : 0,
      productSavingsVsAvg: round2(avgGrandTotal - subtotal),
      maxLeadDays, supplierCount: supplierBreakdown.length, supplierBreakdown, customCount,
      ...extra
    };
  }

  function normalizeBasket(basket, catalogItems, supMap) {
    const itemMap = Object.create(null);
    for (const raw of arr(catalogItems)) {
      const en = getEnrichedItem(raw, supMap);
      if (en && en.id) itemMap[en.id] = en;
    }
    const entries = [];
    arr(basket).forEach((e, idx) => {
      if (!e || typeof e !== 'object') return;
      const qty = Math.max(1, parseInt(e.qty, 10) || 1);
      const basketId = e.id || (e.isCustom ? `custom-${idx}` : `${e.itemId}-${idx}`);
      if (e.isCustom) {
        const est = Number(e.customEstPrice);
        entries.push({
          basketId, isCustom: true,
          name: String(e.customName || 'Item personalizado').trim(),
          unit: String(e.customUnit || 'un').trim() || 'un',
          unitPrice: Number.isFinite(est) && est >= 0 ? round2(est) : 0,
          qty, justification: String(e.justification || '').trim()
        });
        return;
      }
      const item = itemMap[e.itemId];
      if (!item || !item.offerCount) return;
      entries.push({ basketId, isCustom: false, item, qty, selectedSupplierId: e.selectedSupplierId || null, justification: String(e.justification || '').trim() });
    });
    return entries;
  }

  function pickSingleSupplier(entries) {
    const cat = entries.filter((e) => !e.isCustom);
    if (!cat.length) return { supplierId: null, coveredCount: 0, catalogCount: 0, uncoveredCount: 0 };

    const candidates = new Set();
    for (const e of cat) for (const o of e.item.offers) candidates.add(o.supplierId);

    let best = null;
    for (const supId of candidates) {
      let covered = 0;
      const assignments = cat.map((e) => {
        const supOffer = findOffer(e.item.offers, supId);
        if (supOffer) covered++;
        return { basketId: e.basketId, isCustom: false, item: e.item, qty: e.qty, chosenOffer: supOffer || e.item.offers[0], justification: e.justification };
      });
      const sc = finalizeScenario('eval', '', '', assignments);
      const found = sc.supplierBreakdown.find((b) => b.supplierId === supId);
      const rating = found && found.supplier ? Number(found.supplier.rating) || 0 : 0;
      if (!best || covered > best.covered ||
        (covered === best.covered && sc.grandTotal < best.grandTotal) ||
        (covered === best.covered && sc.grandTotal === best.grandTotal && sc.maxLeadDays < best.maxLeadDays) ||
        (covered === best.covered && sc.grandTotal === best.grandTotal && sc.maxLeadDays === best.maxLeadDays && rating > best.rating)) {
        best = { supplierId: supId, covered, grandTotal: sc.grandTotal, maxLeadDays: sc.maxLeadDays, rating };
      }
    }
    return { supplierId: best.supplierId, coveredCount: best.covered, catalogCount: cat.length, uncoveredCount: cat.length - best.covered };
  }

  function buildWarnings(entries, optimized, singleSupplier, supMap) {
    const warnings = [];
    const pf = [], eb = [], anvisa = [], cold = [];
    for (const e of entries) {
      if (e.isCustom || !e.item) continue;
      if (e.item.controlled === 'PF') pf.push(e.item.name);
      else if (e.item.controlled === 'EB') eb.push(e.item.name);
      else if (e.item.controlled === 'ANVISA') anvisa.push(e.item.name);
      if (isCold(e.item.storage)) cold.push(e.item.name);
    }
    if (pf.length) warnings.push({ type: 'controlled', severity: 'warning', title: 'Itens controlados pela Polícia Federal (PF)', message: `${pf.length} item(ns) exigem licença/CLF vigente: ${pf.join(', ')}.` });
    if (eb.length) warnings.push({ type: 'controlled', severity: 'warning', title: 'Itens controlados pelo Exército (EB)', message: `${eb.length} item(ns) exigem registro CR/SFPC vigente: ${eb.join(', ')}.` });
    if (anvisa.length) warnings.push({ type: 'controlled', severity: 'info', title: 'Itens com requisito sanitário ANVISA', message: `${anvisa.length} item(ns) exigem documentação ANVISA: ${anvisa.join(', ')}.` });
    if (cold.length) warnings.push({ type: 'cold', severity: 'info', title: 'Cadeia fria necessária', message: `${cold.length} item(ns) exigem envio refrigerado/congelado (${cold.join(', ')}). A taxa é cobrada uma única vez por fornecedor.` });

    for (const b of optimized.supplierBreakdown) {
      if (b.belowMinOrder) {
        const name = (b.supplier && (b.supplier.tradeName || b.supplier.name)) || b.supplierId;
        warnings.push({
          type: 'min_order', severity: 'warning',
          title: `Pedido mínimo não atingido — ${name}`,
          message: `Subtotal de ${formatBRL(b.subtotal)} está abaixo do mínimo de ${formatBRL(b.minOrder)} (faltam ${formatBRL(round2(b.minOrder - b.subtotal))}).`
        });
      }
    }

    const outOfStock = optimized.lines.filter((l) => !l.isCustom && l.chosenOffer && !l.chosenOffer.inStock);
    if (outOfStock.length) {
      warnings.push({
        type: 'stock', severity: 'warning',
        title: 'Itens sob encomenda no cenário otimizado',
        message: `${outOfStock.length} item(ns) sem pronta entrega na menor oferta: ${outOfStock.map((l) => l.name).join(', ')}.`
      });
    }

    if (singleSupplier.uncoveredCount > 0 && singleSupplier.primarySupplierId) {
      const sup = singleSupplier.primarySupplier || findSupplierInEntries(singleSupplier.primarySupplierId, entries, supMap);
      const name = sup ? (sup.tradeName || sup.name) : singleSupplier.primarySupplierId;
      warnings.push({
        type: 'coverage', severity: 'info',
        title: 'Cobertura parcial no Fornecedor Único',
        message: `${name} cobre ${singleSupplier.coveredCount} de ${singleSupplier.catalogCount} itens; ${singleSupplier.uncoveredCount} restante(s) foram complementados pela menor oferta.`
      });
    }
    return warnings;
  }

  function findSupplierInEntries(supId, entries, supMap) {
    if (!supId) return null;
    if (supMap[supId]) return supMap[supId];
    for (const e of entries) {
      if (e.isCustom || !e.item) continue;
      const match = e.item.offers.find((o) => o.supplierId === supId);
      if (match && match.supplier) return match.supplier;
    }
    return null;
  }

  /** 8. Calcula os 3 cenários (`optimized`, `fastest`, `singleSupplier`) e `warnings`. */
  function computeScenarios(basket, catalogItems, suppliers) {
    const supMap = toSupplierMap(suppliers);
    const entries = normalizeBasket(basket, catalogItems, supMap);

    const optLines = entries.map((e) => {
      if (e.isCustom) return e;
      const ov = findOffer(e.item.offers, e.selectedSupplierId);
      return { ...e, chosenOffer: ov || e.item.offers[0], userOverride: Boolean(ov), uncoveredFallback: false };
    });
    const fastLines = entries.map((e) => (e.isCustom ? e : { ...e, chosenOffer: pickFastest(e.item.offers), userOverride: false, uncoveredFallback: false }));

    const sp = pickSingleSupplier(entries);
    const singleLines = entries.map((e) => {
      if (e.isCustom) return e;
      const o = findOffer(e.item.offers, sp.supplierId);
      return { ...e, chosenOffer: o || e.item.offers[0], userOverride: false, uncoveredFallback: !o };
    });

    const primarySup = findSupplierInEntries(sp.supplierId, entries, supMap);
    const optimized = finalizeScenario('optimized', 'Menor Preço Otimizado', 'Combina a oferta mais econômica por item (respeita suas escolhas manuais).', optLines);
    const fastest = finalizeScenario('fastest', 'Menor Prazo', 'Prioriza entregas mais rápidas e pronta disponibilidade em estoque.', fastLines);
    const singleSupplier = finalizeScenario(
      'singleSupplier',
      'Fornecedor Único',
      primarySup
        ? `Concentra ${sp.coveredCount}/${sp.catalogCount} itens em ${primarySup.tradeName || primarySup.name} para simplificar frete e faturamento.`
        : 'Consolida o pedido em um único fornecedor para reduzir fretes e burocracia.',
      singleLines,
      { primarySupplierId: sp.supplierId, primarySupplier: primarySup, coveredCount: sp.coveredCount, catalogCount: sp.catalogCount, uncoveredCount: sp.uncoveredCount }
    );

    return { optimized, fastest, singleSupplier, warnings: buildWarnings(entries, optimized, singleSupplier, supMap) };
  }

  const pickScenario = (scenarios, key) => (key && VALID_SCENARIOS.has(key) && scenarios[key] ? scenarios[key] : scenarios.optimized);

  /** 9. Mapa Comparativo formal com até 3 fornecedores distintos (garante oferta escolhida). */
  function buildComparativeMap(basket, catalogItems, suppliers, scenarioKey) {
    const supMap = toSupplierMap(suppliers);
    const scenario = pickScenario(computeScenarios(basket, catalogItems, suppliers), scenarioKey);
    const enrichedMap = Object.create(null);
    for (const raw of arr(catalogItems)) {
      const en = getEnrichedItem(raw, supMap);
      if (en && en.id) enrichedMap[en.id] = en;
    }

    return scenario.lines.map((line) => {
      if (line.isCustom) {
        return {
          basketId: line.basketId, itemId: null, isCustom: true, name: line.name, cas: null, catalogCode: null,
          grade: '', category: 'personalizado', totalOffers: 0,
          unit: line.unit, qty: line.qty, storage: 'na', controlled: 'nenhum', offers: [null, null, null],
          chosenIndex: -1, chosenOffer: null, supplier: null, chosenUnitPrice: line.unitPrice,
          chosenLineTotal: line.lineTotal, avgPrice: line.avgUnitPrice, savings: 0,
          justification: line.justification || 'Item personalizado'
        };
      }
      const item = enrichedMap[line.itemId];
      const seen = new Set();
      const distinct = [];
      for (const o of arr(item ? item.offers : [])) {
        if (!o || !o.supplierId || seen.has(o.supplierId)) continue;
        seen.add(o.supplierId);
        distinct.push(o);
      }
      const totalOffers = distinct.length;
      const slots = distinct.slice(0, 3);
      const chosenSupId = line.chosenOffer ? line.chosenOffer.supplierId : null;
      if (chosenSupId && !slots.some((o) => o.supplierId === chosenSupId)) {
        const chosen = distinct.find((o) => o.supplierId === chosenSupId);
        if (chosen) {
          if (slots.length >= 3) slots[2] = chosen;
          else slots.push(chosen);
          slots.sort((a, b) => a.price - b.price);
        }
      }
      const chosenIndex = chosenSupId ? slots.findIndex((o) => o.supplierId === chosenSupId) : -1;
      while (slots.length < 3) slots.push(null);

      return {
        basketId: line.basketId, itemId: line.itemId, isCustom: false, name: line.name,
        cas: item ? item.cas || null : null, catalogCode: item ? item.catalogCode || null : null,
        ncm: item ? item.ncm || null : null,
        grade: item ? item.grade || '' : '', category: item ? item.category || '' : '', totalOffers,
        unit: line.unit, qty: line.qty, storage: item ? item.storage || 'na' : 'na',
        controlled: item ? item.controlled || 'nenhum' : 'nenhum', offers: slots, chosenIndex,
        chosenOffer: line.chosenOffer, supplier: line.supplier, chosenUnitPrice: line.unitPrice,
        chosenLineTotal: line.lineTotal, avgPrice: line.avgUnitPrice, savings: line.lineSavings,
        justification: line.justification || ''
      };
    });
  }

  /** 10. Gera minutas RFQ em português (e-mail e WhatsApp) agrupadas por fornecedor. */
  function generateSupplierRFQs(basket, catalogItems, suppliers, projectMeta, scenarioKey) {
    const meta = projectMeta && typeof projectMeta === 'object' ? projectMeta : {};
    const supMap = toSupplierMap(suppliers);
    const scenario = pickScenario(computeScenarios(basket, catalogItems, suppliers), scenarioKey);
    const itemMap = Object.create(null);
    for (const it of arr(catalogItems)) if (it && it.id) itemMap[it.id] = it;

    const linesBySup = Object.create(null);
    for (const l of scenario.lines) {
      if (l.isCustom || !l.supplier || !l.supplier.id) continue;
      (linesBySup[l.supplier.id] ||= []).push(l);
    }

    const rawTitle = typeof meta.title === 'string' ? meta.title.trim() : '';
    const rawResearcher = typeof meta.researcher === 'string' ? meta.researcher.trim() : '';
    const rawInstitution = typeof meta.institution === 'string' ? meta.institution.trim() : '';
    const rawCep = typeof meta.cep === 'string' ? meta.cep.trim() : '';
    const rawAgency = typeof meta.agency === 'string' ? meta.agency.trim() : '';
    const rawProcess = typeof meta.processNumber === 'string' ? meta.processNumber.trim() : '';
    const rawRubric = typeof meta.rubric === 'string' ? meta.rubric.trim() : '';

    const missingMeta = [];
    if (!rawTitle) missingMeta.push('Título do projeto');
    if (!rawResearcher) missingMeta.push('Pesquisador(a) responsável');
    if (!rawInstitution) missingMeta.push('Instituição');
    if (!rawCep) missingMeta.push('CEP de entrega');
    if (!rawProcess) missingMeta.push('Nº do Processo / Edital');

    const title = rawTitle || 'Aquisição de Materiais Laboratoriais';
    const researcher = rawResearcher || '[Informar pesquisador(a)]';
    const institution = rawInstitution || '[Não informada]';
    const cep = rawCep || '[Não informado]';
    const agency = rawAgency || 'Recursos Próprios';

    return scenario.supplierBreakdown.map((b) => {
      const sup = b.supplier || supMap[b.supplierId];
      const supName = (sup && (sup.tradeName || sup.name)) || b.supplierId;
      const supFullName = (sup && sup.name) || supName;
      const supCnpj = sup && sup.cnpj ? sup.cnpj : '';
      const supLines = linesBySup[b.supplierId] || [];
      let hasPF = false;
      let hasEB = false;

      const emailItems = [];
      const waItems = [];
      supLines.forEach((line, idx) => {
        const raw = itemMap[line.itemId] || {};
        const refs = [];
        if (raw.cas) refs.push(`CAS: ${raw.cas}`);
        if (line.chosenOffer && line.chosenOffer.sku) refs.push(`SKU: ${line.chosenOffer.sku}`);
        if (line.chosenOffer && line.chosenOffer.brand) refs.push(`Marca ref.: ${line.chosenOffer.brand}`);
        const notes = [];
        if (isCold(raw.storage)) notes.push(`Cadeia fria: ${STORAGE_LABELS[raw.storage] || raw.storage}`);
        if (raw.controlled && raw.controlled !== 'nenhum') {
          notes.push(`Controlado: ${CONTROLLED_LABELS[raw.controlled] || raw.controlled}`);
          if (raw.controlled === 'PF') hasPF = true;
          if (raw.controlled === 'EB') hasEB = true;
        }
        emailItems.push(
          `${idx + 1}. ${line.name}${refs.length ? ` (${refs.join(' | ')})` : ''}\n   Quantidade: ${line.qty} ${line.unit} | Preço ref.: ${formatBRL(line.unitPrice)}` +
          (notes.length ? `\n   Observações: ${notes.join(' • ')}` : '')
        );
        const waRefs = [];
        if (raw.cas) {
          waRefs.push(`CAS ${raw.cas}`);
        } else {
          if (line.chosenOffer && line.chosenOffer.sku) waRefs.push(`SKU ${line.chosenOffer.sku}`);
          if (line.chosenOffer && line.chosenOffer.brand) waRefs.push(`Ref.: ${line.chosenOffer.brand}`);
        }
        waItems.push(`• ${line.qty} ${line.unit} — ${line.name}${waRefs.length ? ` (${waRefs.join(' / ')})` : ''}`);
      });

      const ctrlList = [...(hasPF ? ['Polícia Federal (PF)'] : []), ...(hasEB ? ['Exército Brasileiro (EB)'] : [])];
      const emailSubject = `Solicitação de Orçamento Formal — ${title} (${agency}${rawProcess ? ` • Proc. ${rawProcess}` : ''})`;
      const emailBody = [
        `Prezados, equipe comercial da ${supName},`,
        ...(supCnpj ? [`Destinatário: ${supFullName} — CNPJ: ${supCnpj}`] : []),
        '',
        'Solicitamos orçamento formal em PDF para os itens abaixo, destinados a projeto de pesquisa científica:',
        '',
        `• Projeto: ${title}`,
        `• Pesquisador(a) responsável: ${researcher}`,
        `• Instituição: ${institution}`,
        `• Agência de fomento: ${agency}`,
        ...(rawProcess ? [`• Nº do Processo / Edital: ${rawProcess}`] : []),
        ...(rawRubric ? [`• Rubrica / Natureza da despesa: ${rawRubric}`] : []),
        `• CEP de entrega: ${cep}`,
        '',
        'ITENS SOLICITADOS:',
        emailItems.join('\n\n'),
        ctrlList.length ? `\nATENÇÃO REGULATÓRIA: Contém itens controlados (${ctrlList.join(' e ')}). Favor informar requisitos de licença (CLF/CR) para faturamento e transporte.\n` : '',
        `Para fins de prestação de contas (${agency}), gentileza informar na proposta formal em PDF:`,
        '- Razão social, CNPJ completo e dados do vendedor;',
        '- NCM de cada item e alíquotas aplicáveis;',
        ...(rawProcess ? [`- Inclusão do Nº do Processo (${rawProcess}) na proposta e futura NF-e;`] : []),
        `- Valor do frete${b.hasColdChain ? ' e taxa de cadeia fria' : ''} para o CEP ${cep};`,
        '- Prazo de entrega e disponibilidade em estoque;',
        '- Validade da proposta (mín. 30 dias) e condições de faturamento;',
        '- Prazo sugerido para envio da proposta: até 5 dias úteis.',
        '',
        `Estimativa de referência: Produtos ${formatBRL(b.subtotal)} | Frete ${b.freight === 0 ? 'Grátis' : formatBRL(b.freight)}${b.coldChainFee > 0 ? ` | Cadeia fria ${formatBRL(b.coldChainFee)}` : ''} | Total est. ${formatBRL(b.total)}.`,
        '',
        'Atenciosamente,',
        rawResearcher || '[Nome do(a) pesquisador(a)]',
        ...(rawInstitution ? [rawInstitution] : [])
      ].join('\n');

      const waMetaLine = [
        `*Fomento:* ${agency}`,
        ...(rawProcess ? [`*Proc.:* ${rawProcess}`] : []),
        ...(rawRubric ? [`*Rubrica:* ${rawRubric}`] : []),
        `*CEP:* ${cep}`
      ].join(' | ');

      const whatsappText = [
        `Olá, equipe ${supName}! Podem enviar orçamento formal em PDF para *${title}*?`,
        ...(supCnpj ? [`*Destinatário:* ${supFullName} (CNPJ ${supCnpj})`] : []),
        `*Instituição:* ${institution} | *Responsável:* ${researcher}`,
        waMetaLine,
        '',
        '*Itens:*',
        ...waItems,
        ...(ctrlList.length ? [`*Obs.:* Contém itens controlados (${ctrlList.join(' / ')}).`] : []),
        ...(b.hasColdChain ? ['*Obs.:* Exige transporte em cadeia fria.'] : []),
        '',
        `Favor incluir na proposta: NCM, prazo de entrega, frete, validade e CNPJ completo${rawProcess ? ` (com menção ao Proc. ${rawProcess} na proposta/NF-e)` : ''}. Prazo sugerido para envio: até 5 dias úteis. Obrigado(a)!`
      ].join('\n');

      return {
        supplierId: b.supplierId, supplier: sup, itemCount: b.itemCount,
        subtotal: b.subtotal, freight: b.freight, coldChainFee: b.coldChainFee,
        estimatedTotal: b.total, emailSubject, emailBody, whatsappText,
        missingMeta: [...missingMeta]
      };
    });
  }

  const csvEsc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const decBR = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0).toFixed(2).replace('.', ',');

  /** 11. Exporta Mapa Comparativo em CSV UTF-8 BOM (`\uFEFF`) separado por `;`. */
  function exportComparativeCSV(basket, catalogItems, suppliers, projectMeta, scenarioKey) {
    const meta = projectMeta && typeof projectMeta === 'object' ? projectMeta : {};
    const scenario = pickScenario(computeScenarios(basket, catalogItems, suppliers), scenarioKey);
    const mapRows = buildComparativeMap(basket, catalogItems, suppliers, scenario.key);
    let dateStr;
    try { dateStr = new Date().toLocaleDateString('pt-BR'); } catch { dateStr = new Date().toISOString().slice(0, 10); }

    const rows = [
      ['LabCota — Mapa Comparativo de Cotações (Catálogo de Referência)'],
      ['Projeto', meta.title || 'Não informado'],
      ['Pesquisador(a)', meta.researcher || 'Não informado'],
      ['Instituição', meta.institution || 'Não informada'],
      ['Agência de Fomento', meta.agency || 'Não informada'],
      ['Nº Processo / Edital', meta.processNumber || 'Não informado'],
      ['Rubrica / Natureza', meta.rubric || 'Não informada'],
      ['CEP de Entrega', meta.cep || 'Não informado'],
      ['Cenário', scenario.label],
      ['Data de Emissão', dateStr],
      [],
      [
        'Item', 'CAS', 'Código', 'Grau / Pureza', 'NCM (a confirmar)', 'Qtd', 'Unidade',
        'Fornecedor 1', 'CNPJ Forn. 1', 'Preço Unit. 1 (R$)', 'Validade 1 (dias)',
        'Fornecedor 2', 'CNPJ Forn. 2', 'Preço Unit. 2 (R$)', 'Validade 2 (dias)',
        'Fornecedor 3', 'CNPJ Forn. 3', 'Preço Unit. 3 (R$)', 'Validade 3 (dias)',
        'Fornecedor Escolhido', 'CNPJ Escolhido', 'Marca/SKU Escolhido', 'Validade Escolhida (dias)',
        'Preço Unit. Escolhido (R$)', 'Total Item (R$)', 'Preço Médio (R$)',
        'Economia vs. Média (R$)', 'Prazo (dias)', 'Justificativa'
      ],
      ...mapRows.map((r) => {
        const [o0, o1, o2] = r.offers;
        const supName = (o) => (o && o.supplier ? (o.supplier.tradeName || o.supplier.name) : '');
        const supCnpj = (o) => (o && o.supplier && o.supplier.cnpj ? o.supplier.cnpj : '');
        const validDays = (o) => (o && o.validityDays ? o.validityDays : '');
        const brandSku = r.chosenOffer
          ? [r.chosenOffer.brand, r.chosenOffer.sku ? `SKU ${r.chosenOffer.sku}` : ''].filter(Boolean).join(' / ')
          : '';
        return [
          r.name, r.cas || '', r.catalogCode || '', r.grade || '', r.ncm || 'A confirmar', r.qty, r.unit,
          supName(o0), supCnpj(o0), o0 ? decBR(o0.price) : '', validDays(o0),
          supName(o1), supCnpj(o1), o1 ? decBR(o1.price) : '', validDays(o1),
          supName(o2), supCnpj(o2), o2 ? decBR(o2.price) : '', validDays(o2),
          r.isCustom ? 'Item personalizado (estimativa)' : (r.supplier ? (r.supplier.tradeName || r.supplier.name) : '—'),
          r.isCustom ? '' : (r.supplier && r.supplier.cnpj ? r.supplier.cnpj : ''),
          brandSku,
          validDays(r.chosenOffer),
          decBR(r.chosenUnitPrice), decBR(r.chosenLineTotal), decBR(r.avgPrice), decBR(r.savings),
          r.chosenOffer ? r.chosenOffer.leadDays : '', r.justification || ''
        ];
      }),
      [],
      ['RESUMO FINANCEIRO', scenario.label],
      ['Subtotal Produtos e Serviços (R$)', decBR(scenario.subtotal)],
      ['Frete Total (R$)', decBR(scenario.freight)],
      ['Taxa de Cadeia Fria (R$)', decBR(scenario.coldChain)],
      ['Total Geral Estimado (R$)', decBR(scenario.grandTotal)],
      ['Total Médio de Referência (R$)', decBR(scenario.avgGrandTotal)],
      ['Economia nos itens s/ frete (R$)', decBR(mapRows.reduce((acc, r) => acc + (Number(r.savings) || 0), 0))],
      ['Economia líquida c/ frete/cadeia fria (R$)', decBR(scenario.savingsVsAvg)],
      ['Prazo Máximo Estimado (dias)', scenario.maxLeadDays],
      ['Nº de Fornecedores', scenario.supplierCount],
      [],
      ['DETALHAMENTO POR FORNECEDOR', 'CNPJ', 'Itens', 'Subtotal (R$)', 'Frete (R$)', 'Cadeia Fria (R$)', 'Total (R$)', 'Prazo Máx. (dias)'],
      ...scenario.supplierBreakdown.map((b) => [
        b.supplier ? (b.supplier.tradeName || b.supplier.name) : b.supplierId,
        b.supplier && b.supplier.cnpj ? b.supplier.cnpj : '',
        b.itemCount,
        decBR(b.subtotal),
        decBR(b.freight),
        decBR(b.coldChainFee),
        decBR(b.total),
        b.leadDaysMax
      ]),
      [],
      ['Aviso', 'Valores pertencem a catálogo de referência demonstrativo e não substituem propostas formais em PDF com CNPJ e NCM.']
    ];

    return '\uFEFF' + rows.map((cols) => cols.map(csvEsc).join(';')).join('\r\n');
  }

  /** 12. Calcula impacto financeiro sobre a verba do auxílio/projeto. */
  function computeBudgetImpact(grandTotal, grantBudget) {
    const gt = Number.isFinite(Number(grandTotal)) && Number(grandTotal) >= 0 ? round2(grandTotal) : 0;
    const budget = Number.isFinite(Number(grantBudget)) && Number(grantBudget) > 0 ? round2(grantBudget) : 0;
    if (!budget) {
      return { grantBudget: 0, grandTotal: gt, remaining: round2(-gt), pctUsed: gt > 0 ? 100 : 0, status: gt > 0 ? 'over' : 'ok' };
    }
    const pctUsed = round2((gt / budget) * 100);
    return {
      grantBudget: budget,
      grandTotal: gt,
      remaining: round2(budget - gt),
      pctUsed,
      status: pctUsed > 100 ? 'over' : pctUsed >= 80 ? 'warning' : 'ok'
    };
  }

  /** 13. Combina produtos cadastrados pelo usuário (primeiro) com o catálogo base. */
  function getAllCatalogItems(baseItems, userProducts) {
    return [...arr(userProducts), ...arr(baseItems)];
  }

  /** 14. Cria um item de catálogo normalizado a partir de cadastro do usuário. */
  function createUserProduct(payload, suppliers) {
    const p = payload && typeof payload === 'object' ? payload : {};
    const supMap = toSupplierMap(suppliers);
    const supList = arr(suppliers);

    const id = 'usr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const name = String(p.name || '').trim() || 'Produto cadastrado';
    const category = VALID_CATEGORIES.has(p.category) ? p.category : 'reagentes';
    const subcategory = String(p.subcategory || '').trim() || 'Cadastrado por você';
    const unit = String(p.unit || '').trim() || 'Unidade';
    const grade = String(p.grade || '').trim() || 'Padrão';
    const rawCas = p.cas === null || p.cas === undefined ? '' : String(p.cas).trim();
    const cas = rawCas || null;
    const catalogCode = String(p.catalogCode || '').trim() || ('USR-' + id.slice(-6).toUpperCase());
    const storage = VALID_STORAGE.has(p.storage) ? p.storage : 'ambiente';
    const controlled = VALID_CONTROLLED.has(p.controlled) ? p.controlled : 'nenhum';
    const summary = String(p.summary || '').trim() || 'Item adicionado manualmente ao catálogo para comparação de cotações.';
    const visualType = (typeof p.visualType === 'string' && p.visualType.trim())
      ? p.visualType.trim()
      : (CATEGORY_VISUAL_DEFAULTS[category] || 'bottle');
    const specs = (p.specs && typeof p.specs === 'object' && !Array.isArray(p.specs))
      ? { ...p.specs }
      : {};

    const usedSupIds = new Set();
    const normalizedOffers = [];
    const rawOffers = arr(p.offers);

    for (let i = 0; i < rawOffers.length && normalizedOffers.length < 3; i++) {
      const o = rawOffers[i];
      if (!o || typeof o !== 'object') continue;
      const priceNum = Number(o.price);
      if (!Number.isFinite(priceNum) || priceNum <= 0) continue;

      const leadRaw = Number(o.leadDays);
      const leadDays = Number.isFinite(leadRaw) && leadRaw > 0 ? Math.round(leadRaw) : 5;
      const valRaw = Number(o.validityDays);
      const validityDays = Number.isFinite(valRaw) && valRaw > 0 ? Math.round(valRaw) : 30;
      const brand = String(o.brand || '').trim() || 'Referência';
      const sku = String(o.sku || '').trim() || ('USR-SKU-' + (normalizedOffers.length + 1));
      const notes = String(o.notes || '').trim() || 'Oferta cadastrada pelo usuário.';
      const inStock = o.inStock !== false;

      let matchedSup = null;
      if (o.supplierId && supMap[o.supplierId]) {
        matchedSup = supMap[o.supplierId];
      } else {
        const candidateName = String(o.customSupplierName || o.supplierName || '').trim();
        if (candidateName) {
          const normCand = normalizeText(candidateName);
          matchedSup = supList.find(
            (s) => s && (normalizeText(s.tradeName) === normCand || normalizeText(s.name) === normCand)
          ) || null;
        }
      }

      if (matchedSup) {
        let sid = matchedSup.id;
        if (usedSupIds.has(sid)) continue;
        usedSupIds.add(sid);
        normalizedOffers.push({
          supplierId: sid,
          brand,
          sku,
          price: round2(priceNum),
          leadDays,
          inStock,
          validityDays,
          notes
        });
      } else {
        const customName = String(o.customSupplierName || o.supplierName || '').trim() || `Fornecedor ${normalizedOffers.length + 1}`;
        let sid = 'custom-sup-' + slugifySupplier(customName);
        if (usedSupIds.has(sid)) {
          let suffix = 2;
          while (usedSupIds.has(`${sid}-${suffix}`)) suffix++;
          sid = `${sid}-${suffix}`;
        }
        usedSupIds.add(sid);
        normalizedOffers.push({
          supplierId: sid,
          customSupplierName: customName,
          brand,
          sku,
          price: round2(priceNum),
          leadDays,
          inStock,
          validityDays,
          notes
        });
      }
    }

    const brandSet = new Set();
    for (const b of arr(p.brandOptions)) {
      const s = String(b || '').trim();
      if (s) brandSet.add(s);
    }
    for (const o of normalizedOffers) {
      if (o.brand) brandSet.add(o.brand);
    }

    const tagSet = new Set(['usuario', 'cadastrado']);
    for (const t of arr(p.tags)) {
      const s = String(t || '').trim().toLowerCase();
      if (s) tagSet.add(s);
    }
    if (cas) tagSet.add(cas.toLowerCase());

    const ncm = String(p.ncm || '').replace(/[^\d.]/g, '').trim() || null;

    return {
      id,
      isUserProduct: true,
      popularScore: 999,
      name,
      category,
      subcategory,
      visualType,
      unit,
      grade,
      cas,
      ncm,
      catalogCode,
      storage,
      controlled,
      summary,
      specs,
      tags: Array.from(tagSet),
      brandOptions: Array.from(brandSet),
      offers: normalizedOffers
    };
  }

  /** 15. Sugestões de autocomplete usando o ranqueamento de `filterCatalog`. */
  function getSearchSuggestions(query, allItems, suppliers, limit = 6) {
    const q = String(query || '').trim();
    if (!q) return [];
    const max = Number.isFinite(Number(limit)) && Number(limit) > 0 ? Math.floor(Number(limit)) : 6;
    const matches = filterCatalog(allItems, suppliers, { query: q, sortBy: 'popular' });
    return matches.slice(0, max).map((it) => ({
      id: it.id,
      name: it.name,
      category: it.category,
      cas: it.cas || null,
      minPrice: it.minPrice,
      offerCount: it.offerCount,
      visualType: it.visualType || CATEGORY_VISUAL_DEFAULTS[it.category] || 'bottle',
      isUserProduct: Boolean(it.isUserProduct)
    }));
  }

  /** 16. Validação real de CNPJ (algoritmo módulo 11 oficial da Receita Federal). */
  function validateCNPJ(input) {
    const digits = String(input || '').replace(/\D/g, '');
    if (digits.length !== 14) return false;
    if (/^(\d)\1{13}$/.test(digits)) return false;
    const calcDigit = (slice, weights) => {
      let sum = 0;
      for (let i = 0; i < weights.length; i++) {
        sum += Number(slice[i]) * weights[i];
      }
      const rem = sum % 11;
      return rem < 2 ? 0 : 11 - rem;
    };
    const d1 = calcDigit(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    if (d1 !== Number(digits[12])) return false;
    const d2 = calcDigit(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    return d2 === Number(digits[13]);
  }

  /** 17. Formata CNPJ em 00.000.000/0001-00 (parcial ou completo). */
  function formatCNPJ(input) {
    const d = String(input || '').replace(/\D/g, '').slice(0, 14);
    if (d.length <= 2) return d;
    if (d.length <= 5) return d.slice(0, 2) + '.' + d.slice(2);
    if (d.length <= 8) return d.slice(0, 2) + '.' + d.slice(2, 5) + '.' + d.slice(5);
    if (d.length <= 12) return d.slice(0, 2) + '.' + d.slice(2, 5) + '.' + d.slice(5, 8) + '/' + d.slice(8);
    return d.slice(0, 2) + '.' + d.slice(2, 5) + '.' + d.slice(5, 8) + '/' + d.slice(8, 12) + '-' + d.slice(12);
  }

  /** 18. Formata CEP em 00000-000. */
  function formatCEP(input) {
    const d = String(input || '').replace(/\D/g, '').slice(0, 8);
    if (d.length <= 5) return d;
    return d.slice(0, 5) + '-' + d.slice(5);
  }

  /** 19. Codifica/decodifica orçamento compartilhável em link (?c=...) sem backend. */
  function toBase64Url(str) {
    const utf8 = encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16)));
    const b64 = typeof btoa === 'function' ? btoa(utf8) : Buffer.from(str, 'utf8').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(token) {
    const clean = String(token || '').replace(/-/g, '+').replace(/_/g, '/');
    const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
    if (typeof atob === 'function') {
      const bin = atob(clean + pad);
      let pct = '';
      for (let i = 0; i < bin.length; i++) {
        pct += '%' + ('00' + bin.charCodeAt(i).toString(16)).slice(-2);
      }
      return decodeURIComponent(pct);
    }
    return Buffer.from(clean + pad, 'base64').toString('utf8');
  }

  function encodeShareState(basket, projectMeta, activeScenario) {
    const compactBasket = arr(basket).slice(0, 40).map((b) => {
      if (!b) return null;
      if (b.isCustom) {
        return {
          c: 1,
          n: String(b.customName || '').slice(0, 120),
          s: String(b.customSpec || '').slice(0, 100),
          u: String(b.customUnit || 'un').slice(0, 30),
          p: Number(b.customEstPrice) || 0,
          q: Math.max(1, Math.round(Number(b.qty) || 1))
        };
      }
      if (!b.itemId) return null;
      const out = { i: b.itemId, q: Math.max(1, Math.round(Number(b.qty) || 1)) };
      if (b.selectedSupplierId) out.sup = b.selectedSupplierId;
      if (b.justification) out.j = String(b.justification).slice(0, 80);
      return out;
    }).filter(Boolean);

    const pm = projectMeta && typeof projectMeta === 'object' ? projectMeta : {};
    const compactMeta = {};
    if (pm.title) compactMeta.t = String(pm.title).slice(0, 100);
    if (pm.researcher) compactMeta.r = String(pm.researcher).slice(0, 80);
    if (pm.institution) compactMeta.in = String(pm.institution).slice(0, 80);
    if (pm.cep) compactMeta.cep = String(pm.cep).slice(0, 12);
    if (pm.agency) compactMeta.a = String(pm.agency).slice(0, 20);
    if (pm.processNumber) compactMeta.pr = String(pm.processNumber).slice(0, 40);
    if (pm.rubric) compactMeta.ru = String(pm.rubric).slice(0, 40);
    if (Number(pm.budget) > 0) compactMeta.b = Number(pm.budget);

    const payload = { v: 1, sc: activeScenario || 'optimized', m: compactMeta, k: compactBasket };
    return toBase64Url(JSON.stringify(payload));
  }

  function decodeShareState(token) {
    try {
      if (!token || typeof token !== 'string' || token.length > 8000) return null;
      const parsed = JSON.parse(fromBase64Url(token));
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.k) || parsed.k.length === 0) return null;
      const basket = parsed.k.slice(0, 40).map((entry, idx) => {
        if (!entry || typeof entry !== 'object') return null;
        const qty = Math.max(1, Math.round(Number(entry.q) || 1));
        if (entry.c) {
          const name = String(entry.n || '').trim();
          if (!name) return null;
          return {
            id: 'sh-c-' + (idx + 1),
            isCustom: true,
            customName: name,
            customSpec: String(entry.s || '').trim(),
            customUnit: String(entry.u || 'un').trim() || 'un',
            customEstPrice: Math.max(0, Number(entry.p) || 0),
            qty,
            justification: 'Item avulso compartilhado'
          };
        }
        if (!entry.i) return null;
        return {
          id: 'sh-' + (idx + 1),
          itemId: String(entry.i),
          qty,
          selectedSupplierId: entry.sup ? String(entry.sup) : null,
          justification: entry.j ? String(entry.j) : ''
        };
      }).filter(Boolean);
      if (basket.length === 0) return null;
      const m = parsed.m && typeof parsed.m === 'object' ? parsed.m : {};
      const projectMeta = {
        title: String(m.t || ''),
        researcher: String(m.r || ''),
        institution: String(m.in || ''),
        cep: String(m.cep || ''),
        agency: String(m.a || 'FAPESP'),
        processNumber: String(m.pr || ''),
        rubric: String(m.ru || ''),
        budget: Number(m.b) > 0 ? Number(m.b) : 0
      };
      const activeScenario = ['optimized', 'fastest', 'single'].includes(parsed.sc) ? parsed.sc : 'optimized';
      return { basket, projectMeta, activeScenario };
    } catch (_) {
      return null;
    }
  }

  /** 20. Converte texto CSV/TSV/TXT em linhas limpas para `parseQuickList`. */
  function parseCsvTextToLines(rawText) {
    const clean = String(rawText || '').replace(/^\uFEFF/, '');
    const rawLines = clean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (rawLines.length === 0) return '';
    const sample = rawLines.slice(0, 5).join('\n');
    const sep = (sample.match(/;/g) || []).length >= (sample.match(/,/g) || []).length
      ? (sample.includes(';') ? ';' : (sample.includes('\t') ? '\t' : ','))
      : ',';

    const headerHints = /^(item|produto|descricao|descrição|reagente|material|nome|cas|codigo|código)$/i;
    const out = [];
    for (let i = 0; i < rawLines.length; i++) {
      const cols = rawLines[i].split(sep).map((c) => c.trim().replace(/^"(.*)"$/, '$1').trim());
      if (i === 0 && cols.length >= 1 && headerHints.test(normalizeText(cols[0]))) continue;
      if (cols.length === 1) {
        if (cols[0]) out.push(cols[0]);
        continue;
      }
      const nameCol = cols[0] || '';
      if (!nameCol) continue;
      let qtyCol = '';
      let casCol = '';
      for (let j = 1; j < cols.length; j++) {
        const cell = cols[j];
        if (!cell) continue;
        if (!casCol && /^\d{2,7}-\d{2}-\d$/.test(cell)) {
          casCol = cell;
        } else if (!qtyCol && /^\d+([.,]\d+)?$/.test(cell)) {
          const n = Math.round(Number(cell.replace(',', '.')));
          if (n > 0 && n <= 9999) qtyCol = String(n);
        }
      }
      const label = casCol && !nameCol.includes(casCol) ? `${nameCol} (${casCol})` : nameCol;
      out.push(qtyCol ? `${label} - ${qtyCol}` : label);
    }
    return out.join('\n');
  }

  const LabCotaEngine = {
    formatBRL, normalizeText, getEnrichedItem, filterCatalog, createDefaultState,
    getStarterBasket, loadState, saveState, parseQuickList, computeScenarios,
    buildComparativeMap, generateSupplierRFQs, exportComparativeCSV, computeBudgetImpact,
    getAllCatalogItems, createUserProduct, getSearchSuggestions,
    validateCNPJ, formatCNPJ, formatCEP, encodeShareState, decodeShareState, parseCsvTextToLines
  };

  if (typeof window !== 'undefined') window.LabCotaEngine = LabCotaEngine;
  if (typeof module !== 'undefined' && module.exports) module.exports = LabCotaEngine;
})();
