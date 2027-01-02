console.assert(Object.keys(I18N.en).length === Object.keys(I18N.pt).length && Object.keys(I18N.es).length === Object.keys(I18N.pt).length, 'i18n: faltam traduções');

// ---------- Configurações ----------
const ACCENTS = ['#ff5a1f', '#1ed760', '#3d8bff', '#ff4f9a', '#9b6bff', '#ffc21a', '#ff3b3b', '#14c8b4', '#a3e635', '#00b7ff', '#e2b07a', '#ffffff'];
const LOOK_DEF = { theme: 'dark', accent: '#ff5a1f', font: 'inter', body: 'inter', size: 'm', anim: 'full', grid: 'big', bar: 'float', corners: 'round', covers: 'square', bg: 'glow', h1: 'solid', ly: 'm', pfx: 'rise', lyfx: 'fill', cfx: 'breathe', eq: 'on', shell: 'glass', wall: 'mosaic' };
const LOOK_START = { shell: 'immersive', accent: '#ffffff' }; // com que o app abre: o estilo Imersivo (LOOK_DEF é a base de todos os estilos)
const SET_DEF = { ...LOOK_DEF, ...LOOK_START, lyrics: true, lySync: true, lySyncA: false, aiLive: true, mini: 'bg', trTo: '', autoLy: true, lang: 'pt', dj: true, djAuto: true, djVoice: false, autoUpd: false, blk: [], rest: 120, hRecent: true, hAlbums: true, hArtists: true, hTrend: true, hNew: true, noteMile: true, prof: null };
// Estilos prontos: combinam tema, fontes e layout de uma vez
const PRESETS = {
  prGlass: {},
  prRail: { shell: 'rail', accent: '#d7ff3f', bg: 'plain' }, // menu em trilho na lateral e o que toca num painel à direita
  prImmersive: LOOK_START, // a capa toma a tela e o que toca vira o destaque da Home
  // família Galeria: player à esquerda, menu em texto e as capas numa parede
  prGallery: { shell: 'gallery', theme: 'light', bg: 'plain' },
  prNight: { shell: 'gallery', theme: 'amoled', bg: 'plain' },
  prMuseum: { shell: 'gallery', wall: 'frame', theme: 'sepia', font: 'fraunces', accent: '#8c2f1b', bg: 'plain' },
  prPolaroid: { shell: 'gallery', wall: 'polaroid', theme: 'rose', accent: '#d6336c', bg: 'plain' },
  prColor: { shell: 'gallery', wall: 'color', accent: 'cover', bg: 'plain' },
  prPaper: { shell: 'gallery', theme: 'wb', font: 'fraunces', corners: 'sharp', bg: 'plain' },
  prClassic: { font: 'serif', body: 'system', bg: 'plain' },
  prVinyl: { theme: 'sepia', accent: '#c2410c', font: 'fraunces', covers: 'round', bg: 'grain', h1: 'solid', pfx: 'fade', cfx: 'spin' },
  prNeon: { theme: 'midnight', accent: '#ff4f9a', font: 'syne', body: 'grotesk', bg: 'aurora', h1: 'grad', pfx: 'zoom', lyfx: 'glow', cfx: 'breathe', eq: 'on' },
  prBrutal: { theme: 'light', accent: '#ff3b3b', font: 'bebas', body: 'mono', corners: 'sharp', grid: 'list', bar: 'dock', h1: 'outline', pfx: 'slide', lyfx: 'pop' },
  prMinimal: { theme: 'amoled', accent: '#ffffff', font: 'sans', body: 'inter', grid: 'compact', bar: 'mini', bg: 'plain' },
  prForest: { theme: 'forest', accent: '#a3e635', font: 'grotesk', bg: 'glow', covers: 'round', pfx: 'rise', lyfx: 'rise', cfx: 'float' },
  prMono: { theme: 'bw', font: 'syne', body: 'inter', h1: 'solid', bg: 'plain' },
};
const MONO = { bw: '#ffffff', wb: '#000000' }; // temas preto e branco: o destaque também fica sem cor
// ---------- Idiomas ----------
// pt, en e es têm textos escritos à mão. Os outros são traduzidos automaticamente do inglês uma vez e guardados no aparelho.
const LANGS = ['pt', 'en', 'es', 'fr', 'de', 'it', 'ru', 'uk', 'pl', 'tr', 'nl', 'sv', 'no', 'da', 'fi', 'cs', 'sk', 'ro', 'hu', 'el', 'bg', 'sr', 'hr', 'sl', 'lt', 'lv', 'et',
  'ar', 'he', 'fa', 'ur', 'hi', 'bn', 'ja', 'ko', 'zh-CN', 'zh-TW', 'id', 'ms', 'vi', 'th', 'fil', 'sw'];
const LOCALE = { pt: 'pt-BR', en: 'en-US', es: 'es-ES', no: 'nb-NO', fil: 'fil-PH' };
const locale = () => LOCALE[set.lang] || set.lang;
const GT_CODE = { fil: 'tl', he: 'iw', no: 'no' }; // como o Google Tradutor chama alguns idiomas
// País (pelo IP) -> idioma principal
const COUNTRY_LANG = Object.fromEntries(Object.entries({
  pt: 'BR PT AO MZ CV GW ST TL', es: 'ES MX AR CO CL PE VE EC GT CU BO DO HN PY SV NI CR PA UY PR GQ',
  en: 'US GB CA AU NZ IE ZA NG KE GH JM SG PH MT BZ BS BB TT ZW ZM UG RW BW NA LR SL GM FJ', fr: 'FR BE LU MC SN CI CM ML BF NE TG BJ CD CG GA MG HT GN TD CF DJ KM BI',
  de: 'DE AT LI CH', it: 'IT SM VA', ru: 'RU BY KZ KG TJ', uk: 'UA', pl: 'PL', tr: 'TR', nl: 'NL SR', sv: 'SE', no: 'NO', da: 'DK GL', fi: 'FI', cs: 'CZ', sk: 'SK',
  ro: 'RO MD', hu: 'HU', el: 'GR CY', bg: 'BG', sr: 'RS ME BA', hr: 'HR', sl: 'SI', lt: 'LT', lv: 'LV', et: 'EE', ar: 'SA AE EG IQ JO KW LB LY MA DZ TN OM QA BH YE SY SD PS MR',
  he: 'IL', fa: 'IR AF', ur: 'PK', hi: 'IN', bn: 'BD', ja: 'JP', ko: 'KR', 'zh-CN': 'CN', 'zh-TW': 'TW HK MO', id: 'ID', ms: 'MY BN', vi: 'VN', th: 'TH', sw: 'TZ',
}).flatMap(([l, cs]) => cs.split(' ').map(c => [c, l])));
const navLang = () => { const n = (navigator.language || 'en').replace('_', '-'); return LANGS.find(l => l.toLowerCase() === n.toLowerCase()) || (/^zh-(tw|hk|mo|hant)/i.test(n) ? 'zh-TW' : /^zh/i.test(n) ? 'zh-CN' : /^nb|^nn/i.test(n) ? 'no' : LANGS.find(l => l === n.slice(0, 2).toLowerCase())) || 'en'; };
const savedSet = JSON.parse(localStorage.getItem('ghm-set') || '{}');
let set = { ...SET_DEF, ...savedSet };
// Instalação nova: idioma automático pelo país (o IP é consultado logo ao abrir; até lá vale o idioma do aparelho).
// Quem já usava o app continua com o idioma que tinha.
if (!localStorage.getItem('ghm-set')) { set.lang = navLang(); set.langAuto = true; } else if (!('langAuto' in savedSet)) set.langAuto = false;
if (!LANGS.includes(set.lang)) set.lang = 'en';
// 1.8.8: animações mais completas vêm ligadas uma vez (dá para desligar em Configurações → Animações)
if ((set.animV || 0) < 2) { if (set.pfx === 'none') set.pfx = 'rise'; if (set.cfx === 'still') set.cfx = 'breathe'; if (set.eq === 'off') set.eq = 'on'; set.animV = 2; if (localStorage.getItem('ghm-set')) localStorage.setItem('ghm-set', JSON.stringify(set)); }
// 3.0: quem nunca mexeu na aparência passa para a nova; quem escolheu fonte ou fundo fica com a escolha
if ((set.lookV || 0) < 3) { const old = set.font === 'serif' && set.body === 'system' && set.bg === 'plain'; if (old) Object.assign(set, { font: LOOK_DEF.font, body: LOOK_DEF.body, bg: LOOK_DEF.bg });
  if (localStorage.getItem('ghm-set')) Object.assign(set, old && set.theme === 'dark' && set.accent === LOOK_DEF.accent ? LOOK_START : { shell: 'glass', accent: savedSet.accent || LOOK_DEF.accent }); // tema ou cor escolhidos ficam, no Vidro
  set.lookV = 3; if (localStorage.getItem('ghm-set')) localStorage.setItem('ghm-set', JSON.stringify(set)); }
const I18N_AUTO = {}; // idioma -> { textos traduzidos automaticamente }
try { const c = JSON.parse(localStorage.getItem('ghm-i18n-' + set.lang) || 'null'); if (c?.d) I18N_AUTO[set.lang] = c.d; } catch {}
const T = (k, ...a) => { let s = I18N[set.lang]?.[k] ?? I18N_AUTO[set.lang]?.[k] ?? I18N.en[k] ?? I18N.pt[k] ?? k; a.forEach((v, i) => s = s.replaceAll(`{${i}}`, v)); return s; };
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
const LIGHT = ['light', 'sepia', 'rose', 'wb'];
const isLight = () => LIGHT.includes(document.documentElement.dataset.theme);
// texto sobre a cor de destaque: preto em cores claras, branco nas escuras
const onColor = hex => { const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b > .4 ? '#000' : '#fff'; };
console.assert(onColor('#ffffff') === '#000' && onColor('#ff5a1f') === '#fff' && onColor('#a3e635') === '#000', 'onColor');
let coverHot = ''; // cor tirada da capa (opção "Cor da capa")
// Android: a largura da página vira a da tela dividida pelo zoom (e muda de novo ao girar o aparelho)
function viewZoom(z) {
  const w = Math.round(innerWidth * (window.visualViewport?.scale || 1) / z), c = (z === 1 ? 'width=device-width,initial-scale=1' : `width=${w},initial-scale=${z},minimum-scale=${z},maximum-scale=${z}`) + ',viewport-fit=cover', m = document.querySelector('meta[name=viewport]');
  if (m.content !== c) m.content = c;
}
if (!window.ghm) addEventListener('resize', () => viewZoom(+document.documentElement.style.getPropertyValue('--z') || 1));
function applySettings() {
  const h = document.documentElement;
  h.dataset.theme = set.theme === 'auto' ? (darkMQ.matches ? 'dark' : 'light') : set.theme;
  for (const k of ['font', 'body', 'anim', 'grid', 'bar', 'corners', 'covers', 'bg', 'h1', 'pfx', 'lyfx', 'cfx', 'eq', 'shell', 'wall']) h.dataset[k] = set[k];
  if (set.shell !== 'gallery') h.dataset.wall = 'mosaic'; // as paredes são só da Galeria
  h.classList.toggle('npfull', set.covers !== 'round' && set.cfx !== 'spin'); h.classList.toggle('nplight', set.shell === 'gallery' && isLight());
  let hot = MONO[h.dataset.theme] || (set.accent === 'cover' ? coverHot || '#ff5a1f' : /^#[0-9a-f]{6}$/i.test(set.accent) ? set.accent : '#ff5a1f');
  if (isLight()) hot = { '#ffffff': '#111111', '#d7ff3f': '#5c7a00' }[hot] || hot; // o branco do Imersivo e o verde do Trilho sumiriam no tema claro
  h.style.setProperty('--hot', hot);
  h.style.setProperty('--onhot', onColor(hot));
  h.style.setProperty('--lys', { s: .82, m: 1, l: 1.2, xl: 1.4 }[set.ly] || 1);
  // tamanho do texto: zoom da página inteira, para o layout se reorganizar como numa tela menor em vez de as coisas se atropelarem
  const z = { s: .9, m: 1, l: 1.12, xl: 1.25 }[set.size] || 1; h.style.setProperty('--z', z); // --z: os botões da janela não acompanham
  if (window.ghm) window.ghm.zoom(z); else viewZoom(z);
  h.lang = locale();
  if (window.ghm) { h.classList.add('desk'); window.ghm.titleBar?.(isLight() && (!h.classList.contains('npopen') || h.classList.contains('nplight'))); }
  document.querySelectorAll('[data-i18n]').forEach(e => e.textContent = T(e.dataset.i18n));
  document.querySelectorAll('[data-i18n-html]').forEach(e => e.innerHTML = T(e.dataset.i18nHtml));
  document.querySelectorAll('[data-i18n-ph]').forEach(e => e.placeholder = T(e.dataset.i18nPh));
  document.querySelectorAll('[data-i18n-al]').forEach(e => { e.setAttribute('aria-label', T(e.dataset.i18nAl)); e.title = T(e.dataset.i18nAl); });
}

// ---------- Perfil (aba Conta): foto, nome e @usuário. Fica em set.prof, então vai junto na sincronização entre aparelhos ----------
const prof = () => ({ name: '', user: '', photo: '', ...(set.prof || {}) });
const profSet = p => { set.prof = { ...prof(), ...p }; saveSet(); mePaint(); };
const profUser = s => String(s || '').toLowerCase().replace(/^@/, '').replace(/[^a-z0-9_.]/g, '').slice(0, 20);
const profFirst = () => (prof().name || '').trim().split(/\s+/)[0].slice(0, 14);
const PHOTO_OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
console.assert(profUser('@Gus Tavo!_1') === 'gustavo_1' && profUser('A'.repeat(40)).length === 20 && PHOTO_OK.test('data:image/jpeg;base64,/9j/4AAQ') && !PHOTO_OK.test('data:image/jpeg;base64,x");background:url(//evil'), 'perfil');
// recorta o centro em quadrado e reduz (192 px, ~10 KB): cabe no armazenamento e na sincronização
async function profPhoto(file) {
  if (!file || !/^image\/(?!svg)/.test(file.type) || file.size > 3e7) throw new Error('foto');
  const bmp = await createImageBitmap(file), n = Math.min(bmp.width, bmp.height), c = document.createElement('canvas'); c.width = c.height = 192;
  c.getContext('2d').drawImage(bmp, (bmp.width - n) / 2, (bmp.height - n) / 2, n, n, 0, 0, 192, 192); bmp.close?.();
  return c.toDataURL('image/jpeg', .85);
}
function profAvatar(P = prof()) {
  const a = el('div', 'av');
  if (PHOTO_OK.test(P.photo || '')) a.style.backgroundImage = `url("${P.photo}")`; else a.textContent = ([...(P.name || '').trim()][0] || '♪');
  return a;
}
const saveSet = () => { syncTrackSet(); localStorage.setItem('ghm-set', JSON.stringify(set)); syncSoon(); applySettings(); if (typeof widgetPush === 'function') widgetPush(); fitTitles(); if ($('qp') && !$('qp').hidden) setTimeout(qpFit, 50); };
darkMQ.addEventListener?.('change', () => set.theme === 'auto' && applySettings());
document.querySelectorAll('[data-icon]').forEach(e => e.innerHTML = ic(e.dataset.icon));
applySettings();

// Música grátis e legal: catálogo aberto do Audius (artistas publicam por conta própria) + arquivos locais.
const API = 'https://api.audius.co/v1', APP = 'app_name=GHMusic';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const audio = $('audio');
let shown = [], queue = [], idx = -1, view = 'home', upNext = [];
// telas visitadas, para o botão Voltar do Android: visit() anota cada troca
const NAV_HOME = { key: 'home', open: () => show('home') };
let navStack = [], navAt = NAV_HOME;
function visit(key, open, gone) {
  if (key === navAt.key) return;
  navStack.push(navAt); if (navStack.length > 50) navStack.shift();
  navAt = { key, open, gone };
}
function navBack() {
  let p; do p = navStack.pop(); while (p && (p.key === navAt.key || p.gone?.())); // pula playlist apagada
  if (!p && navAt.key === 'home') return; // no começo: não faz nada (nunca fecha o app)
  navAt = p || NAV_HOME;
  const to = navAt, go = () => { to.open(); }; // chaves: a transição não espera a busca na internet
  if (set.anim === 'full' && document.startViewTransition && !document.hidden) document.startViewTransition(go); else go();
}
let favs = JSON.parse(localStorage.getItem('ghm-favs') || '[]');
const canFetch = () => !!(window.ghm || window.Capacitor); // ler o Spotify precisa do app (PC ou celular)

const fmt = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00';
const fmtLong = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h ? `${h} h ${m} min` : `${m} min`; };
console.assert(fmt(0) === '0:00' && fmt(65) === '1:05' && fmt(NaN) === '0:00' && fmtLong(58260) === '16 h 11 min' && fmtLong(600) === '10 min', 'fmt');
const nMus = n => set.lang === 'en' ? `${n} song${n === 1 ? '' : 's'}` : set.lang === 'es' ? `${n} canci${n === 1 ? 'ón' : 'ones'}` : set.lang === 'pt' ? `${n} música${n === 1 ? '' : 's'}` : `${n.toLocaleString(locale())} ${T(n === 1 ? 'nSong1' : 'nSongN')}`;
const hue = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0);
const pool = async (items, n, fn) => { let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); })); };

const fromAudius = t => ({
  id: t.id, title: t.title, artist: t.user.name, duration: t.duration,
  cover: t.artwork?.['480x480'] || '', src: `${API}/tracks/${t.id}/stream?${APP}`,
  // Só baixa quando o artista liberou o download (sem exigir seguir/pagar).
  download: t.is_downloadable && !t.download_conditions ? `${API}/tracks/${t.id}/download?${APP}` : '',
});
async function audius(path) {
  const r = await fetchT(`${API}${path}${path.includes('?') ? '&' : '?'}${APP}&limit=50`);
  if (!r.ok) throw new Error(r.status);
  // Faixas pagas/restritas não tocam sem login: fora da lista.
  return (await r.json()).data.filter(t => t.is_streamable !== false && !t.stream_conditions).map(fromAudius);
}

// Catálogo comercial (iTunes): prévias oficiais de 30 s; completas via YouTube quando há chave.
const fromItunes = t => ({
  id: 'it_' + t.trackId, title: t.trackName, artist: t.artistName, duration: (t.trackTimeMillis || 30000) / 1000, preview: true,
  cover: (t.artworkUrl100 || '').replace('100x100', '480x480'), src: t.previewUrl,
});
async function itunes(url) {
  const r = await fetchT(url);
  if (!r.ok) throw new Error(r.status);
  return (await r.json()).results.filter(t => t.previewUrl).map(fromItunes);
}

