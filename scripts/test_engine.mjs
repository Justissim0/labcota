import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const LabCotaData = require(path.join(ROOT, 'data/catalog.js'));
const LabCotaEngine = require(path.join(ROOT, 'js/quoteEngine.js'));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL  ${name}`);
    console.error(`      ${err.stack || err.message}`);
  }
}

console.log('=== LabCota Data & Engine Verification ===\n');

// ---------------------------------------------------------------------------
// 1. Catalog Data Integrity
// ---------------------------------------------------------------------------
const { categories, suppliers, items, protocols, complianceChecklists } = LabCotaData;

test('catalog: top-level exports exist', () => {
  assert.ok(Array.isArray(categories), 'categories must be array');
  assert.ok(Array.isArray(suppliers), 'suppliers must be array');
  assert.ok(Array.isArray(items), 'items must be array');
  assert.ok(Array.isArray(protocols), 'protocols must be array');
  assert.ok(complianceChecklists && typeof complianceChecklists === 'object', 'complianceChecklists must be object');
});

test('catalog: 7 required categories with valid shape', () => {
  const expected = ['all', 'reagentes', 'biologia', 'vidraria', 'insumos', 'equipamentos', 'servicos'];
  assert.equal(categories.length, 7);
  assert.deepEqual(categories.map((c) => c.id), expected);
  for (const cat of categories) {
    assert.ok(cat.label && cat.shortLabel && cat.description, `Category ${cat.id} missing fields`);
  }
});

test('catalog: 10 valid suppliers across required states & certifications', () => {
  assert.equal(suppliers.length, 10);
  const supIds = new Set();
  const states = new Set();
  const allCerts = new Set();
  const requiredFields = [
    'id', 'name', 'tradeName', 'cnpj', 'city', 'state', 'rating', 'reviewCount',
    'avgLeadDays', 'freeShippingAbove', 'baseFreight', 'coldChainFee', 'minOrder',
    'certifications', 'specialties', 'deliveryRegions', 'contactEmail',
    'contactWhatsapp', 'verified', 'description',
  ];
  for (const s of suppliers) {
    assert.ok(!supIds.has(s.id), `Duplicate supplier id: ${s.id}`);
    supIds.add(s.id);
    for (const f of requiredFields) {
      assert.ok(f in s, `Supplier ${s.id} missing field ${f}`);
    }
    assert.ok(s.rating >= 0 && s.rating <= 5, `Supplier ${s.id} invalid rating`);
    assert.ok(s.avgLeadDays > 0, `Supplier ${s.id} invalid avgLeadDays`);
    assert.ok(s.baseFreight >= 0 && s.coldChainFee >= 0 && s.minOrder >= 0, `Supplier ${s.id} negative fee`);
    assert.ok(Array.isArray(s.certifications) && s.certifications.length > 0);
    states.add(s.state);
    for (const c of s.certifications) allCerts.add(c);
  }
  for (const st of ['SP', 'MG', 'RJ', 'PR', 'RS', 'PE']) {
    assert.ok(states.has(st), `Missing supplier in state ${st}`);
  }
  for (const cert of ['ISO 17025 / RBC', 'Licença PF', 'Licença EB', 'Cadeia Fria', 'ANVISA', 'ISO 9001', 'CADRI / PGRSS']) {
    assert.ok(allCerts.has(cert), `Missing certification ${cert}`);
  }
});

test('catalog: exactly 60 items with exact v5 category breakdown', () => {
  assert.equal(items.length, 60);
  const counts = {};
  for (const it of items) {
    counts[it.category] = (counts[it.category] || 0) + 1;
  }
  assert.deepEqual(counts, {
    reagentes: 15,
    biologia: 11,
    vidraria: 8,
    insumos: 10,
    equipamentos: 9,
    servicos: 7,
  });
});

test('catalog: every item has valid schema, visualType, >=3 distinct valid offers, strict cert alignment, and required CAS', () => {
  const supMap = new Map(suppliers.map((s) => [s.id, s]));
  const itemIds = new Set();
  const validStorage = new Set(['ambiente', '2a8', 'menos20', 'menos80', 'na']);
  const validControlled = new Set(['nenhum', 'PF', 'EB', 'ANVISA']);
  const validVisualTypes = new Set([
    'solvent-jug', 'bottle', 'powder-jar', 'dna-kit', 'cryo-vial', 'cell-media',
    'volumetric-flask', 'beaker', 'erlenmeyer', 'cylinder', 'schott-bottle',
    'glass-pipette', 'buchner', 'hplc-vials', 'pipette-tips', 'microtubes',
    'pcr-plate', 'falcon', 'petri-dish', 'gloves', 'filter', 'parafilm',
    'micropipette', 'balance', 'centrifuge', 'phmeter', 'thermocycler',
    'stirrer', 'ultrasonic', 'vortex', 'spectrophotometer', 'calibration',
    'maintenance', 'sequencing', 'waste', 'mass-spec',
  ]);

  let pfChecked = 0;
  let coldChecked = 0;
  let rbcChecked = 0;
  let wasteChecked = 0;

  for (const it of items) {
    assert.ok(!itemIds.has(it.id), `Duplicate item id: ${it.id}`);
    itemIds.add(it.id);
    assert.ok(it.name && it.category && it.subcategory && it.catalogCode && it.unit && it.grade && it.summary);
    assert.ok(validVisualTypes.has(it.visualType), `Item ${it.id} invalid/missing visualType: ${it.visualType}`);
    assert.ok(Array.isArray(it.brandOptions) && it.brandOptions.length > 0);
    assert.ok(validStorage.has(it.storage), `Invalid storage on ${it.id}: ${it.storage}`);
    assert.ok(validControlled.has(it.controlled), `Invalid controlled on ${it.id}: ${it.controlled}`);
    assert.ok(it.specs && typeof it.specs === 'object' && Object.keys(it.specs).length > 0);
    assert.ok(Array.isArray(it.tags) && it.tags.length > 0);
    assert.equal(typeof it.popularScore, 'number');
    assert.ok(Array.isArray(it.offers) && it.offers.length >= 3, `Item ${it.id} has < 3 offers`);

    const isCold = ['2a8', 'menos20', 'menos80'].includes(it.storage);
    const isPF = it.controlled === 'PF';
    const isRBC = it.category === 'servicos' && /rbc|17025|calibra/i.test(`${it.name} ${it.subcategory} ${it.summary}`);
    const isWaste = it.category === 'servicos' && /residuo|descarte|cadri|pgrss/i.test(`${it.id} ${LabCotaEngine.normalizeText(it.name)} ${it.summary}`);

    if (isPF) pfChecked += 1;
    if (isCold) coldChecked += 1;
    if (isRBC) rbcChecked += 1;
    if (isWaste) wasteChecked += 1;

    const offerSups = new Set();
    for (const o of it.offers) {
      const sup = supMap.get(o.supplierId);
      assert.ok(sup, `Item ${it.id} references unknown supplierId ${o.supplierId}`);
      assert.ok(!offerSups.has(o.supplierId), `Item ${it.id} has duplicate supplier ${o.supplierId}`);
      offerSups.add(o.supplierId);
      assert.ok(typeof o.price === 'number' && o.price > 0, `Item ${it.id} non-positive price`);
      assert.ok(typeof o.leadDays === 'number' && o.leadDays > 0, `Item ${it.id} non-positive leadDays`);
      assert.equal(typeof o.inStock, 'boolean', `Item ${it.id} inStock must be boolean`);
      assert.ok(o.brand && o.sku && typeof o.validityDays === 'number' && o.validityDays > 0);

      if (isPF) {
        assert.ok(sup.certifications.includes('Licença PF'), `PF item ${it.id} offered by ${sup.id} without Licença PF`);
      }
      if (isCold) {
        assert.ok(sup.certifications.includes('Cadeia Fria'), `Cold item ${it.id} offered by ${sup.id} without Cadeia Fria`);
      }
      if (isRBC) {
        assert.ok(sup.certifications.includes('ISO 17025 / RBC'), `RBC service ${it.id} offered by ${sup.id} without ISO 17025 / RBC`);
      }
      if (isWaste) {
        assert.ok(sup.certifications.includes('CADRI / PGRSS'), `Waste service ${it.id} offered by ${sup.id} without CADRI / PGRSS`);
      }
    }
  }

  assert.ok(pfChecked >= 5, `Expected >=5 PF items checked, got ${pfChecked}`);
  assert.ok(coldChecked >= 6, `Expected >=6 cold-chain items checked, got ${coldChecked}`);
  assert.ok(rbcChecked >= 1, `Expected >=1 RBC service checked, got ${rbcChecked}`);
  assert.ok(wasteChecked >= 1, `Expected >=1 waste service checked, got ${wasteChecked}`);

  const requiredCAS = [
    '75-05-8', '67-56-1', '7647-01-0', '67-68-5', '64-17-5',
    '67-66-3', '7732-18-5', '77-86-1', '9012-36-6',
    '67-64-1', '110-54-3', '67-63-0', '7664-93-9', '1310-73-2', '7647-14-5', '7722-84-1',
  ];
  const presentCAS = new Set(items.map((i) => i.cas).filter(Boolean));
  for (const cas of requiredCAS) {
    assert.ok(presentCAS.has(cas), `Missing required CAS ${cas}`);
  }
  console.log(`      (cert alignment checked: ${pfChecked} PF, ${coldChecked} cold, ${rbcChecked} RBC, ${wasteChecked} waste; 60/60 visualType valid)`);
});

test('catalog: protocols reference valid existing itemIds and positive qtys', () => {
  const itemIds = new Set(items.map((i) => i.id));
  const expectedProtocols = ['hplc-rp', 'pcr-eletroforese', 'cultivo-celular', 'compliance-anual'];
  assert.deepEqual(protocols.map((p) => p.id), expectedProtocols);
  for (const p of protocols) {
    assert.ok(p.name && p.area && p.description);
    assert.ok(Array.isArray(p.items) && p.items.length > 0);
    for (const entry of p.items) {
      assert.ok(itemIds.has(entry.itemId), `Protocol ${p.id} references unknown itemId ${entry.itemId}`);
      assert.ok(typeof entry.qty === 'number' && entry.qty > 0);
    }
  }
});

test('catalog: complianceChecklists covers all 6 agencies', () => {
  const expectedAgencies = ['FAPESP', 'CNPq', 'CAPES', 'FINEP', 'LEI_14133', 'PRIVADO'];
  for (const key of expectedAgencies) {
    const ch = complianceChecklists[key];
    assert.ok(ch, `Missing checklist for ${key}`);
    assert.ok(ch.label && ch.summary && typeof ch.minQuotes === 'number' && ch.minQuotes >= 1);
    assert.ok(Array.isArray(ch.items) && ch.items.length >= 3);
    const ids = new Set();
    for (const row of ch.items) {
      assert.ok(row.id && row.text && row.detail);
      assert.ok(!ids.has(row.id), `Duplicate checklist item id ${row.id} in ${key}`);
      ids.add(row.id);
    }
  }
});

// ---------------------------------------------------------------------------
// 2. quoteEngine.js Tests
// ---------------------------------------------------------------------------
const normSpace = (s) => String(s).replace(/\u00a0|\u202f/g, ' ');

test('engine: formatBRL handles positive, zero, negative, null, NaN', () => {
  assert.equal(normSpace(LabCotaEngine.formatBRL(1234.56)), 'R$ 1.234,56');
  assert.equal(normSpace(LabCotaEngine.formatBRL(0)), 'R$ 0,00');
  assert.equal(normSpace(LabCotaEngine.formatBRL(-0)), 'R$ 0,00');
  assert.equal(normSpace(LabCotaEngine.formatBRL(-45.5)), '-R$ 45,50');
  assert.equal(normSpace(LabCotaEngine.formatBRL(null)), 'R$ 0,00');
  assert.equal(normSpace(LabCotaEngine.formatBRL(undefined)), 'R$ 0,00');
  assert.equal(normSpace(LabCotaEngine.formatBRL(Number.NaN)), 'R$ 0,00');
});

test('engine: normalizeText strips accents, lowercases, trims', () => {
  assert.equal(LabCotaEngine.normalizeText('  Ácido Clorídrico PA  '), 'acido cloridrico pa');
  assert.equal(LabCotaEngine.normalizeText('Solução Tampão — Calibração RBC'), 'solucao tampao — calibracao rbc');
  assert.equal(LabCotaEngine.normalizeText(''), '');
  assert.equal(LabCotaEngine.normalizeText(null), '');
});

test('engine: getEnrichedItem sorts offers ascending and computes stats', () => {
  const acn = items.find((i) => i.cas === '75-05-8');
  const enriched = LabCotaEngine.getEnrichedItem(acn, suppliers);
  assert.equal(enriched.offerCount, acn.offers.length);
  assert.equal(enriched.minPrice, enriched.bestOffer.price);
  assert.ok(enriched.maxPrice >= enriched.avgPrice && enriched.avgPrice >= enriched.minPrice);
  assert.ok(enriched.minLeadDays > 0);
  assert.ok(enriched.maxSupplierRating > 0 && enriched.maxSupplierRating <= 5);
  assert.ok(enriched.savingsPct >= 0);
  for (let i = 1; i < enriched.offers.length; i += 1) {
    assert.ok(enriched.offers[i].price >= enriched.offers[i - 1].price, 'Offers not sorted ascending');
    assert.ok(enriched.offers[i].supplier, 'Offer missing attached supplier');
  }
  // Unknown supplierId skipped safely
  const fakeItem = {
    ...acn,
    offers: [...acn.offers, { supplierId: 'does-not-exist', brand: 'X', sku: 'X', price: 1, leadDays: 1, inStock: true, validityDays: 10, notes: '' }],
  };
  const enrichedFake = LabCotaEngine.getEnrichedItem(fakeItem, suppliers);
  assert.equal(enrichedFake.offerCount, acn.offers.length, 'Unknown supplier offer should be skipped');
});

test('engine: filterCatalog supports CAS, accent-insensitive, category, stock, cold, controlled, supplier, all sortBy', () => {
  const byCas = LabCotaEngine.filterCatalog(items, suppliers, { query: '75-05-8' });
  assert.ok(byCas.length >= 1 && byCas[0].cas === '75-05-8');

  const byAccent = LabCotaEngine.filterCatalog(items, suppliers, { query: 'acido cloridrico' });
  assert.ok(byAccent.some((i) => i.cas === '7647-01-0'), 'Accent-insensitive query failed for acido cloridrico');

  const byCat = LabCotaEngine.filterCatalog(items, suppliers, { category: 'biologia' });
  assert.equal(byCat.length, 11);
  assert.ok(byCat.every((i) => i.category === 'biologia'));

  const byVidraria = LabCotaEngine.filterCatalog(items, suppliers, { category: 'vidraria' });
  assert.equal(byVidraria.length, 8);
  assert.ok(byVidraria.every((i) => i.category === 'vidraria'));

  const stockOnly = LabCotaEngine.filterCatalog(items, suppliers, { stockOnly: true });
  assert.ok(stockOnly.length > 0 && stockOnly.every((i) => i.offers.some((o) => o.inStock)));

  const cold = LabCotaEngine.filterCatalog(items, suppliers, { coldChain: true });
  assert.ok(cold.length > 0 && cold.every((i) => ['2a8', 'menos20', 'menos80'].includes(i.storage)));

  const controlled = LabCotaEngine.filterCatalog(items, suppliers, { controlledFilter: 'controlled' });
  const nonControlled = LabCotaEngine.filterCatalog(items, suppliers, { controlledFilter: 'none' });
  assert.ok(controlled.length > 0 && controlled.every((i) => i.controlled !== 'nenhum'));
  assert.ok(nonControlled.every((i) => i.controlled === 'nenhum'));
  assert.equal(controlled.length + nonControlled.length, items.length);

  const firstSup = suppliers[0].id;
  const bySup = LabCotaEngine.filterCatalog(items, suppliers, { supplierId: firstSup });
  assert.ok(bySup.length > 0 && bySup.every((i) => i.offers.some((o) => o.supplierId === firstSup)));

  const byGrade = LabCotaEngine.filterCatalog(items, suppliers, { grade: 'HPLC' });
  assert.ok(byGrade.length > 0 && byGrade.every((i) => i.grade === 'HPLC'));

  // All sortBy modes
  const pAsc = LabCotaEngine.filterCatalog(items, suppliers, { sortBy: 'price_asc' });
  for (let i = 1; i < pAsc.length; i += 1) assert.ok(pAsc[i].minPrice >= pAsc[i - 1].minPrice);

  const pDesc = LabCotaEngine.filterCatalog(items, suppliers, { sortBy: 'price_desc' });
  for (let i = 1; i < pDesc.length; i += 1) assert.ok(pDesc[i].minPrice <= pDesc[i - 1].minPrice);

  const lAsc = LabCotaEngine.filterCatalog(items, suppliers, { sortBy: 'lead_asc' });
  for (let i = 1; i < lAsc.length; i += 1) assert.ok(lAsc[i].minLeadDays >= lAsc[i - 1].minLeadDays);

  const rDesc = LabCotaEngine.filterCatalog(items, suppliers, { sortBy: 'rating_desc' });
  for (let i = 1; i < rDesc.length; i += 1) assert.ok(rDesc[i].maxSupplierRating <= rDesc[i - 1].maxSupplierRating);

  const pop = LabCotaEngine.filterCatalog(items, suppliers, { sortBy: 'popular' });
  assert.equal(pop.length, items.length);
  for (let i = 1; i < pop.length; i += 1) assert.ok(pop[i].popularScore <= pop[i - 1].popularScore);
});

test('engine: createDefaultState, getStarterBasket, loadState/saveState fallback', () => {
  const def = LabCotaEngine.createDefaultState();
  assert.equal(def.activeTab, 'catalog');
  assert.equal(def.activeScenario, 'optimized');
  assert.equal(def.projectMeta.agency, 'FAPESP');
  assert.equal(def.projectMeta.budget, 15000);
  assert.deepEqual(def.basket, []);

  const starter = LabCotaEngine.getStarterBasket(items, protocols);
  assert.equal(starter.length, 4);
  for (const row of starter) {
    assert.ok(items.some((i) => i.id === row.itemId));
    assert.ok(row.qty > 0);
  }

  // Test in-memory fallback in Node (no localStorage)
  const modified = LabCotaEngine.createDefaultState();
  modified.projectMeta.title = 'Projeto Teste FAPESP';
  modified.basket = starter;
  LabCotaEngine.saveState(modified);
  const loaded = LabCotaEngine.loadState();
  assert.equal(loaded.projectMeta.title, 'Projeto Teste FAPESP');
  assert.equal(loaded.basket.length, 4);
});

test('engine: parseQuickList handles mixed real items, CAS, qty formats, and custom unlisted', () => {
  const raw = [
    'Metanol HPLC 4L - 2',
    '75-05-8 x3',
    '2x Ponteiras com filtro',
    'Pipeta 100uL; 4',
    'Resina Cromatografica Experimental XYZ-999 - 5',
  ].join('\n');
  const res = LabCotaEngine.parseQuickList(raw, items);
  assert.ok(res.matched.length >= 4, `Expected >=4 matched, got ${res.matched.length}`);
  assert.ok(res.custom.length >= 1, `Expected >=1 custom, got ${res.custom.length}`);

  const casMatch = res.matched.find((m) => m.rawLine.includes('75-05-8'));
  assert.ok(casMatch, 'CAS 75-05-8 line not matched');
  assert.equal(casMatch.itemId, 'reag-acn-hplc');
  assert.equal(casMatch.qty, 3);
  assert.equal(casMatch.score, 100);

  const meohMatch = res.matched.find((m) => m.rawLine.includes('Metanol'));
  assert.ok(meohMatch && meohMatch.itemId === 'reag-meoh-hplc' && meohMatch.qty === 2);

  const customLine = res.custom.find((c) => c.rawLine.includes('XYZ-999'));
  assert.ok(customLine && customLine.qty === 5);
});

test('engine: computeScenarios covers optimized<=avg, freight threshold, cold-chain once/supplier, min_order, PF, custom, override', () => {
  // Empty basket safety
  const empty = LabCotaEngine.computeScenarios([], items, suppliers);
  assert.equal(empty.optimized.grandTotal, 0);
  assert.equal(empty.optimized.lines.length, 0);

  // Pick a PF controlled item, two cold-chain items sharing a supplier if possible, plus custom item
  const hcl = items.find((i) => i.controlled === 'PF');
  const coldItems = items.filter((i) => ['2a8', 'menos20', 'menos80'].includes(i.storage));
  assert.ok(hcl && coldItems.length >= 2);

  // Find a supplier that carries >= 2 cold items so we can assert coldChainFee charged ONCE per supplier
  let sharedColdSupId = null;
  let sharedColdPair = [];
  for (const s of suppliers) {
    const matching = coldItems.filter((ci) => ci.offers.some((o) => o.supplierId === s.id));
    if (matching.length >= 2) {
      sharedColdSupId = s.id;
      sharedColdPair = matching.slice(0, 2);
      break;
    }
  }
  assert.ok(sharedColdSupId, 'Expected a supplier carrying >=2 cold-chain items');
  const sharedSup = suppliers.find((s) => s.id === sharedColdSupId);

  // Basket with manual override forcing both cold items onto sharedColdSupId (small qty for min_order check too)
  const basket = [
    { id: 'b-hcl', itemId: hcl.id, qty: 1, selectedSupplierId: null, justification: '' },
    { id: 'b-c1', itemId: sharedColdPair[0].id, qty: 1, selectedSupplierId: sharedColdSupId, justification: 'Marca homologada' },
    { id: 'b-c2', itemId: sharedColdPair[1].id, qty: 1, selectedSupplierId: sharedColdSupId, justification: '' },
    { id: 'b-custom', isCustom: true, customName: 'Padrão Interno Custom', customSpec: '99%', customUnit: 'Frasco', customEstPrice: 200, qty: 2, justification: 'Item sob encomenda' },
  ];

  const sc = LabCotaEngine.computeScenarios(basket, items, suppliers);
  assert.ok(sc.optimized && sc.fastest && sc.singleSupplier);
  assert.equal(sc.optimized.customCount, 1);

  // Manual override respected
  const lineC1 = sc.optimized.lines.find((l) => l.basketId === 'b-c1');
  assert.equal(lineC1.supplier.id, sharedColdSupId);
  assert.equal(lineC1.userOverride, true);

  // Cold chain fee charged ONCE for sharedColdSupId despite 2 cold items
  const bdShared = sc.optimized.supplierBreakdown.find((b) => b.supplierId === sharedColdSupId);
  assert.ok(bdShared);
  assert.equal(bdShared.hasColdChain, true);
  assert.equal(bdShared.coldChainFee, sharedSup.coldChainFee, 'Cold chain fee should be charged exactly once per supplier');

  // PF warning & cold warning present
  assert.ok(sc.warnings.some((w) => w.type === 'controlled'), 'Missing controlled (PF) warning');
  assert.ok(sc.warnings.some((w) => w.type === 'cold'), 'Missing cold-chain warning');

  // Without overrides: optimized subtotal <= avgGrandTotal
  const unpinned = [
    { id: 'u1', itemId: 'reag-acn-hplc', qty: 1, selectedSupplierId: null, justification: '' },
    { id: 'u2', itemId: 'reag-meoh-hplc', qty: 1, selectedSupplierId: null, justification: '' },
    { id: 'u3', itemId: 'bio-agarose', qty: 1, selectedSupplierId: null, justification: '' },
  ];
  const scUnpinned = LabCotaEngine.computeScenarios(unpinned, items, suppliers);
  assert.ok(scUnpinned.optimized.subtotal <= scUnpinned.optimized.avgGrandTotal, 'Optimized subtotal should be <= avgGrandTotal');

  // Free-shipping threshold check: large qty of reag-acn-hplc
  const freeShipBasket = [{ id: 'fs1', itemId: 'reag-acn-hplc', qty: 10, selectedSupplierId: null, justification: '' }];
  const scFS = LabCotaEngine.computeScenarios(freeShipBasket, items, suppliers);
  const bdFS = scFS.optimized.supplierBreakdown[0];
  assert.equal(bdFS.freeShippingApplied, true, 'Expected free shipping applied for large order');
  assert.equal(bdFS.freight, 0);

  // Minimum order warning check: pick cheapest single low-price item
  let minOrderItem = null;
  let minOrderSup = null;
  for (const it of items) {
    const cheapest = [...it.offers].sort((a, b) => a.price - b.price)[0];
    const sup = suppliers.find((s) => s.id === cheapest.supplierId);
    if (sup && sup.minOrder > cheapest.price) {
      minOrderItem = it;
      minOrderSup = sup;
      break;
    }
  }
  assert.ok(minOrderItem && minOrderSup, 'Expected at least one item cheaper than its cheapest supplier minOrder');
  const scMin = LabCotaEngine.computeScenarios(
    [{ id: 'm1', itemId: minOrderItem.id, qty: 1, selectedSupplierId: null, justification: '' }],
    items,
    suppliers,
  );
  assert.ok(scMin.optimized.supplierBreakdown[0].belowMinOrder, 'Expected belowMinOrder flag true');
  assert.ok(scMin.warnings.some((w) => w.type === 'min_order'), 'Expected min_order warning');

  // Custom item with 0 estimated price
  const zeroCustom = LabCotaEngine.computeScenarios(
    [{ id: 'z1', isCustom: true, customName: 'Sem preço', customSpec: '', customUnit: 'Un', customEstPrice: 0, qty: 3, justification: '' }],
    items,
    suppliers,
  );
  assert.equal(zeroCustom.optimized.grandTotal, 0);
  assert.equal(zeroCustom.optimized.customCount, 1);

  // Test singleSupplier & fastest completeness
  assert.ok(scUnpinned.fastest.maxLeadDays <= scUnpinned.optimized.maxLeadDays || scUnpinned.fastest.maxLeadDays > 0);
  assert.ok(scUnpinned.singleSupplier.supplierCount >= 1);
});

test('engine: buildComparativeMap includes chosen offer in 3 slots', () => {
  const acn = items.find((i) => i.id === 'reag-acn-hplc');
  // Force most expensive offer to verify it still appears in the 3 slots
  const worstOffer = [...acn.offers].sort((a, b) => b.price - a.price)[0];
  const basket = [
    { id: 'c1', itemId: acn.id, qty: 2, selectedSupplierId: worstOffer.supplierId, justification: 'Homologado' },
    { id: 'c2', isCustom: true, customName: 'Item Custom', customSpec: 'X', customUnit: 'Un', customEstPrice: 50, qty: 1, justification: '' },
  ];
  const map = LabCotaEngine.buildComparativeMap(basket, items, suppliers, 'optimized');
  assert.equal(map.length, 2);
  assert.equal(map[0].offers.length, 3);
  assert.ok(map[0].chosenIndex >= 0 && map[0].chosenIndex < 3);
  assert.equal(map[0].offers[map[0].chosenIndex].supplierId, worstOffer.supplierId);
  assert.equal(map[1].isCustom, true);
  assert.equal(map[1].chosenIndex, -1);
});

test('engine: generateSupplierRFQs outputs pt-BR email & WhatsApp drafts', () => {
  const basket = [
    { id: 'r1', itemId: 'reag-hcl-pa', qty: 1, selectedSupplierId: null, justification: '' },
    { id: 'r2', itemId: 'bio-taq-mm', qty: 2, selectedSupplierId: null, justification: '' },
  ];
  const meta = {
    title: 'Projeto Piloto',
    researcher: 'Dra. Ana Silva',
    institution: 'USP',
    cep: '05508-000',
    agency: 'FAPESP',
    budget: 15000,
  };
  const rfqs = LabCotaEngine.generateSupplierRFQs(basket, items, suppliers, meta, 'optimized');
  assert.ok(rfqs.length >= 1);
  for (const r of rfqs) {
    assert.ok(r.emailSubject && r.emailBody && r.whatsappText);
    assert.ok(r.emailBody.includes('USP'));
    assert.ok(r.emailBody.includes('Dra. Ana Silva'));
    assert.ok(r.emailBody.includes('FAPESP'));
    assert.ok(r.emailBody.includes('05508-000'));
    assert.ok(r.whatsappText.includes('CNPJ') || r.emailBody.includes('CNPJ'));
  }
  const hasPFMention = rfqs.some((r) => /PF|Polícia Federal|controlado/i.test(r.emailBody));
  assert.ok(hasPFMention, 'RFQ containing HCl should mention PF/controlled compliance');
});

test('engine: exportComparativeCSV starts with UTF-8 BOM and uses semicolon delimiter', () => {
  const basket = LabCotaEngine.getStarterBasket(items, protocols);
  const meta = { title: 'Mapa; "Teste"', researcher: 'Dr. João', institution: 'UNICAMP', cep: '13083-970', agency: 'CNPq', budget: 12000 };
  const csv = LabCotaEngine.exportComparativeCSV(basket, items, suppliers, meta, 'optimized');
  assert.ok(csv.startsWith('\uFEFF'), 'CSV missing UTF-8 BOM');
  assert.ok(csv.includes(';'), 'CSV missing semicolon delimiter');
  assert.ok(csv.includes('Mapa; ""Teste""') || csv.includes('"Mapa; ""Teste"""'), 'CSV failed RFC4180 escaping');
});

test('engine: computeBudgetImpact statuses ok / warning / over', () => {
  const ok = LabCotaEngine.computeBudgetImpact(5000, 10000);
  assert.equal(ok.status, 'ok');
  assert.equal(ok.remaining, 5000);
  assert.equal(ok.pctUsed, 50);

  const warn = LabCotaEngine.computeBudgetImpact(8500, 10000);
  assert.equal(warn.status, 'warning');
  assert.equal(warn.remaining, 1500);

  const exact100 = LabCotaEngine.computeBudgetImpact(10000, 10000);
  assert.equal(exact100.status, 'warning');

  const over = LabCotaEngine.computeBudgetImpact(12000, 10000);
  assert.equal(over.status, 'over');
  assert.equal(over.remaining, -2000);
});

// ---------------------------------------------------------------------------
// 3. Cross-File DOM ID & Script Reference Audit
// ---------------------------------------------------------------------------
test('audit: no duplicate IDs in index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const seen = new Map();
  const re = /\bid\s*=\s*["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    seen.set(m[1], (seen.get(m[1]) || 0) + 1);
  }
  const dupes = [...seen.entries()].filter(([, n]) => n > 1);
  assert.deepEqual(dupes, [], `Duplicate IDs found: ${JSON.stringify(dupes)}`);
});

test('audit: all DOM IDs referenced in js/app.js exist in index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
  const htmlIds = new Set([...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]));

  const referenced = new Set();
  for (const m of appJs.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)) referenced.add(m[1]);
  for (const m of appJs.matchAll(/(?:querySelector|querySelectorAll|closest)\(\s*['"]#([A-Za-z_][A-Za-z0-9_-]*)['"]\s*\)/g)) referenced.add(m[1]);
  for (const m of appJs.matchAll(/\b(?:openModal|closeModal|el)\(\s*['"]([^'"]+)['"]\s*\)/g)) referenced.add(m[1]);

  // Parse cacheDom() ids dictionary
  const cacheMatch = appJs.match(/function\s+cacheDom\s*\(\)\s*\{[\s\S]*?var\s+ids\s*=\s*\{([\s\S]*?)\};/);
  assert.ok(cacheMatch, 'Could not find cacheDom() ids dictionary in js/app.js');
  for (const m of cacheMatch[1].matchAll(/:\s*['"]([^'"]+)['"]/g)) referenced.add(m[1]);

  // Dynamic view-<tab> IDs from VALID_TABS and IDs explicitly created by js/app.js
  for (const tab of ['catalog', 'quote', 'suppliers', 'compliance']) referenced.add(`view-${tab}`);
  const dynamicAppIds = new Set([...appJs.matchAll(/\bid\s*=\s*\\?["']([A-Za-z][A-Za-z0-9_-]*)\\?["']/g)].map((m) => m[1]));

  const missing = [...referenced].filter((id) => !htmlIds.has(id) && !dynamicAppIds.has(id));
  assert.ok(referenced.size >= 70, `Expected >= 70 referenced DOM IDs, found ${referenced.size}`);
  assert.deepEqual(missing, [], `Missing DOM IDs referenced by js/app.js: ${missing.join(', ')}`);
  console.log(`      (verified ${referenced.size} DOM IDs from cacheDom/modals/views against ${htmlIds.size} HTML IDs + ${dynamicAppIds.size} dynamic IDs)`);
});

test('audit: single <h1> in index.html, zero literal </script> in JS, and zero external URLs/@import', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'styles/main.css'), 'utf8');
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  assert.equal(h1Count, 1, `Expected exactly 1 <h1> in index.html, got ${h1Count}`);
  const htmlWithoutSvgNs = html.replace(/http:\/\/www\.w3\.org\/2000\/svg/gi, '');
  assert.ok(!/https?:\/\//i.test(htmlWithoutSvgNs), 'Found external http(s) URL in index.html');
  assert.ok(!/@import\b/i.test(html), 'Found @import in index.html');
  assert.ok(!/https?:\/\//i.test(css), 'Found http(s) URL in styles/main.css');
  assert.ok(!/@import\b/i.test(css), 'Found @import in styles/main.css');

  for (const rel of ['data/catalog.js', 'js/quoteEngine.js', 'js/app.js']) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!/<\/script/i.test(code), `Found literal </script in ${rel}`);
  }
});

// ---------------------------------------------------------------------------
// 4. Round 2 Regression Checks
// ---------------------------------------------------------------------------
test('regression R2: parseQuickList trailing qty + rawLine preserved', () => {
  const input = [
    '2x ponteira com filtro 200uL',
    'agarose 100g - 1',
    'kit extracao dna 2',
    'soro fetal 500ml',
    'reagente raro xyz 500g',
  ].join('\n');
  const res = LabCotaEngine.parseQuickList(input, items);
  assert.equal(res.matched.length, 4);
  assert.equal(res.custom.length, 1);

  const byId = Object.fromEntries(res.matched.map((m) => [m.itemId, m]));
  assert.equal(byId['ins-ponteiras-filtro'].qty, 2);
  assert.equal(byId['bio-agarose-up'].qty, 1);
  assert.equal(byId['bio-kit-extracao'].qty, 2);
  assert.equal(byId['bio-sfb-500'].qty, 1);
  assert.ok(byId['bio-kit-extracao'].rawLine.includes('kit extracao dna 2'));
  assert.ok(res.custom[0].rawLine.includes('reagente raro xyz 500g'));
});

test('regression R2: filterCatalog relevance ranking and PF/EB/ANVISA filters', () => {
  const pipeta = LabCotaEngine.filterCatalog(items, suppliers, { query: 'pipeta', sortBy: 'popular' });
  assert.ok(pipeta.length >= 3);
  const top2Ids = pipeta.slice(0, 2).map((p) => p.id);
  assert.ok(top2Ids.includes('eq-micropipeta'), `Expected eq-micropipeta in top 2, got ${top2Ids.join(', ')}`);
  assert.ok(['vid-pipetas-vol', 'eq-micropipeta'].includes(pipeta[0].id), `Unexpected #1 for pipeta: ${pipeta[0].id}`);

  const pfOnly = LabCotaEngine.filterCatalog(items, suppliers, { controlledFilter: 'PF' });
  assert.ok(pfOnly.length > 0 && pfOnly.every((it) => it.controlled === 'PF'));

  const anvisaOnly = LabCotaEngine.filterCatalog(items, suppliers, { controlledFilter: 'ANVISA' });
  assert.ok(anvisaOnly.every((it) => it.controlled === 'ANVISA'));

  const ebOnly = LabCotaEngine.filterCatalog(items, suppliers, { controlledFilter: 'EB' });
  assert.ok(ebOnly.every((it) => it.controlled === 'EB'));
});

test('regression R2: buildComparativeMap, RFQ and CSV include processNumber, rubric, grade, CNPJ, validity', () => {
  const state = LabCotaEngine.createDefaultState();
  assert.equal(state.projectMeta.processNumber, '');
  assert.equal(state.projectMeta.rubric, '');

  state.projectMeta.processNumber = 'FAPESP 2024/12345-6';
  state.projectMeta.rubric = 'Custeio';
  state.basket = [{ id: 'b1', itemId: 'reag-acn-hplc', qty: 2, selectedSupplierId: null, justification: '' }];

  const compMap = LabCotaEngine.buildComparativeMap(state.basket, items, suppliers, 'optimized');
  assert.equal(compMap.length, 1);
  assert.ok(compMap[0].grade);
  assert.ok(compMap[0].category);
  assert.ok(compMap[0].totalOffers >= 3);

  const rfqs = LabCotaEngine.generateSupplierRFQs(state.basket, items, suppliers, state.projectMeta, 'optimized');
  assert.ok(rfqs.length > 0);
  assert.ok(Array.isArray(rfqs[0].missingMeta));
  assert.ok(rfqs[0].emailSubject.includes('FAPESP 2024/12345-6') || rfqs[0].emailBody.includes('FAPESP 2024/12345-6'));
  assert.ok(rfqs[0].whatsappText.includes('FAPESP 2024/12345-6'));

  const csv = LabCotaEngine.exportComparativeCSV(state.basket, items, suppliers, state.projectMeta, 'optimized');
  assert.ok(csv.includes('FAPESP 2024/12345-6'));
  assert.ok(csv.includes('Custeio'));
  assert.ok(csv.includes('Grau / Pureza'));
  assert.ok(csv.includes('DETALHAMENTO POR FORNECEDOR'));
});

test('regression R3/v5: all 16 CAS items carry accurate PubChem metadata and CSV splits gross/net savings', () => {
  const casItems = items.filter((it) => Boolean(it.cas));
  assert.equal(casItems.length, 16, `Expected 16 items with CAS, found ${casItems.length}`);
  const expectedVerifiedCids = {
    'reag-acn-hplc': 6342,
    'reag-meoh-hplc': 887,
    'reag-hcl-pa': 313,
    'reag-dmso-bm': 679,
    'reag-etoh-abs': 702,
    'reag-chcl3-pa': 6212,
    'reag-h2o-lcms': 962,
    'reag-tris-base': 6503,
  };
  for (const it of casItems) {
    assert.ok(typeof it.molecularFormula === 'string' && it.molecularFormula.length > 0, `${it.id} missing molecularFormula`);
    assert.ok(typeof it.molecularWeight === 'string' && it.molecularWeight.length > 0, `${it.id} missing molecularWeight`);
    assert.ok(typeof it.ghsSummary === 'string' && it.ghsSummary.length > 0, `${it.id} missing ghsSummary`);
    if (it.id in expectedVerifiedCids) {
      assert.equal(it.pubchemCid, expectedVerifiedCids[it.id], `${it.id} pubchemCid mismatch`);
    } else {
      assert.equal(it.pubchemCid, null, `${it.id} should have pubchemCid: null unless verified`);
    }
  }

  const state = LabCotaEngine.createDefaultState();
  state.basket = [{ id: 'b1', itemId: 'reag-acn-hplc', qty: 2, selectedSupplierId: null, justification: '' }];
  const csv = LabCotaEngine.exportComparativeCSV(state.basket, items, suppliers, state.projectMeta, 'optimized');
  assert.ok(csv.includes('Economia nos itens s/ frete (R$)'), 'CSV missing gross item savings row');
  assert.ok(csv.includes('Economia líquida c/ frete/cadeia fria (R$)'), 'CSV missing net savings row');
});

// ---------------------------------------------------------------------------
// 5. LabCota v5: User Products, Search Autocomplete & Custom Supplier Fallback
// ---------------------------------------------------------------------------
test('v5: getAllCatalogItems prepends userProducts ahead of base catalog safely', () => {
  const userProd = { id: 'usr-test-1', name: 'Teste', category: 'reagentes', offers: [] };
  const combined = LabCotaEngine.getAllCatalogItems(items, [userProd]);
  assert.equal(combined.length, 61);
  assert.equal(combined[0].id, 'usr-test-1');
  assert.equal(LabCotaEngine.getAllCatalogItems(items, null).length, 60);
  assert.equal(LabCotaEngine.getAllCatalogItems(null, [userProd]).length, 1);
});

test('v5: createUserProduct supports existing supplier match AND custom supplier name fallback', () => {
  const existingSup = suppliers[0]; // SínteseLab (sintese-br)
  const created = LabCotaEngine.createUserProduct({
    name: 'Etanol Deuterado D6',
    category: 'reagentes',
    unit: 'Frasco 100 mL',
    grade: 'RMN 99,5% D',
    cas: '1516-08-1',
    storage: 'ambiente',
    controlled: 'nenhum',
    summary: 'Solvente deuterado para espectroscopia de RMN.',
    offers: [
      { customSupplierName: 'Loja Nova Química', brand: 'Cambridge', price: 680, leadDays: 6 },
      { customSupplierName: existingSup.tradeName, brand: 'Sigma', price: 790, leadDays: 4 },
      { customSupplierName: 'Ignorar Preço Zero', price: 0, leadDays: 5 },
    ],
  }, suppliers);

  assert.ok(created.id.startsWith('usr-'));
  assert.equal(created.isUserProduct, true);
  assert.equal(created.popularScore, 999);
  assert.equal(created.name, 'Etanol Deuterado D6');
  assert.equal(created.category, 'reagentes');
  assert.equal(created.unit, 'Frasco 100 mL');
  assert.equal(created.cas, '1516-08-1');
  assert.ok(created.visualType);
  assert.equal(created.offers.length, 2, 'Zero-price offer must be discarded');

  const customOffer = created.offers.find((o) => o.customSupplierName === 'Loja Nova Química');
  assert.ok(customOffer, 'Missing custom supplier offer');
  assert.ok(customOffer.supplierId.startsWith('custom-sup-'), `Expected custom-sup-* id, got ${customOffer.supplierId}`);

  const matchedOffer = created.offers.find((o) => o.supplierId === existingSup.id);
  assert.ok(matchedOffer, 'Existing supplier tradeName should match existing supplierId');

  // Verify default state & persistence include userProducts
  const def = LabCotaEngine.createDefaultState();
  assert.deepEqual(def.userProducts, []);
  def.userProducts = [created];
  LabCotaEngine.saveState(def);
  const reloaded = LabCotaEngine.loadState();
  assert.equal(reloaded.userProducts.length, 1);
  assert.equal(reloaded.userProducts[0].name, 'Etanol Deuterado D6');
});

test('v5: getSearchSuggestions returns ranked autocomplete matches including user products', () => {
  const userProd = LabCotaEngine.createUserProduct({
    name: 'Acetoacetato de Etila PA',
    category: 'reagentes',
    unit: 'Frasco 500 mL',
    offers: [{ customSupplierName: 'Loja Nova Química', price: 215, leadDays: 5 }],
  }, suppliers);
  const all = LabCotaEngine.getAllCatalogItems(items, [userProd]);

  const sug = LabCotaEngine.getSearchSuggestions('aceto', all, suppliers, 6);
  assert.ok(sug.length >= 2 && sug.length <= 6);
  assert.ok(sug.some((s) => s.id === userProd.id && s.isUserProduct === true), 'User product missing from autocomplete');
  assert.ok(sug.some((s) => s.id === 'reag-acn-hplc'), 'Acetonitrila missing from "aceto" autocomplete');
  for (const s of sug) {
    assert.ok(s.id && s.name && s.category && s.visualType);
    assert.ok(typeof s.minPrice === 'number' && s.minPrice > 0);
    assert.ok(typeof s.offerCount === 'number' && s.offerCount >= 1);
  }
  assert.deepEqual(LabCotaEngine.getSearchSuggestions('', all, suppliers, 6), []);
});

test('v5: computeScenarios, buildComparativeMap, generateSupplierRFQs, exportComparativeCSV work with user product & custom supplier', () => {
  const userProd = LabCotaEngine.createUserProduct({
    name: 'Etanol Deuterado D6',
    category: 'reagentes',
    unit: 'Frasco 100 mL',
    grade: 'RMN',
    cas: '1516-08-1',
    offers: [
      { customSupplierName: 'Loja Nova Química', brand: 'CIL', price: 680, leadDays: 6 },
      { customSupplierName: 'QuimiExpress BR', brand: 'Eurisotop', price: 745, leadDays: 3 },
    ],
  }, suppliers);
  const all = LabCotaEngine.getAllCatalogItems(items, [userProd]);
  const basket = [
    { id: 'b-usr', itemId: userProd.id, qty: 2, selectedSupplierId: null, justification: '' },
    { id: 'b-acn', itemId: 'reag-acn-hplc', qty: 1, selectedSupplierId: null, justification: '' },
  ];
  const meta = {
    title: 'Projeto RMN v5',
    researcher: 'Dra. Carla',
    institution: 'USP',
    cep: '05508-000',
    agency: 'FAPESP',
    processNumber: '2026/00001-0',
    rubric: 'Custeio',
    budget: 10000,
  };

  const sc = LabCotaEngine.computeScenarios(basket, all, suppliers);
  assert.equal(sc.optimized.lines.length, 2);
  const usrLine = sc.optimized.lines.find((l) => l.itemId === userProd.id);
  assert.ok(usrLine);
  assert.equal(usrLine.supplier.name, 'Loja Nova Química');
  assert.equal(usrLine.lineTotal, 1360);
  assert.equal(sc.fastest.lines.find((l) => l.itemId === userProd.id).supplier.name, 'QuimiExpress BR');
  assert.ok(sc.optimized.supplierBreakdown.some((b) => b.supplier && b.supplier.name === 'Loja Nova Química'));

  const compMap = LabCotaEngine.buildComparativeMap(basket, all, suppliers, 'optimized');
  assert.equal(compMap.length, 2);
  const usrMapRow = compMap.find((r) => r.itemId === userProd.id);
  assert.ok(usrMapRow && usrMapRow.totalOffers === 2 && usrMapRow.offers.length === 3);
  assert.equal(usrMapRow.offers.filter(Boolean).length, 2);
  assert.equal(usrMapRow.offers[usrMapRow.chosenIndex].supplier.name, 'Loja Nova Química');

  const rfqs = LabCotaEngine.generateSupplierRFQs(basket, all, suppliers, meta, 'optimized');
  const novaRfq = rfqs.find((r) => r.supplier && r.supplier.name === 'Loja Nova Química');
  assert.ok(novaRfq, 'Missing RFQ for custom supplier Loja Nova Química');
  assert.ok(novaRfq.emailBody.includes('Etanol Deuterado D6'));
  assert.ok(novaRfq.whatsappText.includes('Etanol Deuterado D6'));

  const csv = LabCotaEngine.exportComparativeCSV(basket, all, suppliers, meta, 'optimized');
  assert.ok(csv.includes('Etanol Deuterado D6'));
  assert.ok(csv.includes('Loja Nova Química'));
});

// ---------------------------------------------------------------------------
// 6. LabCota v5.1: CNPJ/CEP, Shareable URL, CSV Parsing & NCM Export
// ---------------------------------------------------------------------------
test('v5.1: validateCNPJ, formatCNPJ and formatCEP work accurately', () => {
  assert.equal(LabCotaEngine.validateCNPJ('16.685.538/0001-17'), true);
  assert.equal(LabCotaEngine.validateCNPJ('33000167000101'), true);
  assert.equal(LabCotaEngine.validateCNPJ('16.685.538/0001-99'), false);
  assert.equal(LabCotaEngine.validateCNPJ('11.111.111/1111-11'), false);
  assert.equal(LabCotaEngine.validateCNPJ('12345'), false);
  assert.equal(LabCotaEngine.formatCNPJ('16685538000117'), '16.685.538/0001-17');
  assert.equal(LabCotaEngine.formatCEP('05508000'), '05508-000');
  assert.equal(LabCotaEngine.formatCEP('0550'), '0550');
});

test('v5.1: encodeShareState / decodeShareState round-trip safely', () => {
  const basket = [
    { id: 'b1', itemId: 'reag-acn-hplc', qty: 3, selectedSupplierId: null, justification: 'Menor preço' },
    { id: 'b2', isCustom: true, customName: 'Coluna C18', customSpec: '250x4.6mm', customUnit: 'un', customEstPrice: 2450, qty: 1 },
  ];
  const meta = { title: 'Projeto Piloto', researcher: 'Matheus', institution: 'USP', cep: '05508-000', agency: 'FAPESP', processNumber: '2026/01234-5', rubric: 'Custeio', budget: 15000 };
  const token = LabCotaEngine.encodeShareState(basket, meta, 'fastest');
  assert.ok(typeof token === 'string' && token.length > 10);
  const decoded = LabCotaEngine.decodeShareState(token);
  assert.ok(decoded);
  assert.equal(decoded.activeScenario, 'fastest');
  assert.equal(decoded.basket.length, 2);
  assert.equal(decoded.basket[0].itemId, 'reag-acn-hplc');
  assert.equal(decoded.basket[0].qty, 3);
  assert.equal(decoded.basket[1].isCustom, true);
  assert.equal(decoded.basket[1].customName, 'Coluna C18');
  assert.equal(decoded.projectMeta.title, 'Projeto Piloto');
  assert.equal(decoded.projectMeta.budget, 15000);
  assert.equal(LabCotaEngine.decodeShareState('invalid!!!'), null);
  assert.equal(LabCotaEngine.decodeShareState(''), null);
});

test('v5.1: parseCsvTextToLines strips BOM/header and preserves CAS + qty', () => {
  const csv = '\uFEFFProduto;CAS;Quantidade\nAcetonitrila HPLC;75-05-8;4\nAgarose UltraPure;;2';
  const out = LabCotaEngine.parseCsvTextToLines(csv);
  assert.equal(out, 'Acetonitrila HPLC (75-05-8) - 4\nAgarose UltraPure - 2');

  const commaCsv = 'Item,Qtd\n"Ponteira com filtro 200uL",3\nMetanol HPLC,1';
  const out2 = LabCotaEngine.parseCsvTextToLines(commaCsv);
  assert.equal(out2, 'Ponteira com filtro 200uL - 3\nMetanol HPLC - 1');
});

test('v5.1: createUserProduct stores NCM and exportComparativeCSV outputs it', () => {
  const userProd = LabCotaEngine.createUserProduct({
    name: 'Tolueno HPLC',
    category: 'reagentes',
    unit: 'Frasco 4 L',
    cas: '108-88-3',
    ncm: '2902.30.00',
    controlled: 'PF',
    offers: [{ customSupplierName: 'Lab SP', price: 420, leadDays: 4 }],
  }, suppliers);
  assert.equal(userProd.ncm, '2902.30.00');
  assert.equal(userProd.controlled, 'PF');
  const all = LabCotaEngine.getAllCatalogItems(items, [userProd]);
  const basket = [{ id: 'b-tol', itemId: userProd.id, qty: 1, selectedSupplierId: null, justification: '' }];
  const csv = LabCotaEngine.exportComparativeCSV(basket, all, suppliers, LabCotaEngine.createDefaultState().projectMeta, 'optimized');
  assert.ok(csv.includes('2902.30.00'), 'CSV should output product NCM when present');
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
