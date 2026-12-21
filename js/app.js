/**
 * LabCota v5 — Controlador de Interface (Vanilla JS)
 * Loja e comparador científico: conecta `window.LabCotaData` e `window.LabCotaEngine` ao DOM semântico.
 */
(function () {
  'use strict';

  var PROTOCOL_SHORT_NAMES = {
    'hplc-rp': 'Kit HPLC',
    'pcr-eletroforese': 'PCR & Gel',
    'cultivo-celular': 'Cultivo Celular',
    'compliance-anual': 'Calibração Anual'
  };

  var SCENARIO_LABELS = {
    optimized: 'Mais barato',
    fastest: 'Mais rápido',
    singleSupplier: '1 só fornecedor'
  };

  var CATEGORY_ICONS = {
    all: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    reagentes: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6"/><path d="M10 3v6.5L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M7.5 15h9"/></svg>',
    biologia: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 15c6.667-6 13.333 0 20-6"/><path d="M9 22c1.798-1.998 2.518-3.995 2.807-5.993"/><path d="M15 2c-1.798 1.998-2.518 3.995-2.807 5.993"/><path d="m17 6-2.5-2.5"/><path d="m7 18 2.5 2.5"/><path d="m6.5 12.5 1 1"/><path d="m16.5 10.5 1 1"/></svg>',
    vidraria: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12"/><path d="M7 3v15a3 3 0 0 0 3 3h4a3 3 0 0 0 3-3V3"/><path d="M7 10h10"/></svg>',
    insumos: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>',
    equipamentos: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18h8"/><path d="M3 22h18"/><path d="M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2"/><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/></svg>',
    servicos: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>'
  };

  function getCategoryIcon(categoryId) {
    return CATEGORY_ICONS[categoryId] || CATEGORY_ICONS.all;
  }

  // ==================== ILUSTRAÇÕES SVG OFFLINE (36 visualTypes) ====================
  var VISUAL_FALLBACK_BY_CATEGORY = {
    reagentes: 'bottle',
    biologia: 'dna-kit',
    vidraria: 'erlenmeyer',
    insumos: 'pipette-tips',
    equipamentos: 'balance',
    servicos: 'calibration'
  };

  var VISUAL_SVG_PATHS = {
    'solvent-jug':
      '<path d="M26 16h18v7l9 6v33a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4V29l5-6v-7Z" fill="#CCFBF1" stroke="#0F766E" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="28" y="10" width="14" height="6" rx="2" fill="#0F766E"/>' +
      '<path d="M44 20h10a5 5 0 0 1 5 5v10a4 4 0 0 1-4 4h-2" fill="none" stroke="#0F766E" stroke-width="2.5" stroke-linecap="round"/>' +
      '<rect x="26" y="37" width="22" height="17" rx="2.5" fill="#FFFFFF" stroke="#0F766E" stroke-width="1.4"/>' +
      '<path d="M30 43h14M30 48h9" stroke="#0F766E" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M21 56h32" stroke="#14B8A6" stroke-width="1.5" stroke-dasharray="3 2"/>',
    bottle:
      '<path d="M33 13h14v9l9 10v30a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4V32l9-10v-9Z" fill="#E0F2FE" stroke="#0369A1" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="31" y="9" width="18" height="6" rx="2" fill="#0369A1"/>' +
      '<path d="M24 44h32v18a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4V44Z" fill="#BAE6FD" stroke="none"/>' +
      '<rect x="29" y="38" width="22" height="16" rx="2" fill="#FFFFFF" stroke="#0369A1" stroke-width="1.4"/>' +
      '<path d="M33 44h14M33 49h10" stroke="#0369A1" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M30 33l4-4" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>',
    'powder-jar':
      '<rect x="22" y="24" width="36" height="40" rx="6" fill="#F0FDFA" stroke="#0F766E" stroke-width="2"/>' +
      '<rect x="26" y="13" width="28" height="11" rx="3" fill="#0F766E"/>' +
      '<path d="M31 16v5M37 16v5M43 16v5M49 16v5" stroke="#CCFBF1" stroke-width="1.4" stroke-linecap="round"/>' +
      '<rect x="27" y="35" width="26" height="17" rx="2" fill="#FFFFFF" stroke="#0F766E" stroke-width="1.4"/>' +
      '<circle cx="34" cy="43" r="1.4" fill="#0F766E"/>' +
      '<path d="M39 41h10M39 46h7" stroke="#0F766E" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M24 58h32" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>',
    'volumetric-flask':
      '<path d="M35 12h10v24l14 23a5 5 0 0 1-4.3 7H25.3A5 5 0 0 1 21 59l14-23V12Z" fill="#E0F2FE" stroke="#0284C7" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="33" y="8" width="14" height="5" rx="2" fill="#0284C7"/>' +
      '<path d="M27 52h26l4 7a3 3 0 0 1-2.5 5h-29a3 3 0 0 1-2.5-5l4-7Z" fill="#BAE6FD" stroke="none"/>' +
      '<path d="M33 24h14" stroke="#DC2626" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M28 52h24" stroke="#0284C7" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M32 45l-3 5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>',
    beaker:
      '<path d="M22 18h36l-3 44a4 4 0 0 1-4 4H29a4 4 0 0 1-4-4L22 18Z" fill="#E0F2FE" stroke="#0284C7" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M18 18h44" stroke="#0284C7" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M24 44h32l-1.3 18a3 3 0 0 1-3 2.8H28.3a3 3 0 0 1-3-2.8L24 44Z" fill="#BAE6FD" stroke="none"/>' +
      '<path d="M29 30h8M29 38h6M29 46h9M29 54h6" stroke="#0369A1" stroke-width="1.6" stroke-linecap="round"/>',
    erlenmeyer:
      '<path d="M32 14h16v14l14 31a5 5 0 0 1-4.5 7h-35A5 5 0 0 1 18 59l14-31V14Z" fill="#ECFEFF" stroke="#0E7490" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M29 14h22" stroke="#0E7490" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M26 47h28l5.5 12a3 3 0 0 1-2.7 4.2H23.2a3 3 0 0 1-2.7-4.2L26 47Z" fill="#A5F3FC" stroke="none"/>' +
      '<circle cx="35" cy="56" r="2" fill="#FFFFFF"/>' +
      '<circle cx="44" cy="53" r="1.4" fill="#FFFFFF"/>' +
      '<path d="M36 37h8M34 45h12" stroke="#0E7490" stroke-width="1.5" stroke-linecap="round"/>',
    cylinder:
      '<rect x="31" y="10" width="18" height="48" rx="2" fill="#ECFEFF" stroke="#0E7490" stroke-width="2"/>' +
      '<path d="M28 10h24" stroke="#0E7490" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M22 65h36l-4-7H26l-4 7Z" fill="#CFFAFE" stroke="#0E7490" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="32.5" y="34" width="15" height="22.5" fill="#A5F3FC" stroke="none"/>' +
      '<path d="M31 20h7M31 27h5M31 34h8M31 41h5M31 48h7" stroke="#0E7490" stroke-width="1.5" stroke-linecap="round"/>',
    'schott-bottle':
      '<path d="M30 19h20v8l7 7v27a5 5 0 0 1-5 5H28a5 5 0 0 1-5-5V34l7-7v-8Z" fill="#E0F2FE" stroke="#0369A1" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="27" y="9" width="26" height="10" rx="2.5" fill="#1D4ED8"/>' +
      '<path d="M23 48h34v13a4 4 0 0 1-4 4H27a4 4 0 0 1-4-4V48Z" fill="#BAE6FD" stroke="none"/>' +
      '<path d="M32 37h9M32 45h6M32 53h9" stroke="#0369A1" stroke-width="1.6" stroke-linecap="round"/>' +
      '<rect x="44" y="36" width="8" height="20" rx="1.5" fill="#FFFFFF" fill-opacity="0.8"/>',
    'glass-pipette':
      '<path d="M23 61L58 17l5 4L28 65l-7 3 2-7Z" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<ellipse cx="42" cy="41" rx="5.5" ry="11" transform="rotate(39 42 41)" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.8"/>' +
      '<path d="M46 28l4 3M31 48l4 3" stroke="#0369A1" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M18 68l3-3" stroke="#0284C7" stroke-width="1.8" stroke-linecap="round"/>',
    buchner:
      '<path d="M28 32h24v8l11 20a4 4 0 0 1-3.5 6h-39A4 4 0 0 1 17 60l11-20v-8Z" fill="#ECFEFF" stroke="#0E7490" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M52 38h10" stroke="#0E7490" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M25 14h30v8l-11 10h-8L25 22v-8Z" fill="#F8FAFC" stroke="#475569" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M31 19h18M34 25h12" stroke="#94A3B8" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M25 53h30l4 7.5a2.5 2.5 0 0 1-2.2 3.7H23.2a2.5 2.5 0 0 1-2.2-3.7L25 53Z" fill="#A5F3FC" stroke="none"/>',
    'hplc-vials':
      '<rect x="17" y="28" width="16" height="36" rx="2.5" fill="#FEF3C7" stroke="#B45309" stroke-width="1.8"/>' +
      '<rect x="19" y="20" width="12" height="8" rx="1.5" fill="#0F766E"/>' +
      '<rect x="33" y="24" width="16" height="40" rx="2.5" fill="#FDE68A" stroke="#B45309" stroke-width="1.8"/>' +
      '<rect x="35" y="16" width="12" height="8" rx="1.5" fill="#1D4ED8"/>' +
      '<rect x="49" y="30" width="15" height="34" rx="2.5" fill="#FEF3C7" stroke="#B45309" stroke-width="1.8"/>' +
      '<rect x="51" y="22" width="11" height="8" rx="1.5" fill="#0F766E"/>' +
      '<path d="M21 44h8M37 42h8M53 46h7" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>',
    'dna-kit':
      '<rect x="14" y="20" width="52" height="42" rx="6" fill="#ECFDF5" stroke="#047857" stroke-width="2"/>' +
      '<rect x="14" y="20" width="52" height="12" rx="5" fill="#047857"/>' +
      '<path d="M26 40c5-4 10 4 15 0s10 4 14 0" fill="none" stroke="#047857" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M26 51c5 4 10-4 15 0s10-4 14 0" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M30 41v9M40 41v9M50 41v9" stroke="#047857" stroke-width="1.4"/>' +
      '<path d="M22 26h14" stroke="#A7F3D0" stroke-width="2" stroke-linecap="round"/>',
    'cryo-vial':
      '<rect x="29" y="22" width="22" height="42" rx="7" fill="#ECFDF5" stroke="#047857" stroke-width="2"/>' +
      '<rect x="26" y="11" width="28" height="12" rx="3" fill="#059669"/>' +
      '<path d="M31 14v6M37 14v6M43 14v6M49 14v6" stroke="#D1FAE5" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M30 46h20v11a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6V46Z" fill="#A7F3D0" stroke="none"/>' +
      '<path d="M34 33h12M34 39h9M34 45h12" stroke="#047857" stroke-width="1.6" stroke-linecap="round"/>' +
      '<circle cx="48" cy="54" r="9" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.6"/>' +
      '<path d="M48 49v10M43 54h10M44.5 50.5l7 7M51.5 50.5l-7 7" stroke="#0284C7" stroke-width="1.3" stroke-linecap="round"/>',
    'cell-media':
      '<path d="M28 18h24v8l7 8v27a5 5 0 0 1-5 5H26a5 5 0 0 1-5-5V34l7-8v-8Z" fill="#FFE4E6" stroke="#BE123C" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="30" y="9" width="20" height="9" rx="2.5" fill="#BE123C"/>' +
      '<path d="M21 40h38v21a4 4 0 0 1-4 4H25a4 4 0 0 1-4-4V40Z" fill="#FDA4AF" stroke="none"/>' +
      '<rect x="27" y="43" width="26" height="15" rx="2" fill="#FFFFFF" stroke="#BE123C" stroke-width="1.3"/>' +
      '<path d="M31 48h18M31 53h12" stroke="#BE123C" stroke-width="1.6" stroke-linecap="round"/>',
    'pipette-tips':
      '<rect x="14" y="24" width="52" height="40" rx="5" fill="#EEF2FF" stroke="#4338CA" stroke-width="2"/>' +
      '<rect x="14" y="16" width="52" height="12" rx="4" fill="#4338CA"/>' +
      '<circle cx="25" cy="36" r="3" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="35" cy="36" r="3" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="45" cy="36" r="3" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="55" cy="36" r="3" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="25" cy="46" r="3" fill="#FFFFFF" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="35" cy="46" r="3" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="45" cy="46" r="3" fill="#FFFFFF" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="55" cy="46" r="3" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="25" cy="56" r="3" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="35" cy="56" r="3" fill="#FFFFFF" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="45" cy="56" r="3" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.4"/>' +
      '<circle cx="55" cy="56" r="3" fill="#FFFFFF" stroke="#4338CA" stroke-width="1.4"/>',
    microtubes:
      '<path d="M22 22h14v24l-7 18-7-18V22Z" fill="#EEF2FF" stroke="#4338CA" stroke-width="1.9" stroke-linejoin="round"/>' +
      '<path d="M18 19l11-6 7 9H22" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M44 26h14v22l-7 16-7-16V26Z" fill="#E0F2FE" stroke="#0369A1" stroke-width="1.9" stroke-linejoin="round"/>' +
      '<path d="M42 23h18v3H42z" fill="#0369A1"/>' +
      '<path d="M25 38h8M47 42h8" stroke="#4338CA" stroke-width="1.5" stroke-linecap="round"/>',
    'pcr-plate':
      '<path d="M16 28l12-10h36L52 60H16l-2-32Z" fill="#EEF2FF" stroke="#4338CA" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="29" cy="27" r="2.2" fill="#4338CA"/><circle cx="38" cy="27" r="2.2" fill="#4338CA"/><circle cx="47" cy="27" r="2.2" fill="#4338CA"/>' +
      '<circle cx="26" cy="36" r="2.2" fill="#818CF8"/><circle cx="35" cy="36" r="2.2" fill="#4338CA"/><circle cx="44" cy="36" r="2.2" fill="#818CF8"/>' +
      '<circle cx="23" cy="45" r="2.2" fill="#4338CA"/><circle cx="32" cy="45" r="2.2" fill="#818CF8"/><circle cx="41" cy="45" r="2.2" fill="#4338CA"/>' +
      '<circle cx="21" cy="53" r="2.2" fill="#818CF8"/><circle cx="30" cy="53" r="2.2" fill="#4338CA"/><circle cx="39" cy="53" r="2.2" fill="#818CF8"/>',
    falcon:
      '<path d="M24 20h15v29l-7.5 16L24 49V20Z" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.9" stroke-linejoin="round"/>' +
      '<rect x="22" y="13" width="19" height="7" rx="2" fill="#0284C7"/>' +
      '<path d="M44 25h13v24l-6.5 14L44 49V25Z" fill="#ECFDF5" stroke="#059669" stroke-width="1.9" stroke-linejoin="round"/>' +
      '<rect x="42" y="18" width="17" height="7" rx="2" fill="#059669"/>' +
      '<path d="M24 34h6M24 41h8M44 37h5M44 43h7" stroke="#0369A1" stroke-width="1.5" stroke-linecap="round"/>',
    'petri-dish':
      '<ellipse cx="40" cy="46" rx="26" ry="12" fill="#FDE68A" stroke="#B45309" stroke-width="2"/>' +
      '<ellipse cx="40" cy="39" rx="26" ry="12" fill="#FFFBEB" stroke="#B45309" stroke-width="2"/>' +
      '<circle cx="30" cy="38" r="3" fill="#F59E0B" opacity="0.65"/>' +
      '<circle cx="43" cy="34" r="2.4" fill="#F59E0B" opacity="0.65"/>' +
      '<circle cx="49" cy="41" r="3.4" fill="#D97706" opacity="0.5"/>' +
      '<circle cx="37" cy="44" r="1.8" fill="#D97706" opacity="0.6"/>' +
      '<path d="M21 36c6-5 15-6 23-5" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>',
    gloves:
      '<path d="M29 63V42l-7-9a4 4 0 0 1 6-5l5 7V17a4 4 0 0 1 8 0v14V14a4 4 0 0 1 8 0v17V18a4 4 0 0 1 8 0v26a15 15 0 0 1-15 15v4H29Z" fill="#CCFBF1" stroke="#0F766E" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M29 57h17" stroke="#0F766E" stroke-width="1.6" stroke-linecap="round"/>',
    filter:
      '<circle cx="40" cy="40" r="22" fill="#F8FAFC" stroke="#475569" stroke-width="2"/>' +
      '<circle cx="40" cy="40" r="15" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.8"/>' +
      '<path d="M40 10v8M40 62v8" stroke="#475569" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M33 40h14M40 33v14" stroke="#0284C7" stroke-width="1.5" stroke-dasharray="2.5 2.5"/>',
    parafilm:
      '<rect x="16" y="20" width="48" height="40" rx="4" fill="#EEF2FF" stroke="#4338CA" stroke-width="2"/>' +
      '<rect x="23" y="26" width="34" height="28" rx="2" fill="#FFFFFF" stroke="#4338CA" stroke-width="1.5"/>' +
      '<circle cx="40" cy="40" r="8" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.8"/>' +
      '<path d="M48 40h16" stroke="#4338CA" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M20 20l4-6h32l4 6" fill="#C7D2FE" stroke="#4338CA" stroke-width="1.8" stroke-linejoin="round"/>',
    micropipette:
      '<path d="M35 12h10l3 5v15l-4 7v14l-4 15-4-15V39l-4-7V17l3-5Z" fill="#E2E8F0" stroke="#334155" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M35 12h10v-3a2 2 0 0 0-2-2h-6a2 2 0 0 0-2 2v3Z" fill="#0F766E"/>' +
      '<path d="M28 17h7" stroke="#0F766E" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="37" y="22" width="6" height="8" rx="1" fill="#0F766E"/>' +
      '<path d="M37 53h6" stroke="#0F766E" stroke-width="1.8"/>',
    balance:
      '<rect x="16" y="42" width="48" height="22" rx="4" fill="#F1F5F9" stroke="#334155" stroke-width="2"/>' +
      '<rect x="22" y="16" width="36" height="26" rx="2" fill="#E0F2FE" fill-opacity="0.65" stroke="#475569" stroke-width="1.8"/>' +
      '<path d="M26 36h28" stroke="#0F766E" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M40 36v6" stroke="#475569" stroke-width="2.5"/>' +
      '<rect x="24" y="48" width="20" height="10" rx="2" fill="#0B3B37"/>' +
      '<path d="M27 53h12" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="51" cy="51" r="2" fill="#64748B"/><circle cx="57" cy="51" r="2" fill="#64748B"/>',
    centrifuge:
      '<rect x="14" y="34" width="52" height="30" rx="5" fill="#F1F5F9" stroke="#334155" stroke-width="2"/>' +
      '<path d="M16 34c3-13 13-19 24-19s21 6 24 19H16Z" fill="#E2E8F0" stroke="#334155" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="24" y="45" width="22" height="10" rx="2" fill="#0B3B37"/>' +
      '<path d="M28 50h14" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="54" cy="48" r="3" fill="#0F766E"/>' +
      '<circle cx="54" cy="56" r="2.2" fill="#64748B"/>',
    phmeter:
      '<rect x="16" y="30" width="34" height="32" rx="4" fill="#F1F5F9" stroke="#334155" stroke-width="2"/>' +
      '<rect x="22" y="36" width="22" height="12" rx="2" fill="#0B3B37"/>' +
      '<path d="M26 42h14" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="26" cy="55" r="2" fill="#0F766E"/><circle cx="33" cy="55" r="2" fill="#64748B"/><circle cx="40" cy="55" r="2" fill="#64748B"/>' +
      '<path d="M40 30V16h20v20" fill="none" stroke="#475569" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="57" y="34" width="6" height="22" rx="3" fill="#BAE6FD" stroke="#0369A1" stroke-width="1.6"/>',
    thermocycler:
      '<rect x="14" y="28" width="52" height="36" rx="5" fill="#F1F5F9" stroke="#334155" stroke-width="2"/>' +
      '<path d="M18 28l6-12h32l6 12H18Z" fill="#0F766E" stroke="#0B3B37" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="24" y="38" width="32" height="16" rx="2" fill="#0B3B37"/>' +
      '<path d="M28 50l5-7 5 7 5-9 5 9" fill="none" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    stirrer:
      '<rect x="16" y="38" width="48" height="26" rx="4" fill="#F1F5F9" stroke="#334155" stroke-width="2"/>' +
      '<rect x="20" y="33" width="40" height="5" rx="2" fill="#0F766E"/>' +
      '<path d="M30 14h20l-1 19H31L30 14Z" fill="#E0F2FE" stroke="#0284C7" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M36 28h8" stroke="#0284C7" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="29" cy="52" r="5" fill="#CBD5E1" stroke="#334155" stroke-width="1.6"/>' +
      '<circle cx="51" cy="52" r="5" fill="#CBD5E1" stroke="#334155" stroke-width="1.6"/>' +
      '<path d="M29 49v3M51 49v3" stroke="#DC2626" stroke-width="1.8" stroke-linecap="round"/>',
    ultrasonic:
      '<rect x="14" y="28" width="52" height="36" rx="5" fill="#E2E8F0" stroke="#334155" stroke-width="2"/>' +
      '<rect x="20" y="34" width="40" height="12" rx="2" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.6"/>' +
      '<path d="M24 22c4-4 8 4 12 0s8 4 12 0 6 2 8 0" fill="none" stroke="#0284C7" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="24" y="51" width="18" height="7" rx="1.5" fill="#0B3B37"/>' +
      '<circle cx="50" cy="54.5" r="2.2" fill="#0F766E"/><circle cx="57" cy="54.5" r="2.2" fill="#64748B"/>',
    vortex:
      '<path d="M20 42h40l5 22H15l5-22Z" fill="#E2E8F0" stroke="#334155" stroke-width="2" stroke-linejoin="round"/>' +
      '<ellipse cx="40" cy="28" rx="14" ry="5" fill="#0F766E" stroke="#0B3B37" stroke-width="2"/>' +
      '<rect x="35" y="33" width="10" height="9" fill="#475569"/>' +
      '<path d="M22 20c3-5 10-7 18-7" fill="none" stroke="#14B8A6" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M58 20c-3-5-10-7-18-7" fill="none" stroke="#14B8A6" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="3 2"/>' +
      '<circle cx="40" cy="53" r="5" fill="#0F766E" stroke="#FFFFFF" stroke-width="1.4"/>',
    spectrophotometer:
      '<rect x="12" y="28" width="56" height="36" rx="5" fill="#F1F5F9" stroke="#334155" stroke-width="2"/>' +
      '<rect x="18" y="34" width="22" height="16" rx="2" fill="#0B3B37"/>' +
      '<path d="M21 47c4 0 5-10 8-10s4 10 8 10" fill="none" stroke="#5EEAD4" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="44" y="34" width="18" height="22" rx="3" fill="#CBD5E1" stroke="#475569" stroke-width="1.6"/>' +
      '<path d="M44 45h18" stroke="#475569" stroke-width="1.5"/>' +
      '<path d="M20 22h40v6H20z" fill="#0F766E"/>',
    calibration:
      '<rect x="18" y="14" width="44" height="52" rx="5" fill="#FFFBEB" stroke="#B45309" stroke-width="2"/>' +
      '<path d="M28 24h24M28 32h18M28 40h12" stroke="#D97706" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="49" cy="50" r="11" fill="#DCFCE7" stroke="#047857" stroke-width="2"/>' +
      '<path d="M44 50l3.5 3.5L54 46.5" fill="none" stroke="#047857" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    maintenance:
      '<circle cx="40" cy="40" r="14" fill="#CCFBF1" stroke="#0F766E" stroke-width="2"/>' +
      '<path d="M40 14v8M40 58v8M14 40h8M58 40h8M22 22l5.5 5.5M52.5 52.5L58 58M58 22l-5.5 5.5M27.5 52.5L22 58" stroke="#0F766E" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M35 40l3.5 3.5L46 36" fill="none" stroke="#0B3B37" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    sequencing:
      '<path d="M14 54h52" stroke="#475569" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M16 54c4 0 5-28 9-28s4 28 8 28" fill="none" stroke="#0F766E" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M28 54c4 0 5-36 9-36s4 36 8 36" fill="none" stroke="#0284C7" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M42 54c3 0 4-22 8-22s4 22 8 22" fill="none" stroke="#D97706" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M51 54c3 0 4-30 7-30s4 30 7 30" fill="none" stroke="#BE123C" stroke-width="2.4" stroke-linecap="round"/>',
    waste:
      '<rect x="20" y="20" width="40" height="44" rx="5" fill="#FEF3C7" stroke="#B45309" stroke-width="2"/>' +
      '<path d="M20 29h40M20 55h40" stroke="#B45309" stroke-width="2"/>' +
      '<path d="M40 33l9 16H31l9-16Z" fill="#FFFFFF" stroke="#B45309" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M40 39v5" stroke="#B45309" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="40" cy="46.5" r="1" fill="#B45309"/>',
    'mass-spec':
      '<path d="M14 58h52M14 58V16" stroke="#334155" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M22 58V40M29 58V48M36 58V22M44 58V34M52 58V28M59 58V45" stroke="#0F766E" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="36" cy="20" r="3" fill="#0284C7"/>' +
      '<circle cx="52" cy="26" r="2.5" fill="#0F766E"/>',
    custom:
      '<path d="M40 12l24 13v30L40 68 16 55V25l24-13Z" fill="#F1F5F9" stroke="#475569" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M16 25l24 13 24-13M40 38v30" fill="none" stroke="#475569" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<path d="M28 18.5l24 13" stroke="#94A3B8" stroke-width="1.6"/>'
  };

  function renderProductVisual(item, size) {
    var visualType = item && item.visualType;
    if (!visualType || !VISUAL_SVG_PATHS[visualType]) {
      var cat = item && item.category;
      visualType = (cat && VISUAL_FALLBACK_BY_CATEGORY[cat]) || 'custom';
    }
    var dim = size === 'lg' ? 120 : (size === 'sm' ? 36 : 78);
    var body = VISUAL_SVG_PATHS[visualType] || VISUAL_SVG_PATHS.custom;
    return '<svg width="' + dim + '" height="' + dim + '" viewBox="0 0 80 80" fill="none" aria-hidden="true">' + body + '</svg>';
  }

  var JUSTIFICATION_OPTIONS = [
    'Menor preço',
    'Menor prazo',
    'Marca homologada no protocolo',
    'Único com estoque imediato',
    'Qualidade / certificação RBC',
    'Outro'
  ];

  var STORAGE_META = {
    ambiente: { label: 'Ambiente', cls: 'badge-neutral', cold: false },
    '2a8': { label: '2–8 °C', cls: 'badge-info', cold: true },
    menos20: { label: '−20 °C', cls: 'badge-info', cold: true },
    menos80: { label: '−80 °C', cls: 'badge-info', cold: true },
    na: { label: '', cls: '', cold: false }
  };

  var TERM_TOOLTIPS = {
    CAS: 'Número único de identificação química (Chemical Abstracts Service)',
    SKU: 'Código interno do fabricante ou fornecedor para identificar a apresentação',
    NCM: 'Nomenclatura Comum do Mercosul — código fiscal usado na Nota Fiscal',
    HPLC: 'Grau para Cromatografia Líquida de Alta Eficiência (alta pureza, baixo corte UV)',
    'LC-MS': 'Grau ultra-puro para Cromatografia Líquida acoplada a Espectrometria de Massas',
    PA: 'Para Análise (PA / ACS) — pureza adequada para rotina analítica e síntese',
    PF: 'Produto controlado pela Polícia Federal (Lei 10.357/2001 · Siproquim 2)',
    EB: 'Produto controlado pelo Exército Brasileiro (CR / SFPC)',
    ANVISA: 'Item com registro ou notificação sanitária exigida pela ANVISA',
    RBC: 'Rede Brasileira de Calibração (rastreabilidade metrológica INMETRO / ISO 17025)',
    'd.u.': 'Dias úteis estimados para entrega ou execução',
    RFQ: 'Solicitação formal de cotação enviada ao fornecedor'
  };

  var CONTROLLED_META = {
    PF: { label: 'Controlado PF', cls: 'badge-pf', title: TERM_TOOLTIPS.PF },
    EB: { label: 'Controlado EB', cls: 'badge-warning', title: TERM_TOOLTIPS.EB },
    ANVISA: { label: 'ANVISA', cls: 'badge-info', title: TERM_TOOLTIPS.ANVISA }
  };

  var SCENARIO_ORDER = ['optimized', 'fastest', 'singleSupplier'];
  var AGENCY_ORDER = ['FAPESP', 'CNPq', 'CAPES', 'FINEP', 'LEI_14133', 'PRIVADO'];
  var VALID_TABS = ['catalog', 'quote', 'suppliers', 'compliance'];

  var REGULATORY_ROWS = [
    {
      topic: 'Polícia Federal (PF)',
      basis: 'Lei 10.357/2001 · Portaria MJSP 204/2022',
      items: 'Ácido Clorídrico PA, Acetona PA, Ácido Sulfúrico PA, Hidróxido de Sódio PA, Clorofórmio PA, Metanol e demais precursores listados.',
      action: 'Exige CRC/CLF vigente no Siproquim 2 e mapa mensal de controle de entrada e consumo.'
    },
    {
      topic: 'Exército Brasileiro (EB)',
      basis: 'Decreto 10.030/2019 (R-105 / PCE)',
      items: 'Produtos Controlados pelo Exército (ácidos e oxidantes sujeitos ao SFPC).',
      action: 'Exige CR vigente da instituição e do fornecedor, apostilamento do item e guia de tráfego quando aplicável.'
    },
    {
      topic: 'ANVISA',
      basis: 'RDC 665/2022 · RDC 751/2022',
      items: 'Reagentes diagnósticos in vitro, insumos estéreis e equipamentos clínicos.',
      action: 'Conferir registro/notificação ANVISA válido, rastreabilidade de lote e validade mínima.'
    },
    {
      topic: 'Cadeia Fria',
      basis: '2–8 °C · −20 °C · −80 °C',
      items: 'Enzimas, anticorpos, meios de cultura, soro fetal bovino e kits moleculares.',
      action: 'Transporte em embalagem térmica validada (gelo reciclável/seco). Taxa cobrada uma vez por fornecedor.'
    },
    {
      topic: 'ISO 17025 / RBC (Calibração e IQ/OQ)',
      basis: 'ABNT NBR ISO/IEC 17025 · INMETRO',
      items: 'Calibração de micropipetas, balanças analíticas, termômetros, pHmetros e qualificação IQ/OQ.',
      action: 'Solicitar certificado emitido por laboratório acreditado na RBC, com incerteza expandida, padrão rastreável e validade.'
    },
    {
      topic: 'CADRI / PGRSS / MTR-SINIR (Resíduos Classe I)',
      basis: 'CONAMA 358/2005 · RDC ANVISA 222/2018 · PNRS',
      items: 'Solventes orgânicos descartados, ácidos, bases, metais pesados e perfurocortantes/biológicos.',
      action: 'Manter PGRSS atualizado, exigir licença ambiental e emitir MTR-SINIR (e CADRI em SP) antes do descarte.'
    }
  ];

  var data = null;
  var engine = null;
  var state = null;
  var dom = {};
  var activeDetailTab = 'map';
  var drawerOpen = false;
  var activeSuggestionIdx = -1;
  var currentSuggestions = [];

  var searchTimer = null;
  var pulseTimer = null;
  var pendingPasteItems = [];
  var lastClearedBasket = null;
  var rfqState = { supplierId: null, format: 'email' };
  var lastSupplierApplicationText = '';
  var lastCepLookup = '';
  var supplierFilters = { query: '', cert: 'all' };
  var activeModalEl = null;
  var lastFocusedEl = null;
  var listenersBound = false;

  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatFormulaHtml(formula) {
    var raw = String(formula === null || formula === undefined ? '' : formula);
    if (!raw) return '';
    var escaped = escapeHtml(raw);
    if (!/^[A-Z][a-zA-Z0-9]*$/.test(raw)) return escaped;
    return escaped.replace(/([A-Za-z])(\d+)/g, '$1<sub>$2</sub>');
  }

  function genBasketId() {
    return 'b_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function allItems() {
    if (!data || !engine) return [];
    var userProducts = state && Array.isArray(state.userProducts) ? state.userProducts : [];
    return engine.getAllCatalogItems(data.items, userProducts);
  }

  function getItemById(itemId) {
    return allItems().find(function (it) { return it.id === itemId; }) || null;
  }

  function getSupplierById(supplierId) {
    return data.suppliers.find(function (s) { return s.id === supplierId; }) || null;
  }

  function resolveSupplier(supplierId, offer) {
    if (offer && offer.supplier && offer.supplier.tradeName) return offer.supplier;
    var found = getSupplierById(supplierId);
    if (found) return found;
    var name = (offer && offer.customSupplierName) || supplierId || 'Fornecedor informado';
    return {
      id: supplierId || 'custom-sup',
      name: name,
      tradeName: name,
      cnpj: 'A confirmar',
      city: 'Brasil',
      state: 'BR',
      rating: 0,
      freeShippingAbove: 0,
      minOrder: 0,
      coldChainFee: 0,
      verified: false
    };
  }

  function getCategoryLabel(categoryId) {
    var cat = data.categories.find(function (c) { return c.id === categoryId; });
    return cat ? (cat.shortLabel || cat.label) : categoryId;
  }

  function getAgencyLabel(agencyKey) {
    var entry = data.complianceChecklists && data.complianceChecklists[agencyKey];
    return entry ? entry.label : agencyKey;
  }

  function getBasketEntryForItem(itemId) {
    return state.basket.find(function (b) { return !b.isCustom && b.itemId === itemId; }) || null;
  }

  function normalizeBudget(val) {
    var n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  function formatDateBR(date) {
    try {
      return (date || new Date()).toLocaleDateString('pt-BR');
    } catch (_e) {
      var d = date || new Date();
      return String(d.getDate()).padStart(2, '0') + '/' +
        String(d.getMonth() + 1).padStart(2, '0') + '/' +
        d.getFullYear();
    }
  }

  function getGradeMeta(grade) {
    if (!grade) return null;
    var g = String(grade);
    var lower = g.toLowerCase();
    if (/lc[\s-]?ms/.test(lower)) return { cls: 'badge-grade-hplc', title: TERM_TOOLTIPS['LC-MS'] };
    if (/hplc|uhplc|espectro|uv/.test(lower)) return { cls: 'badge-grade-hplc', title: TERM_TOOLTIPS.HPLC };
    if (/\bp\.?a\.?\b|\bacs\b|anal[ií]t/.test(lower)) return { cls: 'badge-grade-pa', title: TERM_TOOLTIPS.PA };
    if (/molecul|biomol|pcr|rnase|dnase|est[eé]ril|cultura|celular/.test(lower)) {
      return { cls: 'badge-grade-bio', title: 'Grau indicado para biologia molecular / cultura celular' };
    }
    if (/rbc|iso\s*17025/.test(lower)) return { cls: 'badge-grade-bio', title: TERM_TOOLTIPS.RBC };
    return { cls: 'badge-grade-other', title: 'Grau / especificação: ' + g };
  }

  function gradeBadge(grade) {
    var meta = getGradeMeta(grade);
    if (!meta) return '';
    return '<span class="badge ' + meta.cls + '" title="' + escapeHtml(meta.title) + '">' + escapeHtml(grade) + '</span>';
  }

  function codeChipHtml(cas, catalogCode) {
    var isCas = Boolean(cas);
    var text = isCas ? 'CAS ' + cas : (catalogCode || '—');
    var title = isCas ? TERM_TOOLTIPS.CAS : TERM_TOOLTIPS.SKU;
    return '<code class="code-chip" title="' + escapeHtml(title) + '">' + escapeHtml(text) + '</code>';
  }

  function duHtml(days) {
    return escapeHtml(days) + ' <span title="' + escapeHtml(TERM_TOOLTIPS['d.u.']) + '">d.u.</span>';
  }

  function storageBadge(storage, hideAmbient) {
    var meta = STORAGE_META[storage];
    if (!meta || !meta.label) return '';
    if (hideAmbient && !meta.cold) return '';
    var title = meta.cold
      ? 'Requer transporte refrigerado/congelado em embalagem térmica (' + meta.label + ')'
      : 'Armazenamento em temperatura ambiente';
    return '<span class="badge ' + meta.cls + '" title="' + escapeHtml(title) + '">' + escapeHtml(meta.label) + '</span>';
  }

  function controlledBadge(controlled) {
    if (!controlled || controlled === 'nenhum') return '';
    var meta = CONTROLLED_META[controlled] || { label: controlled, cls: 'badge-warning', title: '' };
    var titleAttr = meta.title ? ' title="' + escapeHtml(meta.title) + '"' : '';
    return '<span class="badge ' + meta.cls + '"' + titleAttr + '>' + escapeHtml(meta.label) + '</span>';
  }

  function getScenarioDisplayLabel(key, fallback) {
    return SCENARIO_LABELS[key] || fallback || key;
  }

  function getScenarios() {
    var res = engine.computeScenarios(state.basket, allItems(), data.suppliers);
    var activeKey = res[state.activeScenario] ? state.activeScenario : 'optimized';
    return {
      map: res,
      activeKey: activeKey,
      active: res[activeKey],
      warnings: Array.isArray(res.warnings) ? res.warnings : []
    };
  }

  function persistState() {
    engine.saveState(state);
  }

  function syncBodyScrollLock() {
    if (activeModalEl || drawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
  }

  function pulseCartButton() {
    if (!dom.openCartDrawerBtn) return;
    dom.openCartDrawerBtn.classList.remove('is-pulse');
    void dom.openCartDrawerBtn.offsetWidth;
    dom.openCartDrawerBtn.classList.add('is-pulse');
    clearTimeout(pulseTimer);
    pulseTimer = setTimeout(function () {
      if (dom.openCartDrawerBtn) dom.openCartDrawerBtn.classList.remove('is-pulse');
    }, 700);
  }

  // ==================== TOASTS ====================
  function dismissAllToasts() {
    if (!dom.toastContainer) return;
    dom.toastContainer.innerHTML = '';
  }

  function showToast(message, options) {
    if (!dom.toastContainer) return;
    var opts = options || {};
    var type = opts.type || 'info';
    var duration = typeof opts.duration === 'number' ? opts.duration : 3400;

    while (dom.toastContainer.children.length >= 2) {
      dom.toastContainer.removeChild(dom.toastContainer.firstChild);
    }

    var toast = document.createElement('div');
    toast.className = 'toast' + (type !== 'info' ? ' toast-' + type : '');
    toast.setAttribute('role', type === 'danger' || type === 'warning' ? 'alert' : 'status');

    var msgSpan = document.createElement('span');
    msgSpan.textContent = message;
    toast.appendChild(msgSpan);

    if (opts.actionLabel && typeof opts.onAction === 'function') {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = opts.actionLabel;
      btn.addEventListener('click', function () {
        opts.onAction();
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      });
      toast.appendChild(btn);
    }

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Fechar aviso');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    });
    toast.appendChild(closeBtn);

    dom.toastContainer.appendChild(toast);
    if (duration > 0) {
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, duration);
    }
  }

  // ==================== MODAIS & CART DRAWER ====================
  function openModal(modalId) {
    var modal = el(modalId);
    if (!modal) return;
    dismissAllToasts();
    if (drawerOpen) closeCartDrawer(true);
    if (activeModalEl && activeModalEl !== modal) {
      closeModal(activeModalEl.id);
    }
    hideSearchSuggestions();
    lastFocusedEl = document.activeElement;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    activeModalEl = modal;
    syncBodyScrollLock();

    var focusEl = modal.querySelector('input, textarea, select, button:not([data-close-modal])') ||
      modal.querySelector('[data-close-modal]');
    if (focusEl && typeof focusEl.focus === 'function') {
      setTimeout(function () { focusEl.focus(); }, 20);
    }
  }

  function closeModal(modalId) {
    var modal = modalId ? el(modalId) : activeModalEl;
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    if (activeModalEl === modal) {
      activeModalEl = null;
      syncBodyScrollLock();
    }
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
      lastFocusedEl = null;
    }
  }

  function openCartDrawer() {
    if (!dom.cartDrawerBackdrop) return;
    hideSearchSuggestions();
    if (activeModalEl) closeModal(activeModalEl.id);
    renderCartDrawer();
    lastFocusedEl = document.activeElement;
    dom.cartDrawerBackdrop.hidden = false;
    dom.cartDrawerBackdrop.setAttribute('aria-hidden', 'false');
    drawerOpen = true;
    syncBodyScrollLock();

    var closeBtn = dom.cartDrawerBackdrop.querySelector('[data-close-drawer]');
    if (closeBtn && typeof closeBtn.focus === 'function') {
      setTimeout(function () { closeBtn.focus(); }, 20);
    }
  }

  function closeCartDrawer(skipFocusRestore) {
    if (!dom.cartDrawerBackdrop) return;
    dom.cartDrawerBackdrop.hidden = true;
    dom.cartDrawerBackdrop.setAttribute('aria-hidden', 'true');
    drawerOpen = false;
    syncBodyScrollLock();
    if (!skipFocusRestore && lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
      lastFocusedEl = null;
    }
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text);
      });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error('copy_failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  function fetchJsonWithTimeout(url, timeoutMs) {
    var ms = Number(timeoutMs) > 0 ? Number(timeoutMs) : 6000;
    if (typeof fetch !== 'function') {
      return Promise.reject(new Error('fetch_unavailable'));
    }
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, ms) : null;
    return fetch(url, controller ? { signal: controller.signal } : undefined)
      .then(function (resp) {
        if (timer) clearTimeout(timer);
        if (!resp.ok) throw new Error('http_' + resp.status);
        return resp.json();
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        throw err;
      });
  }

  function renderSavedCepStatus() {
    if (!dom.projectCepStatus) return;
    var cepDigits = String((state.projectMeta && state.projectMeta.cep) || '').replace(/\D/g, '');
    if (cepDigits.length === 8 && state.projectMeta.city && state.projectMeta.state) {
      dom.projectCepStatus.textContent = '✓ ' + state.projectMeta.city + ' / ' + state.projectMeta.state + (state.projectMeta.neighborhood ? ' — ' + state.projectMeta.neighborhood : '');
      dom.projectCepStatus.className = 'field-live-status is-ok';
    }
  }

  function lookupCepBrasilApi(cepDigits) {
    if (!cepDigits || cepDigits.length !== 8 || cepDigits === lastCepLookup) return;
    lastCepLookup = cepDigits;
    if (dom.projectCepStatus) {
      dom.projectCepStatus.textContent = 'Consultando CEP...';
      dom.projectCepStatus.className = 'field-live-status is-info';
    }
    fetchJsonWithTimeout('https://brasilapi.com.br/api/cep/v2/' + encodeURIComponent(cepDigits), 6000)
      .then(function (res) {
        if (!res || !res.city || !res.state) throw new Error('invalid_cep');
        state.projectMeta.city = res.city;
        state.projectMeta.state = res.state;
        state.projectMeta.neighborhood = res.neighborhood || '';
        persistState();
        if (dom.projectCepStatus) {
          dom.projectCepStatus.textContent = '✓ ' + res.city + ' / ' + res.state + (res.neighborhood ? ' — ' + res.neighborhood : '');
          dom.projectCepStatus.className = 'field-live-status is-ok';
        }
        if (state.activeTab === 'quote') {
          var sc = getScenarios();
          renderQuoteWarnings(sc.warnings, sc.active);
        }
      })
      .catch(function () {
        lastCepLookup = '';
        if (dom.projectCepStatus) {
          dom.projectCepStatus.textContent = 'CEP não localizado online (usando estimativa padrão)';
          dom.projectCepStatus.className = 'field-live-status is-muted';
        }
      });
  }

  function lookupCnpjBrasilApi(cnpjDigits) {
    if (!engine.validateCNPJ || !engine.validateCNPJ(cnpjDigits)) {
      if (dom.supCnpjStatus) {
        dom.supCnpjStatus.textContent = 'Dígitos verificadores do CNPJ inválidos.';
        dom.supCnpjStatus.className = 'field-live-status is-error';
      }
      showToast('Informe um CNPJ válido com 14 dígitos antes de consultar.', { type: 'warning' });
      return;
    }
    if (dom.supCnpjStatus) {
      dom.supCnpjStatus.textContent = 'Consultando Receita Federal (BrasilAPI)...';
      dom.supCnpjStatus.className = 'field-live-status is-info';
    }
    fetchJsonWithTimeout('https://brasilapi.com.br/api/cnpj/v1/' + encodeURIComponent(cnpjDigits), 7000)
      .then(function (res) {
        if (!res || (!res.razao_social && !res.nome_fantasia)) throw new Error('invalid_cnpj');
        var officialName = String(res.nome_fantasia || res.razao_social || '').trim();
        if (dom.supCompany && officialName) dom.supCompany.value = officialName;
        if (dom.supState && res.uf) {
          var matched = Array.prototype.some.call(dom.supState.options, function (opt) { return opt.value === res.uf; });
          if (matched) dom.supState.value = res.uf;
        }
        if (dom.supCnpjStatus) {
          dom.supCnpjStatus.textContent = '✓ ' + (res.descricao_situacao_cadastral || 'Ativa') + ' (Receita Federal) — ' + (res.municipio || '') + '/' + (res.uf || '');
          dom.supCnpjStatus.className = 'field-live-status is-ok';
        }
        showToast('Dados preenchidos automaticamente pela Receita Federal.', { type: 'success', duration: 2800 });
      })
      .catch(function () {
        if (dom.supCnpjStatus) {
          dom.supCnpjStatus.textContent = 'CNPJ matematicamente válido (consulta online indisponível no momento).';
          dom.supCnpjStatus.className = 'field-live-status is-info';
        }
      });
  }

  function lookupNcmBrasilApi(rawQuery) {
    var q = String(rawQuery || '').trim();
    if (!q) {
      if (dom.npNcmStatus) {
        dom.npNcmStatus.textContent = 'Digite um nome de produto ou dígitos do NCM para buscar.';
        dom.npNcmStatus.className = 'field-live-status is-muted';
      }
      return;
    }
    if (dom.npNcmStatus) {
      dom.npNcmStatus.textContent = 'Consultando NCM na BrasilAPI...';
      dom.npNcmStatus.className = 'field-live-status is-info';
    }
    fetchJsonWithTimeout('https://brasilapi.com.br/api/ncm/v1?search=' + encodeURIComponent(q), 6500)
      .then(function (res) {
        if (Array.isArray(res) && res.length > 0 && res[0].codigo) {
          if (dom.npNcm) dom.npNcm.value = res[0].codigo;
          if (dom.npNcmStatus) {
            dom.npNcmStatus.textContent = '✓ ' + res[0].codigo + ' — ' + String(res[0].descricao || '').slice(0, 68);
            dom.npNcmStatus.className = 'field-live-status is-ok';
          }
        } else {
          if (dom.npNcmStatus) {
            dom.npNcmStatus.textContent = 'Nenhum NCM encontrado — deixe em branco se preferir.';
            dom.npNcmStatus.className = 'field-live-status is-muted';
          }
        }
      })
      .catch(function () {
        if (dom.npNcmStatus) {
          dom.npNcmStatus.textContent = 'Consulta NCM indisponível online no momento.';
          dom.npNcmStatus.className = 'field-live-status is-muted';
        }
      });
  }

  function copyShareableQuoteLink() {
    if (!state.basket.length) {
      showToast('Adicione itens ao orçamento antes de copiar o link.', { type: 'warning' });
      return;
    }
    if (!engine.encodeShareState) return;
    var token = engine.encodeShareState(state.basket, state.projectMeta, state.activeScenario);
    var base = window.location.protocol === 'file:'
      ? 'https://justissim0.github.io/labcota/'
      : (window.location.origin + window.location.pathname);
    var shareUrl = base + '?c=' + token;
    copyToClipboard(shareUrl).then(function () {
      showToast('Link do orçamento copiado! Compartilhe com colegas ou orientador.', { type: 'success', duration: 3600 });
    }).catch(function () {
      showToast('Não foi possível copiar o link automaticamente.', { type: 'warning' });
    });
  }

  function handlePasteFileUpload(e) {
    var file = e.target && e.target.files ? e.target.files[0] : null;
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var text = String(reader.result || '');
      var converted = engine.parseCsvTextToLines ? engine.parseCsvTextToLines(text) : text;
      if (dom.pasteListInput) dom.pasteListInput.value = converted;
      if (dom.pasteListConfirmBtn) dom.pasteListConfirmBtn.disabled = !converted.trim();
      parsePasteList();
      showToast('Arquivo "' + file.name + '" importado.', { type: 'success', duration: 2800 });
    };
    reader.onerror = function () {
      showToast('Não foi possível ler o arquivo selecionado.', { type: 'warning' });
    };
    reader.readAsText(file, 'UTF-8');
  }

  function loadSharedQuoteFromUrl() {
    try {
      if (typeof URLSearchParams !== 'function' || !window.location.search) return 0;
      var params = new URLSearchParams(window.location.search);
      var token = params.get('c');
      if (!token || !engine.decodeShareState) return 0;
      var decoded = engine.decodeShareState(token);
      if (!decoded || !decoded.basket.length) return 0;
      state.basket = decoded.basket;
      state.projectMeta = Object.assign({}, state.projectMeta, decoded.projectMeta);
      state.activeScenario = decoded.activeScenario || 'optimized';
      state.activeTab = 'quote';
      persistState();
      try {
        window.history.replaceState(null, '', window.location.pathname);
      } catch (_) {}
      return decoded.basket.length;
    } catch (_) {
      return 0;
    }
  }

  // ==================== NAVEGAÇÃO & HEADER ====================
  function setActiveTab(tabName) {
    var target = VALID_TABS.indexOf(tabName) !== -1 ? tabName : 'catalog';
    state.activeTab = target;
    persistState();

    document.querySelectorAll('.nav-tab[data-tab]').forEach(function (btn) {
      var active = btn.getAttribute('data-tab') === target;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    VALID_TABS.forEach(function (name) {
      var section = el('view-' + name);
      if (section) section.hidden = name !== target;
    });

    if (target === 'quote') renderQuoteView();
    else if (target === 'suppliers') renderSuppliersView();
    else if (target === 'compliance') renderComplianceView();
    else renderCatalogView();

    renderCategoryTabs();
    renderMobileBasketBar();
  }

  function setDetailTab(tabName) {
    activeDetailTab = tabName === 'suppliers' ? 'suppliers' : 'map';
    if (dom.quoteDetailTabs) {
      dom.quoteDetailTabs.querySelectorAll('[data-detail-tab]').forEach(function (btn) {
        var isActive = btn.getAttribute('data-detail-tab') === activeDetailTab;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
    }
    if (dom.comparativeMapTableWrap) dom.comparativeMapTableWrap.hidden = activeDetailTab !== 'map';
    if (dom.supplierBreakdownGrid) dom.supplierBreakdownGrid.hidden = activeDetailTab !== 'suppliers';
  }

  function updateHeaderBadges() {
    var sc = getScenarios();
    var lineCount = state.basket.length;
    var unitCount = state.basket.reduce(function (acc, b) {
      return acc + (Number(b.qty) || 0);
    }, 0);

    if (dom.basketCountBadge) {
      dom.basketCountBadge.textContent = String(lineCount);
      dom.basketCountBadge.setAttribute('title', lineCount + ' item(ns) · ' + unitCount + ' unidade(s)');
    }
    if (dom.basketTotalBadge) {
      dom.basketTotalBadge.textContent = engine.formatBRL(sc.active.grandTotal || 0);
    }
  }

  function renderMobileBasketBar(scStateArg) {
    if (!dom.mobileBasketBar) return;
    var count = state.basket.length;
    var shouldHide = count === 0 || state.activeTab === 'quote';
    dom.mobileBasketBar.hidden = shouldHide;
    if (shouldHide) return;

    var sc = (scStateArg || getScenarios()).active;
    if (dom.mobileBasketSummary) {
      dom.mobileBasketSummary.textContent =
        count + (count === 1 ? ' item' : ' itens') + ' · ' + engine.formatBRL(sc.grandTotal || 0);
    }
  }

  // ==================== CART DRAWER RENDER ====================
  function renderCartDrawer(scStateArg) {
    if (!dom.cartDrawerBody || !dom.cartDrawerTotals) return;
    var sc = (scStateArg || getScenarios()).active;
    var count = state.basket.length;

    if (dom.cartDrawerCount) {
      dom.cartDrawerCount.textContent = String(count);
    }
    if (dom.cartCheckoutBtn) {
      dom.cartCheckoutBtn.disabled = count === 0;
    }

    if (count === 0) {
      dom.cartDrawerBody.innerHTML =
        '<div class="cart-empty">' +
          '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/>' +
            '<path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>' +
          '</svg>' +
          '<h3 class="cart-empty-title">Seu carrinho está vazio</h3>' +
          '<p class="cart-empty-desc">Adicione produtos da loja ou carregue um kit pronto para comparar 3 distribuidores.</p>' +
          '<button type="button" class="btn btn-primary btn-sm" data-load-protocol="hplc-rp">Carregar Kit HPLC</button>' +
        '</div>';

      dom.cartDrawerTotals.innerHTML =
        '<div class="drawer-total-row"><span>Subtotal</span><span>R$ 0,00</span></div>' +
        '<div class="drawer-total-row is-grand"><span>Total est.</span><span>R$ 0,00</span></div>';
      return;
    }

    var lineMap = new Map();
    sc.lines.forEach(function (l) { lineMap.set(l.basketId, l); });

    var listHtml = state.basket.map(function (entry) {
      var line = lineMap.get(entry.id) || {};
      var item = !entry.isCustom ? getItemById(entry.itemId) : null;
      var name = entry.isCustom ? (entry.customName || 'Item avulso') : (item ? item.name : 'Item');
      var metaText = entry.isCustom
        ? ('Avulso · ' + (entry.customUnit || 'un'))
        : ((item ? item.unit : '') + (line.supplier ? ' · ' + line.supplier.tradeName : ''));
      var lineTotal = entry.isCustom
        ? (Number(entry.customEstPrice) || 0) * (Number(entry.qty) || 1)
        : (line.lineTotal || 0);

      return '<article class="cart-item">' +
        '<div class="cart-item-thumb">' + renderProductVisual(item || { category: 'custom', visualType: 'custom' }, 'sm') + '</div>' +
        '<div class="cart-item-info">' +
          '<div class="cart-item-name">' + escapeHtml(name) + '</div>' +
          '<div class="cart-item-meta">' + escapeHtml(metaText) + '</div>' +
          '<div class="cart-item-bottom">' +
            '<div class="qty-stepper qty-stepper-sm" aria-label="Quantidade de ' + escapeHtml(name) + '">' +
              '<button type="button" class="qty-btn" data-action="basket-qty-dec" data-basket-id="' + escapeHtml(entry.id) + '" aria-label="Diminuir quantidade">−</button>' +
              '<span class="qty-value">' + escapeHtml(entry.qty) + '</span>' +
              '<button type="button" class="qty-btn" data-action="basket-qty-inc" data-basket-id="' + escapeHtml(entry.id) + '" aria-label="Aumentar quantidade">+</button>' +
            '</div>' +
            '<span class="cart-item-price">' + escapeHtml(engine.formatBRL(lineTotal)) + '</span>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="cart-item-remove" data-action="basket-remove" data-basket-id="' + escapeHtml(entry.id) + '" aria-label="Remover ' + escapeHtml(name) + '">×</button>' +
      '</article>';
    }).join('');

    dom.cartDrawerBody.innerHTML = '<div class="cart-items-list">' + listHtml + '</div>';

    var freightValue = Number(sc.freight) || 0;
    var coldValue = Number(sc.coldChain) || 0;
    var savingsValue = Number(sc.savingsVsAvg) || 0;

    dom.cartDrawerTotals.innerHTML =
      '<div class="drawer-total-row"><span>Subtotal (' + count + (count === 1 ? ' item' : ' itens') + ')</span><span>' + escapeHtml(engine.formatBRL(sc.subtotal || 0)) + '</span></div>' +
      '<div class="drawer-total-row"><span>Frete est.</span><span>' + (freightValue === 0 ? 'Grátis' : escapeHtml(engine.formatBRL(freightValue))) + '</span></div>' +
      (coldValue > 0 ? '<div class="drawer-total-row"><span>Cadeia fria</span><span>' + escapeHtml(engine.formatBRL(coldValue)) + '</span></div>' : '') +
      (savingsValue > 0 ? '<div class="drawer-total-row is-savings"><span>Economia vs. média</span><span>−' + escapeHtml(engine.formatBRL(savingsValue)) + '</span></div>' : '') +
      '<div class="drawer-total-row is-grand"><span>Total est.</span><span>' + escapeHtml(engine.formatBRL(sc.grandTotal || 0)) + '</span></div>';
  }

  // ==================== BUSCA & AUTOCOMPLETE ====================
  function hideSearchSuggestions() {
    if (!dom.searchSuggestions) return;
    dom.searchSuggestions.hidden = true;
    dom.searchSuggestions.innerHTML = '';
    activeSuggestionIdx = -1;
    currentSuggestions = [];
    if (dom.catalogSearch) {
      dom.catalogSearch.setAttribute('aria-expanded', 'false');
    }
  }

  function renderSearchSuggestions(query) {
    if (!dom.searchSuggestions || !dom.catalogSearch) return;
    var trimmed = String(query || '').trim();
    if (!trimmed) {
      hideSearchSuggestions();
      return;
    }

    var hits = engine.getSearchSuggestions(trimmed, allItems(), data.suppliers, 6);
    currentSuggestions = hits;
    activeSuggestionIdx = -1;

    if (!hits.length) {
      dom.searchSuggestions.innerHTML =
        '<div class="suggestion-empty">Nenhum produto encontrado para &ldquo;' + escapeHtml(trimmed) + '&rdquo;. Tente cadastrar na loja!</div>';
      dom.searchSuggestions.hidden = false;
      dom.catalogSearch.setAttribute('aria-expanded', 'true');
      return;
    }

    dom.searchSuggestions.innerHTML = hits.map(function (hit, idx) {
      var meta = hit.cas ? 'CAS ' + hit.cas : getCategoryLabel(hit.category);
      if (hit.isUserProduct) meta += ' · Cadastrado';
      var offerText = hit.offerCount === 1 ? '1 loja' : hit.offerCount + ' lojas';
      return '<button type="button" class="suggestion-item" role="option" aria-selected="false" data-action="pick-suggestion" data-item-id="' + escapeHtml(hit.id) + '" data-idx="' + idx + '">' +
        '<span class="suggestion-thumb">' + renderProductVisual(hit, 'sm') + '</span>' +
        '<span class="suggestion-info">' +
          '<span class="suggestion-name">' + escapeHtml(hit.name) + '</span>' +
          '<span class="suggestion-meta">' + escapeHtml(meta) + '</span>' +
        '</span>' +
        '<span class="suggestion-price-col">' +
          '<span class="suggestion-price">' + escapeHtml(engine.formatBRL(hit.minPrice)) + '</span>' +
          '<span class="suggestion-offers">' + escapeHtml(offerText) + '</span>' +
        '</span>' +
      '</button>';
    }).join('');

    dom.searchSuggestions.hidden = false;
    dom.catalogSearch.setAttribute('aria-expanded', 'true');
  }

  function updateSuggestionHighlight() {
    if (!dom.searchSuggestions) return;
    dom.searchSuggestions.querySelectorAll('.suggestion-item').forEach(function (node, idx) {
      var isAct = idx === activeSuggestionIdx;
      node.classList.toggle('is-active', isAct);
      node.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
  }

  // ==================== MUTAÇÕES DO CARRINHO ====================
  function addCatalogItem(itemId, qty, supplierId) {
    var item = getItemById(itemId);
    if (!item) return null;
    var addQty = Math.max(1, parseInt(qty, 10) || 1);
    var existing = getBasketEntryForItem(itemId);

    if (existing) {
      existing.qty += addQty;
      if (supplierId !== undefined) existing.selectedSupplierId = supplierId || null;
    } else {
      state.basket.push({
        id: genBasketId(),
        itemId: item.id,
        qty: addQty,
        selectedSupplierId: supplierId || null,
        justification: ''
      });
    }

    persistState();
    syncAfterBasketChange();
    pulseCartButton();
    return item;
  }

  function setCatalogItemQty(itemId, newQty) {
    var existing = getBasketEntryForItem(itemId);
    var q = parseInt(newQty, 10);
    if (!existing) {
      if (q > 0) addCatalogItem(itemId, q);
      return;
    }
    if (!Number.isFinite(q) || q <= 0) {
      state.basket = state.basket.filter(function (b) { return b.id !== existing.id; });
    } else {
      existing.qty = Math.min(9999, q);
    }
    persistState();
    syncAfterBasketChange();
  }

  function updateBasketQty(basketId, newQty) {
    var entry = state.basket.find(function (b) { return b.id === basketId; });
    if (!entry) return;
    var q = parseInt(newQty, 10);
    if (!Number.isFinite(q) || q <= 0) {
      state.basket = state.basket.filter(function (b) { return b.id !== basketId; });
    } else {
      entry.qty = Math.min(9999, q);
    }
    persistState();
    syncAfterBasketChange();
  }

  function removeBasketItem(basketId) {
    state.basket = state.basket.filter(function (b) { return b.id !== basketId; });
    persistState();
    syncAfterBasketChange();
    showToast('Item removido do carrinho.', { duration: 2400 });
  }

  function loadProtocolKit(protocolId) {
    var proto = data.protocols.find(function (p) { return p.id === protocolId; });
    if (!proto) return null;

    var count = 0;
    proto.items.forEach(function (entry) {
      if (!getItemById(entry.itemId)) return;
      var q = Math.max(1, parseInt(entry.qty, 10) || 1);
      var existing = getBasketEntryForItem(entry.itemId);
      if (existing) existing.qty += q;
      else {
        state.basket.push({
          id: genBasketId(),
          itemId: entry.itemId,
          qty: q,
          selectedSupplierId: null,
          justification: ''
        });
      }
      count += 1;
    });

    persistState();
    syncAfterBasketChange();
    pulseCartButton();
    showToast('"' + (PROTOCOL_SHORT_NAMES[proto.id] || proto.name) + '" adicionado ao carrinho (' + count + ' itens).', {
      type: 'success',
      actionLabel: state.activeTab !== 'quote' ? 'Abrir Carrinho' : undefined,
      onAction: state.activeTab !== 'quote' ? function () { openCartDrawer(); } : undefined
    });
    return proto;
  }

  function clearBasketWithUndo() {
    if (state.basket.length === 0) return;
    lastClearedBasket = state.basket.map(function (b) { return Object.assign({}, b); });
    state.basket = [];
    persistState();
    syncAfterBasketChange();
    showToast('Orçamento esvaziado.', {
      duration: 6000,
      actionLabel: 'Desfazer',
      onAction: function () {
        if (lastClearedBasket && lastClearedBasket.length > 0) {
          state.basket = lastClearedBasket;
          lastClearedBasket = null;
          persistState();
          syncAfterBasketChange();
          showToast('Itens restaurados.', { type: 'success', duration: 2400 });
        }
      }
    });
  }

  function syncAfterBasketChange() {
    var scState = getScenarios();
    updateHeaderBadges();
    renderMobileBasketBar(scState);
    if (drawerOpen) renderCartDrawer(scState);
    if (state.activeTab === 'catalog') renderCatalogGrid();
    else if (state.activeTab === 'quote') renderQuoteView(scState);
    else if (state.activeTab === 'compliance') renderBudgetCalculator();
  }

  // ==================== VIEW 1: LOJA / CATÁLOGO ====================
  function populateSupplierDatalist() {
    if (!dom.supplierNameList) return;
    var sups = data.suppliers.slice().sort(function (a, b) {
      return a.tradeName.localeCompare(b.tradeName, 'pt-BR');
    });
    dom.supplierNameList.innerHTML = sups.map(function (s) {
      return '<option value="' + escapeHtml(s.tradeName) + '"></option>';
    }).join('');
  }

  function populateCatalogFilters() {
    if (dom.filterGrade) {
      var prevGrade = state && state.filters ? state.filters.grade : 'all';
      var gradeSet = new Set();
      allItems().forEach(function (it) { if (it.grade) gradeSet.add(it.grade); });
      var grades = Array.from(gradeSet).sort(function (a, b) {
        return a.localeCompare(b, 'pt-BR');
      });
      dom.filterGrade.innerHTML = '<option value="all">Todos os graus</option>' +
        grades.map(function (g) {
          return '<option value="' + escapeHtml(g) + '">' + escapeHtml(g) + '</option>';
        }).join('');
      if (prevGrade && prevGrade !== 'all' && gradeSet.has(prevGrade)) {
        dom.filterGrade.value = prevGrade;
      } else {
        dom.filterGrade.value = 'all';
      }
    }

    if (dom.filterSupplier) {
      var prevSup = state && state.filters ? state.filters.supplierId : 'all';
      var sups = data.suppliers.slice().sort(function (a, b) {
        return a.tradeName.localeCompare(b.tradeName, 'pt-BR');
      });
      dom.filterSupplier.innerHTML = '<option value="all">Todos os distribuidores</option>' +
        sups.map(function (s) {
          return '<option value="' + escapeHtml(s.id) + '">' + escapeHtml(s.tradeName) + ' (' + escapeHtml(s.state) + ')</option>';
        }).join('');
      dom.filterSupplier.value = prevSup || 'all';
    }
  }

  function renderProtocolKits() {
    if (!dom.protocolKitsGrid) return;
    dom.protocolKitsGrid.innerHTML = data.protocols.map(function (proto) {
      var shortName = PROTOCOL_SHORT_NAMES[proto.id] || proto.name;
      var tooltip = proto.name + ' (' + proto.area + ') — ' + proto.description;
      return '<button type="button" class="protocol-pill" data-action="load-protocol" data-protocol-id="' + escapeHtml(proto.id) + '" title="' + escapeHtml(tooltip) + '">' +
        '<span>' + escapeHtml(shortName) + '</span>' +
        '<span class="protocol-pill-count">' + proto.items.length + '</span>' +
      '</button>';
    }).join('');
  }

  function renderCategoryTabs() {
    if (!dom.categoryTabs) return;
    var items = allItems();
    var counts = { all: items.length };
    items.forEach(function (it) {
      counts[it.category] = (counts[it.category] || 0) + 1;
    });

    dom.categoryTabs.innerHTML = data.categories.map(function (cat) {
      var active = state.activeTab === 'catalog' && state.filters.category === cat.id;
      return '<button type="button" class="category-tab' + (active ? ' is-active' : '') + '" ' +
        'role="tab" aria-selected="' + (active ? 'true' : 'false') + '" ' +
        'data-action="select-category" data-category="' + escapeHtml(cat.id) + '">' +
        getCategoryIcon(cat.id) +
        '<span>' + escapeHtml(cat.shortLabel || cat.label) + '</span>' +
        '<span class="tab-count">' + (counts[cat.id] || 0) + '</span>' +
      '</button>';
    }).join('');
  }

  function getActiveFilterCount() {
    var f = state.filters || {};
    var n = 0;
    if (f.grade && f.grade !== 'all') n += 1;
    if (f.stockOnly) n += 1;
    if (f.coldChain) n += 1;
    if (f.controlledFilter && f.controlledFilter !== 'all') n += 1;
    if (f.supplierId && f.supplierId !== 'all') n += 1;
    if (f.sortBy && f.sortBy !== 'popular') n += 1;
    return n;
  }

  function updateFilterCountBadge() {
    if (!dom.filterActiveCount) return;
    var count = getActiveFilterCount();
    dom.filterActiveCount.textContent = String(count);
    dom.filterActiveCount.hidden = count === 0;
  }

  function syncFilterInputs() {
    var f = state.filters;
    if (dom.catalogSearch) dom.catalogSearch.value = f.query || '';
    if (dom.clearSearchBtn) dom.clearSearchBtn.hidden = !(f.query && f.query.length > 0);
    if (dom.filterGrade) dom.filterGrade.value = f.grade || 'all';
    if (dom.filterStock) dom.filterStock.checked = Boolean(f.stockOnly);
    if (dom.filterCold) dom.filterCold.checked = Boolean(f.coldChain);
    if (dom.filterControlled) dom.filterControlled.value = f.controlledFilter || 'all';
    if (dom.filterSupplier) dom.filterSupplier.value = f.supplierId || 'all';
    if (dom.filterSort) dom.filterSort.value = f.sortBy || 'popular';
    updateFilterCountBadge();
  }

  function getControlledFilterLabel(val) {
    if (val === 'controlled') return 'controlados';
    if (val === 'none') return 'sem controle';
    if (val === 'PF') return 'Polícia Federal (PF)';
    if (val === 'EB') return 'Exército (EB)';
    if (val === 'ANVISA') return 'ANVISA';
    return '';
  }

  function renderCatalogGrid() {
    if (!dom.catalogGrid) return;
    var combined = allItems();
    var items = engine.filterCatalog(combined, data.suppliers, state.filters);
    updateFilterCountBadge();

    if (dom.resultsSummary) {
      var f = state.filters;
      var heading = f.category === 'all' ? 'Todos os produtos' : getCategoryLabel(f.category);
      var activeFilters = [];
      if (f.query) activeFilters.push('busca "' + f.query + '"');
      if (f.supplierId !== 'all') {
        var sup = getSupplierById(f.supplierId);
        if (sup) activeFilters.push(sup.tradeName);
      }
      if (f.grade !== 'all') activeFilters.push(f.grade);
      if (f.stockOnly) activeFilters.push('pronta entrega');
      if (f.coldChain) activeFilters.push('cadeia fria');
      var ctrlLabel = getControlledFilterLabel(f.controlledFilter);
      if (ctrlLabel) activeFilters.push(ctrlLabel);

      dom.resultsSummary.innerHTML =
        '<span><strong>' + escapeHtml(heading) + '</strong> · ' + items.length + ' de ' + combined.length + ' produtos' +
          (activeFilters.length ? ' · ' + escapeHtml(activeFilters.join(' · ')) : '') +
        '</span>';
    }

    if (items.length === 0) {
      var isEbEmpty = state.filters.controlledFilter === 'EB';
      dom.catalogGrid.innerHTML =
        '<div class="empty-state" style="grid-column:1 / -1;">' +
          '<h3 class="empty-state-title">' +
            (isEbEmpty ? 'Nenhum reagente EB no catálogo demonstrativo' : 'Nenhum produto encontrado') +
          '</h3>' +
          '<p class="empty-state-desc">' +
            (isEbEmpty
              ? 'O catálogo de referência atual não inclui itens controlados pelo Exército Brasileiro (EB). Você pode cadastrar o produto manualmente ou limpar os filtros.'
              : 'Tente remover filtros, buscar por nome ou CAS (ex.: 75-05-8), ou cadastre um novo produto na loja.') +
          '</p>' +
          '<div class="empty-state-actions">' +
            '<button type="button" class="btn btn-secondary btn-sm" data-action="reset-filters">Limpar filtros</button>' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="open-new-product">+ Cadastrar Produto</button>' +
          '</div>' +
        '</div>';
      return;
    }

    dom.catalogGrid.innerHTML = items.map(function (item) {
      var inBasket = getBasketEntryForItem(item.id);
      var savPct = Math.round(item.savingsPct || 0);
      var storageMeta = STORAGE_META[item.storage];

      var leftPills = '';
      if (item.isUserProduct) {
        leftPills += '<span class="visual-pill visual-pill-user">Cadastrado</span>';
      } else if (savPct > 0) {
        leftPills += '<span class="visual-pill visual-pill-discount">−' + savPct + '%</span>';
      }

      var rightPills = '';
      if (storageMeta && storageMeta.cold) {
        rightPills += '<span class="visual-pill visual-pill-cold">' + escapeHtml(storageMeta.label) + '</span>';
      }
      if (item.controlled === 'PF') {
        rightPills += '<span class="visual-pill visual-pill-pf">PF</span>';
      }

      var metaParts = [];
      if (item.unit) metaParts.push(item.unit);
      if (item.grade && item.grade !== 'Padrão') metaParts.push(item.grade);
      var subtitle = metaParts.join(' · ') || getCategoryLabel(item.category);

      var offerWord = item.offerCount === 1 ? 'loja' : 'lojas';
      var actionCtrl = inBasket
        ? '<div class="qty-stepper" aria-label="Quantidade no carrinho">' +
            '<button type="button" class="qty-btn" data-action="catalog-qty-dec" data-item-id="' + escapeHtml(item.id) + '" aria-label="Diminuir quantidade">−</button>' +
            '<span class="qty-value">' + escapeHtml(inBasket.qty) + '</span>' +
            '<button type="button" class="qty-btn" data-action="catalog-qty-inc" data-item-id="' + escapeHtml(item.id) + '" aria-label="Aumentar quantidade">+</button>' +
          '</div>'
        : '<button type="button" class="btn btn-primary btn-sm" data-action="add-item" data-item-id="' + escapeHtml(item.id) + '">Adicionar</button>';

      return '<article class="product-card' + (inBasket ? ' in-basket' : '') + '">' +
        '<button type="button" class="product-card-link" data-action="compare-item" data-compare-id="' + escapeHtml(item.id) + '" data-item-id="' + escapeHtml(item.id) + '">' +
          '<div class="product-visual">' +
            (leftPills ? '<div class="visual-badges-left">' + leftPills + '</div>' : '') +
            (rightPills ? '<div class="visual-badges-right">' + rightPills + '</div>' : '') +
            renderProductVisual(item, 'md') +
          '</div>' +
          '<div class="product-card-info">' +
            '<h3 class="product-name">' + escapeHtml(item.name) + '</h3>' +
            '<div class="product-subtitle">' + escapeHtml(subtitle) + '</div>' +
          '</div>' +
        '</button>' +
        '<div class="product-price-block">' +
          '<div class="product-price-main">' +
            '<span class="product-price-label">' + (item.offerCount > 1 ? 'Menor preço' : 'Preço') + '</span>' +
            '<span class="product-price">' + escapeHtml(engine.formatBRL(item.minPrice)) + '</span>' +
          '</div>' +
          '<button type="button" class="product-offers-link" data-action="compare-item" data-compare-id="' + escapeHtml(item.id) + '" data-item-id="' + escapeHtml(item.id) + '">' +
            'em ' + item.offerCount + ' ' + offerWord +
          '</button>' +
        '</div>' +
        '<div class="product-card-action">' + actionCtrl + '</div>' +
      '</article>';
    }).join('');
  }

  function renderCatalogView() {
    renderProtocolKits();
    renderCategoryTabs();
    syncFilterInputs();
    renderCatalogGrid();
  }

  function resetCatalogFilters() {
    state.filters = engine.createDefaultState().filters;
    persistState();
    renderCatalogView();
  }

  // ==================== VIEW 2: CHECKOUT DE ORÇAMENTO ====================
  function syncProjectMetaInputs() {
    var pm = state.projectMeta || {};
    if (dom.projectTitle) dom.projectTitle.value = pm.title || '';
    if (dom.projectResearcher) dom.projectResearcher.value = pm.researcher || '';
    if (dom.projectInstitution) dom.projectInstitution.value = pm.institution || '';
    if (dom.projectCep) dom.projectCep.value = pm.cep || '';
    if (dom.projectAgency) dom.projectAgency.value = pm.agency || 'FAPESP';
    if (dom.projectProcess) dom.projectProcess.value = pm.processNumber || '';
    if (dom.projectRubric) dom.projectRubric.value = pm.rubric || '';
    if (dom.projectBudget) dom.projectBudget.value = pm.budget !== undefined ? String(pm.budget) : '';
  }

  function renderQuoteView(scStateArg) {
    syncProjectMetaInputs();
    var sc = scStateArg || getScenarios();
    var empty = state.basket.length === 0;

    if (dom.quoteEmptyState) dom.quoteEmptyState.hidden = !empty;
    if (dom.quoteActiveWorkspace) dom.quoteActiveWorkspace.hidden = empty;

    renderScenarioCards(sc);
    renderQuoteWarnings(sc.warnings, sc.active);
    renderQuoteItems(sc.active);
    renderComparativeMap(sc.activeKey);
    renderSupplierBreakdown(sc.active);
    renderQuoteTotalsPanel(sc.active);
    setDetailTab(activeDetailTab);

    updateHeaderBadges();
    renderMobileBasketBar(sc);
    if (drawerOpen) renderCartDrawer(sc);
  }

  function renderQuoteTotalsPanel(activeScenario) {
    if (!dom.quoteTotalsPanel) return;
    var count = state.basket.length;
    var freightVal = Number(activeScenario.freight) || 0;
    var coldVal = Number(activeScenario.coldChain) || 0;
    var savNet = Number(activeScenario.savingsVsAvg) || 0;
    var savItems = activeScenario.lines.reduce(function (acc, l) {
      return acc + (Number(l.lineSavings !== undefined ? l.lineSavings : l.savings) || 0);
    }, 0);

    dom.quoteTotalsPanel.innerHTML =
      '<div class="summary-row"><span>Subtotal (' + count + (count === 1 ? ' item' : ' itens') + ')</span><span>' + escapeHtml(engine.formatBRL(activeScenario.subtotal || 0)) + '</span></div>' +
      '<div class="summary-row"><span>Frete estimado</span><span>' + (freightVal === 0 ? 'Grátis' : escapeHtml(engine.formatBRL(freightVal))) + '</span></div>' +
      (coldVal > 0 ? '<div class="summary-row"><span>Cadeia fria</span><span>' + escapeHtml(engine.formatBRL(coldVal)) + '</span></div>' : '') +
      (savItems > 0 ? '<div class="summary-row is-savings"><span>Economia bruta (itens)</span><span>−' + escapeHtml(engine.formatBRL(savItems)) + '</span></div>' : '') +
      (savNet > 0 ? '<div class="summary-row is-savings"><span>Economia líquida</span><span>−' + escapeHtml(engine.formatBRL(savNet)) + '</span></div>' : '') +
      '<div class="summary-row is-grand"><span>Total Geral</span><span>' + escapeHtml(engine.formatBRL(activeScenario.grandTotal || 0)) + '</span></div>' +
      '<div class="summary-lead-note">' +
        'Estratégia: <strong>' + escapeHtml(getScenarioDisplayLabel(state.activeScenario, activeScenario.label)) + '</strong> · ' +
        activeScenario.supplierCount + ' loja(s) · Prazo máx.: ' + duHtml(activeScenario.maxLeadDays) +
      '</div>';
  }

  function renderScenarioCards(scState) {
    if (!dom.scenarioCards) return;
    var empty = state.basket.length === 0;
    var opt = scState.map.optimized;
    dom.scenarioCards.innerHTML = SCENARIO_ORDER.map(function (key) {
      var sc = scState.map[key];
      var active = scState.activeKey === key;
      var displayLabel = getScenarioDisplayLabel(key, sc.label);
      var roundedPct = Math.round(sc.savingsPct || 0);
      var pctLabel = roundedPct > 0 ? roundedPct + '%' : '<1%';
      var savingsHtml = empty
        ? '<span>Sem itens no carrinho</span>'
        : sc.savingsVsAvg > 0
          ? '<span class="scenario-savings">Economia: ' + escapeHtml(engine.formatBRL(sc.savingsVsAvg)) + ' (' + escapeHtml(pctLabel) + ') vs. média</span>'
          : sc.savingsVsAvg < 0
            ? '<span style="color:var(--warning);font-weight:600;">+' + escapeHtml(engine.formatBRL(Math.abs(sc.savingsVsAvg))) + ' vs. média</span>'
            : '<span>Em linha com a média</span>';

      var deltaHtml = '';
      if (!empty && key !== 'optimized' && opt) {
        var deltaParts = [];
        var diffCost = sc.grandTotal - opt.grandTotal;
        var diffDays = sc.maxLeadDays - opt.maxLeadDays;
        if (Math.abs(diffCost) >= 0.01) {
          deltaParts.push((diffCost > 0 ? '+' : '−') + engine.formatBRL(Math.abs(diffCost)));
        } else {
          deltaParts.push('Mesmo valor');
        }
        if (diffDays !== 0) {
          deltaParts.push((diffDays > 0 ? '+' : '−') + Math.abs(diffDays) + ' d.u.');
        }
        deltaHtml = '<div class="scenario-delta tabular">vs. Mais barato: ' + escapeHtml(deltaParts.join(' · ')) + '</div>';
      }

      return '<button type="button" class="scenario-card' + (active ? ' is-active' : '') + '" ' +
        'data-action="select-scenario" data-scenario="' + escapeHtml(key) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        '<div class="scenario-head">' +
          '<span class="scenario-title">' + escapeHtml(displayLabel) + '</span>' +
          (active ? '<span class="badge badge-primary">Ativo</span>' : '') +
        '</div>' +
        '<p class="scenario-subtitle">' + escapeHtml(sc.subtitle) + '</p>' +
        '<div class="scenario-total">' + escapeHtml(engine.formatBRL(sc.grandTotal)) + '</div>' +
        deltaHtml +
        '<div class="scenario-meta">' +
          '<span>' + sc.supplierCount + ' loja(s) · ' + duHtml(sc.maxLeadDays) + '</span>' +
          savingsHtml +
        '</div>' +
      '</button>';
    }).join('');
  }

  function renderQuoteWarnings(warnings, activeScenario) {
    if (!dom.quoteWarnings) return;
    var list = Array.isArray(warnings) ? warnings.slice() : [];
    var destUf = state.projectMeta && state.projectMeta.state ? String(state.projectMeta.state).toUpperCase() : '';
    if (destUf && activeScenario && Array.isArray(activeScenario.supplierBreakdown)) {
      var outStates = [];
      activeScenario.supplierBreakdown.forEach(function (b) {
        var sup = resolveSupplier(b.supplierId, b);
        if (sup && sup.state && String(sup.state).toUpperCase() !== destUf && outStates.indexOf(sup.state) === -1) {
          outStates.push(sup.state);
        }
      });
      if (outStates.length > 0) {
        list.push({
          severity: 'info',
          title: 'Compra interestadual (' + outStates.join(', ') + ' → ' + destUf + ')',
          message: 'Confirme frete regional e eventual incidência de ICMS-ST / DIFAL diretamente com o fornecedor antes de emitir a nota.'
        });
      }
    }
    if (state.basket.length === 0 || !list.length) {
      dom.quoteWarnings.innerHTML = '';
      dom.quoteWarnings.hidden = true;
      return;
    }
    dom.quoteWarnings.hidden = false;
    dom.quoteWarnings.innerHTML = list.map(function (w) {
      var cls = w.severity === 'danger' ? 'alert-danger' : (w.severity === 'info' ? 'alert-info' : 'alert-warning');
      return '<div class="alert ' + cls + '" role="status">' +
        '<div><span class="alert-title">' + escapeHtml(w.title) + ':</span> ' + escapeHtml(w.message) + '</div>' +
      '</div>';
    }).join('');
  }

  function renderQuoteItems(activeScenario) {
    if (!dom.quoteItemsContainer) return;
    if (state.basket.length === 0) {
      dom.quoteItemsContainer.innerHTML = '';
      return;
    }

    var lineMap = new Map();
    activeScenario.lines.forEach(function (l) { lineMap.set(l.basketId, l); });

    dom.quoteItemsContainer.innerHTML = state.basket.map(function (entry) {
      var line = lineMap.get(entry.id) || {};
      var isKnownJust = !entry.justification || JUSTIFICATION_OPTIONS.indexOf(entry.justification) !== -1;
      var selectedJust = !entry.justification ? '' : (isKnownJust ? entry.justification : 'Outro');
      var justHtml =
        '<div class="field quote-field-just">' +
          '<label class="field-label">Justificativa</label>' +
          '<select class="select" data-action="basket-just-select" data-basket-id="' + escapeHtml(entry.id) + '">' +
            '<option value="">Automática / padrão</option>' +
            JUSTIFICATION_OPTIONS.map(function (opt) {
              return '<option value="' + escapeHtml(opt) + '"' + (selectedJust === opt ? ' selected' : '') + '>' + escapeHtml(opt) + '</option>';
            }).join('') +
          '</select>' +
          (selectedJust === 'Outro'
            ? '<input type="text" class="input" placeholder="Descreva a justificativa..." value="' + escapeHtml(isKnownJust ? '' : entry.justification) + '" data-action="basket-just-text" data-basket-id="' + escapeHtml(entry.id) + '">'
            : '') +
        '</div>';

      var qtyHtml =
        '<div class="qty-stepper" aria-label="Quantidade">' +
          '<button type="button" class="qty-btn" data-action="basket-qty-dec" data-basket-id="' + escapeHtml(entry.id) + '" aria-label="Diminuir">−</button>' +
          '<input type="number" min="1" max="9999" class="qty-input" value="' + escapeHtml(entry.qty) + '" data-action="basket-qty-input" data-basket-id="' + escapeHtml(entry.id) + '" aria-label="Quantidade">' +
          '<button type="button" class="qty-btn" data-action="basket-qty-inc" data-basket-id="' + escapeHtml(entry.id) + '" aria-label="Aumentar">+</button>' +
        '</div>';

      if (entry.isCustom) {
        var unitPrice = Number(entry.customEstPrice) || 0;
        var total = unitPrice * (Number(entry.qty) || 1);
        return '<div class="quote-item-row is-custom">' +
          '<div class="quote-item-thumb">' + renderProductVisual({ category: 'custom', visualType: 'custom' }, 'sm') + '</div>' +
          '<div class="quote-item-info">' +
            '<div class="quote-item-name">' + escapeHtml(entry.customName) + '</div>' +
            '<div class="quote-item-meta">' +
              '<span class="badge badge-neutral">Avulso</span>' +
              (entry.customSpec ? '<span>' + escapeHtml(entry.customSpec) + '</span>' : '') +
              '<span>Un.: ' + escapeHtml(entry.customUnit || 'un') + '</span>' +
            '</div>' +
          '</div>' +
          qtyHtml +
          '<div class="field quote-field-supplier">' +
            '<label class="field-label">Fornecedor</label>' +
            '<span class="badge badge-neutral" style="align-self:flex-start;">Cotação externa</span>' +
          '</div>' +
          justHtml +
          '<div class="quote-item-total">' +
            '<div class="quote-item-total-main">' + escapeHtml(engine.formatBRL(total)) + '</div>' +
            '<div class="quote-item-total-sub">' + escapeHtml(engine.formatBRL(unitPrice)) + ' / ' + escapeHtml(entry.customUnit || 'un') + '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-danger-ghost btn-xs quote-item-remove" data-action="basket-remove" data-basket-id="' + escapeHtml(entry.id) + '">Remover</button>' +
        '</div>';
      }

      var item = getItemById(entry.itemId);
      if (!item) return '';
      var enriched = engine.getEnrichedItem(item, data.suppliers);
      var isService = item.category === 'servicos';
      var supOpts = '<option value=""' + (!entry.selectedSupplierId ? ' selected' : '') + '>Automático (estratégia)</option>' +
        enriched.offers.map(function (off) {
          var sup = resolveSupplier(off.supplierId, off);
          var sel = entry.selectedSupplierId === off.supplierId ? ' selected' : '';
          var brandLabel = off.brand ? ' — ' + off.brand : '';
          return '<option value="' + escapeHtml(off.supplierId) + '"' + sel + '>' +
            escapeHtml(sup.tradeName) + escapeHtml(brandLabel) + ' — ' + escapeHtml(engine.formatBRL(off.price)) + ' (' + off.leadDays + ' d.u.)' +
          '</option>';
        }).join('');

      var chosenSup = line.supplier || resolveSupplier(line.supplierId, line.chosenOffer);

      return '<div class="quote-item-row">' +
        '<div class="quote-item-thumb">' + renderProductVisual(item, 'sm') + '</div>' +
        '<div class="quote-item-info">' +
          '<div class="quote-item-name">' + escapeHtml(item.name) + '</div>' +
          '<div class="quote-item-meta">' +
            codeChipHtml(item.cas, item.catalogCode) +
            storageBadge(item.storage, true) +
            controlledBadge(item.controlled) +
            (item.isUserProduct ? '<span class="badge badge-primary">Cadastrado</span>' : '') +
            (line.userOverride ? '<span class="badge badge-primary">Manual</span>' : '') +
            (line.chosenOffer && !line.chosenOffer.inStock ? '<span class="badge badge-warning">' + (isService ? 'Agendamento' : 'Encomenda') + '</span>' : '') +
          '</div>' +
          '<div class="quote-item-meta">' +
            'Ativo: <strong>' + escapeHtml(chosenSup.tradeName) + '</strong>' +
            (line.chosenOffer ? ' · ' + duHtml(line.leadDays) : '') +
          '</div>' +
        '</div>' +
        qtyHtml +
        '<div class="field quote-field-supplier">' +
          '<label class="field-label">Fornecedor / marca</label>' +
          '<select class="select" data-action="basket-supplier" data-basket-id="' + escapeHtml(entry.id) + '">' + supOpts + '</select>' +
        '</div>' +
        justHtml +
        '<div class="quote-item-total">' +
          '<div class="quote-item-total-main">' + escapeHtml(engine.formatBRL(line.lineTotal || 0)) + '</div>' +
          '<div class="quote-item-total-sub">' + escapeHtml(engine.formatBRL(line.unitPrice || 0)) + ' / ' + escapeHtml(item.unit) + '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-danger-ghost btn-xs quote-item-remove" data-action="basket-remove" data-basket-id="' + escapeHtml(entry.id) + '">Remover</button>' +
      '</div>';
    }).join('');
  }

  function renderComparativeMap(scenarioKey) {
    if (!dom.comparativeMapTableWrap) return;
    if (state.basket.length === 0) {
      dom.comparativeMapTableWrap.innerHTML = '';
      return;
    }

    var combined = allItems();
    var sc = getScenarios().active;
    var rows = engine.buildComparativeMap(state.basket, combined, data.suppliers, scenarioKey);
    var sumSavings = 0;

    var tbody = rows.map(function (r) {
      var rawItem = !r.isCustom && r.itemId ? getItemById(r.itemId) : null;
      var grade = r.grade || (rawItem ? rawItem.grade : '');
      var category = r.category || (rawItem ? rawItem.category : '');
      var isService = category === 'servicos';
      var totalOffers = Number(r.totalOffers) || (rawItem && rawItem.offers ? rawItem.offers.length : 0);
      var code = r.cas ? 'CAS ' + r.cas : (r.catalogCode || 'Avulso');
      var extraOffersNote = totalOffers > 3
        ? '<div class="cell-detail" style="color:var(--primary);">(exibindo 3 de ' + totalOffers + ' ofertas)</div>'
        : '';

      var itemCell =
        '<td>' +
          '<div class="cell-supplier">' + escapeHtml(r.name) + '</div>' +
          '<div class="cell-detail">' + escapeHtml(code) + ' · ' + escapeHtml(r.qty) + ' ' + escapeHtml(r.unit || 'un') + '</div>' +
          (grade ? '<div style="margin-top:0.25rem;">' + gradeBadge(grade) + '</div>' : '') +
          extraOffersNote +
        '</td>';

      if (r.isCustom) {
        return '<tr>' + itemCell +
          '<td colspan="3" style="color:var(--ink-muted);">Item avulso fora do catálogo — estimativa: <strong class="tabular">' +
            escapeHtml(engine.formatBRL(r.chosenUnitPrice)) + '/un</strong> (Total: <strong class="tabular">' +
            escapeHtml(engine.formatBRL(r.chosenLineTotal)) + '</strong>)</td>' +
          '<td class="num">—</td>' +
          '<td>' + escapeHtml(r.justification || 'Item personalizado') + '</td>' +
        '</tr>';
      }

      var offerCells = [0, 1, 2].map(function (idx) {
        var off = r.offers[idx];
        if (!off) return '<td style="color:var(--ink-subtle);">—</td>';
        var chosen = r.chosenIndex === idx;
        var sup = resolveSupplier(off.supplierId, off);
        var supName = sup.tradeName || off.supplierId;
        var cnpjText = sup.cnpj ? 'CNPJ ' + sup.cnpj : '';
        var valText = off.validityDays ? 'Val. prop.: ' + off.validityDays + ' d.' : '';
        var stockText = isService
          ? (off.inStock ? 'Agenda aberta' : 'Agendamento')
          : (off.inStock ? 'Estoque' : 'Encomenda');
        var lineTotal = off.price * r.qty;
        return '<td class="' + (chosen ? 'cell-chosen' : '') + '">' +
          '<div class="cell-supplier">' + escapeHtml(supName) +
            (chosen ? ' <span class="badge badge-primary">Escolhido</span>' : '') +
          '</div>' +
          (cnpjText ? '<div class="cell-detail tabular">' + escapeHtml(cnpjText) + '</div>' : '') +
          '<div class="cell-price nowrap">' + escapeHtml(engine.formatBRL(off.price)) + '/un</div>' +
          '<div class="cell-detail tabular">Total: <span class="nowrap">' + escapeHtml(engine.formatBRL(lineTotal)) + '</span> · ' + duHtml(off.leadDays) + '</div>' +
          '<div class="cell-detail">' + escapeHtml(off.brand || '') + (valText ? ' · ' + escapeHtml(valText) : '') + ' · ' + escapeHtml(stockText) + '</div>' +
        '</td>';
      }).join('');

      var sav = Number(r.savings) || 0;
      sumSavings += sav;
      return '<tr>' + itemCell + offerCells +
        '<td class="num" style="color:' + (sav > 0 ? 'var(--success)' : (sav < 0 ? 'var(--warning)' : 'var(--ink-muted)')) + ';font-weight:600;">' +
          (sav > 0 ? escapeHtml(engine.formatBRL(sav)) : (sav < 0 ? '−' + escapeHtml(engine.formatBRL(Math.abs(sav))) : '—')) +
        '</td>' +
        '<td class="cell-just">' + escapeHtml(r.justification || sc.label) + '</td>' +
      '</tr>';
    }).join('');

    var netSavings = Number(sc.savingsVsAvg) || 0;
    var sumSavingsText = sumSavings > 0
      ? escapeHtml(engine.formatBRL(sumSavings))
      : (sumSavings < 0 ? '−' + escapeHtml(engine.formatBRL(Math.abs(sumSavings))) : '—');
    var sumSavingsColor = sumSavings > 0 ? 'var(--success)' : (sumSavings < 0 ? 'var(--warning)' : 'var(--ink-muted)');
    var netSavingsText = netSavings > 0
      ? escapeHtml(engine.formatBRL(netSavings))
      : (netSavings < 0 ? '−' + escapeHtml(engine.formatBRL(Math.abs(netSavings))) : 'R$ 0,00');

    dom.comparativeMapTableWrap.innerHTML =
      '<table class="data-table">' +
        '<thead><tr>' +
          '<th>Item / Grau / Qtd.</th>' +
          '<th>Fornecedor 1</th>' +
          '<th>Fornecedor 2</th>' +
          '<th>Fornecedor 3</th>' +
          '<th class="num">Economia vs. Média</th>' +
          '<th>Justificativa</th>' +
        '</tr></thead>' +
        '<tbody>' + tbody + '</tbody>' +
        '<tfoot>' +
          '<tr>' +
            '<td colspan="4"><strong>Economia nos itens (s/ frete)</strong> · <span class="nowrap">Economia líq. (c/ frete): <strong>' + netSavingsText + '</strong></span></td>' +
            '<td class="num" style="color:' + sumSavingsColor + ';font-weight:700;">' + sumSavingsText + '</td>' +
            '<td class="cell-detail">Bruta (só itens)</td>' +
          '</tr>' +
          '<tr class="tfoot-total-row">' +
            '<td colspan="4"><strong>Total Geral (' + escapeHtml(getScenarioDisplayLabel(state.activeScenario, sc.label)) + ')</strong> — Subtotal ' +
              '<span class="nowrap">' + escapeHtml(engine.formatBRL(sc.subtotal)) + '</span> + Frete ' +
              '<span class="nowrap">' + escapeHtml(engine.formatBRL(sc.freight)) + '</span> + Cadeia fria ' +
              '<span class="nowrap">' + escapeHtml(engine.formatBRL(sc.coldChain)) + '</span></td>' +
            '<td class="num nowrap"><strong>' + escapeHtml(engine.formatBRL(sc.grandTotal)) + '</strong></td>' +
            '<td class="nowrap">Prazo máx.: ' + duHtml(sc.maxLeadDays) + '</td>' +
          '</tr>' +
        '</tfoot>' +
      '</table>';
  }

  function renderSupplierBreakdown(activeScenario) {
    if (!dom.supplierBreakdownGrid) return;
    if (state.basket.length === 0 || !activeScenario.supplierBreakdown.length) {
      dom.supplierBreakdownGrid.innerHTML = '';
      return;
    }

    dom.supplierBreakdownGrid.innerHTML = activeScenario.supplierBreakdown.map(function (b) {
      var sup = resolveSupplier(b.supplierId, b);
      var freeThreshold = Number(b.freeShippingAbove !== undefined ? b.freeShippingAbove : sup.freeShippingAbove) || 0;
      var minOrder = Number(b.minOrder !== undefined ? b.minOrder : sup.minOrder) || 0;
      var missingFree = Math.max(0, Number(b.missingForFreeShipping) || 0);
      var progressPct = freeThreshold > 0 ? Math.min(100, Math.round((Number(b.subtotal) / freeThreshold) * 100)) : 100;
      var missingMin = Math.max(0, minOrder - Number(b.subtotal || 0));

      return '<article class="breakdown-card">' +
        '<div class="breakdown-head">' +
          '<div style="min-width:0;">' +
            '<div class="breakdown-name">' + escapeHtml(sup.tradeName) + '</div>' +
            '<div class="cell-detail">' + escapeHtml(sup.city) + '/' + escapeHtml(sup.state) + ' · ' + b.itemCount + ' item(ns) · ' + duHtml(b.leadDaysMax) + '</div>' +
            (sup.cnpj ? '<div class="breakdown-meta tabular">CNPJ ' + escapeHtml(sup.cnpj) + '</div>' : '') +
          '</div>' +
          '<span class="badge ' + (b.freeShippingApplied ? 'badge-success' : 'badge-neutral') + '" style="white-space:normal;text-align:left;">' +
            (b.freeShippingApplied
              ? 'Frete grátis atingido'
              : (freeThreshold > 0 ? 'Faltam ' + escapeHtml(engine.formatBRL(missingFree)) + ' p/ frete grátis' : 'Frete sob consulta')) +
          '</span>' +
        '</div>' +
        (freeThreshold > 0
          ? '<div class="progress-track-sm" role="progressbar" aria-valuenow="' + progressPct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso para frete grátis">' +
              '<div class="progress-fill' + (b.freeShippingApplied ? ' is-success' : '') + '" style="width:' + progressPct + '%"></div>' +
            '</div>'
          : '') +
        (freeThreshold > 0 || minOrder > 0
          ? '<div class="breakdown-meta tabular">Frete grátis acima de ' + escapeHtml(engine.formatBRL(freeThreshold)) + ' · Mín. ' + escapeHtml(engine.formatBRL(minOrder)) + '</div>'
          : '') +
        '<div class="breakdown-rows">' +
          '<div class="breakdown-row"><span>Subtotal itens</span><span class="nowrap">' + escapeHtml(engine.formatBRL(b.subtotal)) + '</span></div>' +
          '<div class="breakdown-row"><span>Frete</span><span class="nowrap">' + (b.freight === 0 ? 'Grátis' : escapeHtml(engine.formatBRL(b.freight))) + '</span></div>' +
          (b.hasColdChain ? '<div class="breakdown-row"><span>Taxa cadeia fria</span><span class="nowrap">' + escapeHtml(engine.formatBRL(b.coldChainFee)) + '</span></div>' : '') +
          '<div class="breakdown-row breakdown-row-total"><span>Total do fornecedor</span><span class="nowrap">' + escapeHtml(engine.formatBRL(b.total)) + '</span></div>' +
        '</div>' +
        (b.belowMinOrder
          ? '<span class="badge badge-warning tabular" style="align-self:flex-start;white-space:normal;text-align:left;">Abaixo do pedido mín. (' + escapeHtml(engine.formatBRL(minOrder)) + ' · faltam ' + escapeHtml(engine.formatBRL(missingMin)) + ')</span>'
          : '') +
      '</article>';
    }).join('');
  }

  // ==================== VIEW 3: FORNECEDORES ====================
  function renderSuppliersView() {
    if (!dom.suppliersGrid) return;
    var combined = allItems();
    var normQ = engine.normalizeText(supplierFilters.query || '');
    var cert = supplierFilters.cert || 'all';

    var list = data.suppliers.filter(function (s) {
      if (cert !== 'all' && (s.certifications || []).indexOf(cert) === -1) return false;
      if (!normQ) return true;
      var hay = engine.normalizeText([
        s.name, s.tradeName, s.cnpj, s.city, s.state, s.description,
        (s.certifications || []).join(' '),
        (s.specialties || []).join(' '),
        s.deliveryRegions
      ].join(' '));
      return hay.indexOf(normQ) !== -1;
    });

    if (list.length === 0) {
      dom.suppliersGrid.innerHTML =
        '<div class="empty-state" style="grid-column:1 / -1;">' +
          '<h3 class="empty-state-title">Nenhum fornecedor encontrado</h3>' +
          '<p class="empty-state-desc">Altere o termo de busca ou o filtro de certificações.</p>' +
        '</div>';
      return;
    }

    dom.suppliersGrid.innerHTML = list.map(function (s) {
      var count = combined.filter(function (it) {
        return it.offers.some(function (o) { return o.supplierId === s.id; });
      }).length;

      return '<article class="supplier-card">' +
        '<div class="supplier-head">' +
          '<div>' +
            '<div class="supplier-name">' + escapeHtml(s.tradeName) +
              (s.verified ? ' <span class="badge badge-success">Verificado</span>' : '') +
            '</div>' +
            '<div class="supplier-legal">' + escapeHtml(s.name) + ' · CNPJ ' + escapeHtml(s.cnpj) + '</div>' +
          '</div>' +
          '<span class="supplier-rating">★ ' + Number(s.rating).toFixed(1) + ' (' + s.reviewCount + ')</span>' +
        '</div>' +
        '<p class="supplier-desc">' + escapeHtml(s.description) + '</p>' +
        '<div class="supplier-metrics">' +
          '<div class="metric-item"><span class="metric-label">UF / Cidade</span><span class="metric-value">' + escapeHtml(s.city) + '/' + escapeHtml(s.state) + '</span></div>' +
          '<div class="metric-item"><span class="metric-label">Prazo médio</span><span class="metric-value">' + s.avgLeadDays + ' d.u.</span></div>' +
          '<div class="metric-item"><span class="metric-label">Frete grátis</span><span class="metric-value">' + escapeHtml(engine.formatBRL(s.freeShippingAbove)) + '</span></div>' +
          '<div class="metric-item"><span class="metric-label">Pedido mín.</span><span class="metric-value">' + escapeHtml(engine.formatBRL(s.minOrder)) + '</span></div>' +
        '</div>' +
        '<div class="supplier-certs">' +
          (s.certifications || []).map(function (c) {
            return '<span class="badge badge-neutral">' + escapeHtml(c) + '</span>';
          }).join('') +
          (s.coldChainFee > 0 ? '<span class="badge badge-info tabular">Cadeia fria: ' + escapeHtml(engine.formatBRL(s.coldChainFee)) + '</span>' : '') +
        '</div>' +
        '<div class="supplier-footer">' +
          '<span><strong>Atendimento:</strong> ' + escapeHtml(s.deliveryRegions) + ' · ' + count + ' itens</span>' +
          '<button type="button" class="btn btn-secondary btn-xs" data-action="filter-by-supplier" data-supplier-id="' + escapeHtml(s.id) + '">' +
            'Ver itens deste fornecedor' +
          '</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  // ==================== VIEW 4: GUIA FAPESP & VERBA ====================
  function renderComplianceView() {
    renderComplianceTabs();
    renderComplianceChecklist();
    renderBudgetCalculator();
    renderRegulatoryGuide();
  }

  function renderComplianceTabs() {
    if (!dom.complianceAgencyTabs) return;
    var existing = Object.keys(data.complianceChecklists || {});
    var keys = AGENCY_ORDER.filter(function (k) { return existing.indexOf(k) !== -1; });
    if (!state.activeComplianceAgency || !data.complianceChecklists[state.activeComplianceAgency]) {
      state.activeComplianceAgency = keys[0];
    }

    dom.complianceAgencyTabs.innerHTML = keys.map(function (key) {
      var cfg = data.complianceChecklists[key];
      var checks = (state.complianceChecks && state.complianceChecks[key]) || {};
      var done = cfg.items.filter(function (it) { return Boolean(checks[it.id]); }).length;
      var active = key === state.activeComplianceAgency;
      return '<button type="button" class="category-tab' + (active ? ' is-active' : '') + '" ' +
        'role="tab" aria-selected="' + (active ? 'true' : 'false') + '" ' +
        'data-action="select-compliance-agency" data-agency="' + escapeHtml(key) + '">' +
        '<span>' + escapeHtml(cfg.label) + '</span>' +
        '<span class="tab-count">' + done + '/' + cfg.items.length + '</span>' +
      '</button>';
    }).join('');
  }

  function renderComplianceChecklist() {
    var key = state.activeComplianceAgency;
    var cfg = data.complianceChecklists[key];
    if (!cfg) return;
    var checks = (state.complianceChecks && state.complianceChecks[key]) || {};
    var total = cfg.items.length;
    var done = cfg.items.filter(function (it) { return Boolean(checks[it.id]); }).length;
    var pct = total > 0 ? Math.round((done / total) * 100) : 0;

    if (dom.complianceProgress) {
      dom.complianceProgress.innerHTML =
        '<div class="compliance-progress-head">' +
          '<span><strong>' + escapeHtml(cfg.label) + '</strong> — ' + escapeHtml(cfg.summary) + '</span>' +
          '<span class="badge badge-primary tabular">Mín. ' + cfg.minQuotes + ' orçamentos · ' + done + '/' + total + ' (' + pct + '%)</span>' +
        '</div>' +
        '<div class="progress-track" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100">' +
          '<div class="progress-fill' + (pct === 100 ? ' is-success' : '') + '" style="width:' + pct + '%"></div>' +
        '</div>';
    }

    if (dom.complianceChecklist) {
      dom.complianceChecklist.innerHTML = cfg.items.map(function (it) {
        var checked = Boolean(checks[it.id]);
        return '<label class="checklist-item' + (checked ? ' is-checked' : '') + '">' +
          '<input type="checkbox" class="checkbox"' + (checked ? ' checked' : '') +
            ' data-action="toggle-compliance-item" data-agency="' + escapeHtml(key) + '" data-item-id="' + escapeHtml(it.id) + '">' +
          '<span>' +
            '<span class="checklist-text" style="display:block;">' + escapeHtml(it.text) + '</span>' +
            '<span class="checklist-detail" style="display:block;">' + escapeHtml(it.detail) + '</span>' +
          '</span>' +
        '</label>';
      }).join('');
    }
  }

  function renderBudgetCalculator() {
    if (!dom.budgetCalculatorPanel) return;
    var scState = getScenarios();
    var sc = scState.active;
    var budget = normalizeBudget(state.projectMeta.budget);
    var impact = engine.computeBudgetImpact(sc.grandTotal, budget);

    var statusMap = {
      ok: { label: 'Dentro da verba', short: 'OK', badge: 'badge-success', bar: 'is-success', color: 'var(--success)' },
      warning: { label: 'Atenção: ≥80%', short: '≥80%', badge: 'badge-warning', bar: 'is-warning', color: 'var(--warning)' },
      over: { label: 'Excede a verba', short: 'Excede', badge: 'badge-danger', bar: 'is-danger', color: 'var(--danger)' }
    };
    var st = statusMap[impact.status] || statusMap.ok;
    var barPct = Math.min(100, Math.max(0, Math.round(impact.pctUsed || 0)));

    var inputEl = dom.budgetCalculatorPanel.querySelector('#budget-input');
    if (!inputEl) {
      dom.budgetCalculatorPanel.innerHTML =
        '<div class="card-head" style="margin-bottom:0;padding-bottom:0.625rem;">' +
          '<h3 class="card-title">Calculadora de Verba</h3>' +
          '<span class="badge ' + st.badge + '" data-budget-status></span>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field-label" for="budget-input">Verba disponível do projeto (R$)</label>' +
          '<input id="budget-input" type="number" min="0" step="100" class="input tabular" data-action="sync-budget-input">' +
        '</div>' +
        '<div class="budget-stat-grid">' +
          '<div class="budget-stat">' +
            '<div class="budget-stat-label" data-budget-scenario-label></div>' +
            '<div class="budget-stat-value" data-budget-grand-total></div>' +
          '</div>' +
          '<div class="budget-stat">' +
            '<div class="budget-stat-label" data-budget-remaining-label></div>' +
            '<div class="budget-stat-value" data-budget-remaining-value></div>' +
          '</div>' +
        '</div>' +
        '<div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" data-budget-progress>' +
          '<div class="progress-fill" data-budget-progress-fill></div>' +
        '</div>' +
        '<div class="breakdown-rows" data-budget-breakdown></div>' +
        '<div class="budget-scenarios-mini" data-budget-scenarios-mini></div>';
      inputEl = dom.budgetCalculatorPanel.querySelector('#budget-input');
    }

    if (inputEl && document.activeElement !== inputEl) {
      inputEl.value = String(budget);
    }

    var statusEl = dom.budgetCalculatorPanel.querySelector('[data-budget-status]');
    if (statusEl) {
      statusEl.className = 'badge ' + st.badge;
      statusEl.textContent = st.label;
    }
    var scLabelEl = dom.budgetCalculatorPanel.querySelector('[data-budget-scenario-label]');
    if (scLabelEl) scLabelEl.textContent = 'Cenário ativo (' + getScenarioDisplayLabel(scState.activeKey, sc.label) + ')';
    var totalEl = dom.budgetCalculatorPanel.querySelector('[data-budget-grand-total]');
    if (totalEl) totalEl.textContent = engine.formatBRL(sc.grandTotal);
    var remLabelEl = dom.budgetCalculatorPanel.querySelector('[data-budget-remaining-label]');
    if (remLabelEl) remLabelEl.textContent = impact.remaining >= 0 ? 'Saldo restante' : 'Excedente';
    var remValEl = dom.budgetCalculatorPanel.querySelector('[data-budget-remaining-value]');
    if (remValEl) {
      remValEl.textContent = engine.formatBRL(Math.abs(impact.remaining));
      remValEl.style.color = st.color;
    }
    var progEl = dom.budgetCalculatorPanel.querySelector('[data-budget-progress]');
    if (progEl) progEl.setAttribute('aria-valuenow', String(barPct));
    var fillEl = dom.budgetCalculatorPanel.querySelector('[data-budget-progress-fill]');
    if (fillEl) {
      fillEl.className = 'progress-fill ' + st.bar;
      fillEl.style.width = barPct + '%';
    }
    var breakdownEl = dom.budgetCalculatorPanel.querySelector('[data-budget-breakdown]');
    if (breakdownEl) {
      breakdownEl.innerHTML =
        '<div class="breakdown-row"><span>Comprometimento da verba</span><strong class="tabular">' + Number(impact.pctUsed || 0).toFixed(1).replace('.', ',') + '%</strong></div>' +
        '<div class="breakdown-row"><span>Subtotal itens</span><span class="tabular nowrap">' + escapeHtml(engine.formatBRL(sc.subtotal)) + '</span></div>' +
        '<div class="breakdown-row"><span>Frete + cadeia fria</span><span class="tabular nowrap">' + escapeHtml(engine.formatBRL(sc.freight + sc.coldChain)) + '</span></div>' +
        '<div class="breakdown-row"><span>Agência do projeto</span><span>' + escapeHtml(getAgencyLabel(state.projectMeta.agency)) + '</span></div>';
    }
    var miniEl = dom.budgetCalculatorPanel.querySelector('[data-budget-scenarios-mini]');
    if (miniEl) {
      miniEl.innerHTML =
        '<div class="cell-detail" style="font-weight:600;color:var(--ink-secondary);margin-bottom:0.25rem;">Aderência dos 3 cenários à verba</div>' +
        SCENARIO_ORDER.map(function (key) {
          var s = scState.map[key];
          var imp = engine.computeBudgetImpact(s.grandTotal, budget);
          var sSt = statusMap[imp.status] || statusMap.ok;
          var isAct = key === scState.activeKey;
          return '<div class="breakdown-row' + (isAct ? ' is-active' : '') + '">' +
            '<span>' + escapeHtml(getScenarioDisplayLabel(key, s.label)) + (isAct ? ' <span class="badge badge-primary">Ativo</span>' : '') + '</span>' +
            '<span class="tabular">' + escapeHtml(engine.formatBRL(s.grandTotal)) + ' (' + Number(imp.pctUsed || 0).toFixed(0) + '%) ' +
              '<span class="badge ' + sSt.badge + '">' + escapeHtml(sSt.short) + '</span>' +
            '</span>' +
          '</div>';
        }).join('');
    }
  }

  function renderRegulatoryGuide() {
    if (!dom.regulatoryGuidePanel) return;
    dom.regulatoryGuidePanel.innerHTML =
      '<div class="card-head">' +
        '<h3 class="card-title">Guia rápido regulatório e cadeia fria</h3>' +
        '<span class="card-hint">Referência prática para compras científicas no Brasil.</span>' +
      '</div>' +
      '<div class="table-scroll-wrap">' +
        '<table class="data-table">' +
          '<thead><tr>' +
            '<th>Órgão / Tema</th>' +
            '<th>Base Legal / Faixa</th>' +
            '<th>Itens Abrangidos</th>' +
            '<th>Exigências e Boas Práticas</th>' +
          '</tr></thead>' +
          '<tbody>' +
            REGULATORY_ROWS.map(function (r) {
              return '<tr>' +
                '<td class="cell-supplier">' + escapeHtml(r.topic) + '</td>' +
                '<td style="color:var(--ink-muted);">' + escapeHtml(r.basis) + '</td>' +
                '<td>' + escapeHtml(r.items) + '</td>' +
                '<td>' + escapeHtml(r.action) + '</td>' +
              '</tr>';
            }).join('') +
          '</tbody>' +
        '</table>' +
      '</div>';
  }

  // ==================== MODAIS ====================
  function openCompareModal(itemId) {
    var raw = getItemById(itemId);
    if (!raw || !dom.modalCompareTitle || !dom.modalCompareBody) return;
    var item = engine.getEnrichedItem(raw, data.suppliers);
    var basketEntry = getBasketEntryForItem(item.id);
    var isService = item.category === 'servicos';
    var minPrice = item.offers.length ? item.offers[0].price : 0;
    var minLead = item.offers.length
      ? item.offers.reduce(function (m, o) { return Math.min(m, o.leadDays); }, item.offers[0].leadDays)
      : 0;

    dom.modalCompareTitle.textContent = item.name;

    var specsHtml = Object.keys(item.specs || {}).length > 0
      ? '<div class="specs-grid">' +
          Object.keys(item.specs).map(function (k) {
            return '<div class="spec-pair"><span class="spec-key">' + escapeHtml(k) + '</span><span class="spec-val">' + escapeHtml(item.specs[k]) + '</span></div>';
          }).join('') +
        '</div>'
      : '';

    var hasPubchem = Boolean(
      item.molecularFormula ||
      item.molecularWeight ||
      item.ghsSummary ||
      (item.pubchemCid !== undefined && item.pubchemCid !== null && item.pubchemCid !== '')
    );
    var pubchemHtml = '';
    if (hasPubchem) {
      var cidChip = item.pubchemCid !== null && item.pubchemCid !== undefined
        ? '<code class="code-chip nowrap" title="Identificador verificado na base PubChem">PubChem CID: ' + escapeHtml(item.pubchemCid) + '</code>'
        : '';
      var ghsText = item.ghsSummary || '';
      var isSafeGhs = /n[aã]o classificado/i.test(ghsText);
      var ghsHtml = ghsText
        ? '<span class="ghs-badge ' + (isSafeGhs ? 'ghs-safe' : 'ghs-warn') + '">' +
            '<strong>GHS:</strong> ' + escapeHtml(ghsText) +
          '</span>'
        : '';

      pubchemHtml = '<div class="pubchem-strip" aria-label="Dados físico-químicos e segurança">' +
        '<div class="pubchem-meta-row">' +
          (item.molecularFormula ? '<span><strong>Fórmula:</strong> <span class="tabular">' + formatFormulaHtml(item.molecularFormula) + '</span></span>' : '') +
          (item.molecularWeight ? '<span><strong>Massa molar:</strong> <span class="tabular nowrap">' + escapeHtml(item.molecularWeight) + '</span></span>' : '') +
          cidChip +
        '</div>' +
        ghsHtml +
      '</div>';
    }

    var userDeleteHtml = item.isUserProduct
      ? '<div style="margin-top:0.25rem;">' +
          '<button type="button" class="btn btn-danger-ghost btn-sm" data-action="delete-user-product" data-item-id="' + escapeHtml(item.id) + '">' +
            'Excluir produto cadastrado' +
          '</button>' +
        '</div>'
      : '';

    var offerCardsHtml = item.offers.map(function (off) {
      var sup = resolveSupplier(off.supplierId, off);
      var isBestPrice = off.price === minPrice;
      var isFastest = item.offers.length > 1 && off.leadDays === minLead;
      var isChosen = basketEntry && basketEntry.selectedSupplierId === off.supplierId;
      var priceDiff = off.price - minPrice;
      var diffText = priceDiff > 0.009
        ? '+' + engine.formatBRL(priceDiff)
        : '';
      var stockLabel = isService
        ? (off.inStock ? 'Agenda aberta' : 'Sob agendamento')
        : (off.inStock ? 'Em estoque' : 'Sob encomenda');

      var metaParts = [];
      if (off.brand) metaParts.push(off.brand);
      if (off.sku) metaParts.push(off.sku);
      if (sup.city && sup.state) metaParts.push(sup.city + '/' + sup.state);
      if (sup.rating > 0) metaParts.push('★ ' + Number(sup.rating).toFixed(1));

      var policyParts = [];
      policyParts.push(stockLabel);
      policyParts.push(off.leadDays + ' d.u.');
      if (off.validityDays) policyParts.push('Val. prop.: ' + off.validityDays + ' d.');
      if (sup.freeShippingAbove > 0) policyParts.push('Frete grátis ≥ ' + engine.formatBRL(sup.freeShippingAbove));

      return '<article class="offer-row' + (isChosen ? ' is-chosen' : (isBestPrice ? ' is-best' : '')) + '">' +
        '<div class="offer-row-info">' +
          '<div class="offer-row-supplier">' +
            '<span>' + escapeHtml(sup.tradeName) + '</span>' +
            (isBestPrice ? '<span class="badge badge-success nowrap">Menor preço</span>' : '') +
            (isFastest ? '<span class="badge badge-info nowrap">Menor prazo</span>' : '') +
          '</div>' +
          '<div class="offer-row-meta">' + escapeHtml(metaParts.join(' · ')) + '</div>' +
          '<div class="offer-row-meta">' + escapeHtml(policyParts.join(' · ')) + '</div>' +
          (off.notes ? '<div class="offer-row-meta" style="font-style:italic;">' + escapeHtml(off.notes) + '</div>' : '') +
        '</div>' +
        '<div class="offer-row-right">' +
          '<div style="text-align:right;">' +
            '<div class="offer-row-price">' + escapeHtml(engine.formatBRL(off.price)) + '</div>' +
            (diffText ? '<div class="cell-detail tabular">' + escapeHtml(diffText) + '</div>' : '') +
          '</div>' +
          '<button type="button" class="btn ' + (isChosen ? 'btn-primary' : 'btn-secondary') + ' btn-sm nowrap" ' +
            'data-action="choose-offer" data-item-id="' + escapeHtml(item.id) + '" data-supplier-id="' + escapeHtml(off.supplierId) + '">' +
            (isChosen ? 'Escolhido' : 'Escolher') +
          '</button>' +
        '</div>' +
      '</article>';
    }).join('');

    var isKnownJust = !basketEntry || !basketEntry.justification || JUSTIFICATION_OPTIONS.indexOf(basketEntry.justification) !== -1;
    var selectedJust = !basketEntry || !basketEntry.justification ? '' : (isKnownJust ? basketEntry.justification : 'Outro');
    var justControlsHtml = basketEntry
      ? '<div class="card-head" style="margin-top:0.5rem;padding-top:0.75rem;border-top:1px solid var(--border);gap:0.75rem;flex-wrap:wrap;align-items:flex-end;">' +
          '<div class="field" style="flex:1 1 200px;min-width:0;">' +
            '<label class="field-label" for="compare-just-select">Justificativa técnica (opcional)</label>' +
            '<select id="compare-just-select" class="select" data-action="compare-just-select" data-item-id="' + escapeHtml(item.id) + '">' +
              '<option value="">Automática / padrão</option>' +
              JUSTIFICATION_OPTIONS.map(function (opt) {
                return '<option value="' + escapeHtml(opt) + '"' + (selectedJust === opt ? ' selected' : '') + '>' + escapeHtml(opt) + '</option>';
              }).join('') +
            '</select>' +
            (selectedJust === 'Outro'
              ? '<input type="text" class="input" placeholder="Descreva a justificativa..." value="' + escapeHtml(isKnownJust ? '' : basketEntry.justification) + '" data-action="compare-just-text" data-item-id="' + escapeHtml(item.id) + '">'
              : '') +
          '</div>' +
          (basketEntry.selectedSupplierId
            ? '<button type="button" class="btn btn-secondary btn-xs" data-action="compare-reset-auto" data-item-id="' + escapeHtml(item.id) + '">Voltar p/ automático</button>'
            : '') +
        '</div>'
      : '';

    var offerCountLabel = item.offers.length === 1 ? '1 loja disponível' : item.offers.length + ' lojas comparadas';

    dom.modalCompareBody.innerHTML =
      '<div class="product-detail-layout">' +
        '<div class="detail-left">' +
          '<div class="detail-visual-box">' + renderProductVisual(item, 'lg') + '</div>' +
          '<div class="detail-badges-row">' +
            '<span class="badge badge-neutral">' + escapeHtml(getCategoryLabel(item.category)) + '</span>' +
            codeChipHtml(item.cas, item.catalogCode) +
            gradeBadge(item.grade) +
            storageBadge(item.storage, true) +
            controlledBadge(item.controlled) +
            (item.isUserProduct ? '<span class="badge badge-primary">Cadastrado</span>' : '') +
          '</div>' +
          '<p class="detail-summary">' + escapeHtml(item.summary || '') + '</p>' +
          pubchemHtml +
          specsHtml +
          userDeleteHtml +
        '</div>' +
        '<div class="detail-right">' +
          '<div class="detail-offers-title">' +
            '<span>Comparativo de preços</span>' +
            '<span class="badge badge-neutral tabular">' + escapeHtml(offerCountLabel) + '</span>' +
          '</div>' +
          '<div class="offer-card-list">' + offerCardsHtml + '</div>' +
          justControlsHtml +
        '</div>' +
      '</div>';

    openModal('modal-compare');
  }

  function handleNewProductSubmit(e) {
    e.preventDefault();
    var name = dom.npName ? dom.npName.value.trim() : '';
    var unit = dom.npUnit ? dom.npUnit.value.trim() : '';
    var price1 = parseFloat(String(dom.npPrice1 ? dom.npPrice1.value : '').replace(',', '.'));

    if (!name) {
      showToast('Informe o nome do produto ou serviço.', { type: 'warning' });
      if (dom.npName) dom.npName.focus();
      return;
    }
    if (!unit) {
      showToast('Informe a apresentação / unidade (ex.: Frasco 1 L).', { type: 'warning' });
      if (dom.npUnit) dom.npUnit.focus();
      return;
    }
    if (!Number.isFinite(price1) || price1 <= 0) {
      showToast('Informe um preço válido (> 0) na Oferta 1.', { type: 'warning' });
      if (dom.npPrice1) dom.npPrice1.focus();
      return;
    }

    var offers = [];
    for (var i = 1; i <= 3; i += 1) {
      var supEl = el('np-sup' + i);
      var brandEl = el('np-brand' + i);
      var priceEl = el('np-price' + i);
      var leadEl = el('np-lead' + i);
      var rawPrice = priceEl ? parseFloat(String(priceEl.value).replace(',', '.')) : NaN;
      if (!Number.isFinite(rawPrice) || rawPrice <= 0) continue;
      var supName = supEl && supEl.value.trim() ? supEl.value.trim() : ('Loja ' + i);
      var brand = brandEl ? brandEl.value.trim() : '';
      var lead = leadEl ? (parseInt(leadEl.value, 10) || 5) : 5;
      offers.push({
        supplierName: supName,
        brand: brand,
        price: rawPrice,
        leadDays: Math.max(1, lead)
      });
    }

    if (!offers.length) {
      showToast('Adicione pelo menos uma oferta válida.', { type: 'warning' });
      return;
    }

    var payload = {
      name: name,
      category: dom.npCategory ? dom.npCategory.value : 'reagentes',
      unit: unit,
      grade: dom.npGrade ? dom.npGrade.value.trim() : '',
      cas: dom.npCas ? dom.npCas.value.trim() : '',
      ncm: dom.npNcm ? dom.npNcm.value.trim() : '',
      storage: dom.npStorage ? dom.npStorage.value : 'ambiente',
      controlled: dom.npControlled ? dom.npControlled.value : 'nenhum',
      summary: dom.npSummary ? dom.npSummary.value.trim() : '',
      offers: offers
    };

    var newProduct = engine.createUserProduct(payload, data.suppliers);
    if (!Array.isArray(state.userProducts)) state.userProducts = [];
    state.userProducts.unshift(newProduct);

    state.filters.category = 'all';
    state.filters.query = '';
    persistState();

    if (dom.newProductForm) dom.newProductForm.reset();
    if (dom.npNcmStatus) dom.npNcmStatus.textContent = '';
    closeModal('modal-new-product');

    populateCatalogFilters();
    setActiveTab('catalog');
    showToast('"' + newProduct.name + '" cadastrado e exibido no topo da loja!', {
      type: 'success',
      duration: 5000,
      actionLabel: 'Adicionar ao carrinho',
      onAction: function () {
        addCatalogItem(newProduct.id, 1);
        showToast('"' + newProduct.name + '" adicionado ao carrinho.', { type: 'success', duration: 2600 });
      }
    });
  }

  function deleteUserProduct(itemId) {
    if (!Array.isArray(state.userProducts)) return;
    var target = state.userProducts.find(function (u) { return u.id === itemId; });
    if (!target) return;

    state.userProducts = state.userProducts.filter(function (u) { return u.id !== itemId; });
    state.basket = state.basket.filter(function (b) { return b.itemId !== itemId; });
    persistState();
    closeModal('modal-compare');
    populateCatalogFilters();
    syncAfterBasketChange();
    renderCategoryTabs();
    showToast('Produto "' + target.name + '" removido da loja.', { duration: 3000 });
  }

  function openPasteModal() {
    pendingPasteItems = [];
    if (dom.pasteListPreview) dom.pasteListPreview.innerHTML = '';
    if (dom.pasteListConfirmBtn) dom.pasteListConfirmBtn.disabled = true;
    openModal('modal-paste-list');
  }

  function renderPastePreview() {
    if (!dom.pasteListPreview) return;
    var total = pendingPasteItems.length;
    if (dom.pasteListConfirmBtn) dom.pasteListConfirmBtn.disabled = total === 0;
    if (total === 0) {
      dom.pasteListPreview.innerHTML = '<div class="alert alert-warning">Nenhum item restante para importar.</div>';
      return;
    }

    var matchedCount = pendingPasteItems.filter(function (p) { return p.kind === 'matched'; }).length;
    var customCount = total - matchedCount;
    var lowCount = pendingPasteItems.filter(function (p) { return p.kind === 'matched' && p.confidence === 'low'; }).length;

    var rowsHtml = pendingPasteItems.map(function (entry, idx) {
      var isMatched = entry.kind === 'matched';
      var item = isMatched ? getItemById(entry.itemId) : null;
      var isLow = isMatched && entry.confidence === 'low';
      var confLabel = entry.confidence === 'high' ? 'Alta' : (entry.confidence === 'medium' ? 'Média' : 'Baixa');
      var confCls = entry.confidence === 'high' ? 'badge-success' : (entry.confidence === 'medium' ? 'badge-info' : 'badge-warning');
      var canToggle = Boolean(entry.origItemId);

      var titleHtml = isMatched && item
        ? '<span class="badge badge-success">Catálogo</span> <strong>' + escapeHtml(item.name) + '</strong>' +
          (item.cas ? ' ' + codeChipHtml(item.cas, item.catalogCode) : '') +
          ' <span class="badge ' + confCls + '">' + escapeHtml(confLabel) + '</span>'
        : '<span class="badge badge-neutral">Avulso</span> <strong>' + escapeHtml(entry.customName || entry.rawLine) + '</strong>';

      var rawHtml = entry.rawLine
        ? '<div class="cell-detail">Entrada: &ldquo;' + escapeHtml(entry.rawLine) + '&rdquo;</div>'
        : '';
      var lowAlertHtml = isLow
        ? '<div class="cell-detail" style="color:var(--warning);font-weight:600;">Confiança baixa — verifique embalagem/especificação ou altere para Avulso.</div>'
        : '';

      return '<div class="preview-item preview-item-editable' + (isLow ? ' is-low-conf' : '') + '">' +
        '<div style="flex:1 1 180px;min-width:0;">' +
          '<div>' + titleHtml + '</div>' +
          rawHtml +
          lowAlertHtml +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:0.375rem;flex-wrap:wrap;">' +
          '<label class="cell-detail" for="paste-qty-' + idx + '">Qtd.:</label>' +
          '<input id="paste-qty-' + idx + '" type="number" min="1" max="9999" class="input qty-input tabular" style="width:68px;" ' +
            'value="' + escapeHtml(entry.qty) + '" data-action="paste-qty-input" data-paste-idx="' + idx + '" aria-label="Quantidade do item ' + (idx + 1) + '">' +
          (canToggle
            ? '<button type="button" class="btn btn-secondary btn-xs" data-action="paste-toggle-kind" data-paste-idx="' + idx + '">' +
                (isMatched ? 'Tornar avulso' : 'Usar catálogo') +
              '</button>'
            : '') +
          '<button type="button" class="btn btn-danger-ghost btn-xs" data-action="paste-remove" data-paste-idx="' + idx + '" aria-label="Remover linha">Remover</button>' +
        '</div>' +
      '</div>';
    }).join('');

    dom.pasteListPreview.innerHTML =
      '<div style="font-size:0.8125rem;color:var(--ink-secondary);margin-bottom:0.375rem;"><strong>' + total + ' item(ns):</strong> ' +
        matchedCount + ' no catálogo e ' + customCount + ' avulso(s).' +
        (lowCount > 0 ? ' <span class="badge badge-warning">' + lowCount + ' c/ confiança baixa</span>' : '') +
      '</div>' +
      rowsHtml;
  }

  function parsePasteList() {
    if (!dom.pasteListInput || !dom.pasteListPreview) return null;
    var raw = dom.pasteListInput.value.trim();
    if (!raw) {
      pendingPasteItems = [];
      dom.pasteListPreview.innerHTML = '<div class="alert alert-warning">Cole ao menos uma linha para identificar itens.</div>';
      if (dom.pasteListConfirmBtn) dom.pasteListConfirmBtn.disabled = true;
      return null;
    }

    var res = engine.parseQuickList(raw, allItems());
    pendingPasteItems = [];

    (res.matched || []).forEach(function (m) {
      var item = getItemById(m.itemId);
      if (!item) return;
      pendingPasteItems.push({
        kind: 'matched',
        itemId: m.itemId,
        origItemId: m.itemId,
        customName: m.rawLine || item.name,
        customUnit: item.unit || 'un',
        qty: Math.max(1, parseInt(m.qty, 10) || 1),
        confidence: m.confidence || 'medium',
        rawLine: m.rawLine || ''
      });
    });

    (res.custom || []).forEach(function (c) {
      pendingPasteItems.push({
        kind: 'custom',
        itemId: null,
        origItemId: null,
        customName: c.customName || c.rawLine || 'Item avulso',
        customUnit: c.customUnit || 'un',
        qty: Math.max(1, parseInt(c.qty, 10) || 1),
        confidence: 'none',
        rawLine: c.rawLine || c.customName || ''
      });
    });

    renderPastePreview();
    return res;
  }

  function confirmPasteImport() {
    if (!pendingPasteItems.length) {
      var parsed = parsePasteList();
      if (!parsed || !pendingPasteItems.length) return;
    }
    var total = pendingPasteItems.length;

    pendingPasteItems.forEach(function (entry) {
      var q = Math.max(1, parseInt(entry.qty, 10) || 1);
      if (entry.kind === 'matched' && entry.itemId) {
        var existing = getBasketEntryForItem(entry.itemId);
        if (existing) existing.qty += q;
        else {
          state.basket.push({
            id: genBasketId(),
            itemId: entry.itemId,
            qty: q,
            selectedSupplierId: null,
            justification: ''
          });
        }
      } else {
        state.basket.push({
          id: genBasketId(),
          isCustom: true,
          customName: entry.customName || entry.rawLine || 'Item avulso',
          customSpec: 'Importado via lista',
          customUnit: entry.customUnit || 'un',
          customEstPrice: 0,
          qty: q,
          justification: 'Item avulso — informar preço'
        });
      }
    });

    pendingPasteItems = [];
    if (dom.pasteListInput) dom.pasteListInput.value = '';
    persistState();
    closeModal('modal-paste-list');
    setActiveTab('quote');
    showToast(total + ' item(ns) adicionado(s) ao orçamento.', { type: 'success' });
  }

  function openRfqModal() {
    if (!dom.modalRfqBody) return;
    if (state.basket.length === 0) {
      showToast('Adicione itens ao carrinho antes de gerar RFQs.', { type: 'warning' });
      return;
    }
    var rfqs = engine.generateSupplierRFQs(state.basket, allItems(), data.suppliers, state.projectMeta, state.activeScenario);
    if (!rfqs.length) {
      dom.modalRfqBody.innerHTML = '<div class="alert alert-info">Não há itens de catálogo no carrinho para gerar RFQs automáticos.</div>';
      openModal('modal-rfq');
      return;
    }
    if (!rfqState.supplierId || !rfqs.some(function (r) { return r.supplierId === rfqState.supplierId; })) {
      rfqState.supplierId = rfqs[0].supplierId;
    }
    renderRfqBody(rfqs);
    openModal('modal-rfq');
  }

  function renderRfqBody(rfqs) {
    var active = rfqs.find(function (r) { return r.supplierId === rfqState.supplierId; }) || rfqs[0];
    var isEmail = rfqState.format !== 'whatsapp';
    var content = isEmail ? active.emailBody : active.whatsappText;
    var sup = resolveSupplier(active.supplierId, active);
    var missingMeta = Array.isArray(active.missingMeta) ? active.missingMeta : [];
    var waPhone = sup.contactWhatsapp || sup.contactPhone || '';
    var isDemoContact = /exemplo\.br|90000-10/i.test((sup.contactEmail || '') + ' ' + waPhone);
    var mailtoHref = 'mailto:' + encodeURIComponent(isDemoContact ? '' : (sup.contactEmail || '')) +
      '?subject=' + encodeURIComponent(active.emailSubject || '') +
      '&body=' + encodeURIComponent(active.emailBody || '');

    var missingAlertHtml = missingMeta.length > 0
      ? '<div class="alert alert-warning" style="margin-bottom:0.625rem;">' +
          '<div><span class="alert-title">Campos recomendados em branco:</span> preencha ' +
            escapeHtml(missingMeta.join(', ')) + ' em <em>Dados do projeto</em> para uma RFQ mais formal e completa.' +
          '</div>' +
        '</div>'
      : '';

    var realTargetHtml = isEmail
      ? '<div class="rfq-real-target-bar">' +
          '<label class="field-label" for="rfq-real-email-input" style="margin:0;white-space:nowrap;">Enviar para fornecedor real:</label>' +
          '<input id="rfq-real-email-input" type="email" class="input" placeholder="vendas@distribuidora.com.br (opcional)" value="' + escapeHtml(isDemoContact ? '' : (sup.contactEmail || '')) + '">' +
          '<button type="button" class="btn btn-primary btn-xs nowrap" data-action="rfq-open-real-email">Abrir no e-mail</button>' +
        '</div>'
      : '<div class="rfq-real-target-bar">' +
          '<label class="field-label" for="rfq-real-wa-input" style="margin:0;white-space:nowrap;">WhatsApp do vendedor real:</label>' +
          '<input id="rfq-real-wa-input" type="tel" class="input tabular" inputmode="numeric" placeholder="(11) 99999-0000 (com DDD)" value="' + escapeHtml(isDemoContact ? '' : waPhone) + '">' +
          '<button type="button" class="btn btn-primary btn-xs nowrap" data-action="rfq-open-whatsapp">Abrir no WhatsApp</button>' +
        '</div>';

    var contactChipHtml = isEmail
      ? '<span class="rfq-contact-chip">' + (isDemoContact ? 'Fornecedor de referência' : escapeHtml(sup.contactEmail || 'E-mail não informado')) + ' · <span class="nowrap">Est. ' + escapeHtml(engine.formatBRL(active.estimatedTotal)) + ' (c/ frete)</span></span>'
      : '<span class="rfq-contact-chip tabular"><span class="nowrap">' + (isDemoContact ? 'Contato ilustrativo' : 'WhatsApp: ' + escapeHtml(waPhone || 'Não informado')) + '</span> · <span class="nowrap">Est. ' + escapeHtml(engine.formatBRL(active.estimatedTotal)) + ' (c/ frete)</span></span>' +
        (waPhone && !isDemoContact ? '<button type="button" class="btn btn-secondary btn-xs nowrap" data-action="rfq-copy-phone" data-phone="' + escapeHtml(waPhone) + '">Copiar número</button>' : '');

    var subjectRowHtml = isEmail
      ? '<div class="rfq-subject-row">' +
          '<label class="field-label" for="rfq-subject-input" style="margin:0;white-space:nowrap;">Assunto:</label>' +
          '<input id="rfq-subject-input" type="text" class="input" readonly value="' + escapeHtml(active.emailSubject || '') + '" data-rfq-subject-buffer>' +
          '<button type="button" class="btn btn-secondary btn-xs nowrap" data-action="rfq-copy-subject">Copiar assunto</button>' +
          (!isDemoContact && sup.contactEmail ? '<a class="btn btn-secondary btn-xs nowrap" href="' + escapeHtml(mailtoHref) + '">Abrir no e-mail</a>' : '') +
        '</div>'
      : '';

    dom.modalRfqBody.innerHTML =
      '<div class="rfq-tabs">' +
        rfqs.map(function (r) {
          var sel = r.supplierId === active.supplierId;
          var rSup = resolveSupplier(r.supplierId, r);
          return '<button type="button" class="category-tab' + (sel ? ' is-active' : '') + '" ' +
            'data-action="rfq-supplier" data-supplier-id="' + escapeHtml(r.supplierId) + '">' +
            escapeHtml(rSup.tradeName) + ' <span class="tab-count">' + r.itemCount + '</span>' +
          '</button>';
        }).join('') +
      '</div>' +
      missingAlertHtml +
      '<div class="rfq-channel-bar">' +
        '<div style="display:flex;gap:0.375rem;">' +
          '<button type="button" class="btn ' + (isEmail ? 'btn-primary' : 'btn-secondary') + ' btn-xs" data-action="rfq-format" data-format="email">E-mail formal</button>' +
          '<button type="button" class="btn ' + (!isEmail ? 'btn-primary' : 'btn-secondary') + ' btn-xs" data-action="rfq-format" data-format="whatsapp">WhatsApp</button>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
          contactChipHtml +
          '<button type="button" class="btn btn-secondary btn-xs nowrap" data-action="rfq-copy">' + (isEmail ? 'Copiar corpo' : 'Copiar mensagem') + '</button>' +
        '</div>' +
      '</div>' +
      realTargetHtml +
      subjectRowHtml +
      '<textarea class="rfq-output" rows="14" readonly data-rfq-copy-buffer>' + escapeHtml(content) + '</textarea>';
  }

  function openPrintMapModal() {
    if (!dom.printMapContent) return;
    if (state.basket.length === 0) {
      showToast('Adicione itens ao carrinho antes de imprimir o mapa.', { type: 'warning' });
      return;
    }

    var combined = allItems();
    var scState = getScenarios();
    var sc = scState.active;
    var pm = state.projectMeta || {};
    var rows = engine.buildComparativeMap(state.basket, combined, data.suppliers, scState.activeKey);
    var sumSavings = 0;

    var tableRows = rows.map(function (r, idx) {
      var rawItem = !r.isCustom && r.itemId ? getItemById(r.itemId) : null;
      var grade = r.grade || (rawItem ? rawItem.grade : '');
      var category = r.category || (rawItem ? rawItem.category : '');
      var isService = category === 'servicos';
      var code = r.cas ? 'CAS ' + r.cas : (r.catalogCode || 'Avulso');
      if (r.isCustom) {
        return '<tr>' +
          '<td class="num">' + (idx + 1) + '</td>' +
          '<td><strong>' + escapeHtml(r.name) + '</strong><div class="cell-detail">' + escapeHtml(code) + '</div></td>' +
          '<td class="num nowrap">' + escapeHtml(r.qty) + ' ' + escapeHtml(r.unit || 'un') + '</td>' +
          '<td colspan="3">Item avulso — Est. ' + escapeHtml(engine.formatBRL(r.chosenUnitPrice)) + '/un (Total: ' + escapeHtml(engine.formatBRL(r.chosenLineTotal)) + ')</td>' +
          '<td class="num">—</td>' +
          '<td>' + escapeHtml(r.justification || 'Item personalizado') + '</td>' +
        '</tr>';
      }
      var cols = [0, 1, 2].map(function (i) {
        var off = r.offers[i];
        if (!off) return '<td>—</td>';
        var chosen = r.chosenIndex === i;
        var sup = resolveSupplier(off.supplierId, off);
        var supName = sup.tradeName || off.supplierId;
        var stockText = isService
          ? (off.inStock ? 'Agenda aberta' : 'Agendamento')
          : (off.inStock ? 'Em estoque' : 'Sob encomenda');
        return '<td class="' + (chosen ? 'cell-chosen' : '') + '">' +
          '<span class="nowrap"><strong>' + escapeHtml(supName) + '</strong>' + (chosen ? ' <em>(Escolhido)</em>' : '') + '</span>' +
          (sup.cnpj ? '<div class="cell-detail tabular nowrap">CNPJ ' + escapeHtml(sup.cnpj) + '</div>' : '') +
          '<div class="cell-detail tabular"><span class="nowrap">' + escapeHtml(engine.formatBRL(off.price)) + '/un</span> · <span class="nowrap">Total ' + escapeHtml(engine.formatBRL(off.price * r.qty)) + '</span> · <span class="nowrap">' + off.leadDays + ' d.u.</span></div>' +
          '<div class="cell-detail">' + escapeHtml(off.brand || '') + (off.sku ? ' (' + escapeHtml(off.sku) + ')' : '') +
            (off.validityDays ? ' · <span class="nowrap">Val. prop.: ' + escapeHtml(off.validityDays) + ' d.</span>' : '') + ' · ' + escapeHtml(stockText) +
          '</div>' +
        '</td>';
      }).join('');
      var sav = Number(r.savings) || 0;
      sumSavings += sav;
      return '<tr>' +
        '<td class="num">' + (idx + 1) + '</td>' +
        '<td><strong>' + escapeHtml(r.name) + '</strong>' +
          '<div class="cell-detail">' + escapeHtml(code) + (grade ? ' · ' + escapeHtml(grade) : '') + '</div>' +
        '</td>' +
        '<td class="num nowrap">' + escapeHtml(r.qty) + ' ' + escapeHtml(r.unit || 'un') + '</td>' +
        cols +
        '<td class="num tabular nowrap">' + (sav > 0 ? escapeHtml(engine.formatBRL(sav)) : (sav < 0 ? '−' + escapeHtml(engine.formatBRL(Math.abs(sav))) : '—')) + '</td>' +
        '<td>' + escapeHtml(r.justification || sc.label) + '</td>' +
      '</tr>';
    }).join('');

    var supSummaryRows = sc.supplierBreakdown.map(function (b) {
      var sup = resolveSupplier(b.supplierId, b);
      return '<tr>' +
        '<td>' + escapeHtml(sup.tradeName) + '</td>' +
        '<td class="tabular nowrap">' + escapeHtml(sup.cnpj || '—') + '</td>' +
        '<td class="num">' + b.itemCount + '</td>' +
        '<td class="num nowrap">' + b.leadDaysMax + ' d.u.</td>' +
        '<td class="num nowrap">' + escapeHtml(engine.formatBRL(b.subtotal)) + '</td>' +
        '<td class="num nowrap">' + (b.freight === 0 ? 'Grátis' : escapeHtml(engine.formatBRL(b.freight))) + '</td>' +
        '<td class="num nowrap">' + escapeHtml(engine.formatBRL(b.coldChainFee)) + '</td>' +
        '<td class="num nowrap"><strong>' + escapeHtml(engine.formatBRL(b.total)) + '</strong></td>' +
      '</tr>';
    }).join('');

    var netSavingsPrint = Number(sc.savingsVsAvg) || 0;
    var netSavingsPrintText = netSavingsPrint > 0
      ? escapeHtml(engine.formatBRL(netSavingsPrint))
      : (netSavingsPrint < 0 ? '−' + escapeHtml(engine.formatBRL(Math.abs(netSavingsPrint))) : 'R$ 0,00');

    dom.printMapContent.innerHTML =
      '<div class="print-doc-header">' +
        '<div>' +
          '<div class="print-doc-title">LabCota — Mapa Comparativo de 3 Orçamentos</div>' +
          '<div class="print-doc-sub">Apoio à prestação de contas científica (valores demonstrativos de referência)</div>' +
        '</div>' +
        '<div style="text-align:right;font-size:0.8125rem;" class="tabular">' +
          '<strong>Data:</strong> ' + escapeHtml(formatDateBR(new Date())) + '<br>' +
          '<strong>Cenário:</strong> ' + escapeHtml(getScenarioDisplayLabel(state.activeScenario, sc.label)) + '<br>' +
          '<strong>Prazo máx.:</strong> ' + sc.maxLeadDays + ' d.u.' +
        '</div>' +
      '</div>' +
      '<div class="print-meta-grid">' +
        '<div><strong>Projeto:</strong> ' + escapeHtml(pm.title || 'Não informado') + '</div>' +
        '<div><strong>Pesquisador(a):</strong> ' + escapeHtml(pm.researcher || 'Não informado') + '</div>' +
        '<div><strong>Instituição:</strong> ' + escapeHtml(pm.institution || 'Não informada') + '</div>' +
        '<div><strong>CEP:</strong> <span class="tabular nowrap">' + escapeHtml(pm.cep || 'Não informado') + '</span></div>' +
        '<div><strong>Agência / Regime:</strong> ' + escapeHtml(getAgencyLabel(pm.agency || 'FAPESP')) + '</div>' +
        '<div><strong>Nº Processo / Edital:</strong> <span class="tabular nowrap">' + escapeHtml(pm.processNumber || 'Não informado') + '</span></div>' +
        '<div><strong>Rubrica / Natureza:</strong> ' + escapeHtml(pm.rubric || 'Não informada') + '</div>' +
        '<div><strong>Verba Prevista:</strong> <span class="tabular nowrap">' + escapeHtml(engine.formatBRL(normalizeBudget(pm.budget))) + '</span></div>' +
      '</div>' +
      '<div class="table-scroll-wrap">' +
        '<table class="data-table">' +
          '<thead><tr><th>#</th><th>Item / Código / Grau</th><th class="num">Qtd.</th><th>Fornecedor 1</th><th>Fornecedor 2</th><th>Fornecedor 3</th><th class="num">Econ. itens (s/ frete)</th><th>Justificativa</th></tr></thead>' +
          '<tbody>' + tableRows + '</tbody>' +
        '</table>' +
      '</div>' +
      '<div class="table-scroll-wrap">' +
        '<table class="data-table">' +
          '<thead><tr><th>Fornecedor</th><th>CNPJ</th><th class="num">Itens</th><th class="num">Prazo máx.</th><th class="num">Subtotal</th><th class="num">Frete</th><th class="num">Cadeia Fria</th><th class="num">Total</th></tr></thead>' +
          '<tbody>' + supSummaryRows + '</tbody>' +
        '</table>' +
      '</div>' +
      '<div class="print-summary-grid">' +
        '<div class="print-summary-box"><div class="metric-label">Subtotal itens</div><div class="metric-value tabular nowrap">' + escapeHtml(engine.formatBRL(sc.subtotal)) + '</div></div>' +
        '<div class="print-summary-box"><div class="metric-label">Frete + cadeia fria</div><div class="metric-value tabular nowrap">' + escapeHtml(engine.formatBRL(sc.freight + sc.coldChain)) + '</div></div>' +
        '<div class="print-summary-box"><div class="metric-label">Economia líq. (c/ frete)</div><div class="metric-value tabular nowrap">' + netSavingsPrintText + '</div><div class="cell-detail tabular nowrap">Itens s/ frete: ' + escapeHtml(engine.formatBRL(Math.max(0, sumSavings))) + '</div></div>' +
        '<div class="print-summary-box"><div class="metric-label">Prazo máx.</div><div class="metric-value tabular nowrap">' + sc.maxLeadDays + ' d.u.</div></div>' +
        '<div class="print-summary-box"><div class="metric-label">Total Geral</div><div class="metric-value tabular nowrap" style="font-size:1rem;">' + escapeHtml(engine.formatBRL(sc.grandTotal)) + '</div></div>' +
      '</div>' +
      '<div class="print-signatures">' +
        '<div class="signature-line"><strong>' + escapeHtml(pm.researcher || 'Pesquisador Responsável / Coordenador') + '</strong><br>' + escapeHtml(pm.institution || 'Instituição / Laboratório') + '</div>' +
        '<div class="signature-line"><strong>Setor de Compras / Fundação de Apoio</strong><br>Conferência documental e aprovação</div>' +
      '</div>';

    openModal('modal-print-map');
  }

  function exportCsv() {
    if (state.basket.length === 0) {
      showToast('Adicione itens ao carrinho antes de exportar o CSV.', { type: 'warning' });
      return;
    }
    var csv = engine.exportComparativeCSV(state.basket, allItems(), data.suppliers, state.projectMeta, state.activeScenario);
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var slug = (state.projectMeta.title || 'cotacao-labcota').toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '') || 'cotacao-labcota';
    a.href = url;
    a.download = 'labcota-mapa-' + slug + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('Mapa comparativo exportado em CSV (UTF-8).', { type: 'success' });
  }

  // ==================== EVENTOS ====================
  function bindEvents() {
    if (listenersBound) return;
    listenersBound = true;

    if (dom.brandHome) {
      dom.brandHome.addEventListener('click', function () {
        state.filters.category = 'all';
        state.filters.query = '';
        persistState();
        setActiveTab('catalog');
      });
    }

    document.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveTab(btn.getAttribute('data-tab'));
      });
    });

    if (dom.openGuideBtn) {
      dom.openGuideBtn.addEventListener('click', function () { openModal('modal-guide'); });
    }
    if (dom.guideTryDemoBtn) {
      dom.guideTryDemoBtn.addEventListener('click', function () {
        closeModal('modal-guide');
        loadProtocolKit('hplc-rp');
        openCartDrawer();
      });
    }

    if (dom.openNewProductBtn) {
      dom.openNewProductBtn.addEventListener('click', function () {
        populateSupplierDatalist();
        openModal('modal-new-product');
      });
    }
    if (dom.newProductForm) {
      dom.newProductForm.addEventListener('submit', handleNewProductSubmit);
    }

    if (dom.openCartDrawerBtn) {
      dom.openCartDrawerBtn.addEventListener('click', openCartDrawer);
    }
    if (dom.mobileBasketGoBtn) {
      dom.mobileBasketGoBtn.addEventListener('click', openCartDrawer);
    }
    if (dom.cartContinueBtn) {
      dom.cartContinueBtn.addEventListener('click', function () { closeCartDrawer(); });
    }
    if (dom.cartCheckoutBtn) {
      dom.cartCheckoutBtn.addEventListener('click', function () {
        closeCartDrawer(true);
        setActiveTab('quote');
      });
    }
    if (dom.quoteBackCatalogBtn) {
      dom.quoteBackCatalogBtn.addEventListener('click', function () { setActiveTab('catalog'); });
    }

    if (dom.quoteDetailTabs) {
      dom.quoteDetailTabs.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-detail-tab]');
        if (!btn) return;
        setDetailTab(btn.getAttribute('data-detail-tab'));
      });
    }

    // Search form + live autocomplete
    if (dom.storeSearchForm) {
      dom.storeSearchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (activeSuggestionIdx >= 0 && currentSuggestions[activeSuggestionIdx]) {
          var hit = currentSuggestions[activeSuggestionIdx];
          hideSearchSuggestions();
          openCompareModal(hit.id);
          return;
        }
        var val = dom.catalogSearch ? dom.catalogSearch.value : '';
        state.filters.query = val;
        persistState();
        hideSearchSuggestions();
        if (state.activeTab !== 'catalog') {
          setActiveTab('catalog');
        } else {
          renderCatalogGrid();
        }
      });
    }

    if (dom.catalogSearch) {
      dom.catalogSearch.addEventListener('input', function () {
        var val = dom.catalogSearch.value;
        if (dom.clearSearchBtn) dom.clearSearchBtn.hidden = val.length === 0;
        renderSearchSuggestions(val);
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          state.filters.query = val;
          persistState();
          if (state.activeTab !== 'catalog' && val.trim().length > 0) {
            setActiveTab('catalog');
          } else {
            renderCatalogGrid();
          }
        }, 120);
      });

      dom.catalogSearch.addEventListener('keydown', function (e) {
        if (!dom.searchSuggestions || dom.searchSuggestions.hidden || !currentSuggestions.length) {
          if (e.key === 'Escape') hideSearchSuggestions();
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          activeSuggestionIdx = (activeSuggestionIdx + 1) % currentSuggestions.length;
          updateSuggestionHighlight();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          activeSuggestionIdx = activeSuggestionIdx <= 0 ? currentSuggestions.length - 1 : activeSuggestionIdx - 1;
          updateSuggestionHighlight();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          hideSearchSuggestions();
        }
      });

      dom.catalogSearch.addEventListener('focus', function () {
        if (dom.catalogSearch.value.trim()) {
          renderSearchSuggestions(dom.catalogSearch.value);
        }
      });
    }

    if (dom.clearSearchBtn) {
      dom.clearSearchBtn.addEventListener('click', function () {
        state.filters.query = '';
        if (dom.catalogSearch) {
          dom.catalogSearch.value = '';
          dom.catalogSearch.focus();
        }
        dom.clearSearchBtn.hidden = true;
        hideSearchSuggestions();
        persistState();
        renderCatalogGrid();
      });
    }

    if (dom.filterToggleMobile && dom.filterPanel) {
      dom.filterToggleMobile.addEventListener('click', function () {
        var open = dom.filterPanel.classList.toggle('is-open');
        dom.filterToggleMobile.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    [
      [dom.filterGrade, 'grade', 'value'],
      [dom.filterStock, 'stockOnly', 'checked'],
      [dom.filterCold, 'coldChain', 'checked'],
      [dom.filterControlled, 'controlledFilter', 'value'],
      [dom.filterSupplier, 'supplierId', 'value'],
      [dom.filterSort, 'sortBy', 'value']
    ].forEach(function (cfg) {
      if (!cfg[0]) return;
      cfg[0].addEventListener('change', function () {
        state.filters[cfg[1]] = cfg[0][cfg[2]];
        persistState();
        renderCatalogGrid();
      });
    });

    if (dom.resetFiltersBtn) dom.resetFiltersBtn.addEventListener('click', resetCatalogFilters);
    if (dom.openPasteListBtn) dom.openPasteListBtn.addEventListener('click', openPasteModal);
    if (dom.quotePasteBtn) dom.quotePasteBtn.addEventListener('click', openPasteModal);
    if (dom.quoteAddCustomBtn) dom.quoteAddCustomBtn.addEventListener('click', function () { openModal('modal-custom-item'); });
    if (dom.quoteClearBtn) dom.quoteClearBtn.addEventListener('click', clearBasketWithUndo);
    if (dom.quoteExportCsvBtn) dom.quoteExportCsvBtn.addEventListener('click', exportCsv);
    if (dom.quoteRfqBtn) dom.quoteRfqBtn.addEventListener('click', openRfqModal);
    if (dom.quotePrintBtn) dom.quotePrintBtn.addEventListener('click', openPrintMapModal);
    if (dom.quoteShareBtn) dom.quoteShareBtn.addEventListener('click', copyShareableQuoteLink);
    if (dom.triggerPrintBtn) dom.triggerPrintBtn.addEventListener('click', function () { window.print(); });
    if (dom.footerBecomeSupplierBtn) {
      dom.footerBecomeSupplierBtn.addEventListener('click', function () {
        if (dom.supApplyResult) dom.supApplyResult.hidden = true;
        openModal('modal-supplier-apply');
      });
    }

    [
      [dom.projectTitle, 'title', false],
      [dom.projectResearcher, 'researcher', false],
      [dom.projectInstitution, 'institution', false],
      [dom.projectCep, 'cep', false],
      [dom.projectAgency, 'agency', false],
      [dom.projectProcess, 'processNumber', false],
      [dom.projectRubric, 'rubric', false],
      [dom.projectBudget, 'budget', true]
    ].forEach(function (cfg) {
      if (!cfg[0]) return;
      var evt = cfg[0].tagName === 'SELECT' ? 'change' : 'input';
      cfg[0].addEventListener(evt, function () {
        if (cfg[1] === 'cep') {
          var formattedCep = engine.formatCEP ? engine.formatCEP(cfg[0].value) : cfg[0].value;
          cfg[0].value = formattedCep;
          state.projectMeta.cep = formattedCep;
          persistState();
          var cepDigits = formattedCep.replace(/\D/g, '');
          if (cepDigits.length === 8) {
            lookupCepBrasilApi(cepDigits);
          } else {
            state.projectMeta.city = '';
            state.projectMeta.state = '';
            state.projectMeta.neighborhood = '';
            lastCepLookup = '';
            if (dom.projectCepStatus) {
              dom.projectCepStatus.textContent = '';
              dom.projectCepStatus.className = 'field-live-status';
            }
          }
          return;
        }
        state.projectMeta[cfg[1]] = cfg[2] ? normalizeBudget(cfg[0].value) : cfg[0].value;
        persistState();
        if (state.activeTab === 'compliance' && (cfg[1] === 'budget' || cfg[1] === 'agency')) {
          renderBudgetCalculator();
        }
      });
    });

    if (dom.npNcmLookupBtn) {
      dom.npNcmLookupBtn.addEventListener('click', function () {
        var rawQuery = (dom.npNcm ? dom.npNcm.value.trim() : '') || (dom.npName ? dom.npName.value.trim() : '');
        lookupNcmBrasilApi(rawQuery);
      });
    }

    if (dom.compareGoQuoteBtn) {
      dom.compareGoQuoteBtn.addEventListener('click', function () {
        closeModal('modal-compare');
        openCartDrawer();
      });
    }

    if (dom.supplierSearch) {
      dom.supplierSearch.addEventListener('input', function () {
        supplierFilters.query = dom.supplierSearch.value;
        renderSuppliersView();
      });
    }
    if (dom.supplierCertFilter) {
      dom.supplierCertFilter.addEventListener('change', function () {
        supplierFilters.cert = dom.supplierCertFilter.value;
        renderSuppliersView();
      });
    }
    if (dom.openBecomeSupplierBtn) {
      dom.openBecomeSupplierBtn.addEventListener('click', function () {
        if (dom.supApplyResult) dom.supApplyResult.hidden = true;
        openModal('modal-supplier-apply');
      });
    }

    if (dom.pasteListParseBtn) dom.pasteListParseBtn.addEventListener('click', parsePasteList);
    if (dom.pasteListConfirmBtn) dom.pasteListConfirmBtn.addEventListener('click', confirmPasteImport);
    if (dom.pasteFileBtn && dom.pasteFileInput) {
      dom.pasteFileBtn.addEventListener('click', function () {
        dom.pasteFileInput.value = '';
        dom.pasteFileInput.click();
      });
      dom.pasteFileInput.addEventListener('change', handlePasteFileUpload);
    }
    if (dom.pasteListInput) {
      dom.pasteListInput.addEventListener('input', function () {
        pendingPasteItems = [];
        if (dom.pasteListConfirmBtn) dom.pasteListConfirmBtn.disabled = dom.pasteListInput.value.trim().length === 0;
      });
    }

    if (dom.customItemForm) {
      dom.customItemForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = dom.customName ? dom.customName.value.trim() : '';
        var spec = dom.customSpec ? dom.customSpec.value.trim() : '';
        var unit = (dom.customUnit ? dom.customUnit.value.trim() : '') || 'un';
        var qty = Math.max(1, parseInt(dom.customQty ? dom.customQty.value : '1', 10) || 1);
        var price = Math.max(0, parseFloat(String(dom.customPrice ? dom.customPrice.value : '0').replace(',', '.')) || 0);
        if (!name) {
          showToast('Informe a descrição do item.', { type: 'warning' });
          return;
        }
        state.basket.push({
          id: genBasketId(),
          isCustom: true,
          customName: name,
          customSpec: spec,
          customUnit: unit,
          customEstPrice: price,
          qty: qty,
          justification: 'Item avulso fora do catálogo'
        });
        persistState();
        dom.customItemForm.reset();
        if (dom.customQty) dom.customQty.value = '1';
        closeModal('modal-custom-item');
        syncAfterBasketChange();
        pulseCartButton();
        showToast('Item "' + name + '" adicionado ao orçamento.', { type: 'success' });
      });
    }

    if (dom.supCnpj) {
      dom.supCnpj.addEventListener('input', function () {
        dom.supCnpj.value = engine.formatCNPJ ? engine.formatCNPJ(dom.supCnpj.value) : dom.supCnpj.value;
        var digits = dom.supCnpj.value.replace(/\D/g, '');
        if (dom.supCnpjStatus) {
          if (digits.length === 14) {
            if (engine.validateCNPJ && !engine.validateCNPJ(digits)) {
              dom.supCnpjStatus.textContent = 'Dígitos verificadores do CNPJ inválidos.';
              dom.supCnpjStatus.className = 'field-live-status is-error';
            } else {
              dom.supCnpjStatus.textContent = 'CNPJ válido. Clique em Consultar para preencher via Receita Federal.';
              dom.supCnpjStatus.className = 'field-live-status is-info';
            }
          } else {
            dom.supCnpjStatus.textContent = '';
            dom.supCnpjStatus.className = 'field-live-status';
          }
        }
      });
    }

    if (dom.supCnpjLookupBtn) {
      dom.supCnpjLookupBtn.addEventListener('click', function () {
        var digits = dom.supCnpj ? dom.supCnpj.value.replace(/\D/g, '') : '';
        lookupCnpjBrasilApi(digits);
      });
    }

    if (dom.supplierApplyForm) {
      dom.supplierApplyForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var company = dom.supCompany ? dom.supCompany.value.trim() : '';
        var cnpj = dom.supCnpj ? dom.supCnpj.value.trim() : '';
        var email = dom.supEmail ? dom.supEmail.value.trim() : '';
        var phone = dom.supPhone ? dom.supPhone.value.trim() : '';
        var uf = dom.supState ? dom.supState.value.trim() : '';
        var specialties = dom.supSpecialties ? dom.supSpecialties.value.trim() : '';

        if (!company || !email || !phone || !uf) {
          showToast('Preencha todos os campos obrigatórios.', { type: 'warning' });
          return;
        }
        var cnpjDigits = cnpj.replace(/\D/g, '');
        if (engine.validateCNPJ ? !engine.validateCNPJ(cnpjDigits) : cnpjDigits.length !== 14) {
          showToast('Informe um CNPJ válido (14 dígitos com verificador válido).', { type: 'warning' });
          if (dom.supCnpj) dom.supCnpj.focus();
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showToast('Informe um e-mail comercial válido.', { type: 'warning' });
          return;
        }

        var record = {
          company: company,
          cnpj: engine.formatCNPJ ? engine.formatCNPJ(cnpjDigits) : cnpj,
          uf: uf,
          email: email,
          phone: phone,
          specialties: specialties || 'Não informadas',
          submittedAt: new Date().toISOString()
        };
        try {
          var prev = JSON.parse(localStorage.getItem('labcota_supplier_applications_v1') || '[]');
          if (!Array.isArray(prev)) prev = [];
          prev.unshift(record);
          localStorage.setItem('labcota_supplier_applications_v1', JSON.stringify(prev.slice(0, 20)));
        } catch (_) {}

        var summaryText =
          'Solicitação de Credenciamento — LabCota\n' +
          'Empresa: ' + record.company + '\n' +
          'CNPJ: ' + record.cnpj + '\n' +
          'UF: ' + record.uf + '\n' +
          'E-mail comercial: ' + record.email + '\n' +
          'Telefone / WhatsApp: ' + record.phone + '\n' +
          'Linhas e certificações: ' + record.specialties;
        lastSupplierApplicationText = summaryText;

        var mailto = 'mailto:matheusjutino@gmail.com?subject=' +
          encodeURIComponent('[LabCota] Credenciamento de Distribuidora — ' + record.company) +
          '&body=' + encodeURIComponent(summaryText);

        if (dom.supApplyResult) {
          dom.supApplyResult.innerHTML =
            '<div class="sup-apply-result-title">Dados validados e prontos para envio</div>' +
            '<p class="sup-apply-result-desc">Clique abaixo para encaminhar a ficha por e-mail para a equipe do LabCota ou copie o resumo para enviar no WhatsApp.</p>' +
            '<div class="sup-apply-result-actions">' +
              '<a class="btn btn-primary btn-xs" href="' + escapeHtml(mailto) + '">Enviar por e-mail ao LabCota</a>' +
              '<button type="button" class="btn btn-secondary btn-xs" data-action="sup-copy-application">Copiar resumo</button>' +
            '</div>';
          dom.supApplyResult.hidden = false;
        }
        showToast('Ficha de "' + company + '" validada! Envie por e-mail ou copie o resumo abaixo.', {
          type: 'success',
          duration: 5500
        });
      });
    }

    // Delegação global de cliques
    document.addEventListener('click', function (e) {
      // Fechar dropdown de autocomplete ao clicar fora
      if (dom.searchSuggestions && !dom.searchSuggestions.hidden) {
        if (!dom.storeSearchForm || !dom.storeSearchForm.contains(e.target)) {
          hideSearchSuggestions();
        }
      }

      // Fechar cart drawer
      if (e.target.closest('[data-close-drawer]')) {
        closeCartDrawer();
        return;
      }
      if (dom.cartDrawerBackdrop && e.target === dom.cartDrawerBackdrop && !dom.cartDrawerBackdrop.hidden) {
        closeCartDrawer();
        return;
      }

      // Fechar modais
      var closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        var m = closeBtn.closest('.modal-backdrop');
        if (m) closeModal(m.id);
        return;
      }
      if (e.target.classList && e.target.classList.contains('modal-backdrop') && !e.target.hidden) {
        closeModal(e.target.id);
        return;
      }

      var loadProtoAttrBtn = e.target.closest('[data-load-protocol]');
      if (loadProtoAttrBtn) {
        loadProtocolKit(loadProtoAttrBtn.getAttribute('data-load-protocol'));
        return;
      }

      var target = e.target.closest('[data-action]');
      if (!target) return;
      var action = target.getAttribute('data-action');

      if (action === 'pick-suggestion') {
        var sugId = target.getAttribute('data-item-id');
        hideSearchSuggestions();
        if (sugId) openCompareModal(sugId);
      } else if (action === 'load-protocol') {
        loadProtocolKit(target.getAttribute('data-protocol-id'));
      } else if (action === 'select-category') {
        state.filters.category = target.getAttribute('data-category') || 'all';
        persistState();
        if (state.activeTab !== 'catalog') {
          setActiveTab('catalog');
        } else {
          renderCategoryTabs();
          renderCatalogGrid();
        }
      } else if (action === 'reset-filters') {
        resetCatalogFilters();
      } else if (action === 'open-new-product') {
        populateSupplierDatalist();
        openModal('modal-new-product');
      } else if (action === 'delete-user-product') {
        deleteUserProduct(target.getAttribute('data-item-id'));
      } else if (action === 'add-item') {
        var added = addCatalogItem(target.getAttribute('data-item-id'), 1);
        if (added) {
          showToast('"' + added.name + '" adicionado ao carrinho.', {
            type: 'success',
            duration: 2800,
            actionLabel: 'Ver Carrinho',
            onAction: openCartDrawer
          });
        }
      } else if (action === 'catalog-qty-inc') {
        var idInc = target.getAttribute('data-item-id');
        var exInc = getBasketEntryForItem(idInc);
        setCatalogItemQty(idInc, exInc ? exInc.qty + 1 : 1);
      } else if (action === 'catalog-qty-dec') {
        var idDec = target.getAttribute('data-item-id');
        var exDec = getBasketEntryForItem(idDec);
        if (exDec) setCatalogItemQty(idDec, exDec.qty - 1);
      } else if (action === 'compare-item') {
        var cid = target.getAttribute('data-compare-id') || target.getAttribute('data-item-id');
        if (cid) openCompareModal(cid);
      } else if (action === 'choose-offer') {
        var cItemId = target.getAttribute('data-item-id');
        var cSupId = target.getAttribute('data-supplier-id');
        var cItem = getItemById(cItemId);
        if (cItem) {
          var matchedOff = (cItem.offers || []).find(function (o) { return o.supplierId === cSupId; });
          var cSup = resolveSupplier(cSupId, matchedOff);
          var existingOfferItem = getBasketEntryForItem(cItemId);
          if (existingOfferItem) {
            existingOfferItem.selectedSupplierId = cSupId;
          } else {
            addCatalogItem(cItemId, 1, cSupId);
          }
          state.activeScenario = 'optimized';
          persistState();
          syncAfterBasketChange();
          openCompareModal(cItemId);
          showToast(cSup.tradeName + ' selecionado para "' + cItem.name + '".', { type: 'success', duration: 2800 });
        }
      } else if (action === 'compare-reset-auto') {
        var rItemId = target.getAttribute('data-item-id');
        var rEntry = getBasketEntryForItem(rItemId);
        if (rEntry) {
          rEntry.selectedSupplierId = null;
          persistState();
          syncAfterBasketChange();
          openCompareModal(rItemId);
          showToast('Seleção manual removida — voltou ao automático.', { duration: 2400 });
        }
      } else if (action === 'paste-toggle-kind') {
        var tIdx = parseInt(target.getAttribute('data-paste-idx'), 10);
        var pItem = pendingPasteItems[tIdx];
        if (pItem && pItem.origItemId) {
          if (pItem.kind === 'matched') {
            pItem.kind = 'custom';
            pItem.itemId = null;
          } else {
            pItem.kind = 'matched';
            pItem.itemId = pItem.origItemId;
          }
          renderPastePreview();
        }
      } else if (action === 'paste-remove') {
        var dIdx = parseInt(target.getAttribute('data-paste-idx'), 10);
        if (Number.isFinite(dIdx) && dIdx >= 0 && dIdx < pendingPasteItems.length) {
          pendingPasteItems.splice(dIdx, 1);
          renderPastePreview();
        }
      } else if (action === 'select-scenario') {
        var scKey = target.getAttribute('data-scenario');
        if (SCENARIO_ORDER.indexOf(scKey) !== -1) {
          state.activeScenario = scKey;
          persistState();
          renderQuoteView();
        }
      } else if (action === 'basket-qty-inc') {
        var bInc = state.basket.find(function (b) { return b.id === target.getAttribute('data-basket-id'); });
        if (bInc) updateBasketQty(bInc.id, (Number(bInc.qty) || 0) + 1);
      } else if (action === 'basket-qty-dec') {
        var bDec = state.basket.find(function (b) { return b.id === target.getAttribute('data-basket-id'); });
        if (bDec) updateBasketQty(bDec.id, (Number(bDec.qty) || 0) - 1);
      } else if (action === 'basket-remove') {
        removeBasketItem(target.getAttribute('data-basket-id'));
      } else if (action === 'filter-by-supplier') {
        state.filters.supplierId = target.getAttribute('data-supplier-id') || 'all';
        state.filters.category = 'all';
        state.filters.query = '';
        persistState();
        setActiveTab('catalog');
      } else if (action === 'select-compliance-agency') {
        var ag = target.getAttribute('data-agency');
        if (ag && data.complianceChecklists[ag]) {
          state.activeComplianceAgency = ag;
          persistState();
          renderComplianceTabs();
          renderComplianceChecklist();
        }
      } else if (action === 'rfq-supplier') {
        rfqState.supplierId = target.getAttribute('data-supplier-id');
        renderRfqBody(engine.generateSupplierRFQs(state.basket, allItems(), data.suppliers, state.projectMeta, state.activeScenario));
      } else if (action === 'rfq-format') {
        rfqState.format = target.getAttribute('data-format') === 'whatsapp' ? 'whatsapp' : 'email';
        renderRfqBody(engine.generateSupplierRFQs(state.basket, allItems(), data.suppliers, state.projectMeta, state.activeScenario));
      } else if (action === 'rfq-copy') {
        var buf = dom.modalRfqBody ? dom.modalRfqBody.querySelector('[data-rfq-copy-buffer]') : null;
        if (!buf) return;
        var origLabel = target.textContent;
        copyToClipboard(buf.value).then(function () {
          target.textContent = 'Copiado!';
          showToast('RFQ copiado para a área de transferência.', { type: 'success', duration: 2400 });
          setTimeout(function () {
            if (document.body.contains(target)) target.textContent = origLabel;
          }, 1600);
        }).catch(function () {
          showToast('Não foi possível copiar automaticamente.', { type: 'warning' });
        });
      } else if (action === 'rfq-copy-subject') {
        var sBuf = dom.modalRfqBody ? dom.modalRfqBody.querySelector('[data-rfq-subject-buffer]') : null;
        if (!sBuf) return;
        var origSubLabel = target.textContent;
        copyToClipboard(sBuf.value).then(function () {
          target.textContent = 'Assunto copiado!';
          setTimeout(function () {
            if (document.body.contains(target)) target.textContent = origSubLabel;
          }, 1600);
        }).catch(function () {
          showToast('Não foi possível copiar o assunto.', { type: 'warning' });
        });
      } else if (action === 'rfq-copy-phone') {
        var phoneVal = target.getAttribute('data-phone') || '';
        if (!phoneVal) return;
        var origPhoneLabel = target.textContent;
        copyToClipboard(phoneVal).then(function () {
          target.textContent = 'Número copiado!';
          setTimeout(function () {
            if (document.body.contains(target)) target.textContent = origPhoneLabel;
          }, 1600);
        }).catch(function () {
          showToast('Não foi possível copiar o número.', { type: 'warning' });
        });
      } else if (action === 'rfq-open-whatsapp') {
        var waBuf = dom.modalRfqBody ? dom.modalRfqBody.querySelector('[data-rfq-copy-buffer]') : null;
        var waInput = dom.modalRfqBody ? dom.modalRfqBody.querySelector('#rfq-real-wa-input') : null;
        var waDigits = waInput ? String(waInput.value || '').replace(/\D/g, '') : '';
        if (waDigits.length < 10) {
          showToast('Informe o WhatsApp do vendedor com DDD (mín. 10 dígitos).', { type: 'warning' });
          if (waInput) waInput.focus();
          return;
        }
        if (waDigits.indexOf('55') !== 0) waDigits = '55' + waDigits;
        var waUrl = 'https://wa.me/' + waDigits + '?text=' + encodeURIComponent(waBuf ? waBuf.value : '');
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      } else if (action === 'rfq-open-real-email') {
        var emBuf = dom.modalRfqBody ? dom.modalRfqBody.querySelector('[data-rfq-copy-buffer]') : null;
        var emSubj = dom.modalRfqBody ? dom.modalRfqBody.querySelector('[data-rfq-subject-buffer]') : null;
        var emInput = dom.modalRfqBody ? dom.modalRfqBody.querySelector('#rfq-real-email-input') : null;
        var emTo = emInput ? String(emInput.value || '').trim() : '';
        if (emTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emTo)) {
          showToast('Informe um e-mail de destinatário válido.', { type: 'warning' });
          if (emInput) emInput.focus();
          return;
        }
        var emHref = 'mailto:' + encodeURIComponent(emTo) +
          '?subject=' + encodeURIComponent(emSubj ? emSubj.value : '') +
          '&body=' + encodeURIComponent(emBuf ? emBuf.value : '');
        window.location.href = emHref;
      } else if (action === 'sup-copy-application') {
        if (!lastSupplierApplicationText) return;
        copyToClipboard(lastSupplierApplicationText).then(function () {
          showToast('Resumo do credenciamento copiado!', { type: 'success', duration: 2400 });
        }).catch(function () {
          showToast('Não foi possível copiar o resumo automaticamente.', { type: 'warning' });
        });
      }
    });

    // Delegação global de mudanças
    document.addEventListener('change', function (e) {
      var target = e.target;
      var action = target.getAttribute('data-action');
      if (!action) return;

      if (action === 'basket-qty-input') {
        updateBasketQty(target.getAttribute('data-basket-id'), target.value);
      } else if (action === 'paste-qty-input') {
        var pIdx = parseInt(target.getAttribute('data-paste-idx'), 10);
        if (pendingPasteItems[pIdx]) {
          var q = Math.max(1, Math.min(9999, parseInt(target.value, 10) || 1));
          pendingPasteItems[pIdx].qty = q;
          target.value = String(q);
        }
      } else if (action === 'basket-supplier') {
        var entrySup = state.basket.find(function (b) { return b.id === target.getAttribute('data-basket-id'); });
        if (entrySup) {
          entrySup.selectedSupplierId = target.value || null;
          if (entrySup.selectedSupplierId) state.activeScenario = 'optimized';
          persistState();
          renderQuoteView();
        }
      } else if (action === 'basket-just-select') {
        var entryJust = state.basket.find(function (b) { return b.id === target.getAttribute('data-basket-id'); });
        if (entryJust) {
          entryJust.justification = target.value || '';
          persistState();
          renderQuoteView();
        }
      } else if (action === 'compare-just-select') {
        var cjItemId = target.getAttribute('data-item-id');
        var cjEntry = getBasketEntryForItem(cjItemId);
        if (cjEntry) {
          cjEntry.justification = target.value || '';
          persistState();
          syncAfterBasketChange();
          openCompareModal(cjItemId);
        }
      } else if (action === 'toggle-compliance-item') {
        var ag = target.getAttribute('data-agency');
        var itId = target.getAttribute('data-item-id');
        if (!state.complianceChecks) state.complianceChecks = {};
        if (!state.complianceChecks[ag]) state.complianceChecks[ag] = {};
        state.complianceChecks[ag][itId] = target.checked;
        persistState();
        renderComplianceTabs();
        renderComplianceChecklist();
      }
    });

    // Delegação global de inputs dinâmicos
    document.addEventListener('input', function (e) {
      var target = e.target;
      var action = target.getAttribute('data-action');
      if (!action) return;

      if (action === 'basket-just-text') {
        var entry = state.basket.find(function (b) { return b.id === target.getAttribute('data-basket-id'); });
        if (entry) {
          entry.justification = target.value;
          persistState();
          renderComparativeMap(state.activeScenario);
        }
      } else if (action === 'compare-just-text') {
        var ctEntry = getBasketEntryForItem(target.getAttribute('data-item-id'));
        if (ctEntry) {
          ctEntry.justification = target.value;
          persistState();
          if (state.activeTab === 'quote') renderComparativeMap(state.activeScenario);
        }
      } else if (action === 'paste-qty-input') {
        var piIdx = parseInt(target.getAttribute('data-paste-idx'), 10);
        if (pendingPasteItems[piIdx]) {
          var pq = parseInt(target.value, 10);
          if (Number.isFinite(pq) && pq > 0) pendingPasteItems[piIdx].qty = Math.min(9999, pq);
        }
      } else if (action === 'sync-budget-input') {
        var budget = normalizeBudget(target.value);
        state.projectMeta.budget = budget;
        if (dom.projectBudget) dom.projectBudget.value = String(budget);
        persistState();
        renderBudgetCalculator();
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (activeModalEl) {
        closeModal(activeModalEl.id);
      } else if (drawerOpen) {
        closeCartDrawer();
      } else if (dom.searchSuggestions && !dom.searchSuggestions.hidden) {
        hideSearchSuggestions();
      }
    });
  }

  function cacheDom() {
    var ids = {
      brandHome: 'brand-home',
      storeSearchForm: 'store-search-form',
      catalogSearch: 'catalog-search',
      clearSearchBtn: 'clear-search-btn',
      searchSuggestions: 'search-suggestions',
      openNewProductBtn: 'open-new-product-btn',
      openCartDrawerBtn: 'open-cart-drawer-btn',
      basketCountBadge: 'basket-count-badge',
      basketTotalBadge: 'basket-total-badge',
      categoryTabs: 'category-tabs',
      openPasteListBtn: 'open-paste-list-btn',
      openGuideBtn: 'open-guide-btn',
      guideTryDemoBtn: 'guide-try-demo-btn',
      protocolKitsGrid: 'protocol-kits-grid',
      filterToggleMobile: 'filter-toggle-mobile',
      filterActiveCount: 'filter-active-count',
      filterPanel: 'filter-panel',
      filterGrade: 'filter-grade',
      filterStock: 'filter-stock',
      filterCold: 'filter-cold',
      filterControlled: 'filter-controlled',
      filterSupplier: 'filter-supplier',
      filterSort: 'filter-sort',
      resetFiltersBtn: 'reset-filters-btn',
      resultsSummary: 'results-summary',
      catalogGrid: 'catalog-grid',
      mobileBasketBar: 'mobile-basket-bar',
      mobileBasketSummary: 'mobile-basket-summary',
      mobileBasketGoBtn: 'mobile-basket-go-btn',
      cartDrawerBackdrop: 'cart-drawer-backdrop',
      cartDrawerCount: 'cart-drawer-count',
      cartDrawerBody: 'cart-drawer-body',
      cartDrawerFooter: 'cart-drawer-footer',
      cartDrawerTotals: 'cart-drawer-totals',
      cartCheckoutBtn: 'cart-checkout-btn',
      cartContinueBtn: 'cart-continue-btn',
      quoteBackCatalogBtn: 'quote-back-catalog-btn',
      quoteEmptyState: 'quote-empty-state',
      quoteActiveWorkspace: 'quote-active-workspace',
      quotePasteBtn: 'quote-paste-btn',
      quoteAddCustomBtn: 'quote-add-custom-btn',
      quoteClearBtn: 'quote-clear-btn',
      scenarioCards: 'scenario-cards',
      quoteWarnings: 'quote-warnings',
      quoteItemsContainer: 'quote-items-container',
      quoteDetailTabs: 'quote-detail-tabs',
      comparativeMapTableWrap: 'comparative-map-table-wrap',
      supplierBreakdownGrid: 'supplier-breakdown-grid',
      quoteSummaryBox: 'quote-summary-box',
      quoteTotalsPanel: 'quote-totals-panel',
      projectMetaDetails: 'project-meta-details',
      projectTitle: 'project-title',
      projectResearcher: 'project-researcher',
      projectInstitution: 'project-institution',
      projectCep: 'project-cep',
      projectCepStatus: 'project-cep-status',
      projectAgency: 'project-agency',
      projectProcess: 'project-process',
      projectRubric: 'project-rubric',
      projectBudget: 'project-budget',
      quotePrintBtn: 'quote-print-btn',
      quoteRfqBtn: 'quote-rfq-btn',
      quoteExportCsvBtn: 'quote-export-csv-btn',
      quoteShareBtn: 'quote-share-btn',
      footerBecomeSupplierBtn: 'footer-become-supplier-btn',
      supplierSearch: 'supplier-search',
      supplierCertFilter: 'supplier-cert-filter',
      openBecomeSupplierBtn: 'open-become-supplier-btn',
      suppliersGrid: 'suppliers-grid',
      complianceAgencyTabs: 'compliance-agency-tabs',
      complianceProgress: 'compliance-progress',
      complianceChecklist: 'compliance-checklist',
      budgetCalculatorPanel: 'budget-calculator-panel',
      regulatoryGuidePanel: 'regulatory-guide-panel',
      modalCompareTitle: 'modal-compare-title',
      modalCompareBody: 'modal-compare-body',
      compareGoQuoteBtn: 'compare-go-quote-btn',
      newProductForm: 'new-product-form',
      supplierNameList: 'supplier-name-list',
      npName: 'np-name',
      npCategory: 'np-category',
      npUnit: 'np-unit',
      npGrade: 'np-grade',
      npCas: 'np-cas',
      npNcm: 'np-ncm',
      npNcmLookupBtn: 'np-ncm-lookup-btn',
      npNcmStatus: 'np-ncm-status',
      npStorage: 'np-storage',
      npControlled: 'np-controlled',
      npSummary: 'np-summary',
      npPrice1: 'np-price1',
      pasteListInput: 'paste-list-input',
      pasteFileInput: 'paste-file-input',
      pasteFileBtn: 'paste-file-btn',
      pasteListPreview: 'paste-list-preview',
      pasteListParseBtn: 'paste-list-parse-btn',
      pasteListConfirmBtn: 'paste-list-confirm-btn',
      customItemForm: 'custom-item-form',
      customName: 'custom-name',
      customSpec: 'custom-spec',
      customUnit: 'custom-unit',
      customQty: 'custom-qty',
      customPrice: 'custom-price',
      modalRfqBody: 'modal-rfq-body',
      printMapContent: 'print-map-content',
      triggerPrintBtn: 'trigger-print-btn',
      supplierApplyForm: 'supplier-apply-form',
      supCompany: 'sup-company',
      supCnpj: 'sup-cnpj',
      supCnpjLookupBtn: 'sup-cnpj-lookup-btn',
      supCnpjStatus: 'sup-cnpj-status',
      supApplyResult: 'sup-apply-result',
      supEmail: 'sup-email',
      supPhone: 'sup-phone',
      supState: 'sup-state',
      supSpecialties: 'sup-specialties',
      toastContainer: 'toast-container'
    };

    Object.keys(ids).forEach(function (k) {
      dom[k] = el(ids[k]);
    });
  }

  var desktopSearchPlaceholder = '';
  var mobileSearchMedia = null;

  function syncSearchPlaceholder() {
    if (!dom.catalogSearch) return;
    if (!desktopSearchPlaceholder) {
      desktopSearchPlaceholder = dom.catalogSearch.getAttribute('placeholder') || '';
    }
    var isMobile = mobileSearchMedia ? mobileSearchMedia.matches : (window.innerWidth <= 640);
    dom.catalogSearch.setAttribute(
      'placeholder',
      isMobile ? 'Buscar reagente, CAS ou marca...' : desktopSearchPlaceholder
    );
  }

  function init() {
    data = window.LabCotaData;
    engine = window.LabCotaEngine;
    if (!data || !engine) return;

    cacheDom();
    if (typeof window.matchMedia === 'function') {
      mobileSearchMedia = window.matchMedia('(max-width: 640px)');
      if (typeof mobileSearchMedia.addEventListener === 'function') {
        mobileSearchMedia.addEventListener('change', syncSearchPlaceholder);
      } else if (typeof mobileSearchMedia.addListener === 'function') {
        mobileSearchMedia.addListener(syncSearchPlaceholder);
      }
    }
    syncSearchPlaceholder();

    state = engine.loadState();
    if (!Array.isArray(state.userProducts)) state.userProducts = [];
    var sharedCount = loadSharedQuoteFromUrl();

    populateCatalogFilters();
    populateSupplierDatalist();
    bindEvents();
    updateHeaderBadges();
    renderCatalogView();
    renderSavedCepStatus();
    setActiveTab(state.activeTab || 'catalog');
    if (sharedCount > 0) {
      showToast('Orçamento compartilhado carregado (' + sharedCount + (sharedCount === 1 ? ' item).' : ' itens).'), {
        type: 'success',
        duration: 4500
      });
    }
  }

  window.LabCotaApp = {
    init: init,
    setActiveTab: setActiveTab,
    openCartDrawer: openCartDrawer,
    closeCartDrawer: closeCartDrawer,
    getState: function () { return state; },
    showToast: showToast,
    openModal: openModal,
    closeModal: closeModal
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', init);
  }
})();
