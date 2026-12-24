/* Карта контролера · MVP v0.1
   Усі дані зберігаються лише на цьому телефоні (IndexedDB). */
(function () {
  'use strict';
  var VERSION = '0.39.8';

  /* ---------- довідники ---------- */
  var ST = {
    g: { label: 'Доступ завжди', short: 'Завжди', color: '#16A34A' },
    y: { label: 'При власнику', short: 'Власник', color: '#F59E0B' },
    r: { label: 'Нема доступу', short: 'Нема', color: '#DC2626' },
    n: { label: 'Не живуть', short: 'Не живуть', color: '#FFFFFF' }
  };
  var ST_ORDER = ['g', 'y', 'r', 'n'];
  var TAGS = [['dog', 'Собака'], ['eve', 'Після 18:00'], ['wk', 'На вихідних'], ['cam', 'Камера'], ['facade', 'На фасаді'],
    ['call', 'Дзвонити'], ['jur', 'Юридичний'], ['summer', 'Лише влітку'], ['owner', 'Тільки з власником'], ['ruin', 'Аварійний будинок'], ['bad', 'Неадекватний споживач'], ['bio', 'Біологічна небезпека'], ['theft', 'Крадіжка електроенергії']];
  var TAGNAME = {}; TAGS.forEach(function (t) { TAGNAME[t[0]] = t[1]; });
  /* мітки в редагуванні — трьома групами; [назва, небезпечна (червона, коли вибрана), мітки] */
  var TAG_GROUPS = [['Обережно', true, ['dog', 'cam', 'bad', 'bio']], ['Коли застати', false, ['eve', 'wk', 'summer', 'owner', 'call']], ['Де лічильник', false, ['facade']]];
  var TAG_LI = { dog: 'paw', cam: 'cam', bad: 'alert', bio: 'bio', eve: 'clock', wk: 'cal', summer: 'sun', owner: 'user', call: 'phone', facade: 'home' };
  /* кольори іконок міток: небезпека — теплі/червоні, «коли застати» — свої для кожної, щоб швидко знаходити */
  var TAG_COL = { dog: '#EA580C', cam: '#0284C7', bad: '#DC2626', bio: '#B91C1C', eve: '#4F46E5', wk: '#0891B2', summer: '#F59E0B', owner: '#7C3AED', call: '#16A34A', facade: '#475569' };
  var TAG_SHORT = { bad: 'Неадекватний', bio: 'Біонебезпека', owner: 'З власником' };
  /* юридичні споживачі: фіолетові на карті, як у MAPS.ME; доступ (зелений/жовтий/червоний) лишається в картці */
  var JUR = '#7C3AED';
  function isJur(p) { return (p.tags || []).indexOf('jur') >= 0; }
  function stMatch(p, f) { return f === 'jur' ? isJur(p) : p.status === f; }
  /* «Нема доступу» об'єднує «не застав» і «не пустили» (старі записи 'blocked' рахуються сюди ж) */
  var RESULTS = [['ok', 'Зчитано', 'показник внесено'], ['none', 'Нема доступу', 'не застав або не пустили'],
    ['empty', 'Не живуть', 'прибрати з обходу'],
    ['note', 'Візит: записка', 'залишив записку передати показник по телефону']];
  /* «Візит» = залишена фізична записка з проханням передати показник. Рахується окремо і НЕ входить у зчитані:
     невідомо, чи спрацює записка. Адреса виходить з планового обходу, але лишається в «Списку 180», доки показник не надійде. */
  var RESNAME = {}; RESULTS.forEach(function (r) { RESNAME[r[0]] = r[1]; }); RESNAME.blocked = 'Нема доступу';
  var PLACEMENTS = ['', 'В середині житлового будинку', 'В підсобному приміщенні', 'В гаражі', 'В квартирі', 'В щиту сходових клітин',
    'В щитовій підвального приміщення', 'На опорі в ящику', 'На внутрішній стороні паркану', 'На фасаді будинку',
    'На тильній стороні будинку', 'На підсобному приміщенні'];
  var PH_NOTE = 'Показник із фотофіксацією';
  var NOTES = ['', PH_NOTE, 'Самовільне підключення', 'Відсутня/порушена пломба ДП на лічильнику', 'Відсутня/порушена пломба постачальника на клемній',
    'Відсутня/порушена пломба постачальника на ввідному', 'Не працює 1-ф лічильник', 'Не працює 3-ф лічильник',
    'Показники зняті в присутності неповнолітніх', 'Показник зі слів споживача', 'Показник повідомили по телефону',
    'Показники повідомили сусіди', 'Проблемний споживач (скарга)', 'Відключений на опорі', 'Відключений на лічильнику'];
  var ZKO = ['', 'Без зауважень', 'Пошкоджено корпус', 'Розбите скло', 'Пошкоджена клемна кришка', 'Пошкоджена шафа обліку'];
  var SEALS = ['', 'Без зауважень', 'Відсутня пломба', 'Пошкоджена пломба'];
  var OFFICIAL = [
    ['fio', 'Абонент', 'text'], ['address', 'Адреса', 'text'], ['phone', 'Телефон', 'tel'], ['serial', 'Серійний номер', 'text'],
    ['mtype', 'Тип', 'text'], ['instStatus', 'Статус установки', 'text'], ['placement', 'Розміщення', 'select', PLACEMENTS],
    ['devicePlace', 'Місце прилада', 'text'], ['alarm', 'Сигнал тривоги на лічильнику', 'select', ['', 'Ні', 'Так']],
    ['readings', 'Показники', 'info'], ['placement2', 'Розміщення (уточнити)', 'select', PLACEMENTS], ['noteSel', 'Примітка', 'select', NOTES],
    ['zko', 'ЗКО', 'select', ZKO], ['seals', 'Пломби', 'select', SEALS], ['avOld', 'Номінал автомата (старе значення)', 'text'],
    ['av', 'Номінал автомата', 'select', ['', 'Відсутній', '6', '10', '16', '20', '25', '32', '40', '50', '63', '80', '100', '120']], ['feederOld', "Пофідерна прив'язка (старе значення)", 'text'],
    ['feeder', "Пофідерна прив'язка", 'text'], ['sealStatuses', 'Статуси пломб', 'textarea'], ['visitCode', 'Код візиту', 'text']
  ];
  var FLAGNAME = { no_street: 'Немає вулиці', no_house: 'Немає номера', dup: 'Можливий дубль', no_village: 'Немає села',
    village_guess: 'Село визначено автоматично', village_check: 'Перевірити село' };
  var QUEUE_FLAGS = ['no_street', 'no_house', 'dup', 'no_village'];

  /* ---------- утиліти ---------- */
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function dist(a, b) {
    var R = 6371000, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function fdist(m) { return m < 1000 ? Math.round(m) + ' м' : (m / 1000).toFixed(1).replace('.', ',') + ' км'; }
  /* Норма: кожен абонент має бути зчитаний хоча б раз на 180 днів (рахується від дати останнього зчитування точки).
     Плановий обхід = села з маршрутних листів на місяць; адреса виходить з планового обходу після будь-якого візиту цього місяця.
     Хто не зчитаний понад 180 днів (або сьогодні не потрапили) → «Список 180» → друге коло після планових робіт. */
  function pad2(n) { return String(n).padStart(2, '0'); }
  function NORM() { return Number(S.meta && S.meta.normDays) || 180; }
  function cycleName() { return 'норма ' + NORM() + ' днів'; }
  function monthKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  var MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  var MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  function monthName() { return MONTHS[new Date().getMonth()]; }
  /* робочі дні контролера — вівторок–субота */
  function isWorkDay(d) { var w = d.getDay(); return w >= 2 && w <= 6; }
  /* робочі дні (вт–сб) від сьогодні до кінця місяця включно */
  function workDaysLeft(from) {
    var d = new Date(from || Date.now()); d.setHours(12, 0, 0, 0); var m = d.getMonth(), n = 0;
    while (d.getMonth() === m) { if (isWorkDay(d)) n++; d.setDate(d.getDate() + 1); }
    return n;
  }
  function csvCell(v) { v = v == null ? '' : String(v); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function dayKey(ts) { var d = ts ? new Date(ts) : new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function today() { return dayKey(); }
  function dt(ts) { var d = new Date(ts); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); }
  function tm(ts) { var d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  /* повідомлення з кнопкою «Скасувати» (6 с) */
  function undoBar(msg, fn) {
    var old = document.getElementById('undo-bar'); if (old) old.remove();
    var b = document.createElement('div'); b.id = 'undo-bar'; b.innerHTML = '<span>' + esc(msg) + '</span><button type="button">Скасувати</button>';
    b.querySelector('button').onclick = function () { b.remove(); fn(); };
    document.body.appendChild(b); setTimeout(function () { if (b.parentNode) b.remove(); }, 6000);
  }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200); }
  /* відключений лічильник: позначка вручну (редагування точки) або з даних обленерго — статус установки / примітка «Відключений…» */
  function isOff(p) { if (p.off != null) return !!p.off; var f = p.fields || {}; var is = f.instStatus || ''; return (/відключ/i.test(is) && !/не\s*відключ/i.test(is)) || /^Відключений/.test(f.noteSel || ''); }
  function addr0(p) { return [p.street, p.house].filter(Boolean).join(', ') || (p.note ? p.note.slice(0, 40) : 'Без адреси'); }
  /* небезпека для контролера: неадекватний споживач, собака, камера.
     Береться з міток, а якщо міток немає — з орієнтиру (коментарі з MAPS.ME) */
  var BAD_RE = /неадекват|випива|п'яниц|агресивн(ий|а) (власник|господар|жін|чолов|спожив)|обережно|скандал|погрожу|божевіль/i;
  var DOG_RE = /собак|пес\b|псина|вівчар|пітбул|алабай|ротвейлер|🐶/i;
  var CAM_RE = /камер/i;
  /* біологічна небезпека: сморід, антисанітарія — не заходити за жодних умов */
  var BIO_RE = /смерд|сморід|антисаніт|нечистот|біонебезп|біологічн\S* небезп/i;
  function isBio(p) { return (p.tags || []).indexOf('bio') >= 0 || BIO_RE.test(p.note || ''); }
  function bioBox(p) { return isBio(p) ? '<div class="biobox">' + bioSvg(26) + '<div class="col" style="gap:2px;min-width:0"><b>Біологічна небезпека</b><span>Не заходити за жодних умов. Адресу прибрано з маршруту.</span></div></div>' : ''; }
  function bioSvg(n) { return '<svg aria-hidden="true" width="' + n + '" height="' + n + '" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16.5" fill="#B91C1C" stroke="#fff" stroke-width="2"/><g fill="none" stroke="#fff" stroke-width="2.6"><circle cx="18" cy="12.2" r="5.6"/><circle cx="12.9" cy="21" r="5.6"/><circle cx="23.1" cy="21" r="5.6"/></g><circle cx="18" cy="18" r="2.4" fill="#fff"/></svg>'; }
  /* маленькі значки міток — ті самі, що на карті (собака, камера, неадекватний, біонебезпека, аварійний), решта — прості символи */
  function tagIco(t) {
    var Y = '#F59E0B', W = '<svg aria-hidden="true" class="tico" width="20" height="20" viewBox="0 0 36 36">', E = '</svg>';
    var circ = function (fill) { return '<circle cx="18" cy="18" r="16" fill="' + fill + '" stroke="#fff" stroke-width="2.5"/>'; };
    var tri = function (fill, ink) { return '<path d="M18 3 L33.5 31 L2.5 31 Z" fill="' + fill + '" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M18 12v8" stroke="' + ink + '" stroke-width="3.5" stroke-linecap="round"/><circle cx="18" cy="25.5" r="1.9" fill="' + ink + '"/>'; };
    var line = function (fill, d) { return circ(fill) + '<g fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</g>'; };
    switch (t) {
      case 'dog': return W + circ(Y) + '<ellipse cx="18" cy="22.5" rx="6.2" ry="5.2" fill="#111"/><circle cx="10.5" cy="15.5" r="2.4" fill="#111"/><circle cx="14.8" cy="10.8" r="2.5" fill="#111"/><circle cx="21.2" cy="10.8" r="2.5" fill="#111"/><circle cx="25.5" cy="15.5" r="2.4" fill="#111"/>' + E;
      case 'cam': return W + circ(Y) + '<path d="M8 15 Q8 13 10 13 L14 13 L15.5 10.5 L20.5 10.5 L22 13 L26 13 Q28 13 28 15 L28 24 Q28 26 26 26 L10 26 Q8 26 8 24 Z" fill="#111"/><circle cx="18" cy="19.3" r="4.2" fill="' + Y + '"/><circle cx="18" cy="19.3" r="2.2" fill="#111"/>' + E;
      case 'bad': return W + tri(Y, '#111') + E;
      case 'ruin': return W + tri('#DC2626', '#fff') + E;
      case 'bio': return bioSvg(20).replace('<svg ', '<svg class="tico" ');
      case 'jur': return W + circ('#7C3AED') + E;
      case 'eve': return W + line('#334155', '<circle cx="18" cy="18" r="8"/><path d="M18 13v5l3 2"/>') + E;
      case 'wk': return W + line('#334155', '<rect x="10" y="11" width="16" height="15" rx="2"/><path d="M10 16h16M14 9v4M22 9v4"/>') + E;
      case 'facade': return W + line('#334155', '<path d="M10 26V17l8-6 8 6v9z"/><rect x="15.5" y="19" width="5" height="5"/>') + E;
      case 'call': return W + line('#16A34A', '<path d="M13 10l3 4-2 2c1 3 3 5 6 6l2-2 4 3-2 3c-7 0-13-6-13-13z"/>') + E;
      case 'summer': return W + line('#EAB308', '<circle cx="18" cy="18" r="4.5"/><path d="M18 8v2.5M18 25.5V28M8 18h2.5M25.5 18H28M11 11l1.8 1.8M23.2 23.2L25 25M11 25l1.8-1.8M23.2 12.8L25 11"/>') + E;
      case 'owner': return W + line('#334155', '<circle cx="18" cy="14" r="4"/><path d="M10.5 27c1-4.5 4-7 7.5-7s6.5 2.5 7.5 7"/>') + E;
    }
    return '';
  }
  /* значки на шпильці: найважливіші дві примітки. Спершу неадекватний і собака, далі інша небезпека, потім решта */
  var MARKS = ['bad', 'dog', 'bio', 'ruin', 'theft', 'cam', 'off', 'eve', 'wk', 'owner', 'call', 'summer', 'facade'], MARK_DG = { bad: 1, dog: 1, bio: 1, ruin: 1, theft: 1, cam: 1 };
  function marksOf(p) {
    var t = p.tags || [], n = p.note || '';
    return MARKS.filter(function (k) { return k === 'off' ? isOff(p) : k === 'bio' ? isBio(p) : t.indexOf(k) >= 0 || (k === 'bad' && BAD_RE.test(n)) || (k === 'dog' && DOG_RE.test(n)) || (k === 'cam' && CAM_RE.test(n)); });
  }
  function isRuin(p) { return (p.tags || []).indexOf('ruin') >= 0; }
  function isTheft(p) { return (p.tags || []).indexOf('theft') >= 0; }
  function addr(p) { return addr0(p) + (isOff(p) ? ' (відключено)' : ''); }
  function icon(name, size, sw) {
    size = size || 20; sw = sw || 2.2;
    var P = {
      back: '<path d="M15 18l-6-6 6-6"/>', flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>', paw: '<circle cx="6" cy="10" r="1.8"/><circle cx="10" cy="6" r="1.8"/><circle cx="14" cy="6" r="1.8"/><circle cx="18" cy="10" r="1.8"/><path d="M12 12c-3 0-5.5 3.5-5.5 5.5 0 1.5 1.2 2.5 2.7 2.5 1 0 1.8-.6 2.8-.6s1.8.6 2.8.6c1.5 0 2.7-1 2.7-2.5 0-2-2.5-5.5-5.5-5.5z"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', bio: '<circle cx="12" cy="7.6" r="4.4"/><circle cx="7.6" cy="15.2" r="4.4"/><circle cx="16.4" cy="15.2" r="4.4"/><circle cx="12" cy="12.7" r="1.4"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>', case: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>', power: '<path d="M7 6.5a8 8 0 1 0 10 0"/><path d="M12 3v8"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/><path d="M3 3l18 18"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>', streets: '<path d="M12 2v20"/><path d="M12 4h6l2.5 2.5L18 9h-6"/><path d="M12 12H6l-2.5 2.5L6 17h6"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
      db: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>',
      gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
      down: '<path d="M6 9l6 6 6-6"/>', right: '<path d="M9 18l6-6-6-6"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', go: '<path d="M7 17L17 7M9 7h8v8"/>',
      check: '<path d="M5 12l5 5 9-10"/>', nav: '<path d="M3 11l18-8-8 18-2-8-8-2z"/>',
      phone: '<path d="M5 4h4l2 5-3 2a11 11 0 006 6l2-3 5 2v4a2 2 0 01-2 2A17 17 0 013 6a2 2 0 012-2z"/>',
      home: '<path d="M4 11l8-7 8 7v9H4z"/>', map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
      list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', village: '<path d="M3 21h18M5 21V10l7-5 7 5v11"/><path d="M10 21v-5h4v5"/>',
      skip: '<path d="M5 5l9 7-9 7zM19 5v14"/>', pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
      locate: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>', plus: '<path d="M12 5v14M5 12h14"/>',
      camera: '<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/>',
      grid: '<path d="M12 3v18M3 12h18"/><rect x="3" y="3" width="18" height="18" rx="4"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
      chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', sync: '<path d="M20 12a8 8 0 01-14 5.3M4 12a8 8 0 0114-5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',
      table: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M9 10v10"/>', cloud: '<path d="M7 18a5 5 0 01-.6-10A6 6 0 0118 9a4.5 4.5 0 01-.5 9z"/><path d="M12 11v6M9.5 14.5L12 17l2.5-2.5"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
      globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/>'
    };
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }
  function dotHtml(st) { return '<span class="dot ' + st + '"></span>'; }
  /* точка в списках: юридичний завжди фіолетовий, побутовий за доступом (як на карті) */
  function pDot(p) { return isJur(p) ? '<span class="dot" style="background:' + JUR + '"></span>' : dotHtml(p.status); }

  /* ---------- база даних ---------- */
  var db;
  function openDb() {
    return new Promise(function (res, rej) {
      var rq = indexedDB.open('kontroler', 2);
      rq.onupgradeneeded = function (e) {
        var d = rq.result;
        if (e.oldVersion < 1) {
          d.createObjectStore('points', { keyPath: 'id' });
          var v = d.createObjectStore('visits', { keyPath: 'id', autoIncrement: true });
          v.createIndex('pointId', 'pointId');
          d.createObjectStore('meta', { keyPath: 'k' });
        }
        if (e.oldVersion < 2) {
          var ph = d.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
          ph.createIndex('pointId', 'pointId');
        }
      };
      rq.onsuccess = function () { db = rq.result; res(); };
      rq.onerror = function () { rej(rq.error); };
    });
  }
  function all(store) { if (S.wiping) return Promise.resolve([]); return new Promise(function (res, rej) { var r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  function put(store, obj) { if (S.wiping) return Promise.resolve(); return new Promise(function (res, rej) { var tx = db.transaction(store, 'readwrite'); var r = tx.objectStore(store).put(obj); tx.oncomplete = function () { res(r.result); }; tx.onerror = function () { rej(tx.error); }; }); }
  function del(store, key) { if (S.wiping) return Promise.resolve(); return new Promise(function (res, rej) { var tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); tx.oncomplete = res; tx.onerror = function () { rej(tx.error); }; }); }
  function bulkReplace(points, visits, meta) {
    return new Promise(function (res, rej) {
      var tx = db.transaction(['points', 'visits', 'meta'], 'readwrite');
      ['points', 'visits', 'meta'].forEach(function (s) { tx.objectStore(s).clear(); });
      points.forEach(function (p) { tx.objectStore('points').put(p); });
      (visits || []).forEach(function (v) { tx.objectStore('visits').put(v); });
      (meta || []).forEach(function (m) { tx.objectStore('meta').put(m); });
      tx.oncomplete = res; tx.onerror = function () { rej(tx.error); };
    });
  }
  function photosOf(pid) {
    return new Promise(function (res) {
      var r = db.transaction('photos').objectStore('photos').index('pointId').getAll(pid);
      r.onsuccess = function () { res(r.result.sort(function (a, b) { return b.ts - a.ts; })); }; r.onerror = function () { res([]); };
    });
  }
  /* стискаємо фото до ~1280 px, JPEG — приблизно 150–250 КБ замість 4–8 МБ */
  /* стиснення фото до 1280 px. Деякі фото з галереї (HDR / «Ultra HDR» на нових Android) браузер малює на canvas
     чорним прямокутником. Тому: малюємо через createImageBitmap, перевіряємо, чи кадр не суцільно чорний,
     і якщо так — пробуємо інший спосіб, а в крайньому разі зберігаємо оригінал без стиснення */
  function isBlack(c) {
    try { var t = document.createElement('canvas'); t.width = t.height = 16; var g = t.getContext('2d'); g.drawImage(c, 0, 0, 16, 16);
      var d = g.getImageData(0, 0, 16, 16).data, mx = 0; for (var i = 0; i < d.length; i += 4) mx = Math.max(mx, d[i], d[i + 1], d[i + 2]); return mx < 8; } catch (x) { return false; }
  }
  function drawTo(src, w, h) {
    var k = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
  }
  function toJpeg(c) { return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/jpeg', 0.72); }); }
  function viaImg(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { (img.decode ? img.decode().catch(function () {}) : Promise.resolve()).then(function () { var c = drawTo(img, img.naturalWidth || img.width, img.naturalHeight || img.height); URL.revokeObjectURL(url); res(c); }); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
      img.src = url;
    });
  }
  function viaBitmap(file) {
    if (typeof createImageBitmap !== 'function') return Promise.reject(new Error('no bitmap'));
    return createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bm) { var c = drawTo(bm, bm.width, bm.height); if (bm.close) bm.close(); return c; });
  }
  function compress(file) {
    var ok = function (c) { if (isBlack(c)) throw new Error('black'); return toJpeg(c); };
    return viaBitmap(file).then(ok)
      .catch(function () { return viaImg(file).then(ok); })
      .catch(function () { if (file && file.size && file.size < 15e6) return file; throw new Error('Не вдалося прочитати фото'); });
  }
  function blobToData(b) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.readAsDataURL(b); }); }
  function dataToBlob(d) { var p = d.split(','), bin = atob(p[1]), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: 'image/jpeg' }); }
  function setMeta(k, v) { S.meta[k] = v; return put('meta', { k: k, v: v }); }

  /* ---------- стан ---------- */
  var S = { points: new Map(), visits: [], meta: {}, pos: null, route: null, sel: null, filter: null, skipped: {}, moved: false };
  /* ALL — уся дільниця: усі села разом (маршрут — лише по селах плану, якщо план задано) */
  var ALL = '*';
  function village() { return S.meta.village || null; }
  function vLabel(v) { v = v === undefined ? village() : v; return v === ALL ? 'Уся дільниця' : v || 'Без села'; }
  function newVillage() { var v = village(); return v === ALL ? null : v; }
  function villagePoints(v) { var t = v || village(), out = []; S.points.forEach(function (p) { if (t === ALL || p.village === t) out.push(p); }); return out; }
  /* єдине сортування сіл і вулиць: за абеткою (українською), «Без села / Без вулиці» в кінці */
  function ukSort(a, b) { var na = /^Без /.test(a), nb = /^Без /.test(b); if (na !== nb) return na ? 1 : -1; return String(a).localeCompare(String(b), 'uk', { sensitivity: 'base', numeric: true }); }
  /* заголовки-літери для довгих списків: А, Б, В… */
  function letterHeads(opts) { var last = ''; return opts.map(function (o) { var L = (o.l || '').charAt(0).toUpperCase(); if (/^Без /.test(o.l)) L = '—'; if (L !== last && !o.head) { last = L; return Object.assign({}, o, { head: L }); } last = L; return o; }); }
  /* село вважається видаленим, лише якщо його видалили ПІСЛЯ останнього додавання: так село, яке колись
     видаляли, можна додати знову, і воно з'явиться в усіх (раніше стара позначка «видалено» ховала його в колег) */
  function villDel(v, dv, ad) { dv = dv || S.meta.deletedVillages || {}; ad = ad || S.meta.villAdded || {}; return !!dv[v] && dv[v] > (ad[v] || 0); }
  function villages() {
    var c = {}; S.points.forEach(function (p) { var k = p.village || 'Без села'; c[k] = (c[k] || 0) + 1; });
    /* села, додані вручну, видно ще до першої точки в них */
    (S.meta.extraVillages || []).forEach(function (v) { if (!c[v] && !villDel(v)) c[v] = 0; });
    return Object.keys(c).sort(ukSort).map(function (k) { return { name: k, n: c[k] }; });
  }
  function visitsOf(pid) { return S.visits.filter(function (v) { return v.pointId === pid; }).sort(function (a, b) { return b.ts - a.ts; }); }
  /* останній візит цього місяця + останнє успішне зчитування кожної точки (кеш, скидається при змінах) */
  var cycleCache = null, okCache = null;
  function cycleMap() {
    if (cycleCache) return cycleCache;
    var mk = monthKey(), m = {};
    S.visits.forEach(function (v) { if (monthKey(new Date(v.ts)) === mk) { if (!m[v.pointId] || m[v.pointId].ts < v.ts) m[v.pointId] = v; } });
    return (cycleCache = m);
  }
  function okMap() {
    if (okCache) return okCache;
    var m = {}; S.visits.forEach(function (v) { if ((v.result === 'ok' || v.result === 'empty') && (!m[v.pointId] || m[v.pointId].ts < v.ts)) m[v.pointId] = v; });
    return (okCache = m);
  }
  function invalidate() { cycleCache = null; okCache = null; }
  function daysSince(ts) { return Math.floor((Date.now() - ts) / 864e5); }
  /* відвідано в цьому місяці (будь-який результат) — з планового обходу виходить */
  /* адреса вже не потребує обходу: зчитана в межах норми (180 днів), навіть якщо минулого разу, або вже відвідана цього місяця.
     Так у село, куди їздять раз на 2–6 міс., ідемо лише туди, де не зчитали */
  function doneThisCycle(p) { return readThisCycle(p) || !!cycleMap()[p.id]; }
  /* стан на карті: 'ok' — зчитано в межах норми; 'v' — цього місяця був, але без показника */
  function vstate(p) { if (p.status !== 'n' && readThisCycle(p)) return 'ok'; var x = cycleMap()[p.id]; return x && x.result !== 'ok' ? 'v' : x ? 'ok' : null; }
  /* зчитано в межах норми (180 днів) */
  function readThisCycle(p) { var v = okMap()[p.id]; return !!(v && daysSince(v.ts) < NORM()); }
  /* «Список 180»: не зчитано понад норму — або старе зчитування, або цього місяця не потрапили, або позначка з маршрутного листа */
  function in180(p) {
    if (p.status === 'n' || readThisCycle(p)) return false;
    var ok = okMap()[p.id], mv = cycleMap()[p.id], f = p.fields || {};
    return !!(ok || (mv && (mv.result === 'none' || mv.result === 'blocked' || mv.result === 'note')) || f.d180);
  }
  function visitedToday(p) { var v = cycleMap()[p.id]; return !!(v && dayKey(v.ts) === today()); }
  function daysLabel(p) { var v = okMap()[p.id]; return v ? daysSince(v.ts) + ' дн. тому' : 'немає зчитувань'; }

  /* ---------- місячний план: села з маршрутних листів на поточний місяць ---------- */
  function plan() { var p = S.meta.plan; return p && p.month === monthKey() && p.villages && p.villages.length ? p : null; }
  function inPlan(v) { var p = plan(); return !p || p.villages.indexOf(v) >= 0; }
  function planStats() {
    var p = plan(); if (!p) return null;
    var act = 0, done = 0, read = 0, byV = {};
    S.points.forEach(function (q) {
      if (p.villages.indexOf(q.village) < 0 || q.status === 'n') return;
      var b = byV[q.village] = byV[q.village] || { act: 0, done: 0 };
      act++; b.act++; if (doneThisCycle(q)) { done++; b.done++; } if (readThisCycle(q)) read++;
    });
    var left = act - done, days = workDaysLeft();
    return { act: act, done: done, read: read, left: left, days: days, pace: days ? Math.ceil(left / days) : left, byV: byV };
  }
  /* наступне село плану з невиконаними адресами — найближче до мене */
  function nextPlanVillage(except) {
    var st = planStats(); if (!st) return null;
    var best = null, bd = Infinity;
    plan().villages.forEach(function (v) {
      var b = st.byV[v]; if (!b || b.done >= b.act || v === except) return;
      var d = S.pos ? dist(S.pos, centroid(villagePoints(v))) : 0;
      if (d < bd) { bd = d; best = v; }
    });
    return best;
  }

  /* ---------- хто я: ідентифікатор пристрою для синхронізації між контролерами ---------- */
  function me() { return S.meta.me || { id: 'local', name: '' }; }
  /* ім'я колеги: зі списку колег, а якщо його звідти прибрали — з довідника імен (не чиститься, спільний для всіх телефонів)
     або з файлів на сервері. Так записи прибраного колеги не показуються як «Контролер t111» */
  /* «це та сама людина»: alias[id] = основний id (спільне для всіх); точки й візити рахуються на основного */
  function canon(id) { var a = S.meta.alias || {}, n = 0; while (id && a[id] && n++ < 5) id = a[id]; return id; }
  function knownName(id) {
    if (id && (S.meta.alias || {})[id]) return knownName(canon(id));
    var p = (S.meta.peers || {})[id]; if (p && p.name) return p.name;
    var n = (S.meta.names || {})[id]; if (n) return n;
    var F = S.meta.ghFiles || {}, best = null; Object.keys(F).forEach(function (k) { if (F[k].id === id && F[k].name && (!best || (F[k].ts || 0) > (best.ts || 0))) best = F[k]; });
    return best ? best.name : '';
  }
  function peerName(id) { if (!id || id === me().id) return 'я'; return knownName(id) || 'колега'; }
  /* кожна зміна точки ставить час і автора — так злиття від кількох контролерів знає, яка версія новіша */
  /* id нової точки містить код пристрою — дві точки з різних телефонів ніколи не отримають однаковий id */
  function dev() { return S.meta.device || me().id; }
  /* код встановлення: живе лише в цьому браузері (не в базі й не в резервній копії) — розрізняє телефони, навіть якщо їх відновили з однієї копії */
  var INST = null;
  function inst() { if (INST) return INST; try { INST = localStorage.getItem('kc-inst'); if (!INST) { INST = Math.random().toString(36).slice(2, 10); localStorage.setItem('kc-inst', INST); } } catch (x) { INST = INST || Math.random().toString(36).slice(2, 10); } return INST; }
  function newPid() { return 'n' + dev() + Date.now().toString(36); }
  function normHouse(h) { return String(h || '').toLowerCase().replace(/[\s\-–]/g, '').replace(/[\\]/g, '/'); }
  function normStreet(st) { return String(st || '').toLowerCase().replace(/^(вул\.?|вулиця|пров\.?|провулок)\s+/, '').replace(/\s+/g, ' ').trim(); }
  /* можливий дубль: та сама адреса в тому ж селі, або точка ближче 10 м з тим самим номером чи без номера */
  function findDup(q) {
    var best = null, bd = Infinity, sh = normHouse(q.house), ss = normStreet(q.street);
    S.points.forEach(function (p) {
      if (p.id === q.id || p.status === 'n' && q.status !== 'n' || (q.notDup || []).indexOf(p.id) >= 0 || (p.notDup || []).indexOf(q.id) >= 0) return;
      var d = dist(p, q), same = sh && ss && p.village === q.village && normHouse(p.house) === sh && normStreet(p.street) === ss;
      var close = d < 10 && (!sh || !p.house || normHouse(p.house) === sh);
      if ((same || close) && d < bd) { bd = d; best = p; }
    });
    return best ? { p: best, d: bd } : null;
  }
  /* перед додаванням нової точки: якщо така вже є — пропонуємо відкрити наявну замість дубля */
  function dupGuard(p) {
    var d = findDup(p); if (!d) return true;
    if (confirm('Схоже, ця точка вже є: ' + addr(d.p) + ' (' + Math.round(d.d) + ' м' + (d.p.createdBy && d.p.createdBy !== me().id ? ', вніс ' + peerName(d.p.createdBy) : '') + ').\n\nВсе одно додати нову?')) return true;
    go('#card/' + d.p.id); return false;
  }
  function whoName(id) { return id === me().id ? (me().name || 'я') + ' (я)' : peerName(id) === 'колега' ? 'Контролер ' + id : peerName(id); }
  function authorOf(p) { return p.createdBy ? peerName(p.createdBy) === 'я' ? 'ви' : peerName(p.createdBy) : p.src === 'MAPS.ME' ? 'імпорт з MAPS.ME' : '—'; }
  /* об'єднати дубль: лишаємо картку keep, з другої переносимо поля, мітки, нотатки, візити, фото; друга видаляється з «надгробком» */
  function mergeDup(keepId, otherId) {
    var k = S.points.get(keepId), o = S.points.get(otherId); if (!k || !o) return;
    var f = Object.assign({}, o.fields || {}, k.fields || {});
    Object.keys(o.fields || {}).forEach(function (x) { if (!f[x]) f[x] = o.fields[x]; });
    k.fields = f; k.tags = (k.tags || []).concat((o.tags || []).filter(function (t) { return (k.tags || []).indexOf(t) < 0; }));
    if (o.note && (k.note || '').indexOf(o.note) < 0) k.note = k.note ? k.note + '; ' + o.note : o.note;
    if (!k.street && o.street) k.street = o.street; if (!k.house && o.house) k.house = o.house;
    if (/GPS|вручну/.test(o.src || '') && !/GPS|вручну/.test(k.src || '')) { k.lat = o.lat; k.lon = o.lon; k.src = o.src; k.acc = o.acc; }
    k.flags = (k.flags || []).filter(function (x) { return x !== 'dup'; }); delete k.dupOf;
    var mg = Object.assign({}, S.meta.merged || {}); mg[otherId] = keepId;
    Object.keys(mg).forEach(function (x) { if (mg[x] === otherId) mg[x] = keepId; });
    var tb = Object.assign({}, S.meta.deleted || {}); tb[otherId] = Date.now();
    S.visits.forEach(function (v) { if (v.pointId === otherId) v.pointId = keepId; });
    photosOf(otherId).then(function (ph) { ph.forEach(function (x) { x.pointId = keepId; put('photos', x); }); });
    S.points.delete(otherId); invalidate(); S.route = null;
    Promise.all([setMeta('merged', mg), setMeta('deleted', tb), del('points', otherId), savePoint(k)]).then(function () { toast('Об\'єднано в одну точку'); R = {}; go('#card/' + keepId); });
  }
  function notDup(id, otherId) {
    [[id, otherId], [otherId, id]].forEach(function (pr) {
      var p = S.points.get(pr[0]); if (!p) return;
      p.flags = (p.flags || []).filter(function (x) { return x !== 'dup'; }); p.notDup = (p.notDup || []).concat([pr[1]]); delete p.dupOf; savePoint(p);
    });
    toast('Позначено як різні точки'); render();
  }
  /* спільні налаштування дільниці (план, номери маршрутів, кількість абонентів, контролерів): синхронізуються між телефонами, перемагає новіша зміна */
  var SHARED = ['plan', 'routeNo', 'vTotals', 'totalSubs', 'crewN', 'satGeo', 'alias'];
  function shareSet(k, v) { var ts = Object.assign({}, S.meta.sharedTs || {}); ts[k] = Date.now(); return Promise.all([setMeta(k, v), setMeta('sharedTs', ts)]).then(function () { scheduleSync(); }); }
  /* аварійний будинок: ніхто не живе, може завалитись і обірвати проводи. Час позначки потрібен бригаді (нова задача),
     статус одразу «Не живуть» */
  function ruinMark(p) {
    var on = (p.tags || []).indexOf('ruin') >= 0;
    if (on && !p.ruinTs) { p.ruinTs = Date.now(); p.status = 'n'; } else if (!on && p.ruinTs) delete p.ruinTs;
    var th = isTheft(p); if (th && !p.theftTs) p.theftTs = Date.now(); else if (!th && p.theftTs) { delete p.theftTs; delete p.theftNote; }
  }
  /* Здолбунів: «Устима Кармелюка» і «Кармелюка» — одна вулиця. Будинки 6 і 8 багатоквартирні, їх писали в назву вулиці,
     а квартиру в номер: «Устима Кармелюка 6», «1» → «Кармелюка», «6/1». Повторно правило нічого не змінює */
  var KARM = /^(?:вул\.?\s*|вулиця\s+)?(устима\s+)?кармелюка(?:\s*,?\s*([68]))?$/i;
  function fixStreet(p) {
    if (String(p.village || '').trim() !== 'Здолбунів') return false;
    var m = KARM.exec(String(p.street || '').replace(/\s+/g, ' ').trim()); if (!m || (!m[1] && !m[2])) return false;
    var h = String(p.house || '').trim().replace(/^кв(артира)?\.?\s*/i, '');
    p.street = 'Кармелюка';
    if (m[2]) p.house = !h ? m[2] : h.replace(/\s/g, '').indexOf(m[2] + '/') === 0 ? h.replace(/\s/g, '') : m[2] + '/' + h;
    return true;
  }
  /* після завантаження й кожного обміну. Час зміни +1 мс: новіша правка колеги завжди переможе */
  function fixStreets() {
    var L = []; S.points.forEach(function (p) { if (fixStreet(p)) { p.updated = (p.updated || 0) + 1; L.push(p); } });
    if (!L.length) return Promise.resolve();
    var cfg = S.meta.routeCfg, st = cfg && cfg.streets && cfg.streets['Здолбунів'], job = null;
    if (st && st.some(function (x) { return x !== 'Кармелюка' && KARM.test(x); })) {
      var nl = []; st.forEach(function (x) { if (KARM.test(x)) x = 'Кармелюка'; if (nl.indexOf(x) < 0) nl.push(x); });
      job = setMeta('routeCfg', Object.assign({}, cfg, { streets: Object.assign({}, cfg.streets, { 'Здолбунів': nl }) }));
    }
    return Promise.all([job, new Promise(function (ok) { var tx = db.transaction('points', 'readwrite'); L.forEach(function (p) { tx.objectStore('points').put(p); }); tx.oncomplete = tx.onerror = ok; })]).then(function () {
      invalidate(); S.route = null; scheduleSync();
      setTimeout(function () { toast('Вулиця Кармелюка: оновлено адрес ' + L.length); }, 1500);
    });
  }
  function savePoint(p) { ruinMark(p); fixStreet(p); p.updated = Date.now(); p.by = me().id; scheduleSync(); return put('points', p); }
  function newVisit(o) { o.ts = o.ts || Date.now(); o.by = me().id; o.uid = dev() + '-' + o.ts.toString(36); scheduleSync(); return o; }

  /* ---------- GPS ---------- */
  var watchId = null, gpsListeners = [], gpsRetry = null;
  /* GPS без інтернету: на телефоні немає допоміжних даних (A-GPS), тому перше визначення займає 1–3 хв.
     1) одразу беремо останню відому телефону позицію (працює офлайн), 2) стежимо без тайм-ауту,
     3) при помилці перезапускаємо стеження, 4) зберігаємо останню позицію, щоб після перезапуску застосунку карта знала, де ви */
  function gpsSet(pos, stale) {
    var c = pos.coords, ts = pos.timestamp || Date.now();
    if (S.pos && !S.pos.stale && stale) return;
    S.pos = { lat: c.latitude, lon: c.longitude, acc: stale ? Math.max(c.accuracy || 0, 100) : c.accuracy, ts: ts, stale: !!stale };
    if (!stale) try { localStorage.setItem('lastPos', JSON.stringify(S.pos)); } catch (e) {}
    gpsListeners.forEach(function (f) { f(S.pos); });
  }
  function startGps() {
    if (!navigator.geolocation) return;
    if (!S.pos) try { var lp = JSON.parse(localStorage.getItem('lastPos') || 'null'); if (lp && Date.now() - lp.ts < 6 * 3600e3) { lp.stale = true; lp.acc = Math.max(lp.acc || 0, 100); S.pos = lp; } } catch (e) {}
    if (watchId !== null) return;
    navigator.geolocation.getCurrentPosition(function (pos) { gpsSet(pos, Date.now() - pos.timestamp > 60000); }, function () {}, { enableHighAccuracy: false, maximumAge: Infinity, timeout: 10000 });
    watchId = navigator.geolocation.watchPosition(function (pos) { gpsSet(pos, false); }, function (err) {
      /* доступ заборонено: знімаємо стеження, щоб наступний екран спробував знову (раптом дозволили в налаштуваннях) */
      if (err.code === 1) { navigator.geolocation.clearWatch(watchId); watchId = null; if (Date.now() - (startGps.warned || 0) > 60000) { startGps.warned = Date.now(); toast('Дозвольте доступ до геолокації'); } return; }
      /* немає сигналу або тайм-аут: перезапускаємо стеження, GPS-модуль продовжує шукати супутники */
      clearTimeout(gpsRetry); gpsRetry = setTimeout(restartGps, 3000);
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
    S.gpsStart = Date.now();
  }
  /* сторож: Chrome на Android іноді «засинає» стеження без жодної помилки — тоді місце не оновлюється ніколи.
     Якщо 40 с немає жодного свіжого визначення — перезапускаємо стеження */
  setInterval(function () {
    if (watchId === null || document.visibilityState !== 'visible') return;
    var fresh = S.pos && !S.pos.stale && Date.now() - S.pos.ts < 40000;
    if (!fresh && Date.now() - (S.gpsStart || 0) > 40000) restartGps();
  }, 10000);
  /* кнопка «Моя позиція» без місця: пояснюємо точну причину і одразу пробуємо знову */
  function gpsWhy() {
    restartGps();
    var say = function (st) {
      if (st === 'denied') toast('Геолокацію заборонено для цього сайту. Chrome → ⋮ → Налаштування → Налаштування сайтів → Місцезнаходження → дозволити');
      else if (!navigator.onLine) toast('Шукаю супутники без інтернету, це до 1–3 хв. Краще на відкритому місці');
      else toast('Шукаю GPS… Якщо довго, перевірте, що на телефоні увімкнено «Місцезнаходження»');
    };
    if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(function (r) { say(r.state); }, function () { say(''); });
    else say('');
  }
  function restartGps() { if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; } startGps(); }
  function onGps(f) { gpsListeners.push(f); }
  function offGps() { gpsListeners = []; }

  /* ---------- маршрут ---------- */
  /* слайдер кількості адрес: 10…150, крайнє праве положення = «Усі» */
  var LIM_MAX = 160;
  function limLabel(n) { return n >= 9999 || n >= LIM_MAX ? 'Усі' : String(n); }
  function sliderHtml(id, n, label) {
    var v = n >= 9999 ? LIM_MAX : Math.min(LIM_MAX, n);
    return '<div class="sld"><div class="between"><span class="small mute">' + (label || 'Скільки адрес') + '</span><b class="sld-val" id="' + id + '-v">' + limLabel(n) + '</b></div>' +
      '<input type="range" class="range" id="' + id + '" min="10" max="' + LIM_MAX + '" step="5" value="' + v + '" style="--p:' + ((v - 10) / (LIM_MAX - 10) * 100) + '%">' +
      '<div class="between small mute"><span>10</span><span>50</span><span>100</span><span>Усі</span></div></div>';
  }
  function bindSlider(id, onSet) {
    var el = $('#' + id) || document.getElementById(id); if (!el) return;
    var upd = function () { var v = +el.value; el.style.setProperty('--p', ((v - 10) / (LIM_MAX - 10) * 100) + '%'); (document.getElementById(id + '-v') || {}).textContent = limLabel(v); return v >= LIM_MAX ? 9999 : v; };
    el.oninput = function () { upd(); };
    el.onchange = function () { onSet(upd()); };
  }
  /* ціль на день = довжина маршруту; прогрес — скільки показників я зняв сьогодні (різні точки) */
  function todayRead() { var me0 = me().id, t = today(), m = {}; S.visits.forEach(function (v) { if (v.result === 'ok' && (v.by || me0) === me0 && dayKey(v.ts) === t) m[v.pointId] = 1; }); return Object.keys(m).length; }
  /* скільки треба кожному на день, щоб закрити місячний план: залишок ÷ робочі дні ÷ контролери, кратне 5 */
  function goalHint() {
    var st = planStats(); if (!st || !st.left) return null;
    var n = Math.ceil(st.left / Math.max(1, st.days) / Math.max(1, crew()));
    return { n: Math.max(10, Math.min(150, Math.ceil(n / 5) * 5)), raw: n, days: st.days, crew: crew() };
  }
  function goalLine() {
    var g = routeCfg().limit, n = todayRead();
    if (g >= 9999) return '<div class="small mute">Сьогодні знято ' + n + '</div>';
    var ok = n >= g;
    return '<div class="progress"' + (ok ? ' style="background:rgba(22,163,74,.25)"' : '') + '><span style="width:' + Math.min(100, pct(n, g)) + '%' + (ok ? ';background:#22C55E' : '') + '"></span></div>' +
      '<div class="small' + (ok ? '' : ' mute') + '"' + (ok ? ' style="color:#4ADE80;font-weight:700"' : '') + '>' + (ok ? 'Ціль виконано · ' + n + ' з ' + g : 'Сьогодні: ' + n + ' з ' + g + ' · ціль на день') + '</div>';
  }
  function setLimit(n) {
    var nc = Object.assign({}, S.meta.routeCfg || {}); nc.limit = n;
    setMeta('dayLimit', n); return setMeta('routeCfg', nc).then(function () { S.route = null; });
  }

  /* ---------- налаштування маршруту ---------- */
  function routeCfg() {
    var c = S.meta.routeCfg || {};
    return { round: c.round === '180' ? '180' : 'plan', auto: c.auto !== false, limit: c.limit || Number(S.meta.dayLimit) || 40, types: c.types && c.types.length ? c.types : ['g', 'y', 'r'], streets: c.streets || {} };
  }
  /* «вартість» переходу: зміна вулиці дорожча — маршрут іде вздовж вулиці, а не зигзагом через квартал */
  function cost(a, b) { var d = dist(a, b); return a.street && b.street && a.street !== b.street ? d * 1.6 + 40 : d; }
  function computeRoute() {
    var v = village(); if (!v) return null;
    var cfg = routeCfg(), st = v === ALL ? [] : cfg.streets[v] || [];
    var r180 = cfg.round === '180';
    /* плановий обхід: ще не відвідані цього місяця; коло 180: не зчитані довше за норму */
    var all = villagePoints(v).filter(function (p) { return p.status !== 'n' && !isBio(p) && (r180 ? in180(p) && !visitedToday(p) : !doneThisCycle(p)) && (v !== ALL || inPlan(p.village)); });
    var cand = all.filter(function (p) { return !S.skipped[p.id] && cfg.types.indexOf(p.status) >= 0 && (!st.length || st.indexOf(p.street) >= 0) && inMySector(p); });
    if (!cfg.auto || (S.meta.simple && !S.simpleRoute)) return { village: v, ids: [], meters: 0, total: cand.length, off: true };
    if (!cand.length) return { village: v, ids: [], meters: 0, total: 0 };
    var start = S.pos && dist(S.pos, cand[0]) < 30000 ? S.pos : centroid(cand);
    var late = cand.filter(function (p) { return (p.tags || []).indexOf('eve') >= 0; });
    var early = cand.filter(function (p) { return (p.tags || []).indexOf('eve') < 0; });
    var limit = cfg.limit >= 9999 ? cand.length : cfg.limit;
    var lateN = Math.min(late.length, Math.round(limit * 0.25));
    var order = nn(start, early, cost, Math.max(1, limit - lateN));
    order = twoOpt(start, order, 300, cost);
    var last = order.length ? order[order.length - 1] : start;
    order = order.concat(nn(last, late, cost, Math.max(0, limit - order.length)));
    var m = 0, prev = start;
    order.forEach(function (p) { m += dist(prev, p); prev = p; });
    var r = { village: v, ids: order.map(function (p) { return p.id; }), meters: m, total: cand.length, fromGps: start === S.pos, start: { lat: start.lat, lon: start.lon } };
    r.key = routeKey(r);
    setTimeout(function () { improveRoute(r); }, 0);
    return r;
  }
  /* якщо в селі є розподіл вулиць і я в ньому — маршрут лише по моїх вулицях */
  function inMySector(p) { var s = splitOf(p.village), m = myIdx(s); if (m == null) return true; var a = s.assign[p.id]; return a == null || a === m; }
  function routeKey(r) { return r.start.lat.toFixed(4) + ',' + r.start.lon.toFixed(4) + ':' + r.ids.join(','); }
  function centroid(ps) { var a = 0, b = 0; ps.forEach(function (p) { a += p.lat; b += p.lon; }); return { lat: a / ps.length, lon: b / ps.length }; }
  function nn(start, pts, cf, max) {
    cf = cf || dist; max = max == null ? pts.length : max;
    var rest = pts.slice(), out = [], cur = start;
    while (rest.length && out.length < max) {
      var bi = 0, bd = Infinity;
      for (var i = 0; i < rest.length; i++) { var d = cf(cur, rest[i]); if (d < bd) { bd = d; bi = i; } }
      cur = rest.splice(bi, 1)[0]; out.push(cur);
    }
    return out;
  }
  function twoOpt(start, r, ms, cf) {
    cf = cf || dist;
    var t0 = Date.now(), n = r.length, improved = true;
    if (n < 4) return r;
    var P = [start].concat(r);
    while (improved && Date.now() - t0 < ms) {
      improved = false;
      for (var i = 1; i < P.length - 2; i++) {
        for (var k = i + 1; k < P.length - 1; k++) {
          var a = P[i - 1], b = P[i], c = P[k], d = P[k + 1];
          if (cf(a, c) + cf(b, d) < cf(a, b) + cf(c, d) - 0.5) {
            P = P.slice(0, i).concat(P.slice(i, k + 1).reverse(), P.slice(k + 1)); improved = true;
          }
        }
        if (Date.now() - t0 > ms) break;
      }
    }
    return P.slice(1);
  }

  /* ---------- пішохідний маршрут по дорогах (Valhalla, OpenStreetMap) — лише з інтернетом ---------- */
  var VALHALLA = 'https://valhalla1.openstreetmap.de';
  function decode6(str) {
    var idx = 0, lat = 0, lng = 0, out = [];
    while (idx < str.length) {
      var b, sh = 0, res = 0;
      do { b = str.charCodeAt(idx++) - 63; res |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20);
      lat += (res & 1) ? ~(res >> 1) : (res >> 1); sh = 0; res = 0;
      do { b = str.charCodeAt(idx++) - 63; res |= (b & 0x1f) << sh; sh += 5; } while (b >= 0x20);
      lng += (res & 1) ? ~(res >> 1) : (res >> 1);
      out.push([lng / 1e6, lat / 1e6]);
    }
    return out;
  }
  function vpost(path, body) {
    var ctl = new AbortController(); setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(VALHALLA + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  }
  function improveRoute(r) {
    if (!navigator.onLine || !r.ids.length || r.walkDone) return;
    var pts = r.ids.map(function (id) { return S.points.get(id); });
    var locs = [r.start].concat(pts).map(function (p) { return { lat: p.lat, lon: p.lon }; });
    var step = locs.length <= 50
      ? vpost('/sources_to_targets', { sources: locs, targets: locs, costing: 'pedestrian' }).then(function (j) {
          var M = j.sources_to_targets;
          var idx = locs.map(function (_, i) { return i; });
          var mc = function (a, b) { var c = M[a][b]; return c && c.distance != null ? c.distance * 1000 : 1e9; };
          var rest = idx.slice(1), order = [], cur = 0;
          while (rest.length) { var bi = 0, bd = Infinity; rest.forEach(function (x, i) { var d = mc(cur, x); if (d < bd) { bd = d; bi = i; } }); cur = rest.splice(bi, 1)[0]; order.push(cur); }
          var P = [0].concat(order), improved = true, t0 = Date.now();
          while (improved && Date.now() - t0 < 400) { improved = false;
            for (var i = 1; i < P.length - 2; i++) for (var k = i + 1; k < P.length - 1; k++) {
              if (mc(P[i - 1], P[k]) + mc(P[i], P[k + 1]) < mc(P[i - 1], P[i]) + mc(P[k], P[k + 1]) - 1) { P = P.slice(0, i).concat(P.slice(i, k + 1).reverse(), P.slice(k + 1)); improved = true; }
            } }
          var late = r.ids.filter(function (id) { return (S.points.get(id).tags || []).indexOf('eve') >= 0; });
          var ids = P.slice(1).map(function (i) { return r.ids[i - 1]; });
          ids = ids.filter(function (id) { return late.indexOf(id) < 0; }).concat(ids.filter(function (id) { return late.indexOf(id) >= 0; }));
          return ids;
        }).catch(function () { return r.ids; })
      : Promise.resolve(r.ids);
    step.then(function (ids) {
      if (S.route !== r) return;
      var seq = [r.start].concat(ids.map(function (id) { return S.points.get(id); }));
      var chunks = [], i = 0;
      while (i < seq.length - 1) { chunks.push(seq.slice(i, Math.min(seq.length, i + 20))); i += 19; }
      var res = [];
      return chunks.reduce(function (pr, c) {
        return pr.then(function () { return new Promise(function (ok) { setTimeout(ok, 1100); }); }).then(function () {
          return vpost('/route', { locations: c.map(function (p) { return { lat: p.lat, lon: p.lon, type: 'break' }; }), costing: 'pedestrian', directions_type: 'none' }).then(function (j) { res.push(j); });
        });
      }, Promise.resolve()).then(function () {
        if (S.route !== r) return;
        var coords = [], meters = 0;
        res.forEach(function (j) { (j.trip.legs || []).forEach(function (l) { coords = coords.concat(decode6(l.shape)); }); meters += (j.trip.summary.length || 0) * 1000; });
        r.ids = ids; r.meters = meters; r.walk = coords; r.walkDone = true; r.key = routeKey(r);
        setMeta('lastWalk', { key: r.key, coords: coords, meters: meters });
        if (location.hash === '#map') { updateMap(); renderSheetSoft(); }
      });
    }).catch(function () { if (!S.walkWarned && location.hash === '#map') { S.walkWarned = 1; toast('Пішохідний маршрут недоступний, показано напряму'); } });
  }
  function routeCfgSheet() {
    var c = routeCfg(), v = village(), T = { auto: c.auto, limit: c.limit, types: c.types.slice(), streets: (c.streets[v] || []).slice() };
    var streets = {}; if (v !== ALL) villagePoints(v).forEach(function (p) { if (p.status !== 'n' && p.street) streets[p.street] = (streets[p.street] || 0) + 1; });
    var names = Object.keys(streets).sort(ukSort);
    closeSheet();
    var ov = document.createElement('div'); ov.id = 'picker'; ov.className = 'pk-ov';
    var draw = function () {
      var same = function (a, b) { return a.slice().sort().join() === b.slice().sort().join(); };
      var chip = function (act, val, label, on) { return '<button class="chip fchip' + (on ? ' on' : '') + '" data-rc="' + act + '" data-v="' + esc(val) + '">' + label + '</button>'; };
      ov.innerHTML = '<div class="pk-sheet"><div class="pk-grip"></div>' +
        '<div class="between" style="padding:0 4px"><div class="h2">Маршрут на сьогодні</div><button class="iconbtn" data-rc="close" aria-label="Закрити" style="box-shadow:none;background:#F1F1F3;width:40px;height:40px">' + icon('close', 18, 2.4) + '</button></div>' +
        '<div class="pk-list" style="gap:14px">' +
        '<button class="pk-row' + (T.auto ? ' on' : '') + '" data-rc="auto"><span>Будувати маршрут автоматично</span><span class="sw' + (T.auto ? ' on' : '') + '"></span></button>' +
        '<div class="col" style="gap:8px"><div class="small mute">Кого обходимо</div><div class="tags">' +
          ['g', 'y', 'r'].map(function (s) { return '<button class="chip fchip' + (T.types.indexOf(s) >= 0 ? ' on' : '') + '" data-rc="type" data-v="' + s + '">' + dotHtml(s) + ST[s].short + '</button>'; }).join('') + '</div></div>' +
        (v === ALL ? '<div class="small mute">Уся дільниця: маршрут іде через усі села' + (plan() ? ' плану' : '') + ', починаючи від вас</div>' : '') +
        (v === ALL ? '' : '<div class="col" style="gap:8px"><div class="small mute">Вулиці (сектор)</div><div class="tags">' + chip('street', '', 'Усі вулиці', !T.streets.length) +
          names.map(function (n) { return chip('street', n, esc(n) + ' <span style="opacity:.6">' + streets[n] + '</span>', T.streets.indexOf(n) >= 0); }).join('') + '</div></div>') +
        '</div><button class="btn" data-rc="apply">Побудувати маршрут</button></div>';
    };
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rc]'); if (e.target === ov) return closeSheet(); if (!b) return;
      var a = b.getAttribute('data-rc'), val = b.getAttribute('data-v');
      if (a === 'close') return closeSheet();
      if (a === 'auto') T.auto = !T.auto;
      if (a === 'preset') T.types = val.split(',');
      if (a === 'type') { var i = T.types.indexOf(val); if (i >= 0) { if (T.types.length > 1) T.types.splice(i, 1); } else T.types.push(val); }
      if (a === 'limit') T.limit = +val;
      if (a === 'street') { if (!val) T.streets = []; else { var j = T.streets.indexOf(val); if (j >= 0) T.streets.splice(j, 1); else T.streets.push(val); } }
      if (a === 'apply') {
        var nc = Object.assign({}, S.meta.routeCfg || {}); nc.auto = T.auto; nc.limit = T.limit; nc.types = T.types;
        nc.streets = Object.assign({}, nc.streets || {}); nc.streets[v] = T.streets;
        setMeta('routeCfg', nc).then(function () { closeSheet(); S.route = computeRoute(); S.sel = S.route.ids[0] || S.sel; renderMap.fitNext = true; render(); });
        return;
      }
      var y = ov.querySelector('.pk-list').scrollTop; draw(); ov.querySelector('.pk-list').scrollTop = y;
    });
    draw(); document.body.appendChild(ov); requestAnimationFrame(function () { ov.classList.add('show'); });
  }
  function ensureRoute(force) {
    if (force || !S.route || S.route.village !== village()) S.route = computeRoute();
    return S.route;
  }
  function routeIndex(pid) { var r = S.route; if (!r) return -1; return r.ids.indexOf(pid); }

  /* ---------- маршрутизація екранів ---------- */
  var app;
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function render() {
    var full = location.hash || '#home', st = S.nav = S.nav || [];
    if (st[st.length - 1] !== full) { if (st[st.length - 2] === full) st.pop(); else { st.push(full); if (st.length > 30) st.shift(); } }
    var h = full.slice(1).split('/');
    document.body.classList.remove('fopen'); document.body.classList.toggle('simple', !!S.meta.simple);
    var name = h[0] || 'home', arg = h[1] ? decodeURIComponent(h[1]) : null;
    if (S.bulk && name !== 'map') { S.bulk = null; bulkDraw(); }
    /* аналітика щоразу відкривається на «Сьогодні»; вибраний період тримається, лише поки ви на цьому екрані */
    if (name === 'report' && S.lastScreen !== 'report') { RP = 'day'; RO = 0; }
    S.lastScreen = name;
    offGps();
    if (name !== 'bind' && S.layerBeforeBind) { var lb = S.layerBeforeBind; S.layerBeforeBind = null; if (map) setLayer(lb); else setMeta('layer', lb); }
    showMap(name === 'map' || name === 'bind' || name === 'all' || name === 'sectors');
    if (name !== 'map' && name !== 'all') cancelAdd(true);
    if (!S.points.size && name !== 'settings') return renderEmpty();
    /* без входу контролера працювати не можна: кожен візит і кожна точка записуються на когось */
    if (!me().login && name !== 'settings') return renderLogin();
    var f = { home: renderHome, map: renderMap, all: renderAll, card: renderRead, visit: function (id) { location.replace('#card/' + id); }, read: renderRead, village: renderVillage, brigade: renderBrigade, theft: renderTheft, bind: renderBind, villages: renderVillages,
      list: function () { S.focusSearch = true; location.replace('#all'); }, profile: renderProfile, queue: renderQueue, settings: renderSettings, me: renderMe, login: renderLogin, plan: renderPlan, sectors: renderSectors, report: renderReport }[name] || renderHome;
    f(arg);
    window.scrollTo(0, 0);
    syncWake();
  }
  /* «Назад» — туди, звідки прийшли в застосунку (власна історія), а не вихід із застосунку */
  function goBack() { var st = S.nav || []; st.pop(); var prev = st[st.length - 1] || '#home'; if (prev === location.hash) prev = '#home'; location.hash = prev; }
  function tabs(active) {
    /* одна вкладка «Карта» замість «Обхід» і «Мітки»: всередині перемикач Маршрут / Усі точки */
    var mt = S.meta.mapTab === 'all' ? 'all' : 'map';
    var t = S.meta.simple ? [['home', 'Головна', 'home'], ['map', 'Карта', 'map'], ['me', 'Я', 'user']] : [['home', 'Головна', 'home'], ['villages', 'Огляд', 'chart'], [mt, 'Карта', 'map'], ['me', 'Я', 'user']];
    if (active === 'all') active = mt;
    return '<nav class="tabs">' + t.map(function (x) {
      var on = x[0] === active;
      return '<a href="#' + x[0] + '" class="' + (on ? 'on' : '') + '">' + icon(x[2], on ? 18 : 20) + x[1] + '</a>';
    }).join('') + '</nav>';
  }

  /* ---------- Вхід контролера ----------
     Умовний логін без пароля: ПІБ + табельний номер. Ідентифікатор контролера будується з табельного номера
     (або з ПІБ, якщо номера немає) — тому та сама людина на іншому телефоні отримує той самий ідентифікатор,
     і всі її візити й точки лишаються за нею. На одному телефоні можна перемикатися між контролерами. */
  function personId(name, tab) {
    var t = String(tab || '').replace(/\D/g, '');
    if (t) return 't' + t;
    var h = 0, n = String(name || '').toLowerCase().replace(/[^a-zа-яіїєґ']/g, '');
    for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
    return 'u' + h.toString(36);
  }
  function renderLogin() {
    var users = (S.meta.users || []).slice(), m0 = S.meta.me;
    if (m0 && m0.id && m0.name && !users.some(function (x) { return x.id === m0.id; })) users.unshift({ id: m0.id, name: m0.name, tab: m0.tab || '' });
    if (m0 && m0.id) users.sort(function (a, b) { return (b.id === m0.id) - (a.id === m0.id); });
    app.innerHTML = '<div class="screen"><div class="empty" style="justify-content:flex-start;padding-top:32px">' +
      '<div class="col" style="gap:6px"><div class="small mute" style="font-size:13px">Карта контролера</div><h1 class="h1">Хто працює?</h1>' +
      '<div class="small mute" style="line-height:1.5">Усі візити, показники й нові точки записуються на контролера, який увійшов. Колеги бачитимуть, хто що вніс.</div></div>' +
      (users.length ? '<div class="col" style="gap:8px"><div class="small mute">Вже входили на цьому телефоні</div>' + users.map(function (u) {
        return '<div class="row" style="gap:8px"><button class="pk-row" style="flex:1;min-width:0" data-act="loginAs" data-v="' + esc(u.id) + '"><span class="col" style="gap:2px"><span>' + esc(u.name) + (m0 && u.id === m0.id ? ' <span class="small" style="opacity:.6">· останній</span>' : '') + '</span><span class="small" style="opacity:.6">' + (u.tab ? 'таб. № ' + esc(u.tab) : 'без табельного') + '</span></span>' + icon('right', 18, 2.4) + '</button>' +
          (m0 && u.id === m0.id ? '' : '<button class="iconbtn" data-act="userForget" data-v="' + esc(u.id) + '" aria-label="Прибрати зі списку" style="box-shadow:none;width:44px;height:44px;flex-shrink:0">' + icon('close', 18) + '</button>') + '</div>';
      }).join('') + '<div class="small mute" style="padding-top:6px">Або новий контролер</div></div>' : '') +
      '<div class="card" style="gap:12px"><div class="field"><label for="lg-n">Прізвище та ім\'я</label><input id="lg-n" class="input" autocomplete="name" placeholder="Прізвище Ім\'я"></div>' +
      '<div class="field"><label for="lg-t">Табельний номер</label><input id="lg-t" class="input" inputmode="numeric" placeholder="Напр. 10452"></div>' +
      '<div class="small mute" style="line-height:1.45">За табельним номером ваші дані впізнаються на будь-якому телефоні. Без нього — за прізвищем та ім\'ям.</div>' +
      '<button class="btn" data-act="login">Увійти</button></div></div></div>';
  }
  function doLogin(u) {
    var old = me(), wasAnon = !old.login && old.id && old.id !== u.id;
    var users = (S.meta.users || []).filter(function (x) { return x.id !== u.id; }); users.unshift({ id: u.id, name: u.name, tab: u.tab || '' });
    var next = { id: u.id, name: u.name, tab: u.tab || '', login: true, since: Date.now() };
    var jobs = [setMeta('me', next), setMeta('users', users.slice(0, 10))];
    /* усе, що було зроблено на телефоні до першого входу, переходить до першого контролера, який увійшов */
    if (wasAnon && !(S.meta.users || []).length) {
      var tx = db.transaction(['points', 'visits'], 'readwrite');
      S.visits.forEach(function (v) { if (!v.by || v.by === old.id) { v.by = u.id; if (v.id != null) tx.objectStore('visits').put(v); } });
      S.points.forEach(function (p) { var ch = false; if (p.by === old.id) { p.by = u.id; ch = true; } if (p.createdBy === old.id) { p.createdBy = u.id; ch = true; } if (ch) tx.objectStore('points').put(p); });
      jobs.push(new Promise(function (ok) { tx.oncomplete = ok; tx.onerror = ok; }));
    }
    /* інші контролери цього телефона стають «колегами» — їхні записи підписані їхніми іменами */
    var peers = Object.assign({}, S.meta.peers || {}); delete peers[u.id];
    (S.meta.users || []).forEach(function (x) { if (x.id !== u.id) peers[x.id] = Object.assign({ last: null, visits: 0 }, peers[x.id] || {}, { name: x.name, local: true }); });
    jobs.push(setMeta('peers', peers));
    Promise.all(jobs).then(function () { invalidate(); S.route = null; toast('Вітаю, ' + u.name.split(' ').slice(-1)[0]); go('#home'); setTimeout(function () { ghSync(false); }, 1500); });
  }
  function loginSubmit() {
    var n = ($('#lg-n').value || '').trim().replace(/\s+/g, ' '), t = ($('#lg-t').value || '').replace(/\D/g, '');
    if (n.split(' ').length < 2) { toast('Впишіть прізвище та ім\'я'); return $('#lg-n').focus(); }
    doLogin({ id: personId(n, t), name: n, tab: t });
  }
  /* редагування даних контролера. Якщо змінився табельний номер (а отже ID) — усі записи переводяться на новий ID,
     а відповідність старий→новий передається колегам під час обміну, щоб і в них записи лишились за тією ж людиною */
  function renderProfile() {
    var u = me();
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><h1 class="h1" style="font-size:24px">Дані контролера</h1></div>' +
      '<div class="card" style="gap:12px"><div class="field"><label for="pf-n">Прізвище та ім\'я</label><input id="pf-n" class="input" value="' + esc(u.name) + '"></div>' +
      '<div class="field"><label for="pf-t">Табельний номер</label><input id="pf-t" class="input" inputmode="numeric" value="' + esc(u.tab || '') + '"></div>' +
      '<div class="field"><label for="pf-d">Дільниця</label><input id="pf-d" class="input" value="' + esc(u.district || 'Здолбунівська') + '"></div>' +
      '<div class="small mute" style="line-height:1.5">Ваш ID: ' + esc(u.id) + '. Якщо змінити табельний номер, ID зміниться, а всі ваші відмітки й точки автоматично перейдуть на новий. Колеги отримають цю зміну під час обміну даними.</div>' +
      '<button class="btn" data-act="profileSave">Зберегти</button></div></div>';
  }
  function profileSave() {
    var u = me(), n = ($('#pf-n').value || '').trim().replace(/\s+/g, ' '), t = ($('#pf-t').value || '').replace(/\D/g, ''), d = ($('#pf-d').value || '').trim();
    if (n.split(' ').length < 2) { toast('Впишіть прізвище та ім\'я'); return $('#pf-n').focus(); }
    var nid = u.tab || t ? (t ? 't' + t : personId(n, '')) : u.id;
    if (!t && !u.tab) nid = u.id; /* без табельного ID лишається тим самим, навіть якщо виправили ім'я */
    var next = Object.assign({}, u, { name: n, tab: t, district: d, id: nid });
    var jobs = [];
    if (nid !== u.id) {
      if (!confirm('Табельний номер змінено. Ваш ID стане ' + nid + ', усі ваші записи перейдуть на нього. Продовжити?')) return;
      var tx = db.transaction(['points', 'visits'], 'readwrite');
      S.visits.forEach(function (v) { if (v.by === u.id) { v.by = nid; if (v.id != null) tx.objectStore('visits').put(v); } });
      S.points.forEach(function (p) { var ch = false; if (p.by === u.id) { p.by = nid; ch = true; } if (p.createdBy === u.id) { p.createdBy = nid; ch = true; } if (ch) tx.objectStore('points').put(p); });
      jobs.push(new Promise(function (ok) { tx.oncomplete = ok; tx.onerror = ok; }));
      var al = Object.assign({}, S.meta.idAlias || {}); al[u.id] = nid; jobs.push(setMeta('idAlias', al));
    }
    var users = (S.meta.users || []).filter(function (x) { return x.id !== u.id && x.id !== nid; }); users.unshift({ id: nid, name: n, tab: t });
    jobs.push(setMeta('me', next), setMeta('users', users));
    Promise.all(jobs).then(function () { invalidate(); toast('Дані збережено'); location.hash = '#me'; });
  }
  document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.getAttribute && d.getAttribute('data-fold')) { S.meFold = S.meFold || {}; S.meFold[d.getAttribute('data-fold')] = d.open; } }, true);
  /* рідкісне винесено на окремий екран; якщо копія застаріла — видно вже тут */
  function settingsLink() {
    var old = !S.meta.lastBackup || Date.now() - S.meta.lastBackup > 3 * 864e5;
    return '<a class="card" href="#settings" style="flex-direction:row;align-items:center;gap:12px">' + icon('gear', 22) + '<span class="col" style="flex:1;min-width:0;gap:2px"><b>Налаштування</b><span class="small mute">колеги, супутник, межі сіл, копія, Excel</span>' +
      (old ? '<span class="small" style="color:#B45309;font-weight:700">' + (S.meta.lastBackup ? 'остання копія ' + dt(S.meta.lastBackup) : 'копії ще немає') + '</span>' : '') + '</span>' + icon('right', 18, 2.4) + '</a>';
  }
  function renderMe() {
    var u = me(), id = u.id, curMk = monthKey(), mk = S.meMon && S.meMon < curMk ? S.meMon : curMk;
    var mkName = MONTHS[+mk.slice(5) - 1].toLowerCase() + (mk.slice(0, 4) !== curMk.slice(0, 4) ? ' ' + mk.slice(0, 4) : '');
    var vis = S.visits.filter(function (v) { return v.by === id; }), visM = vis.filter(function (v) { return monthKey(new Date(v.ts)) === mk; });
    var added = 0, addedM = 0, bound = 0, boundM = 0, first = curMk;
    vis.forEach(function (v) { var k = monthKey(new Date(v.ts)); if (k < first) first = k; });
    S.points.forEach(function (p) { if (p.createdBy === id) { added++; if ((p.created || '').slice(0, 7) === mk) addedM++; if (p.created && p.created.slice(0, 7) < first) first = p.created.slice(0, 7); } if (p.by === id && p.bound && /GPS|вручну/.test(p.src || '')) { bound++; if (monthKey(new Date(p.bound)) === mk) boundM++; } });
    var mArrow = function (dir, on) { return '<button class="iconbtn" data-act="meMon" data-v="' + dir + '" aria-label="' + (dir < 0 ? 'Попередній місяць' : 'Наступний місяць') + '"' + (on ? '' : ' disabled') + ' style="width:36px;height:36px;box-shadow:none;background:var(--bg);' + (on ? '' : 'opacity:.3') + '">' + icon(dir < 0 ? 'back' : 'right', 16, 2.4) + '</button>'; };
    /* одне головне число, стовпчики по днях і коротка таблиця «за місяць / усього» */
    var myData = function () {
      var y = +mk.slice(0, 4), mo = +mk.slice(5), nD = new Date(y, mo, 0).getDate(), tdN = mk === curMk ? new Date().getDate() : 0, D = [], mx = 0, best = 0, bars = '';
      S.points.forEach(function (p) { if (p.createdBy !== id || (p.created || '').slice(0, 7) !== mk) return; var n = +String(p.created).slice(8, 10); D[n] = (D[n] || 0) + 1; });
      for (var i = 1; i <= nD; i++) if ((D[i] || 0) > mx) { mx = D[i]; best = i; }
      for (i = 1; i <= nD; i++) bars += '<i class="' + (D[i] ? 'v' : '') + (i === tdN ? ' t' : '') + '" style="height:' + (D[i] ? Math.max(6, Math.round(D[i] / mx * 72)) : 3) + 'px"></i>';
      var cnt = function (r) { return [visM, vis].map(function (L) { return L.filter(function (v) { return v.result === r; }).length; }); }, okN = cnt('ok'), noteN = cnt('note');
      var rows = [['Пройдено адрес', visM.length, vis.length], ['Зчитано', okN[0], okN[1]], ['Записки', noteN[0], noteN[1]], ['Прив\'язано до місця', boundM, bound]].filter(function (x) { return x[2]; });
      return '<div class="between">' + mArrow(-1, mk > first) + '<b style="font-size:16px">' + mkName.charAt(0).toUpperCase() + mkName.slice(1) + '</b>' + mArrow(1, mk < curMk) + '</div>' +
        '<div class="between" style="align-items:flex-end"><div class="col" style="gap:0"><b class="my-n">' + fmt(addedM) + '</b><span class="small mute">' + plural(addedM, 'нова точка', 'нові точки', 'нових точок') + '</span></div>' +
          (tdN ? '<div class="col" style="gap:0;text-align:right"><b style="font-size:20px">' + fmt(D[tdN] || 0) + '</b><span class="small mute">сьогодні</span></div>' : '') + '</div>' +
        (mx ? '<div class="col" style="gap:6px"><div class="my-bars" role="img" aria-label="Нові точки по днях. Найбільше ' + mx + ', ' + best + ' числа">' + bars + '</div><div class="between small mute"><span>1</span><span>найбільше: ' + mx + ' за ' + best + ' число</span><span>' + nD + '</span></div></div>' : '') +
        '<div class="my-tb"><span></span><span class="small mute">місяць</span><span class="small mute">усього</span><span>Нові точки</span><b>' + fmt(addedM) + '</b><b>' + fmt(added) + '</b>' +
          rows.map(function (x) { return '<span>' + x[0] + '</span><b>' + fmt(x[1]) + '</b><b>' + fmt(x[2]) + '</b>'; }).join('') + '</div>' +
        '<button class="btn sec" data-act="myPoints" style="height:46px">' + icon('pin', 18) + 'Мої точки на карті</button>';
    };
    var ini = u.name.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join('').toUpperCase();
    app.innerHTML = '<div class="screen">' +
      '<div class="card big dark" style="gap:14px"><div class="row" style="gap:14px"><span style="width:56px;height:56px;border-radius:28px;background:#fff;color:#111;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;flex-shrink:0">' + esc(ini) + '</span>' +
        '<div class="col" style="gap:2px;min-width:0;flex-grow:1"><b style="font-size:20px">' + esc(u.name) + '</b><span class="small mute">' + (u.tab ? 'Табельний № ' + esc(u.tab) : 'Без табельного номера') + ' · ID ' + esc(id) + '</span></div>' +
        '<a class="iconbtn" href="#profile" aria-label="Редагувати дані контролера" style="background:#2A2A2E;color:#fff;box-shadow:none;flex-shrink:0;width:48px;height:48px">' + icon('edit', 18) + '</a>' +
        '</div>' +
        '<div class="small mute">' + esc((u.district || 'Здолбунівська') + ' дільниця') + ' · на цьому телефоні з ' + (u.since ? dt(u.since) : '—') + '</div>' +
        '<button class="btn" data-act="logout" style="height:44px;background:#2A2A2E;color:#fff">' + icon('user', 18) + 'Вийти / змінити контролера</button></div>' +
      (S.meta.simple ? (function () { var today = dayKey(), td = 0; S.points.forEach(function (p) { if (p.createdBy === id && String(p.created || '').slice(0, 10) === today) td++; }); var last = S.meta.ghLast;
        return '<div class="card" style="gap:12px"><div class="grid2"><div class="col"><b style="font-size:34px;line-height:1.1">' + fmt(td) + '</b><span class="sh-mute">сьогодні нанесено</span></div><div class="col"><b style="font-size:34px;line-height:1.1">' + fmt(addedM) + '</b><span class="sh-mute">за ' + mkName + '</span></div></div>' +
          '<button class="sh-big" data-act="ghSync" style="min-height:76px">' + icon('sync', 26, 2.4) + '<span><b>Надіслати дані</b><small' + (last && Date.now() - last < 864e5 ? ' class="okc">✓ надіслано о ' + new Date(last).toTimeString().slice(0, 5) : '>ще не надсилали сьогодні') + '</small></span></button></div>'; })() : '') +
      '<button class="card simple-sw" data-act="simpleMode" role="switch" aria-checked="' + (S.meta.simple ? 'true' : 'false') + '"><div class="col" style="gap:4px;flex-grow:1;min-width:0;text-align:left"><b style="font-size:17px">Простий режим</b><span class="small mute">Великі кнопки, точка ставиться лише там, де ви стоїте. Вимкнути можна тут же.</span></div><span class="sw' + (S.meta.simple ? ' on' : '') + '"></span></button>' +
      (S.meta.simple ? '<details class="sm-adv"><summary>' + icon('gear', 18) + 'Для старшого: статистика, синхронізація, налаштування</summary><div class="col" style="gap:12px;padding-top:12px">' : '') +
      foldBlock('my', '<span class="row" style="gap:10px">' + icon('chart', 20) + 'Мої дані</span>', '<span class="small mute" style="flex-shrink:0">+' + fmt(addedM) + ' за ' + mkName + '</span>', myData()) +
      (S.meta.simple ? settingsBody(true) + '</div></details>' : '<div class="card" style="gap:12px">' + ghCard() + straysBlock() + '</div>' + settingsLink()) +

      '</div>' + tabs('me');
    bindSettings();
  }

  /* ---------- порожній стан / імпорт ---------- */
  function renderEmpty() {
    app.innerHTML = '<div class="screen"><div class="empty">' +
      '<h1 class="h1">Карта контролера</h1>' +
      '<p class="mute" style="margin:0;font-weight:600;line-height:1.5">Даних на цьому телефоні ще немає. Завантажте файл з точками (points.json) або резервну копію.</p>' +
      '<label class="btn sec" for="imp">Завантажити файл</label><input id="imp" type="file" accept="application/json,application/octet-stream,text/plain,.json" hidden>' +
      '<div class="card" style="gap:10px;text-align:left;width:100%"><div class="h2" style="font-size:16px">Новий контролер? Підключіться до спільної бази</div>' +
        '<div class="small mute" style="line-height:1.45">Токен дає старший контролер. Карта дільниці і відмітки колег завантажаться самі.</div>' +
        '<input id="gh-repo" class="input" value="mrm-boop547/kontroler-data" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Репозиторій">' +
        '<input id="gh-tok" class="input" type="password" placeholder="Токен github_pat_…" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Токен">' +
        '<button class="btn" data-act="ghJoin">Підключитися</button></div>' +
      '<div class="small mute">Версія ' + VERSION + '</div>' +
      '</div></div>';
    $('#imp').onchange = importFile;
  }
  function importFile(e) {
    var f = e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      var data; try { data = JSON.parse(rd.result); } catch (x) { return toast('Файл пошкоджений'); }
      var pts = data.points || [], vis = data.visits || [], meta = data.meta || [];
      if (data.type === 'kontroler-sync') return mergeSync(data);
      if (data.merge) {
        var tx2 = db.transaction(['points', 'visits'], 'readwrite');
        pts.forEach(function (p) { tx2.objectStore('points').put(p); });
        vis.forEach(function (v) { delete v.id; tx2.objectStore('visits').put(v); });
        tx2.oncomplete = function () { load().then(function () { toast('Додано точок: ' + pts.length); if (pts[0]) go('#card/' + pts[0].id); }); };
        return;
      }
      if (!pts.length) return toast('У файлі немає точок');
      if (S.points.size && !confirm('Замінити всі дані на телефоні даними з файлу? (' + pts.length + ' точок)')) {
        if (!confirm('Тоді лише оновити назви з MAPS.ME, не чіпаючи ваших змін і візитів?')) return;
        var n = 0, tx = db.transaction('points', 'readwrite');
        pts.forEach(function (q) { var p = S.points.get(q.id); if (p && q.orig && p.orig !== q.orig) { p.orig = q.orig; tx.objectStore('points').put(p); n++; } });
        tx.oncomplete = function () { toast('Оновлено назв: ' + n); render(); };
        return;
      }
      /* копія з іншого телефона не повинна переносити його код пристрою і доступ до сервера */
      meta = meta.filter(function (m) { return ['gh', 'ghSeen', 'ghFiles', 'ghLast', 'ghErr', 'device'].indexOf(m.k) < 0; });
      bulkReplace(pts, vis, meta).then(function () {
        var ph = data.photos || []; if (!ph.length) return;
        return new Promise(function (res) {
          var tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').clear();
          ph.forEach(function (x) { tx.objectStore('photos').put({ pointId: x.pointId, ts: x.ts, kind: x.kind, blob: dataToBlob(x.data) }); });
          tx.oncomplete = res; tx.onerror = res;
        });
      }).then(load).then(function () {
        if (!S.meta.village) { var v = villages()[0]; setMeta('village', v && v.name !== 'Без села' ? v.name : null); }
        toast('Завантажено ' + fmt(pts.length) + ' точок'); go('#home');
      });
    };
    rd.readAsText(f);
  }
  function exportBackup() {
    toast('Готую копію…');
    all('photos').then(function (ph) {
      return Promise.all(ph.map(function (x) { return blobToData(x.blob).then(function (d) { return { pointId: x.pointId, ts: x.ts, kind: x.kind, data: d }; }); }));
    }).then(function (photos) {
    var meta = Object.keys(S.meta).filter(function (k) { return ['gh', 'ghSeen', 'ghFiles', 'ghLast', 'ghErr', 'device'].indexOf(k) < 0; }).map(function (k) { return { k: k, v: S.meta[k] }; });
    var data = { version: 2, app: VERSION, exported: new Date().toISOString(), points: Array.from(S.points.values()), visits: S.visits, meta: meta, photos: photos };
    var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'kontroler-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove();
    setMeta('lastBackup', Date.now()); toast('Резервну копію збережено' + (photos.length ? ' (фото: ' + photos.length + ')' : ''));
    });
  }
  function exportKml() {
    var col = { g: 'ff4aa316', y: 'ff0b9ef5', r: 'ff2626dc', n: 'ffaaa1a1' };
    var out = ['<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Карта контролера</name>'];
    ST_ORDER.forEach(function (s) { out.push('<Style id="' + s + '"><IconStyle><color>' + col[s] + '</color></IconStyle></Style>'); });
    var by = {}; S.points.forEach(function (p) { var k = p.village || 'Без села'; (by[k] = by[k] || []).push(p); });
    Object.keys(by).forEach(function (v) {
      out.push('<Folder><name>' + esc(v) + '</name>');
      by[v].forEach(function (p) {
        out.push('<Placemark><name>' + esc(addr(p)) + '</name><description>' + esc([ST[p.status].label].concat((p.tags || []).map(function (t) { return TAGNAME[t]; }), p.note ? [p.note] : []).join('; ')) +
          '</description><styleUrl>#' + p.status + '</styleUrl><Point><coordinates>' + p.lon + ',' + p.lat + '</coordinates></Point></Placemark>');
      });
      out.push('</Folder>');
    });
    out.push('</Document></kml>');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out.join('')], { type: 'application/vnd.google-earth.kml+xml' }));
    a.download = 'kontroler-' + new Date().toISOString().slice(0, 10) + '.kml'; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- експорт у таблицю (Excel відкриває CSV з «;» і BOM) ---------- */
  var CY_NAME = { ok: 'Зчитано вчасно', miss: 'Список 180', todo: 'Немає даних' };
  function exportCsv(kind, filter) {
    var rows = [], sep = ';';
    if (kind === 'points') {
      var off = OFFICIAL.filter(function (o) { return o[2] !== 'info' && o[0] !== 'address'; });
      rows.push(['ID', 'Село', 'Вулиця', 'Будинок', 'Доступ', 'Стан (норма ' + NORM() + ' дн.)', 'Днів від зчитування', 'Останній візит', 'Результат', 'Хто', 'Показник', 'Мітки', 'Нотатка',
        'Широта', 'Довгота', 'Прив\'язка', 'Маршрут №', 'Хто ходить'].concat(off.map(function (o) { return o[1]; })));
      S.points.forEach(function (p) {
        if (filter && !filter(p)) return;
        var vs = visitsOf(p.id), lv = vs[0], rd = lastReading(p.id)[0], f = p.fields || {};
        rows.push([p.id, p.village || '', p.street || '', p.house || '', ST[p.status].label, CY_NAME[cycleState(p)], okMap()[p.id] ? daysSince(okMap()[p.id].ts) : '', lv ? dt(lv.ts) + ' ' + tm(lv.ts) : '', lv ? RESNAME[lv.result] : '',
          lv ? peerName(lv.by) : '', rd ? rd.reading : (f.prevIndex || ''), (p.tags || []).map(function (t) { return TAGNAME[t] || t; }).join(', '), p.note || '',
          p.lat, p.lon, p.src || '', (S.meta.routeNo || {})[p.village] || '', splitIdx(p) != null ? sectorName(splitIdx(p), splitOf(p.village)) : '']
          .concat(off.map(function (o) {
            if (o[0] === 'sealStatuses') return sealList(p).map(function (x) { return x.n + ' ' + x.place + (x.st ? ' — ' + x.st : ''); }).join(' | ');
            return f[o[0]] || '';
          })));
      });
    } else {
      rows.push(['Дата', 'Час', 'Село', 'Вулиця', 'Будинок', 'Серійний (з даних)', 'Результат', 'Показник', 'У системі', 'Як отримано', 'Фото', 'Серійний звірено', 'Пломби', 'Пломби: статуси', 'ЗКО', 'Розміщення', 'Номінал автомата', 'Пофідерна прив\'язка', 'Сигнал тривоги', 'Доступ після візиту', 'Примітка', 'Хто', 'GPS точність, м']);
      S.visits.slice().sort(function (a, b) { return a.ts - b.ts; }).forEach(function (v) {
        if (filter && !filter(v)) return;
        var p = S.points.get(v.pointId) || {};
        rows.push([dt(v.ts), tm(v.ts), p.village || '', p.street || '', p.house || '', (p.fields || {}).serial || '', RESNAME[v.result] || v.result, v.reading || '', v.sysReading != null ? v.sysReading : '', v.method || '', v.photo ? 'так' : '',
          v.serial || '', v.seals || '', (v.sealList || []).map(function (x) { return (x.n || 'без номера') + ' ' + x.place + ' — ' + x.st; }).join(' | '), (v.form || {}).zko || '', (v.form || {}).placement || '', (v.form || {}).av || '', (v.form || {}).feeder || '', (v.form || {}).alarm || '', ST[v.prof] ? ST[v.prof].label : '',
          v.note || '', peerName(v.by), v.pos ? v.pos.acc : '']);
      });
    }
    var txt = '﻿' + rows.map(function (r) { return r.map(csvCell).join(sep); }).join('\r\n');
    download('kontroler-' + (kind === 'points' ? 'abonenty' : 'vizyty') + '-' + today() + '.csv', txt, 'text/csv;charset=utf-8');
    toast('Таблицю збережено: ' + fmt(rows.length - 1) + ' рядків');
  }

  /* ---------- синхронізація між контролерами ----------
     Без сервера: кожен телефон віддає «пакет змін» (файл), інші його приймають.
     Правила злиття (ті самі будуть на сервері):
       • візити — журнал лише на додавання, кожен має унікальний uid → просто об'єднуємо, конфліктів немає;
       • точки — перемагає новіша версія (поле updated), автор у полі by;
       • видалення — «надгробки» з часом, щоб видалена точка не повернулась від колеги. */
  function namesBook() {
    var o = Object.assign({}, S.meta.names || {}), pe = S.meta.peers || {}; Object.keys(pe).forEach(function (k) { if (pe[k] && pe[k].name) o[k] = pe[k].name; });
    if (me().id && me().name) o[me().id] = me().name; return o;
  }
  function syncPackage() {
    var pts = []; S.points.forEach(function (p) { if (p.updated || (p.src && p.src !== 'MAPS.ME')) pts.push(p); });
    return { type: 'kontroler-sync', v: 1, app: VERSION, from: Object.assign({}, me(), { device: dev(), inst: inst() }), exported: Date.now(), month: monthKey(),
      points: pts, visits: S.visits.map(function (v) { var c = Object.assign({}, v); delete c.id; return c; }), deleted: S.meta.deleted || {},
      idAlias: S.meta.idAlias || {}, peersHidden: S.meta.peersHidden || {}, peersShown: S.meta.peersShown || {}, extraVillages: S.meta.extraVillages || [], deletedVillages: S.meta.deletedVillages || {}, villAdded: S.meta.villAdded || {}, names: namesBook(), brigade: S.meta.brigade || {}, theft: S.meta.theft || {}, merged: S.meta.merged || {}, peers: S.meta.peers || {}, plan: S.meta.plan || null, splits: S.meta.splits || {}, shared: (function () { var o = {}; SHARED.forEach(function (k) { if (S.meta[k] != null) o[k] = S.meta[k]; }); return o; })(), sharedTs: S.meta.sharedTs || {} };
  }
  function exportSync() {
    if (!me().login) return go('#login');
    var d = syncPackage(), txt = JSON.stringify(d);
    var name = 'kontroler-sync-' + me().name.replace(/[^\wА-Яа-яІіЇїЄєҐґ]+/g, '_') + '-' + today() + '.json';
    var file = typeof File === 'function' ? new File([txt], name, { type: 'application/json' }) : null;
    var done = function () { setMeta('lastSyncOut', Date.now()); toast('Пакет змін: ' + fmt(d.visits.length) + ' візитів, ' + fmt(d.points.length) + ' точок'); if (location.hash === '#me' || location.hash === '#settings') bgRender(); };
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Карта контролера — дані ' + me().name }).then(done).catch(function () { download(name, txt, 'application/json'); done(); });
    } else { download(name, txt, 'application/json'); done(); }
  }
  function mergeSync(d) {
    if (d.from && (d.from.device ? d.from.device === dev() : d.from.id === me().id)) return toast('Це пакет з цього ж телефона');
    mergeData(d).then(function (R) {
      toast((d.from ? d.from.name + ': ' : '') + R.vis + ' візитів, ' + (R.newPts + R.updPts) + ' точок' + (R.del ? ', видалено ' + R.del : '') + (R.newPts ? ', нових на карті ' + R.newPts : '') + (R.dups ? ', можливих дублів ' + R.dups + ' — у «Уточнити в полі»' : ''));
      go('#me');
    }, function () { toast('Не вдалося об\'єднати дані'); });
  }
  function mergeData(d) { return new Promise(function (resolve, reject) {
    var R = { newPts: 0, updPts: 0, vis: 0, del: 0 }, tomb = Object.assign({}, S.meta.deleted || {});
    var have = {}; S.visits.forEach(function (v) { have[v.uid] = 1; });
    var tx = db.transaction(['points', 'visits'], 'readwrite'), P = tx.objectStore('points'), Vs = tx.objectStore('visits');
    Object.keys(d.deleted || {}).forEach(function (id) {
      var ts = d.deleted[id], p = S.points.get(id);
      if (!tomb[id] || tomb[id] < ts) tomb[id] = ts;
      if (p && (p.updated || 0) <= ts) { P.delete(id); S.points.delete(id); R.del++; }
    });
    (d.points || []).forEach(function (q) {
      if (tomb[q.id] && tomb[q.id] >= (q.updated || 0)) return;
      var p = S.points.get(q.id);
      if (!p) { var dup = findDup(q); if (dup) { q.flags = (q.flags || []).filter(function (f) { return f !== 'dup'; }).concat(['dup']); q.dupOf = dup.p.id; R.dups = (R.dups || 0) + 1; }
        P.put(q); S.points.set(q.id, q); R.newPts++; }
      else if ((q.updated || 0) > (p.updated || 0)) {
        /* з сервера точки приходять без даних абонента — свої поля (ПІБ, серійний…) не затираємо */
        if (q.lite && p.fields) q = Object.assign({}, q, { fields: p.fields });
        P.put(q); S.points.set(q.id, q); R.updPts++; }
    });
    /* перейменування ID колег (змінили табельний): старі записи переводимо на новий ID */
    var al = Object.assign({}, S.meta.idAlias || {}, d.idAlias || {}), fix = function (id) { var g = 0; while (id && al[id] && g++ < 5) id = al[id]; return id; };
    (d.visits || []).forEach(function (v) { v.by = fix(v.by); });
    (d.visits || []).forEach(function (v) {
      if (!v.uid || have[v.uid]) return; have[v.uid] = 1;
      var c = Object.assign({}, v); delete c.id; Vs.put(c); R.vis++;
    });
    if (d.idAlias) S.visits.forEach(function (v) { var nb = fix(v.by); if (nb !== v.by) { v.by = nb; if (v.id != null) Vs.put(v); } });
    if (d.idAlias) S.points.forEach(function (p) { var a1 = fix(p.by), a2 = fix(p.createdBy); if (a1 !== p.by || a2 !== p.createdBy) { p.by = a1; p.createdBy = a2; P.put(p); } });
    tx.oncomplete = function () {
      var peers = Object.assign({}, S.meta.peers || {}), jobs0 = [];
      /* довідник імен: доповнюємо з файлу колеги (його власне ім'я — найсвіжіше) */
      var nb0 = Object.assign({}, S.meta.names || {}, d.names || {}); Object.keys(d.peers || {}).forEach(function (k) { if (d.peers[k] && d.peers[k].name && !nb0[k]) nb0[k] = d.peers[k].name; });
      if (d.from && d.from.id && d.from.name) nb0[d.from.id] = d.from.name; delete nb0[me().id]; jobs0.push(setMeta('names', nb0));
      Object.keys(al).forEach(function (o) { if (peers[o] && !peers[al[o]]) peers[al[o]] = peers[o]; delete peers[o]; });
      /* прибрані колеги — спільний список: прибрали на одному телефоні, зникає на всіх. Повертається лише той,
         хто надіслав свій файл ПІСЛЯ прибирання (тобто й далі працює) */
      var hid = Object.assign({}, S.meta.peersHidden || {}); Object.keys(d.peersHidden || {}).forEach(function (k) { if (!hid[k] || d.peersHidden[k] > hid[k]) hid[k] = d.peersHidden[k]; }); jobs0.push(setMeta('peersHidden', hid));
      /* «Повернути» — теж спільне: новіша мітка повернення скасовує прибирання */
      var shw = Object.assign({}, S.meta.peersShown || {}); Object.keys(d.peersShown || {}).forEach(function (k) { if (!shw[k] || d.peersShown[k] > shw[k]) shw[k] = d.peersShown[k]; }); jobs0.push(setMeta('peersShown', shw));
      Object.keys(hid).forEach(function (k) { if (hid[k] <= (shw[k] || 0)) delete hid[k]; });
      Object.keys(hid).forEach(function (k) { if (peers[k] && !peers[k].local && (peers[k].sent || 0) < hid[k]) delete peers[k]; });
      Object.keys(d.peers || {}).forEach(function (k) { if (k !== me().id && !peers[k] && !hid[k]) peers[k] = { name: d.peers[k].name, last: null, visits: 0, via: d.from && d.from.name }; });
      if (d.from && d.from.id !== me().id && (!hid[d.from.id] || (d.exported || 0) > hid[d.from.id])) peers[d.from.id] = { name: d.from.name || 'колега', last: Date.now(), sent: d.exported, visits: (d.visits || []).filter(function (v) { return v.by === d.from.id; }).length };
      var dvs = Object.assign({}, S.meta.deletedVillages || {}); Object.keys(d.deletedVillages || {}).forEach(function (v) { if (!dvs[v] || dvs[v] < d.deletedVillages[v]) dvs[v] = d.deletedVillages[v]; }); jobs0.push(setMeta('deletedVillages', dvs));
      var vad = Object.assign({}, S.meta.villAdded || {}); Object.keys(d.villAdded || {}).forEach(function (v) { if (!vad[v] || vad[v] < d.villAdded[v]) vad[v] = d.villAdded[v]; }); jobs0.push(setMeta('villAdded', vad));
      var exv = (S.meta.extraVillages || []).filter(function (v) { return !villDel(v, dvs, vad); }); (d.extraVillages || []).forEach(function (v) { if (exv.indexOf(v) < 0 && !villDel(v, dvs, vad)) exv.push(v); });
      var brg = Object.assign({}, S.meta.brigade || {}); Object.keys(d.brigade || {}).forEach(function (k) { if (!brg[k] || (d.brigade[k].ts || 0) > (brg[k].ts || 0)) brg[k] = d.brigade[k]; }); jobs0.push(setMeta('brigade', brg));
      var thm = Object.assign({}, S.meta.theft || {}); Object.keys(d.theft || {}).forEach(function (k) { if (!thm[k] || (d.theft[k].ts || 0) > (thm[k].ts || 0)) thm[k] = d.theft[k]; }); jobs0.push(setMeta('theft', thm));
      /* спільні налаштування: беремо новіші; план ще й за полем updated (для старих версій) */
      var sts = Object.assign({}, S.meta.sharedTs || {}), dts = d.sharedTs || {}, sh = d.shared || {}, shCh = false;
      if (d.plan && !sh.plan) { sh = Object.assign({}, sh, { plan: d.plan }); dts = Object.assign({}, dts, { plan: d.plan.updated || 0 }); }
      SHARED.forEach(function (k) { if (sh[k] == null) return; var their = dts[k] || 0, mine = sts[k] || (k === 'plan' && S.meta.plan ? S.meta.plan.updated || 0 : 0); if (their > mine) { jobs0.push(setMeta(k, sh[k])); sts[k] = their; shCh = true; } });
      if (shCh) { jobs0.push(setMeta('sharedTs', sts)); S.route = null; R.shared = true; }
      var jobs = jobs0.concat([setMeta('idAlias', al), setMeta('extraVillages', exv), setMeta('peers', peers), setMeta('deleted', tomb), setMeta('merged', Object.assign({}, S.meta.merged || {}, d.merged || {}))]);
      var sp = Object.assign({}, S.meta.splits || {}); Object.keys(d.splits || {}).forEach(function (v) { var x = d.splits[v]; if (!sp[v] || (x.made || 0) > (sp[v].made || 0)) sp[v] = x; }); jobs.push(setMeta('splits', sp));
      Promise.all(jobs).then(load).then(function () { resolve(R); }, reject);
    };
    tx.onerror = function () { reject(new Error('tx')); };
  }); }

  /* ---------- синхронізація через інтернет: приватний репозиторій GitHub ----------
     Кожен телефон пише лише свій файл sync/<контролер>-<пристрій>.json і читає файли колег — конфліктів запису немає.
     Злиття — ті самі правила, що й при обміні файлами. На сервер ідуть лише адреси, координати, доступ, орієнтир
     і факт візиту: без ПІБ, телефонів, серійних номерів, показників і фото. */
  function gh() { var g = S.meta.gh; return g && g.token && g.repo ? g : null; }
  function ghReq(path, opt) {
    var g = gh(); opt = opt || {};
    return fetch('https://api.github.com/repos/' + g.repo + path, { method: opt.method || 'GET', cache: 'no-store',
      headers: Object.assign({ Authorization: 'Bearer ' + g.token, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opt.body ? { 'Content-Type': 'application/json' } : {}),
      body: opt.body ? JSON.stringify(opt.body) : undefined });
  }
  function b64(txt) { var b = new TextEncoder().encode(txt), s = ''; for (var i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
  function litePackage() {
    var d = syncPackage();
    d.lite = true;
    /* на сервер — лише власні зміни: точки, які востаннє змінив я, і мої відмітки. Зміни колег лежать у їхніх файлах,
       тож пересилати їх ще раз не треба. Раніше кожен телефон вивантажував дані всієї команди, файл ріс до мегабайтів,
       і GitHub міг відповідати помилкою 500 */
    var me0 = me().id;
    /* плюс будь-яка точка, якої немає у файлах інших телефонів (ghRx), хоч би ким підписана: інакше точки, внесені
       під іншим входом, з копії чи до зміни табельного, ніколи не потрапляють на сервер */
    var rx = S.meta.ghRx || null;
    d.points = d.points.filter(function (p) { return !p.by || p.by === me0 || (rx && !rx[p.id]); });
    var rxv = S.meta.ghRxV || null;
    d.visits = d.visits.filter(function (v) { return !v.by || v.by === me0 || (rxv && !rxv[v.uid]); });
    d.points = d.points.map(function (p) { var c = Object.assign({}, p); delete c.fields; c.lite = true; return c; });
    d.visits = d.visits.map(function (v) { var c = { uid: v.uid, pointId: v.pointId, result: v.result, ts: v.ts, by: v.by, prof: v.prof }; if (v.form || v.sealList || v.br) c.br = visitWhy(v); return c; });
    return d;
  }
  function ghFile() { return 'sync/' + (me().id || 'x') + '-' + dev() + '.json'; }
  var syncBusy = false, syncTimer = null;
  function scheduleSync() { if (!gh()) return; setTimeout(refreshSyncBadge, 300); clearTimeout(syncTimer); syncTimer = setTimeout(function () { ghSync(false); }, 15000); }
  /* фонове оновлення екрана (після синхронізації): поки людина друкує, не перемальовуємо, інакше поле пропадає з-під пальця
     і клавіатура закривається; перемалюємо, коли фокус піде з поля */
  function typingNow() { var ae = document.activeElement; return !!(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.type !== 'file' && ae.type !== 'checkbox'); }
  function bgRender() {
    if (typingNow()) { if (!bgRender.wait) { bgRender.wait = true; document.addEventListener('focusout', function f() { setTimeout(function () { if (typingNow()) return; document.removeEventListener('focusout', f); bgRender.wait = false; bgRender(); }, 300); }); } return; }
    var y = window.scrollY, h = location.hash; render(); if (location.hash === h) window.scrollTo(0, y);
  }
  function ghSync(manual) {
    if (!gh() || !me().login) return Promise.resolve();
    if (!navigator.onLine) { if (manual) toast('Немає інтернету. Синхронізую, коли з\'явиться'); return Promise.resolve(); }
    if (syncBusy) return Promise.resolve(); syncBusy = true;
    /* ghRx — id точок, які вже лежать у файлах інших телефонів. Перший раз перечитуємо всі файли, щоб його зібрати */
    var rx = S.meta.ghRx && S.meta.ghRxV ? Object.assign({}, S.meta.ghRx) : null, seen = rx ? Object.assign({}, S.meta.ghSeen || {}) : {}, rxv = rx ? Object.assign({}, S.meta.ghRxV) : {}; rx = rx || {};
    var got = { vis: 0, pts: 0, from: 0 }, mine = ghFile(), st = $('#gh-st'), files = Object.assign({}, S.meta.ghFiles || {}), clash = false;
    if (st && manual) st.textContent = 'Синхронізую…';
    /* зрозуміла причина помилки: код відповіді сервера і що з ним робити */
    var fail = function (e) {
      syncBusy = false;
      var c = e && e.status, msg = !c ? (navigator.onLine ? 'сервер не відповів (слабкий інтернет?), повторю сам' : 'немає інтернету, синхронізую, коли з\'явиться')
        : c === 401 ? 'токен недійсний або прострочений (код 401)'
        : c === 403 ? 'немає доступу або забагато запитів, спробую пізніше (код 403)'
        : c === 404 ? 'репозиторій не знайдено або токен не має до нього доступу (код 404)'
        : c === 409 || c === 422 ? 'конфлікт версій файлу, повторю (код ' + c + ')'
        : c === 413 ? 'забагато даних за раз (код 413)'
        : c >= 500 ? 'збій на боці GitHub (код ' + c + ')' + (e.step ? ', ' + e.step : '') + '. Дані збережені на телефоні, повторю сам за хвилину'
        : 'сервер відповів помилкою (код ' + c + ')' + (e.detail ? ': ' + e.detail : '');
      setMeta('ghErr', msg); if (manual) toast('Синхронізація: ' + msg);
      if (st) { st.textContent = 'Помилка'; st.style.color = '#B91C1C'; }
      /* тимчасові збої — автоматичний повтор через 1 хв */
      if (!c || c === 403 || c === 409 || c === 422 || c >= 500) { clearTimeout(ghSync._rt); ghSync._rt = setTimeout(function () { ghSync(false); }, 60000); }
      if (/^#(me|settings)/.test(location.hash || '')) bgRender();
    };
    var ok = function (r) { if (!r.ok) { var e = new Error('http'); e.status = r.status; throw r.text().then(function (t) { try { e.detail = (JSON.parse(t).message || '').slice(0, 80); } catch (x) {} return e; }, function () { return e; }); } return r; };
    /* 1. забираємо файли колег, які змінились */
    var step = function (name) { return function (e) { return Promise.resolve(e).then(function (x) { if (x && !x.step) x.step = name; throw x; }); }; };
    return ghReq('/contents/sync').then(function (r) { return r.status === 404 ? [] : ok(r).json(); }).catch(step('читання списку файлів')).then(function (list) {
      var onSrv = {}; (Array.isArray(list) ? list : []).forEach(function (f) { onSrv[f.path] = 1; }); Object.keys(files).forEach(function (k) { if (!onSrv[k]) delete files[k]; });
      /* після зміни коду пристрою прибираємо свій старий файл, щоб колеги не бачили телефон двічі */
      var old = S.meta.ghOldFile; if (old && old.path !== mine) { (list || []).forEach(function (f) { if (f.path === old.path) ghReq('/contents/' + f.path, { method: 'DELETE', body: { message: 'move device', sha: f.sha } }); }); delete files[old.path]; setMeta('ghOldFile', null); list = (list || []).filter(function (f) { return f.path !== old.path; }); }
      var mySha = null, todo = (Array.isArray(list) ? list : []).filter(function (f) {
        if (f.path === mine) { mySha = f.sha; return false; }
        return /\.json$/.test(f.name) && seen[f.path] !== f.sha;
      });
      var chain = Promise.resolve();
      todo.forEach(function (f) {
        chain = chain.then(function () { return ghReq('/contents/' + f.path, { raw: true }).then(ok).then(function (r) { return r.json(); }).then(function (d) {
          var fr = d.from || {};
          files[f.path] = { name: fr.name || '?', id: fr.id || '', inst: fr.inst || '', dev: fr.device || '', app: d.app || '', ts: d.exported || 0, pts: (d.points || []).length, vis: (d.visits || []).length };
          /* свій файл — лише якщо той самий код встановлення; для старих версій — той самий пристрій і той самий контролер */
          var own = fr.inst ? fr.inst === inst() : (fr.device === dev() && fr.id === me().id);
          if (fr.device === dev() && fr.inst && fr.inst !== inst()) clash = true;
          if (own) { seen[f.path] = f.sha; files[f.path].own = true; return; }
          (d.points || []).forEach(function (q) { rx[q.id] = 1; }); (d.visits || []).forEach(function (v) { if (v.uid) rxv[v.uid] = 1; });
          return mergeData(d).then(function (R) { got.vis += R.vis; got.pts += R.newPts + R.updPts; if (R.shared) got.sh = 1; got.from++; seen[f.path] = f.sha; });
        }).catch(function (e) { files[f.path] = Object.assign(files[f.path] || { name: f.name }, { err: (e && e.status) || 'помилка' }); }); });
      });
      /* 2. відправляємо свій файл */
      return chain.then(function () {
        S.meta.ghRx = rx; S.meta.ghRxV = rxv;
        var pk = litePackage(); S.meta.ghOut = { pts: pk.points.length, vis: pk.visits.length };
        var body = { message: 'sync ' + (me().name || '') + ' ' + new Date().toISOString(), content: b64(JSON.stringify(pk)) }, kb = Math.round(body.content.length * 0.75 / 1024);
        if (mySha) body.sha = mySha;
        var put = function () { return ghReq('/contents/' + mine, { method: 'PUT', body: body }); };
        return put().then(function (r) {
          if (r.status !== 409 && r.status !== 422) return r;
          /* файл на сервері змінився з іншого запиту — беремо його поточну версію і пишемо ще раз */
          return ghReq('/contents/' + mine).then(function (q) { return q.ok ? q.json() : null; }).then(function (j) { if (j && j.sha) body.sha = j.sha; else delete body.sha; return put(); });
        }).then(ok).then(function (r) { return r.json(); }).catch(step('запис файлу цього телефона, ' + kb + ' КБ'));
      }).then(function (res) {
        seen[mine] = res && res.content && res.content.sha;
        files[mine] = { name: me().name || '', id: me().id, inst: inst(), dev: dev(), app: VERSION, ts: Date.now(), own: true, pts: S.meta.ghOut.pts, vis: S.meta.ghOut.vis };
        syncBusy = false;
        var jobs = [setMeta('ghSeen', seen), setMeta('ghLast', Date.now()), setMeta('ghErr', null), setMeta('lastSyncOut', Date.now()), setMeta('ghFiles', files), setMeta('ghRx', rx), setMeta('ghRxV', rxv), setMeta('ghOut', S.meta.ghOut)];
        /* інший телефон має той самий код пристрою (відновлено з чужої копії) — беремо собі новий, наступна синхронізація піде в окремий файл */
        if (clash) { jobs.push(setMeta('ghOldFile', { path: mine, sha: seen[mine] }), setMeta('device', Math.random().toString(36).slice(2, 8))); toast('Цей телефон отримав власний код пристрою'); }
        return Promise.all(jobs).then(fixAuthors).then(function (n) { if (n) got.fix = n; }).then(refreshSyncBadge);
      }).then(function () {
        var txt = got.vis || got.pts ? 'Отримано: ' + got.vis + ' відміток, ' + got.pts + ' точок' : 'Синхронізовано, нового від колег немає';
        if (manual || got.vis || got.pts) toast(txt);
        if (got.sh && !manual && !(got.vis || got.pts)) toast('Оновлено план і налаштування дільниці');
        if (got.fix && manual) toast('Уточнено автора ' + got.fix + ' записів за телефоном');
        if (got.vis || got.pts || got.sh || got.fix || manual) { var h = location.hash || '#home'; if (/^#(map|all)/.test(h)) { updateMap(); renderSheetSoft(); } else if (!/^#(card|read|visit|bind)/.test(h)) bgRender(); }
      });
    }).catch(function (e) { return Promise.resolve(e).then(fail, fail); });
  }
  /* хто є на сервері: по файлу на кожен телефон — ім'я, версія, коли надсилав, скільки точок і відміток */
  /* автор за телефоном. ID точки = 'n' + код телефона + час, ID відмітки = код телефона + '-' + час, а кожен файл
     на сервері каже, чий це телефон. Якщо запис створено на телефоні колеги, а підписаний він кимось, хто має
     свій інший телефон (так буває після входу під чужим ім'ям), запис віддаємо власнику телефона.
     Спільний телефон кількох контролерів (лише на ньому вони й працюють) не чіпаємо. Правило однакове на всіх телефонах,
     тож дату зміни не чіпаємо і конфліктів немає */
  function fixAuthors() {
    var F = S.meta.ghFiles || {}, own = {}, devs = {};
    Object.keys(F).forEach(function (k) { var f = F[k]; if (!f.dev || !f.id) return; (devs[f.id] = devs[f.id] || {})[f.dev] = 1; if (!own[f.dev] || (f.ts || 0) > own[f.dev].ts) own[f.dev] = { id: f.id, ts: f.ts || 0 }; });
    var D = Object.keys(own).sort(function (a, b) { return b.length - a.length; });
    var hasOther = function (who, dv) { return Object.keys(devs[who] || {}).some(function (x) { return x !== dv; }); };
    var ownerOf = function (key, re) { for (var i = 0; i < D.length; i++) if (key.indexOf(D[i]) === 0 && re.test(key.slice(D[i].length))) return D[i]; return null; };
    var P = [], V = [];
    S.points.forEach(function (p) { if (!p.id || p.id[0] !== 'n' || !p.createdBy) return; var dv = ownerOf(p.id.slice(1), /^[0-9a-z]{7,9}$/); if (!dv) return;
      var o = own[dv].id, a = p.createdBy; if (a === o || !hasOther(a, dv)) return; p.createdBy = o; if (p.by === a) p.by = o; P.push(p); });
    S.visits.forEach(function (v) { if (!v.uid || !v.by) return; var dv = ownerOf(v.uid, /^-[0-9a-z]{7,9}$/); if (!dv) return;
      var o = own[dv].id, a = v.by; if (a === o || !hasOther(a, dv)) return; v.by = o; V.push(v); });
    if (!P.length && !V.length) return Promise.resolve(0);
    return new Promise(function (ok) { var tx = db.transaction(['points', 'visits'], 'readwrite');
      P.forEach(function (p) { tx.objectStore('points').put(p); }); V.forEach(function (v) { if (v.id != null) tx.objectStore('visits').put(v); });
      tx.oncomplete = tx.onerror = function () { invalidate(); ok(P.length + V.length); }; });
  }
  /* записи, які є лише на цьому телефоні (їх немає у файлах колег), але підписані не тим, хто увійшов.
     Так буває після входу під іншим ім'ям чи табельним або з чужої копії. Контролер може одним тапом записати їх на себе */
  function strays() {
    var rx = S.meta.ghRx, rxv = S.meta.ghRxV, m = me().id, by = {}, P = [], V = [];
    if (!rx || !rxv) return null;
    S.points.forEach(function (p) { var a = p.createdBy || p.by; if (!a || p.src === 'MAPS.ME' || rx[p.id] || (p.createdBy === m || (!p.createdBy && p.by === m))) return; P.push(p); (by[a] = by[a] || { p: 0, v: 0 }).p++; });
    S.visits.forEach(function (v) { if (!v.by || v.by === m || !v.uid || rxv[v.uid]) return; V.push(v); (by[v.by] = by[v.by] || { p: 0, v: 0 }).v++; });
    return { P: P, V: V, by: by };
  }
  function straysBlock() {
    var st = strays(); if (!st || !(st.P.length + st.V.length)) return '';
    return '<div class="card" style="gap:8px;background:#FEF3C7;margin-top:8px"><b>Записи цього телефона під іншим іменем</b>' +
      '<div class="small" style="line-height:1.45">Їх немає в жодного колеги, отже внесені на цьому телефоні. Якщо це ваші, запишіть їх на себе: вони з\'являться в аналітиці під вашим іменем і в колег після синхронізації.</div>' +
      Object.keys(st.by).map(function (k) { return '<div class="between small"><span>' + esc(whoName(k)) + '</span><b>' + fmt(st.by[k].p) + ' точок · ' + fmt(st.by[k].v) + ' відміток</b></div>'; }).join('') +
      '<button class="btn" data-act="straysMine" style="height:44px">Це мої, записати на ' + esc(me().name || 'мене') + '</button></div>';
  }
  function straysMine() {
    var st = strays(); if (!st) return; var m = me().id, t = Date.now();
    if (!confirm('Записати на ' + (me().name || 'вас') + ': ' + st.P.length + ' точок і ' + st.V.length + ' відміток?')) return;
    var tx = db.transaction(['points', 'visits'], 'readwrite');
    st.P.forEach(function (p) { p.createdBy = m; p.by = m; p.updated = t; tx.objectStore('points').put(p); });
    st.V.forEach(function (v) { v.by = m; if (v.id != null) tx.objectStore('visits').put(v); });
    tx.oncomplete = function () { invalidate(); toast('Записано на вас. Синхронізую…'); ghSync(true).then(function () { bgRender(); }); };
  }
  function peerHidden(id) { var h = (S.meta.peersHidden || {})[id] || 0; return !!id && h > ((S.meta.peersShown || {})[id] || 0); }
  /* повернути прибраного колегу на всіх телефонах */
  function peerShow(id) {
    var F = S.meta.ghFiles || {}, f = null; Object.keys(F).forEach(function (k) { if (F[k].id === id && (!f || (F[k].ts || 0) > (f.ts || 0))) f = F[k]; });
    var shw = Object.assign({}, S.meta.peersShown || {}); shw[id] = Date.now();
    var peers = Object.assign({}, S.meta.peers || {}); if (!peers[id]) peers[id] = f ? { name: f.name || knownName(id) || 'колега', last: f.ts || null, sent: f.ts, visits: f.vis || 0 } : { name: knownName(id) || 'колега', last: null, visits: 0 };
    Promise.all([setMeta('peersShown', shw), setMeta('peers', peers)]).then(function () { toast('Повернуто: ' + (peers[id].name) + '. Синхронізую…'); ghSync(true).then(function () { bgRender(); }); });
  }
  function srvList() {
    var F = S.meta.ghFiles || {}, ks = Object.keys(F); if (!ks.length) return '<p class="mute">Список телефонів на сервері з\'явиться після першої синхронізації.</p>';
    var byName = {}; ks.forEach(function (k) { var n = (F[k].name || '?').trim(); (byName[n] = byName[n] || []).push(F[k]); });
    var dup = Object.keys(byName).filter(function (n) { var L = byName[n]; return L.length > 1 && L.some(function (x) { return x.inst && L.some(function (y) { return y.inst && y.inst !== x.inst; }); }); });
    return '<p style="margin-top:6px"><b>Телефони на сервері · ' + ks.length + '</b></p>' + ks.sort(function (a, b) { return (F[b].ts || 0) - (F[a].ts || 0); }).map(function (k) { var x = F[k];
        return '<div class="between" style="padding:6px 0;border-top:1px solid var(--bg);gap:8px"><span class="col" style="gap:0;min-width:0"><b>' + esc(x.name || '?') + (x.own ? ' (цей телефон)' : '') + '</b><span class="small mute">' + (x.app ? 'v' + esc(x.app) : 'стара версія') + (x.ts ? ' · ' + dt(x.ts) + ' ' + tm(x.ts) : '') + (x.err ? ' · не вдалося прочитати (' + esc(String(x.err)) + ')' : '') + (peerHidden(x.id) && !x.own ? ' · <b style="color:#B45309">прибраний зі списку колег</b>' : '') + '</span>' + (peerHidden(x.id) && !x.own ? '<button class="chip" data-act="peerShow" data-v="' + esc(x.id) + '" style="align-self:flex-start;margin-top:6px">Повернути</button>' : '') + '</span><span class="small" style="text-align:right;white-space:nowrap">' + (x.pts != null ? fmt(x.pts) + ' точок<br>' + fmt(x.vis) + ' відміток' : '') + '</span></div>';
      }).join('') + (dup.length ? '<p style="color:#B91C1C;margin-top:8px"><b>Кілька телефонів під одним іменем:</b> ' + esc(dup.join(', ')) + '. Найімовірніше, телефон налаштували з чужої резервної копії. На тому телефоні: «Я» → кнопка зі стрілками біля імені («Змінити контролера») → увійти під своїм ПІБ і табельним. Олівець для цього не підходить: він переносить усі записи старого імені.</p>' : '');
  }
  function showInfo(k) {
    if (k === 'ptflags') return infoSheet('Особливості точки', '<p><b>Значки на карті.</b> На шпильці видно дві найважливіші примітки: спершу неадекватний споживач і собака, далі інша небезпека, потім решта. Червоний значок: небезпека, чорний: решта.</p>' +
      '<p><b>Юридичний споживач.</b> Точка фіолетова на карті; доступ (зелений, жовтий, червоний) лишається в картці.</p>' +
      '<p><b>Лічильник відключено.</b> На карті й у назві з\'являється «(відключено)». Знімати так само: фото лічильника і актуальний показник.</p>' +
      '<p><b>Аварійний будинок.</b> Ніхто не живе, загроза обриву проводів. Статус одразу «Не живуть», точка потрапляє в «Викликати бригаду», на карті червоний трикутник «!».</p>');
    if (k === 'sat') return infoSheet('Супутник без інтернету', '<p>Вибери село на головній і натисни «Зберегти супутник». Застосунок знайде межі села на карті OpenStreetMap і завантажить знімки всього села з запасом довкола, до окремих будинків, а також навколо всіх внесених точок. Якщо меж на карті немає, береться район навколо точок. Одне село ≈10–30 МБ, 1–3 хв. Для вже збережених сіл натисни «Оновити», щоб дозавантажити. Краще через Wi-Fi або перед виїздом.</p><p>Без інтернету карта показує збережене так само, як з інтернетом. Тримаємо до ' + SAT_MAX + ' сіл; найстаріші прибираються самі, або хрестиком.</p><p class="mute">Знімки © Esri. Для особистої роботи в полі; при впровадженні на все обленерго супутник для офлайну варто оформити ліцензією.</p>');
    if (k === 'sync') {
      var g = gh();
      return infoSheet('Синхронізація', '<p><b>Через інтернет.</b> Працює сама: при відкритті застосунку, коли з\'являється інтернет, через 15 с після кожної відмітки і кожні 5 хв. Без інтернету все зберігається на телефоні і піде пізніше.</p>' +
        '<p>На сервер ідуть лише адреси, координати, доступ, орієнтир і факт візиту. ПІБ, телефони, серійні номери, показники й фото лишаються тільки на телефоні.</p>' +
        '<p><b>Без інтернету.</b> «Надіслати» відкриває меню Android: вибери Quick Share (Обмін поблизу) або Bluetooth. Колега приймає файл кнопкою «Прийняти».</p>' +
        '<p>Обидва способи безпечно поєднуються: відмітки лише додаються, з двох версій точки лишається новіша, повтор нічого не дублює.</p>' +
        '<p><b>Новий контролер.</b> Достатньо токена: на першому екрані «Підключитися до спільної бази». Карта береться з бази точок на сервері; оновлюй її кнопкою нижче після великих змін (нові села, імпорт).</p>' +
        '<p><b>Колеги.</b> Хрестик прибирає контролера зі списку (звільнився, тестовий акаунт) і видаляє його файл із сервера. Його відмітки в історії лишаються. Якщо він знову надішле дані, повернеться в список. Прибрали помилково: у списку «Телефони на сервері» нижче натисни «Повернути» біля його імені.</p>' +
        (g ? '<p class="mute">Репозиторій: ' + esc(g.repo) + ' · відмічено ' + fmt(S.visits.filter(function (v) { return v.by === me().id; }).length) + ' моїх · надіслано ' + (S.meta.lastSyncOut ? dt(S.meta.lastSyncOut) + ' ' + tm(S.meta.lastSyncOut) : '—') + (S.meta.ghOut ? ' · у файлі цього телефона ' + fmt(S.meta.ghOut.pts) + ' точок' : '') + '</p>' : '') + (g ? srvList() : ''),
        g ? '<button class="btn sec" data-act="ghBase">Оновити базу точок для нових контролерів</button><button class="btn sec" data-act="ghOff" style="color:#B91C1C">Відключити цей телефон від сервера</button>' : '');
    }
  }
  /* прибрати контролера: зі списку колег і (якщо підключено) його файли з сервера; відмітки в історії лишаються */
  function peerDel(id) {
    var x = (S.meta.peers || {})[id]; if (!x) return;
    var act = x.sent && Date.now() - x.sent < 14 * 864e5;
    if (!confirm('Прибрати «' + x.name + '» зі списку колег на всіх телефонах?' + (act ? '\n\nВін синхронізувався за останні 14 днів, тож його дані на сервері лишаються. Якщо він надішле нові дані, знову з\'явиться в списку.' : gh() ? ' Його старий файл буде видалено з сервера.' : '') + ' Відмітки в історії лишаться.')) return;
    var peers = Object.assign({}, S.meta.peers); delete peers[id];
    var hid = Object.assign({}, S.meta.peersHidden || {}); hid[id] = Date.now();
    Promise.all([setMeta('peers', peers), setMeta('peersHidden', hid)]).then(function () {
      toast('Прибрано: ' + x.name); var y = window.scrollY; render(); window.scrollTo(0, y);
      scheduleSync();
      if (!gh() || !navigator.onLine || act) return;
      ghReq('/contents/sync').then(function (r) { return r.ok ? r.json() : []; }).then(function (list) {
        (list || []).filter(function (f) { return f.name.indexOf(id + '-') === 0; }).forEach(function (f) {
          ghReq('/contents/' + f.path, { method: 'DELETE', body: { message: 'remove ' + x.name, sha: f.sha } }).then(function () {
            var sn = Object.assign({}, S.meta.ghSeen || {}); delete sn[f.path]; setMeta('ghSeen', sn);
          });
        });
      });
    });
  }
  /* база точок для нових контролерів: лише адреси й координати, без даних абонентів */
  function basePoints() { var out = []; S.points.forEach(function (p) { var c = Object.assign({}, p); delete c.fields; delete c.dupOf; c.lite = true; out.push(c); }); return out; }
  function ghBaseUpload() {
    if (!gh() || !navigator.onLine) return toast('Потрібні інтернет і підключення до сервера');
    if (!confirm('Оновити базу точок на сервері (' + fmt(S.points.size) + ' точок, без ПІБ і серійних)? Нові контролери почнуть з неї.')) return;
    toast('Відправляю базу…');
    var body = { message: 'base ' + new Date().toISOString(), content: b64(JSON.stringify({ type: 'kontroler-base', v: 1, exported: Date.now(), by: me().name, points: basePoints(), extraVillages: S.meta.extraVillages || [], vTotals: S.meta.vTotals || {}, totalSubs: S.meta.totalSubs || null })) };
    ghReq('/contents/base/points.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.sha) body.sha = j.sha;
      return ghReq('/contents/base/points.json', { method: 'PUT', body: body });
    }).then(function (r) { if (!r.ok) throw new Error(r.status); toast('Базу оновлено: ' + fmt(S.points.size) + ' точок'); setMeta('ghBase', Date.now()); })
      .catch(function (e) { toast('Не вдалося: ' + (e.message || 'помилка')); });
  }
  function ghJoin() {
    var repo = ($('#gh-repo').value || '').trim(), token = ($('#gh-tok').value || '').trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return toast('Репозиторій у форматі власник/назва');
    if (!/^(github_pat_|ghp_)/.test(token)) return toast('Токен має починатися з github_pat_');
    if (!navigator.onLine) return toast('Потрібен інтернет');
    toast('Завантажую карту дільниці…');
    fetch('https://api.github.com/repos/' + repo + '/contents/base/points.json', { cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' } })
      .then(function (r) {
        if (r.status === 401) throw new Error('Токен не підходить');
        if (r.status === 404) throw new Error('На сервері ще немає бази точок. Попросіть старшого: «Я» → Налаштування → Синхронізація → ⓘ → «Оновити базу»');
        if (!r.ok) throw new Error('Помилка ' + r.status);
        return r.json();
      }).then(function (d) {
        var pts = d.points || []; if (!pts.length) throw new Error('База порожня');
        var meta = [{ k: 'gh', v: { repo: repo, token: token, since: Date.now() } }, { k: 'ghSeen', v: {} }];
        if (d.extraVillages) meta.push({ k: 'extraVillages', v: d.extraVillages });
        if (d.vTotals) meta.push({ k: 'vTotals', v: d.vTotals });
        if (d.totalSubs) meta.push({ k: 'totalSubs', v: d.totalSubs });
        return bulkReplace(pts, [], meta).then(load).then(function () { toast('Завантажено ' + fmt(pts.length) + ' точок. Тепер увійдіть'); go('#home'); });
      }).catch(function (e) { toast(e.message || 'Не вдалося підключитись'); });
  }
  function ghConnect() {
    var repo = ($('#gh-repo').value || '').trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$|\/$/g, ''), token = ($('#gh-tok').value || '').trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return toast('Репозиторій у форматі власник/назва');
    if (!/^(github_pat_|ghp_)/.test(token)) return toast('Токен має починатися з github_pat_');
    if (!navigator.onLine) return toast('Потрібен інтернет');
    toast('Перевіряю доступ…');
    fetch('https://api.github.com/repos/' + repo, { cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } }).then(function (r) {
      if (r.status === 401) throw new Error('Токен не підходить');
      if (r.status === 404) throw new Error('Репозиторій не знайдено або токен не має до нього доступу');
      if (!r.ok) throw new Error('Помилка ' + r.status);
      return r.json();
    }).then(function (j) {
      if (j && j.private === false) toast('Увага: репозиторій публічний! Зробіть його приватним');
      return setMeta('gh', { repo: repo, token: token, since: Date.now() });
    }).then(function () { setMeta('ghSeen', {}); return ghSync(true); }).then(function () { var y = window.scrollY; render(); window.scrollTo(0, y); })
      .catch(function (e) { toast(e.message || 'Не вдалося підключитись'); });
  }
  function ghToken() {
    var g = gh(), token = (($('#gh-tok2') || {}).value || '').trim(); if (!g) return;
    if (!/^(github_pat_|ghp_)/.test(token)) return toast('Токен має починатися з github_pat_');
    if (!navigator.onLine) return toast('Потрібен інтернет');
    toast('Перевіряю токен…');
    fetch('https://api.github.com/repos/' + g.repo, { cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } }).then(function (r) {
      if (r.status === 401) throw new Error('Цей токен теж не підходить');
      if (r.status === 404) throw new Error('Токен не має доступу до ' + g.repo);
      if (!r.ok) throw new Error('Помилка ' + r.status);
      return setMeta('gh', Object.assign({}, g, { token: token }));
    }).then(function () { return setMeta('ghErr', null); }).then(function () { toast('Токен замінено. Синхронізую…'); return ghSync(true); }).then(function () { var y = window.scrollY; render(); window.scrollTo(0, y); })
      .catch(function (e) { toast(e.message || 'Не вдалося'); });
  }
  function ghCard() {
    var g = gh();
    if (!g) return '<div class="sync-sub">' + icon('cloud', 18) + '<b>Через інтернет</b></div>' +
      '<input id="gh-repo" class="input" value="mrm-boop547/kontroler-data" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Репозиторій">' +
      '<input id="gh-tok" class="input" type="password" placeholder="Токен github_pat_…" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Токен">' +
      '<button class="btn" data-act="ghConnect">Підключити</button>';
    var err = S.meta.ghErr;
    return '<div class="between"><div class="sync-sub">' + icon('cloud', 18) + '<b>Через інтернет</b></div><span class="small" id="gh-st" style="font-weight:700;' + (err ? 'color:#B91C1C' : 'color:#16A34A') + '">' + (err ? 'помилка' : S.meta.ghLast ? '✓ ' + tm(S.meta.ghLast) + (dt(S.meta.ghLast) !== dt(Date.now()) ? ' ' + dt(S.meta.ghLast) : '') : 'ще не було') + '</span></div>' +
      (err ? '<div class="small" style="color:#B91C1C">' + esc(err) + '</div>' : '') +
      /* токен прострочений або відкликаний: заміна прямо тут, без відключення телефона */
      (err && /401/.test(err) ? '<input id="gh-tok2" class="input" type="password" placeholder="Новий токен github_pat_…" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Новий токен"><button class="btn" data-act="ghToken">Замінити токен</button>' : '') +
      '<button class="btn" data-act="ghSync"><span style="color:#22C55E;display:inline-flex">' + icon('sync', 18, 2.6) + '</span>Синхронізувати зараз</button>';
  }

  /* ---------- супутник офлайн: знімки Esri навколо точок вибраного села, всі наближення до будинків ----------
     Окреме сховище (не чиститься автоматично); з'являється без інтернету так само, як із ним. Тримаємо до 6 сіл. */
  var SAT = 'sat-v1', SAT_MAX = 6;
  function satUrl(z, x, y) { return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x; }
  /* межі села з OpenStreetMap (адміністративні або забудови) — щоб довге село вздовж дороги
     потрапляло в офлайн-супутник повністю, а не лише навколо внесених точок */
  /* межі села: 1) Nominatim (полігон населеного пункту), 2) Overpass — області, в яких лежить центр села, з тією ж назвою.
     Центр — медіана точок, щоб кілька помилково віднесених точок не зсували його в сусіднє село */
  function fetchJ(u, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, t = setTimeout(function () { ctl && ctl.abort(); }, ms || 15000);
    return fetch(u, ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; }).catch(function () { clearTimeout(t); return null; });
  }
  function rnd5(c) { return [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5]; }
  function joinWays(ws) {
    ws = ws.filter(function (w) { return w.length > 1; }).map(function (w) { return w.slice(); }); var rings = [];
    var eq = function (p, q) { return Math.abs(p[0] - q[0]) < 1e-7 && Math.abs(p[1] - q[1]) < 1e-7; };
    while (ws.length) {
      var r = ws.shift(), grown = true;
      while (!eq(r[0], r[r.length - 1]) && grown) { grown = false;
        for (var i = 0; i < ws.length; i++) { var w = ws[i], e = r[r.length - 1];
          if (eq(w[0], e)) { r = r.concat(w.slice(1)); } else if (eq(w[w.length - 1], e)) { r = r.concat(w.slice().reverse().slice(1)); } else continue;
          ws.splice(i, 1); grown = true; break; } }
      if (r.length > 3) rings.push(r.map(rnd5));
    }
    return rings;
  }
  function satGeo(v) {
    var ps = villagePoints(v); if (!ps.length || !navigator.onLine) return Promise.resolve(null);
    var med = function (a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; };
    var la = med(ps.map(function (p) { return p.lat; })), lo = med(ps.map(function (p) { return p.lon; }));
    var name = String(v).replace(/\s*\(.*\)\s*$/, '').trim(), nl = name.toLowerCase();
    var save = function (rings, src) { if (!rings || !rings.length) return null; var m = Object.assign({}, S.meta.satGeo || {}); m[v] = { rings: rings, ts: Date.now(), src: src }; return setMeta('satGeo', m).then(function () { return m[v]; }); };
    var u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&polygon_threshold=0.00003&limit=8&countrycodes=ua&accept-language=uk&bounded=1&viewbox=' +
      (lo - 0.15) + ',' + (la + 0.1) + ',' + (lo + 0.15) + ',' + (la - 0.1) + '&q=' + encodeURIComponent(name);
    return fetchJ(u).then(function (js) {
      var best = null, bd = 1e9;
      (js || []).forEach(function (j) {
        var g = j.geojson; if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) return;
        if (!/^(boundary|place|landuse)$/.test(j.category || j.class || '')) return;
        var d = Math.abs(+j.lat - la) + Math.abs(+j.lon - lo); if (d < bd) { bd = d; best = g; }
      });
      if (best && bd <= 0.08) { var polys = best.type === 'Polygon' ? [best.coordinates] : best.coordinates, rings = [];
        polys.forEach(function (pl) { if (pl[0] && pl[0].length > 3) rings.push(pl[0].map(rnd5)); }); if (rings.length) return save(rings, 'nominatim'); }
      /* запасний шлях: Overpass is_in — межа (admin/place) з назвою села, що містить центр точок */
      var q = '[out:json][timeout:25];is_in(' + la + ',' + lo + ')->.a;(rel(pivot.a)[name];way(pivot.a)[name];);out geom;';
      return fetchJ('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q), 30000).then(function (o) {
        var els = (o && o.elements || []).filter(function (e) { var n = ((e.tags || {})['name:uk'] || (e.tags || {}).name || '').toLowerCase(); return n === nl || n.indexOf(nl) === 0 && /^[\s\-–(]/.test(n.slice(nl.length) || ' '); });
        /* найменша за площею (село, а не громада чи район) */
        var cand = els.map(function (e) {
          var ws = e.type === 'way' ? [(e.geometry || []).map(function (g) { return [g.lon, g.lat]; })] : (e.members || []).filter(function (m) { return m.type === 'way' && (m.role === 'outer' || m.role === '') && m.geometry; }).map(function (m) { return m.geometry.map(function (g) { return [g.lon, g.lat]; }); });
          var rings = joinWays(ws), area = 0; rings.forEach(function (r) { var a2 = 0; for (var i = 0, j = r.length - 1; i < r.length; j = i++) a2 += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); area += Math.abs(a2); });
          return { rings: rings, area: area, adm: (e.tags || {}).admin_level };
        }).filter(function (c) { return c.rings.length; }).sort(function (x, y) { return x.area - y.area; });
        return cand.length ? save(cand[0].rings, 'overpass') : null;
      });
    });
  }
  /* МЕЖІ ВСІХ СІЛ одним запитом: беремо з OSM усі межі населених пунктів у прямокутнику дільниці
     і зіставляємо за назвою (а не «в яку межу потрапляє середина точок» — так знаходимо й села, де частина точок записана не туди).
     Знайдене зберігається спільно (satGeo у SHARED) — колеги отримують межі через синхронізацію */
  function normName(n) { return String(n || '').toLowerCase().replace(/[’ʼ`´]/g, "'").replace(/ё/g, 'е').replace(/\s*\(.*\)\s*$/, '').replace(/^(село|селище|смт|місто|м\.|с\.)\s+/, '').replace(/\s+/g, ' ').trim(); }
  function fetchAllBounds(force) {
    if (!navigator.onLine) return Promise.resolve(null);
    var vs = villages().map(function (x) { return x.name; }).filter(function (v) { return v !== 'Без села' && v !== ALL; });
    var have = S.meta.satGeo || {}, need = vs.filter(function (v) { return force || !have[v]; });
    if (!need.length) return Promise.resolve({ found: 0, missing: [] });
    var a = 90, b = -90, c = 180, d = -180; S.points.forEach(function (p) { if (need.indexOf(p.village) < 0) return; a = Math.min(a, p.lat); b = Math.max(b, p.lat); c = Math.min(c, p.lon); d = Math.max(d, p.lon); });
    if (a > b) return Promise.resolve({ found: 0, missing: need });
    a -= 0.04; b += 0.04; c -= 0.06; d += 0.06;
    var bb = '(' + a.toFixed(4) + ',' + c.toFixed(4) + ',' + b.toFixed(4) + ',' + d.toFixed(4) + ')';
    var PL = '["place"~"^(city|town|village|hamlet|suburb|isolated_dwelling|neighbourhood)$"]';
    var q = '[out:json][timeout:120];(relation["boundary"="administrative"]["admin_level"~"^(8|9|10)$"]' + bb + ';way["boundary"="administrative"]["admin_level"~"^(8|9|10)$"]' + bb + ';relation' + PL + bb + ';way' + PL + bb + ';);out geom;';
    var hosts = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
    var tryHost = function (i) { return fetchJ(hosts[i] + '?data=' + encodeURIComponent(q), 120000).catch(function (e) { if (i + 1 < hosts.length) return tryHost(i + 1); throw e; }); };
    return tryHost(0).then(function (o) {
      /* полігони з назвами */
      var polys = (o && o.elements || []).map(function (e) {
        var t = e.tags || {}, names = [t['name:uk'], t.name, t.official_name, t.old_name, t['name:ru']].filter(Boolean).map(normName);
        var ws = e.type === 'way' ? [(e.geometry || []).map(function (g) { return [g.lon, g.lat]; })] : (e.members || []).filter(function (m) { return m.type === 'way' && (m.role === 'outer' || m.role === '') && m.geometry; }).map(function (m) { return m.geometry.map(function (g) { return [g.lon, g.lat]; }); });
        var rings = joinWays(ws).filter(function (r) { return r.length > 3; }), area = 0;
        rings.forEach(function (r) { var a2 = 0; for (var i = 0, j = r.length - 1; i < r.length; j = i++) a2 += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); area += Math.abs(a2); });
        return { names: names, rings: rings, area: area };
      }).filter(function (x) { return x.names.length && x.rings.length; });
      var inside = function (rings, p) { var inn = false; rings.forEach(function (r) { for (var i = 0, j = r.length - 1; i < r.length; j = i++) { var yi = r[i][1], yj = r[j][1], xi = r[i][0], xj = r[j][0]; if ((yi > p.lat) !== (yj > p.lat) && p.lon < (xj - xi) * (p.lat - yi) / (yj - yi) + xi) inn = !inn; } }); return inn; };
      var m = Object.assign({}, S.meta.satGeo || {}), found = 0, missing = [];
      need.forEach(function (v) {
        var nv = normName(v), ps = villagePoints(v);
        var cand = polys.filter(function (x) { return x.names.indexOf(nv) >= 0; });
        if (!cand.length) { missing.push(v); return; }
        /* однакові назви (два села з однією назвою) — беремо ту межу, в яку потрапляє більше точок; рівно — меншу за площею */
        cand.forEach(function (x) { x.hit = ps.filter(function (p) { return inside(x.rings, p); }).length; });
        cand.sort(function (x, y) { return y.hit - x.hit || x.area - y.area; });
        var best = cand[0];
        if (!best.hit && ps.length) { var med = function (arr) { arr = arr.slice().sort(function (x, y) { return x - y; }); return arr[arr.length >> 1]; }, cc = { lat: med(ps.map(function (p) { return p.lat; })), lon: med(ps.map(function (p) { return p.lon; })) }, r0 = best.rings[0][0]; if (dist(cc, { lat: r0[1], lon: r0[0] }) > 15000) { missing.push(v); return; } }
        m[v] = { rings: best.rings.map(function (r) { return r.map(rnd5); }), ts: Date.now(), src: 'osm-all' }; found++;
      });
      var md = Object.assign({}, S.meta.boundMiss || {}); missing.forEach(function (v) { md[v] = Date.now(); }); Object.keys(m).forEach(function (v) { delete md[v]; });
      return Promise.all([found ? shareSet('satGeo', m) : null, setMeta('boundMiss', md)]).then(function () { return { found: found, missing: missing }; });
    });
  }
  function boundsRow() {
    var vs = villages().map(function (x) { return x.name; }).filter(function (v) { return v !== 'Без села'; }), g = S.meta.satGeo || {};
    var ok = vs.filter(function (v) { return g[v]; }), miss = vs.filter(function (v) { return !g[v]; });
    return '<div class="prow2" style="align-items:flex-start"><span class="prow2-ic">' + icon('village', 20) + '</span><span class="col" style="flex:1;min-width:0;gap:6px">' +
      '<b>Межі сіл</b><span class="small" style="font-weight:700;color:' + (miss.length ? '#B45309' : '#15803D') + '">знайдено ' + ok.length + ' з ' + vs.length + '</span>' +
      (miss.length ? '<span class="small mute" style="line-height:1.4">Без межі: ' + miss.map(esc).join(', ') + '</span>' : '') +
      '<span class="small" id="bnd-st" style="font-weight:700"></span>' +
      '<span class="row" style="gap:8px;flex-wrap:wrap"><button class="chip pchip dark" data-act="boundsAll">' + icon('cloud', 15) + (miss.length ? 'Знайти межі всіх сіл' : 'Оновити межі') + '</button></span></span></div>';
  }
  /* які тайли зберегти: з межами села — все село + запас довкола; без меж — навколо точок.
     z13–14 — прямокутник, z15–16 — +1 км, z17 — +500 м, z18 — село +300 м (від точок +200 м).
     z19 не беремо: у селах Esri на z19 дає грубіший знімок, ніж на z18 (див. maxzoom у mapstyle.js) */
  function satTiles(v) {
    var ps = villagePoints(v); if (!ps.length) return [];
    var geo = (S.meta.satGeo || {})[v], rings = geo && geo.rings || [];
    var a = 90, b = -90, c = 180, d = -180, ext = function (lat, lon) { a = Math.min(a, lat); b = Math.max(b, lat); c = Math.min(c, lon); d = Math.max(d, lon); };
    ps.forEach(function (p) { ext(p.lat, p.lon); }); rings.forEach(function (r) { r.forEach(function (q) { ext(q[1], q[0]); }); });
    var kx = 111320 * Math.cos((a + b) / 2 * Math.PI / 180), ky = 110540;
    var segs = []; rings.forEach(function (r) { for (var i = 1; i < r.length; i++) segs.push([r[i - 1][0] * kx, r[i - 1][1] * ky, r[i][0] * kx, r[i][1] * ky]); });
    var pts = ps.map(function (p) { return [p.lon * kx, p.lat * ky]; });
    var inside = function (x, y) { var inn = false; rings.forEach(function (r) { for (var i = 0, j = r.length - 1; i < r.length; j = i++) { var xi = r[i][0] * kx, yi = r[i][1] * ky, xj = r[j][0] * kx, yj = r[j][1] * ky; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inn = !inn; } }); return inn; };
    var dSeg = function (x, y, s) { var dx = s[2] - s[0], dy = s[3] - s[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / L)) : 0, ex = s[0] + t * dx - x, ey = s[1] + t * dy - y; return ex * ex + ey * ey; };
    /* тайл потрібен, якщо його центр ближче за buf (+ пів діагоналі тайла) до села або до точки */
    var near = function (x, y, bufArea, bufPt) {
      var b2 = bufPt * bufPt; for (var i = 0; i < pts.length; i++) { var ex = pts[i][0] - x, ey = pts[i][1] - y; if (ex * ex + ey * ey <= b2) return true; }
      if (!rings.length || bufArea < 0) return false; if (inside(x, y)) return true;
      var a2 = bufArea * bufArea; for (var k = 0; k < segs.length; k++) if (dSeg(x, y, segs[k]) <= a2) return true; return false;
    };
    var build = function (cfg) {
      var out = [];
      for (var z = 13; z <= 18; z++) {
        var n = Math.pow(2, z), tm = 40075016 * Math.cos((a + b) / 2 * Math.PI / 180) / n, half = tm * 0.71, bf = cfg[z], pad = Math.max(bf[0], bf[1]) + tm;
        var t1 = tileXY(b + pad / ky, c - pad / kx, z), t2 = tileXY(a - pad / ky, d + pad / kx, z);
        for (var x = t1.x; x <= t2.x; x++) for (var y = t1.y; y <= t2.y; y++) {
          if (z > 14) { var lon = (x + 0.5) / n * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / n))) * 180 / Math.PI;
            if (!near(lon * kx, lat * ky, bf[0] < 0 ? -1 : bf[0] + half, bf[1] + half)) continue; }
          out.push(satUrl(z, x, y));
        }
      }
      return out;
    };
    /* [запас від меж села, запас від точок] у метрах; великі населені пункти — скромніше, щоб не роздути сховище */
    var list = build({ 13: [1000, 1000], 14: [1000, 1000], 15: [1000, 1000], 16: [1000, 1000], 17: [500, 500], 18: [300, 200] });
    /* для великих сіл спершу урізаємо запас довкола, а найчіткіший рівень (z18) по самому селі і точках лишаємо */
    if (list.length > 4000) list = build({ 13: [500, 500], 14: [500, 500], 15: [500, 500], 16: [500, 500], 17: [300, 300], 18: [150, 150] });
    if (list.length > 6000) list = build({ 13: [300, 300], 14: [300, 300], 15: [300, 300], 16: [300, 300], 17: [100, 150], 18: [50, 120] });
    return list;
  }
  var satBusy = false;
  function satDownload(v) {
    if (!v || v === ALL) return toast('Спершу виберіть село');
    if (!navigator.onLine) return toast('Потрібен інтернет');
    if (satBusy) return toast('Вже завантажую'); satBusy = true;
    var list = [], total = 0, ok = 0, fail = 0, bytes = 0, i = 0;
    var set = function (t) { var el = $('#sat-st'); if (el) el.textContent = t; };
    set('Шукаю межі села ' + v + '…'); satNote({ p: 0 });
    satGeo(v).then(function (g) { list = satTiles(v); total = list.length; set((g ? 'Межі села знайдено. ' : '') + 'Завантажую ' + v + '… 0%'); return caches.open(SAT); }).then(function (cache) {
      var worker = function () {
        if (i >= total) return Promise.resolve();
        var u = list[i++];
        return cache.match(u).then(function (hit) {
          if (hit) { ok++; return; }
          /* «#kc-off» — щоб службовий кеш перегляду не дублював ці знімки; кеш порівнює адреси без «#» */
          return fetch(u + '#kc-off', { mode: 'cors' }).then(function (r) { if (!r.ok) throw 0; return r.clone().arrayBuffer().then(function (buf) { bytes += buf.byteLength; return cache.put(u, r); }); }).then(function () { ok++; }, function () { fail++; });
        }).then(function () { if ((ok + fail) % 10 === 0) satNote({ p: pct(ok + fail, total) }); if ((ok + fail) % 10 === 0) set('Завантажую ' + v + '… ' + pct(ok + fail, total) + '% · ' + (bytes / 1048576).toFixed(1) + ' МБ'); return worker(); });
      };
      return Promise.all([worker(), worker(), worker(), worker()]);
    }).then(function () {
      satBusy = false;
      var m = Object.assign({}, S.meta.satOff || {}); m[v] = { ts: Date.now(), tiles: ok, fail: fail, mb: bytes ? +(bytes / 1048576).toFixed(1) : (m[v] ? m[v].mb : 0) };
      /* понад ліміт — прибираємо найстаріші села */
      var ks = Object.keys(m).sort(function (x, y) { return m[y].ts - m[x].ts; }), drop = ks.slice(SAT_MAX);
      drop.forEach(function (k) { delete m[k]; });
      return setMeta('satOff', m).then(function () { return Promise.all(drop.map(satPurge)); }).then(function () {
        var quiet = !fail && satQuiet(); satNote(quiet ? { done: true } : null);
        if (!quiet) toast(fail ? 'Супутник для «' + v + '» збережено частково: не вдалося ' + fail + ' з ' + total : 'Супутник для «' + v + '» збережено офлайн');
        if (/^#(me|settings)/.test(location.hash)) bgRender();
      });
    }).catch(function () { satBusy = false; satNote(null); toast('Не вдалося зберегти супутник'); });
  }
  /* видалити знімки села, крім тих, що потрібні іншим збереженим селам */
  function satPurge(v) {
    var keep = {}; Object.keys(S.meta.satOff || {}).forEach(function (k) { if (k !== v) satTiles(k).forEach(function (u) { keep[u] = 1; }); });
    return caches.open(SAT).then(function (c) { return Promise.all(satTiles(v).filter(function (u) { return !keep[u]; }).map(function (u) { return c.delete(u); })); });
  }
  function satRemove(v) {
    var m = Object.assign({}, S.meta.satOff || {}); delete m[v];
    satPurge(v).then(function () { return setMeta('satOff', m); }).then(function () { toast('Видалено супутник для «' + v + '»'); var y = window.scrollY; render(); window.scrollTo(0, y); });
  }
  function satCard() {
    var m = S.meta.satOff || {}, ks = Object.keys(m).sort(function (a, b) { return m[b].ts - m[a].ts; }), v = village() && village() !== ALL ? village() : null;
    var est = v ? satTiles(v).length : 0;
    return '<div class="prow2" style="align-items:flex-start"><span class="prow2-ic">' + icon('globe', 20) + '</span><span class="col" style="flex:1;min-width:0;gap:8px">' +
      '<span class="between" style="gap:8px"><b>Супутник по селах</b>' + infoBtn('sat') + '</span>' +
      (ks.length ? '<span class="tags">' + ks.map(function (k) { return '<span class="chip satc">' + icon('check', 13, 3) + esc(k) + ' <span class="mute" style="font-weight:600">' + dt(m[k].ts).slice(0, 5) + '</span><button class="satx" data-act="satDel" data-v="' + esc(k) + '" aria-label="Видалити ' + esc(k) + '">' + icon('close', 12, 2.6) + '</button></span>'; }).join('') + '</span>'
        : '<span class="small" style="color:#B45309;font-weight:700">жодного села не збережено</span>') +
      '<span class="small" id="sat-st" style="font-weight:700;min-height:0"></span>' +
      '<span class="row" style="gap:8px;flex-wrap:wrap">' +
        (v ? '<button class="chip pchip dark" data-act="satGet">' + icon('cloud', 15) + (m[v] ? 'Оновити ' : '') + esc(v) + (m[v] ? '' : ' · ≈' + Math.max(1, Math.round(est * 25 / 1024)) + ' МБ') + '</button>' : '') +
        '<button class="chip pchip" data-act="satPick">' + icon('plus', 14, 2.6) + (v ? 'Інше село' : 'Вибрати село') + '</button></span>' +
      '</span></div>' + boundsRow();
  }

  /* ---------- офлайн-карта: векторні тайли всієї дільниці (OpenFreeMap дає їх до z14, далі карта збільшує сама) ---------- */
  var OFFLINE = 'offline-v1';
  function tileXY(lat, lon, z) {
    var n = Math.pow(2, z), x = Math.floor((lon + 180) / 360 * n), r = lat * Math.PI / 180;
    return { x: x, y: Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n) };
  }
  function offlineTiles(z0, z1) {
    var a = 90, b = -90, c = 180, d = -180;
    S.points.forEach(function (p) { a = Math.min(a, p.lat); b = Math.max(b, p.lat); c = Math.min(c, p.lon); d = Math.max(d, p.lon); });
    var pad = 0.01; a -= pad; b += pad; c -= pad * 1.5; d += pad * 1.5;
    /* лише тайли, біля яких є точки (у радіусі ~1 тайла) — без полів і лісів між селами */
    var out = [];
    for (var z = z0; z <= z1; z++) {
      var need = {};
      S.points.forEach(function (p) { var t = tileXY(p.lat, p.lon, z); for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) need[(t.x + i) + '/' + (t.y + j)] = 1; });
      if (z <= 11) { var t1 = tileXY(b, c, z), t2 = tileXY(a, d, z); for (var x = t1.x; x <= t2.x; x++) for (var y = t1.y; y <= t2.y; y++) need[x + '/' + y] = 1; }
      Object.keys(need).forEach(function (k) { out.push(z + '/' + k); });
    }
    return out;
  }
  function downloadOffline(btn) {
    if (!navigator.onLine) return toast('Потрібен інтернет (краще Wi-Fi)');
    if (S.offBusy) return; S.offBusy = true;
    var set = function (t) { var el = $('#off-st'); if (el) el.textContent = t; };
    var ok = 0, fail = 0, bytes = 0;
    caches.open(OFFLINE).then(function (c) {
      return fetch('https://tiles.openfreemap.org/planet', { cache: 'no-cache' }).then(function (r) { return r.clone().json().then(function (j) { c.put('https://tiles.openfreemap.org/planet', r); return j; }); })
        .then(function (tj) {
          var tpl = tj.tiles[0], list = offlineTiles(8, 14).map(function (t) { var s = t.split('/'); return tpl.replace('{z}', s[0]).replace('{x}', s[1]).replace('{y}', s[2]); });
          ['0-255', '1024-1279', '8192-8447'].forEach(function (rg) { list.push('https://tiles.openfreemap.org/fonts/Noto%20Sans%20Bold/' + rg + '.pbf'); });
          var i = 0, total = list.length;
          var worker = function () {
            if (i >= total) return Promise.resolve();
            var u = list[i++];
            return c.match(u).then(function (hit) {
              if (hit) { ok++; return; }
              return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.clone().arrayBuffer().then(function (b) { bytes += b.byteLength; return c.put(u, r); }); }).then(function () { ok++; }, function () { fail++; });
            }).then(function () { if ((ok + fail) % 8 === 0) set('Завантажую… ' + pct(ok + fail, total) + '% · ' + (bytes / 1048576).toFixed(1) + ' МБ'); return worker(); });
          };
          return Promise.all([worker(), worker(), worker(), worker()]).then(function () { return { total: total }; });
        });
    }).then(function (r) {
      S.offBusy = false;
      setMeta('offline', { ts: Date.now(), tiles: ok, fail: fail, mb: +(bytes / 1048576).toFixed(1) });
      toast(fail ? 'Збережено ' + ok + ' з ' + r.total + ', повторіть для решти' : 'Карту дільниці збережено офлайн');
      if (location.hash === '#me' || location.hash === '#settings') bgRender();
    }).catch(function () { S.offBusy = false; set('Помилка завантаження, спробуйте ще раз'); });
  }

  /* ---------- Головна ---------- */
  /* ---------- власне вікно вибору замість системного списку ---------- */
  /* extra: { btn: {v, l} — кнопка біля заголовка; pin: N — перші N варіантів закріплені над списком і не прокручуються } */
  /* підказка «і»: пояснення не займають місце на екрані, відкриваються по тапу */
  function infoSheet(title, html, actions) {
    closeSheet();
    var ov = document.createElement('div'); ov.id = 'picker'; ov.className = 'pk-ov';
    ov.innerHTML = '<div class="pk-sheet" role="dialog" aria-label="' + esc(title) + '"><div class="pk-grip"></div>' +
      '<div class="between" style="padding:0 4px;gap:8px"><div class="h2">' + esc(title) + '</div><button class="iconbtn" data-pk="close" aria-label="Закрити" style="box-shadow:none;background:#F1F1F3;width:40px;height:40px">' + icon('close', 18, 2.4) + '</button></div>' +
      '<div class="info-body">' + html + '</div>' + (actions || '') + '</div>';
    ov.addEventListener('click', function (e) { var b = e.target.closest('[data-pk]'); if (e.target === ov || (b && b.getAttribute('data-pk') === 'close')) closeSheet(); });
    document.body.appendChild(ov); requestAnimationFrame(function () { ov.classList.add('show'); });
  }
  function infoBtn(key) { return '<button class="info-i" data-act="info" data-v="' + key + '" aria-label="Пояснення">i</button>'; }
  function openSheet(title, opts, current, onPick, extra) {
    closeSheet(); extra = extra || {};
    var row = function (o, i) {
      var v = typeof o === 'string' ? o : o.v, l = typeof o === 'string' ? (o || 'Не вибрано') : o.l, sub = typeof o === 'string' ? '' : (o.sub || '');
      var on = v === current, hot = typeof o !== 'string' && o.hot;
      var head = typeof o !== 'string' && o.head ? '<div class="small mute" style="padding:6px 4px 0">' + esc(o.head) + '</div>' : '';
      return head.replace('<div class="small mute"', '<div class="small mute pk-head"') + '<button class="pk-row' + (on ? ' on' : '') + (hot ? ' hot' : '') + '" data-pk="' + i + '" data-q="' + esc(String(l).toLowerCase()) + '"><span class="col" style="gap:2px;min-width:0"><span>' + esc(l) + '</span>' + (sub ? '<span class="small" style="opacity:.6">' + esc(sub) + '</span>' : '') + '</span>' +
        (on ? '<span class="pk-check">' + icon('check', 16, 3) + '</span>' : '<span class="pk-radio"></span>') + '</button>';
    };
    var pin = extra.pin || 0;
    var ov = document.createElement('div'); ov.id = 'picker'; ov.className = 'pk-ov';
    ov.innerHTML = '<div class="pk-sheet" role="dialog" aria-label="' + esc(title) + '"><div class="pk-grip"></div>' +
      '<div class="between" style="padding:0 4px;gap:8px"><div class="h2 pk-title" style="flex-shrink:0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' + (extra.search && !extra.searchBtn ? ';display:none' : '') + '">' + esc(title) + '</div>' +
      (extra.search ? '<label class="pk-search"' + (extra.searchBtn ? ' hidden' : '') + '>' + icon('search', 18) + '<input id="pk-q" type="search" placeholder="' + esc(extra.search) + '" autocomplete="off" autocapitalize="sentences"></label>' : '') +
      '<div class="row" style="gap:8px">' + (extra.searchBtn ? '<button class="iconbtn pk-sbtn" data-pk="sbtn" aria-label="Пошук">' + icon('search', 20, 2.4) + '</button>' : '') + (extra.btn ? '<button class="chip" data-pk="btn" style="height:40px;padding:0 14px;background:#111;color:#fff;border-radius:20px">' + icon('plus', 16, 2.6) + esc(extra.btn.l) + '</button>' : '') +
      '<button class="iconbtn" data-pk="close" aria-label="Закрити" style="box-shadow:none;background:#F1F1F3;width:40px;height:40px">' + icon('close', 18, 2.4) + '</button></div></div>' +
      (pin ? '<div class="col" style="gap:6px">' + opts.slice(0, pin).map(row).join('') + '</div>' : '') +
      '<div class="pk-list">' + opts.slice(pin).map(function (o, i) { return row(o, i + pin); }).join('') + '</div></div>';
    if (extra.search) setTimeout(function () {
      var q = ov.querySelector('#pk-q'); if (!q) return;
      if (extra.focus !== false && !extra.searchBtn) q.focus();
      q.oninput = function () {
        var t = q.value.trim().toLowerCase(), list = ov.querySelector('.pk-list'), shown = 0;
        ov.querySelectorAll('.pk-head').forEach(function (h) { h.style.display = t ? 'none' : ''; });
        var rows = Array.prototype.slice.call(ov.querySelectorAll('.pk-row'));
        rows.forEach(function (r) {
          var l = r.getAttribute('data-q') || '', words = l.split(/[\s-]+/);
          var hit = !t || l.indexOf(t) === 0 ? 2 : words.some(function (w) { return w.indexOf(t) === 0; }) ? 1 : l.indexOf(t) >= 0 ? 0 : -1;
          r.style.display = hit < 0 ? 'none' : ''; r.style.order = t ? String(2 - hit) : ''; if (hit >= 0) shown++;
        });
        var em = ov.querySelector('.pk-empty'); if (em) em.remove();
        if (!shown) list.insertAdjacentHTML('beforeend', '<div class="pk-empty small mute" style="padding:14px 4px">Нічого не знайдено' + (extra.btn ? ' · натисніть «' + esc(extra.btn.l) + '», щоб додати' : '') + '</div>');
      };
    }, 50);
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pk]');
      if (e.target === ov || (b && b.getAttribute('data-pk') === 'close')) return closeSheet();
      if (b && b.getAttribute('data-pk') === 'btn') { closeSheet(); return onPick(extra.btn.v); }
      /* пошук за кнопкою: ховаємо заголовок, показуємо поле і ставимо курсор */
      if (b && b.getAttribute('data-pk') === 'sbtn') { ov.querySelector('.pk-title').style.display = 'none'; b.style.display = 'none'; var lb = ov.querySelector('.pk-search'); lb.hidden = false; lb.querySelector('input').focus(); return; }
      if (b) { var o = opts[+b.getAttribute('data-pk')]; closeSheet(); onPick(typeof o === 'string' ? o : o.v); }
    });
    document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add('show'); });
  }
  function closeSheet() { var o = $('#picker'); if (o) o.remove(); }
  function pickBtn(field, val, ph) {
    return '<button type="button" class="input selbtn" data-act="pick" data-f="' + field + '" data-val="' + esc(val || '') + '"><span class="' + (val ? '' : 'mute') + '">' + esc(val || ph || 'Вибрати') + '</span>' + icon('down', 18, 2.4) + '</button>';
  }
  var PICK_OPTS = { vm: [{ v: 'зчитано', l: 'Зчитано з лічильника' }, { v: 'зі слів споживача', l: 'Зі слів споживача' }, { v: 'по телефону', l: 'Повідомили по телефону' }, { v: 'сусіди', l: 'Повідомили сусіди' }] };
  OFFICIAL.forEach(function (o) { if (o[2] === 'select') PICK_OPTS[o[0]] = o[3]; });
  /* найчастіші примітки (≈80% випадків) — нагорі й контрастно */
  var HOT_NOTES = [PH_NOTE, 'Показник зі слів споживача', 'Показник повідомили по телефону', 'Показники повідомили сусіди'];
  PICK_OPTS.noteSel = HOT_NOTES.map(function (n, i) { return { v: n, l: n, hot: true, head: i === 0 ? 'Часті' : '' }; })
    .concat(NOTES.filter(function (n) { return HOT_NOTES.indexOf(n) < 0; }).map(function (n, i) { return { v: n, l: n || 'Без примітки', head: i === 0 ? 'Усі примітки' : '' }; }));
  var PICK_TITLE = { vm: 'Як отримано показник' };
  OFFICIAL.forEach(function (o) { PICK_TITLE[o[0]] = o[1]; });
  PICK_TITLE.placement2 = 'Розміщення';
  function doPick(el) {
    var f = el.getAttribute('data-f'), opts = PICK_OPTS[f];
    openSheet(PICK_TITLE[f] || 'Вибір', opts, el.getAttribute('data-val'), function (v) {
      el.setAttribute('data-val', v);
      var lab = v; opts.forEach(function (o) { if (typeof o !== 'string' && o.v === v) lab = o.l; });
      var sp = el.querySelector('.pv') || el.querySelector('span');
      sp.textContent = lab || 'Не вибрано'; sp.classList.toggle('mute', !v);
      if (R.id && $('#r-save') && el.closest('#app')) { readCollect(); readKeep(); }
    });
  }
  function villageSelect() {
    var v = village();
    return '<button type="button" class="vsel" data-act="pickVillageSheet" aria-label="Вибрати населений пункт"><span class="vsel-ic">' + icon('village', 18, 2.2) + '</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(vLabel(v)) + '</span>' + icon('down', 18, 2.6) + '</button>';
  }
  function pickVillage() {
    var p = plan(), st = planStats(), vs = villages(), opts;
    if (p) {
      var a = vs.filter(function (x) { return p.villages.indexOf(x.name) >= 0; }), b = vs.filter(function (x) { return p.villages.indexOf(x.name) < 0; });
      opts = a.map(function (x, i) { var s = st.byV[x.name] || { act: 0, done: 0 }; return { v: x.name, l: x.name, sub: 'залишилось ' + (s.act - s.done) + ' з ' + s.act, hot: true, head: i === 0 ? 'План на ' + monthName().toLowerCase() : '' }; })
        .concat(letterHeads(b.map(function (x) { return { v: x.name, l: x.name, sub: x.n + ' точок' }; })));
    } else opts = letterHeads(vs.map(function (x) { return { v: x.name, l: x.name, sub: x.n + ' точок' }; }));
    opts = [{ v: ALL, l: 'Уся дільниця', sub: fmt(S.points.size) + ' точок' + (p ? ' · маршрут по селах плану' : ' · усі села разом'), hot: true }].concat(opts);
    openSheet('Населений пункт', opts, village() || 'Без села', function (v) {
      if (v === '__newv') return addVillage(function (n) { setMeta('village', n).then(function () { S.route = null; S.filter = null; S.sel = null; render(); }); });
      setMeta('village', v === 'Без села' ? null : v).then(function () { S.route = null; S.filter = null; S.sel = null; render(); });
    }, { btn: { v: '__newv', l: 'Нове' }, pin: 1, search: 'Пошук села' });
  }
  function bindVillageSelect() {}
  /* статистика зняття по всій дільниці за поточний цикл (півріччя) */
  function districtCard() {
    var act = 0, rd = 0, miss = 0;
    S.points.forEach(function (p) {
      if (p.status === 'n') return; act++;
      if (readThisCycle(p)) rd++; else if (in180(p)) miss++;
    });
    var left = act - rd - miss, P = pct(rd, act);
    return '<a href="#report" class="card big" style="gap:12px">' +
      '<div class="between" style="align-items:flex-end"><div class="col" style="gap:2px"><span class="small mute" style="font-size:13px">Дільниця · зчитано за ' + NORM() + ' днів</span>' +
      '<span style="font-size:40px;font-weight:800;letter-spacing:-.03em;line-height:1">' + P + '%</span></div>' +
      '<span class="small mute" style="font-size:13px;text-align:right">' + fmt(rd) + ' з ' + fmt(act) + icon('right', 14, 2.4) + '</span></div>' +
      '<div class="bar" style="height:10px"><span style="flex:' + rd + ' 1 0;background:#16A34A"></span><span style="flex:' + miss + ' 1 0;background:#F59E0B"></span><span style="flex:' + Math.max(left, 0) + ' 1 0;background:#E4E4E7"></span></div>' +
      '<div class="grid3">' +
        '<div class="col"><span class="row small" style="gap:5px;color:#3F3F46"><span class="dot" style="background:#16A34A"></span>Знято</span><b style="font-size:20px">' + pct(rd, act) + '%</b><span class="small mute">' + fmt(rd) + '</span></div>' +
        '<div class="col"><span class="row small" style="gap:5px;color:#3F3F46"><span class="dot" style="background:#F59E0B"></span>Список ' + NORM() + '</span><b style="font-size:20px">' + pct(miss, act) + '%</b><span class="small mute">' + fmt(miss) + '</span></div>' +
        '<div class="col"><span class="row small" style="gap:5px;color:#3F3F46"><span class="dot" style="background:#fff;border:2px solid #A1A1AA"></span>Немає даних</span><b style="font-size:20px">' + pct(Math.max(left, 0), act) + '%</b><span class="small mute">' + fmt(Math.max(left, 0)) + '</span></div>' +
      '</div>' + (function () { var st = planStats(); if (!st) return '';
        return '<div class="between" style="border-top:1px solid var(--bg);padding-top:12px;gap:10px"><span class="col" style="gap:2px"><span class="small mute" style="font-size:13px">План · ' + monthName().toLowerCase() + ' · ' + plan().villages.length + ' ' + plural(plan().villages.length, 'село', 'села', 'сіл') + '</span><b style="font-size:20px">' + pct(st.done, st.act) + '% · залишилось ' + fmt(st.left) + '</b></span><span class="small mute" style="text-align:right">≈' + fmt(st.pace) + ' адрес<br>на день</span></div>'; })() + '<span class="btn" style="height:50px;gap:8px">' + icon('chart', 18) + 'Детальна аналітика' + icon('right', 16, 2.4) + '</span></a>';
  }
  function statusList() {
    var ps = villagePoints(), c = counts(ps);
    return '<div class="card" style="gap:8px;padding:14px 16px"><div class="between"><span class="small mute" style="font-size:13px">Доступ · ' + esc(vLabel()) + '</span>' +
      (village() && village() !== ALL ? '<a class="small" href="#village/' + encodeURIComponent(village()) + '" style="font-weight:700">Детально ' + icon('right', 12, 2.6) + '</a>' : '') + '</div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap">' + ST_ORDER.map(function (s2) {
        return '<a class="chip" href="#map" data-act="filter" data-st="' + s2 + '" style="height:38px;font-size:15px;gap:6px">' + dotHtml(s2) + '<b>' + fmt(c[s2]) + '</b></a>';
      }).join('') + '</div></div>';
  }
  /* на головній: хто якою вулицею в обраному селі */
  function streetsCard() {
    var v = village(), ic = '<span class="hico">' + icon('streets', 22) + '</span>';
    var head = function (sub, title, right) { return '<div class="row" style="gap:12px;align-items:center">' + ic + '<div class="col" style="gap:2px;flex:1;min-width:0">' + (sub ? '<span class="small mute" style="font-size:13px">' + sub + '</span>' : '') + '<b style="font-size:17px">' + title + '</b></div>' + (right || icon('right', 18, 2.4)) + '</div>'; };
    if (!v || v === ALL) return '<a href="#sectors" class="card" style="gap:8px">' + head('', 'Хто якою вулицею') + '<span class="small mute">Оберіть село вгорі, щоб розділити вулиці між контролерами</span></a>';
    var sv = splitOf(v), mi = myIdx(sv);
    if (!sv) return '<a href="#sectors" class="card" style="gap:10px">' + head('Вулиці · ' + esc(v), 'Хто якою вулицею: ще не розподілено') + '<span class="small mute">Розділити вулиці між тими, хто сьогодні в селі, або сканувати QR колеги</span></a>';
    var st = splitStats(v, sv.crew.length, sv.assign);
    return '<a href="#sectors" class="card" style="gap:10px">' + head('Вулиці · ' + esc(v) + ' · ' + sv.crew.length + ' контролери', mi != null ? 'Ваші вулиці: ' + st[mi].streets + ' · ' + st[mi].left + ' адрес чекають' : 'Розподілено, оберіть «Це я»') +
      '<div class="tags">' + sv.crew.map(function (n, i) { return '<span class="chip" style="background:#fff;border:1.5px solid ' + SEC_COL[i % SEC_COL.length] + '"><span class="dot" style="background:' + SEC_COL[i % SEC_COL.length] + '"></span>' + esc(n) + (i === mi ? ' · я' : '') + ' <span style="opacity:.6">' + st[i].left + '</span></span>'; }).join('') + '</div></a>';
  }
  function counts(ps) { var c = { g: 0, y: 0, r: 0, n: 0 }; ps.forEach(function (p) { c[p.status]++; }); return c; }
  /* простий режим: головна з трьох великих дій */
  function renderHomeSimple() {
    var ps = villagePoints(), last = S.meta.ghLast, uid = me().id, today = dayKey(), mk = monthKey();
    var tdAll = ps.filter(function (p) { return String(p.created || '').slice(0, 10) === today; }).length;
    var tdMe = 0, mMe = 0; S.points.forEach(function (p) { if (p.createdBy !== uid) return; var c = String(p.created || ''); if (c.slice(0, 10) === today) tdMe++; if (c.slice(0, 7) === mk) mMe++; });
    var u = me(), nm = (u.name || '').split(' ').filter(Boolean); nm = nm.length > 1 ? nm[1] : nm[0] || '';
    /* простий режим — під нанесення точок: «Ставити точки» перше, обхід — третім і меншим */
    app.innerHTML = '<div class="screen simple-home">' +
      '<div class="col" style="gap:2px;padding:6px 4px 0"><span class="sh-mute">Добрий день,</span><span class="sh-name">' + esc(nm) + '</span></div>' +
      '<div class="card" style="gap:10px"><span class="sh-mute">Ви працюєте в селі</span>' + villageSelect() +
        '<div class="sh-today"><b>' + fmt(tdMe) + '</b><span>' + plural(tdMe, 'точку', 'точки', 'точок') + ' нанесли сьогодні<small>за місяць: ' + fmt(mMe) + (tdAll > tdMe ? ' · усі контролери сьогодні в селі: ' + fmt(tdAll) : '') + '</small></span></div></div>' +
      '<button class="sh-big dark" data-act="simpleBrowse">' + icon('pin', 30, 2.4) + '<span><b>Ставити точки</b><small>карта відкриється там, де ви стоїте</small></span></button>' +
      '<button class="sh-big" data-act="search">' + icon('search', 30, 2.4) + '<span><b>Знайти адресу</b><small>вулиця, будинок, прізвище</small></span></button>' +
      '<div class="grid2" style="gap:10px">' +
        '<button class="sh-mid" data-act="simpleRoute">' + icon('nav', 22, 2.4) + '<b>Почати обхід</b></button>' +
        '<button class="sh-mid" data-act="ghSync">' + icon('sync', 22, 2.4) + '<b>Надіслати дані</b><small' + (last && Date.now() - last < 864e5 ? ' class="okc">✓ о ' + new Date(last).toTimeString().slice(0, 5) : '>не надсилали сьогодні') + '</small></button></div>' +
      '</div>' + tabs('home');
    bindVillageSelect();
  }
  function renderHome() {
    if (S.meta.simple) return renderHomeSimple();
    var ps = villagePoints(), c = counts(ps);
    var active = ps.filter(function (p) { return p.status !== 'n'; });
    var read = active.filter(readThisCycle).length;
    var vis = function (p) { return village() !== ALL || inPlan(p.village); };
    var leftPlan = active.filter(function (p) { return vis(p) && !doneThisCycle(p); }).length, left180 = active.filter(function (p) { return vis(p) && in180(p) && !visitedToday(p); }).length;
    var r180 = routeCfg().round === '180', left = r180 ? left180 : leftPlan;
    var r = ensureRoute(); var first = r && r.ids.length ? S.points.get(r.ids[0]) : null;
    var km = r ? fdist(r.meters) : '—', hrs = r ? Math.max(1, Math.round((r.meters / 1.25 / 60 + r.ids.length * 3) / 60)) : 0;
    /* резервна копія — на головній лише якщо її не було понад 7 днів; кнопка завжди є в «Я» */
    var needBackup = !S.meta.lastBackup || Date.now() - S.meta.lastBackup > 7 * 864e5;
    var nR = r ? r.ids.length : 0, p0 = plan(), sv = village() && village() !== ALL ? splitOf(village()) : null;
    var BL = brigadeList(), bN = BL.new.length;
    var why = nR ? '' : (!r180 && !p0 && village() === ALL ? 'Задайте села в плані, щоб зібрати маршрут' : left ? 'Маршрут збереться, коли відкриєте карту' : 'Усі адреси вже пройдено');
    var tile = function (href, ic, title, sub, warn) { return '<a href="' + href + '" class="htile"><span class="hico">' + icon(ic, 20) + '</span><b>' + title + '</b><span class="' + (warn ? 'hwarn' : 'mute') + '">' + sub + '</span></a>'; };
    app.innerHTML = '<div class="screen">' +
      '<div class="between">' + villageSelect('vsel') + '<button class="iconbtn" data-act="search" aria-label="Пошук адреси">' + icon('search') + '</button></div>' +
      /* 1. головна дія: обхід (усе про маршрут — в одній картці) */
      '<div class="card big dark hero" style="gap:14px">' +
        '<a href="#map" data-act="startRoute" class="between" style="align-items:flex-start;color:inherit;text-decoration:none"><div class="col" style="gap:4px;min-width:0"><span class="small mute" style="font-size:13px">' + monthName() + ' · ' + fmt(left) + ' адрес чекають</span><span style="font-size:26px;font-weight:800;line-height:1.1">Почати обхід</span>' +
          '<span class="small" style="font-size:14px;color:#D4D4D8">' + (nR ? 'маршрут ' + nR + ' адрес · ' + km : esc(why)) + '</span></div>' +
          '<span style="width:56px;height:56px;border-radius:28px;background:#fff;color:#111;display:flex;align-items:center;justify-content:center;flex-shrink:0">' + icon('go', 24, 2.4) + '</span></a>' +
        '<div class="hseg"><button data-act="round" data-v="plan" class="' + (r180 ? '' : 'on') + '">Плановий · ' + fmt(leftPlan) + '</button><button data-act="round" data-v="180" class="' + (r180 ? 'on' : '') + '">Коло ' + NORM() + ' · ' + fmt(left180) + '</button></div>' +
        (first ? '<div class="between small" style="font-size:13px;gap:10px"><span class="mute">Перша адреса</span><span style="text-align:right">' + esc(addr(first)) + (S.pos ? ' · ' + fdist(dist(S.pos, first)) : '') + '</span></div>' : '') +
        '<div class="col" style="gap:8px">' + goalLine() + '</div>' +
        '<a href="#all" class="hmap">' + icon('pin', 18) + 'Наносити точки на карту</a>' +
      '</div>' +
      /* 2. що потребує уваги — лише коли є */
      (bN ? brigadeCard() : '') + theftCard(false) +
      /* 3. підготовка — дві плитки */
      '<div class="htiles">' +
        tile('#plan', 'list', 'План', p0 ? esc(p0.villages.length + ' ' + plural(p0.villages.length, 'село', 'села', 'сіл')) + (planStats() ? ' · ' + pct(planStats().done, planStats().act) + '%' : '') : 'не задано на ' + monthName().toLowerCase(), !p0) +
        tile('#sectors', 'streets', 'Вулиці', !village() || village() === ALL ? 'оберіть село' : sv ? sv.crew.length + ' ' + plural(sv.crew.length, 'контролер', 'контролери', 'контролерів') : 'не розподілено', village() && village() !== ALL && !sv) +
      '</div>' +
      installCard(true) +
      (needBackup ? '<button class="btn sec" data-act="backup" style="height:48px">' + icon('cloud', 18) + 'Резервна копія · не робилась 7+ днів</button>' : '') +
      '</div>' + tabs('home');
    bindVillageSelect('vsel');
    startGps();
    onGps(function () { if (S.route && !S.route.fromGps && (location.hash || '#home') === '#home') { S.route = null; offGps(); renderHome(); } });
  }

  /* ---------- Хід внесення локацій абонентів по дільниці ----------
     Внесено = точка на карті; точно = прив'язано GPS або вручну; з даними = заповнено ПІБ або серійний номер.
     Темп рахується за датою створення точок за останні 30 днів → прогноз, коли буде внесено всіх. */
  var TOTAL_DEFAULT = 23659;
  function coverage() {
    var byA = {}, total = Number(S.meta.totalSubs) || TOTAL_DEFAULT, placed = 0, exact = 0, data = 0, m30 = 0, wk = 0, byV = {}, first = null;
    var t30 = dayKey(Date.now() - 30 * 864e5), t7 = dayKey(Date.now() - 7 * 864e5);
    S.points.forEach(function (p) {
      placed++;
      if (/GPS|вручну/.test(p.src || '')) exact++;
      var f = p.fields || {}; if (f.fio || f.serial) data++;
      var k = p.village || 'Без села'; byV[k] = (byV[k] || 0) + 1;
      /* темп рахуємо лише по точках, внесених контролерами в полі; імпорт з MAPS.ME — разове завантаження, не темп */
      if (p.src === 'MAPS.ME' || !p.created) return;
      if (p.created >= t30) { m30++; var au = p.createdBy || '?'; byA[au] = (byA[au] || 0) + 1; if (!first || p.created < first) first = p.created; }
      if (p.created >= t7) wk++;
    });
    /* темп = точки з поля / робочі дні (вт–сб) від першої такої точки за 30 днів до сьогодні включно */
    var wd = 0; if (first) { var d0 = new Date(first + 'T12:00:00'), d1 = new Date(); d1.setHours(12, 0, 0, 0); for (var dd = new Date(d0); dd <= d1; dd.setDate(dd.getDate() + 1)) if (isWorkDay(dd)) wd++; }
    wd = Math.max(1, wd);
    var perDay = m30 / wd, left = Math.max(0, total - placed), days = perDay > 0 ? Math.ceil(left / perDay) : null;
    var eta = null; if (days != null && days < 22 * 12 * 5) { var d = new Date(); var n = days; while (n > 0) { d.setDate(d.getDate() + 1); if (isWorkDay(d)) n--; } eta = d; }
    var need = Math.ceil(left / (21 * 12));
    return { byA: byA, total: total, placed: placed, exact: exact, data: data, m30: m30, wk: wk, wd: wd, perDay: perDay, left: left, eta: eta, days: days, need: need, byV: byV };
  }
  /* «Уточнити в полі» — згорнутий рядок усередині блоку локацій: видно лише кількість, деталі по тапу */
  function queueFold() {
    var qp = queuePoints(), c = {};
    qp.forEach(function (p) { p.flags.forEach(function (f) { if (QUEUE_FLAGS.indexOf(f) >= 0) c[f] = (c[f] || 0) + 1; }); });
    return '<details class="fold"><summary><span class="row" style="gap:8px">' + icon('pin', 16) + '<b>Уточнити в полі</b></span><span class="row" style="gap:8px"><span class="numbadge" style="background:#F59E0B;color:#111">' + fmt(qp.length) + '</span>' + icon('down', 16, 2.4) + '</span></summary>' +
      '<div class="col" style="gap:8px;padding-top:12px">' + QUEUE_FLAGS.filter(function (f) { return c[f]; }).map(function (f) {
        return '<div class="between" style="font-size:14px"><span class="mute">' + FLAGNAME[f] + '</span><b>' + fmt(c[f]) + '</b></div>';
      }).join('') + '<a class="btn sec" href="#queue" style="height:44px;margin-top:4px">Відкрити список, найближчі першими</a></div></details>';
  }
  function coverageCard(full) {
    var c = coverage(), P = pct(c.placed, c.total), imp = Math.max(0, c.placed - c.exact);
    var etaTxt = c.eta ? MONTHS[c.eta.getMonth()].toLowerCase() + ' ' + c.eta.getFullYear() : c.days ? 'понад 5 років' : 'ще немає даних';
    var leg = function (col, label, n) { return '<div class="between"><span class="row" style="gap:8px"><span class="dot" style="background:' + col + '"></span>' + label + '</span><b>' + fmt(n) + '</b></div>'; };
    var head = '<div class="between" style="align-items:flex-end"><div class="col" style="gap:2px"><span class="small mute" style="font-size:13px">Локації абонентів на карті</span>' +
      '<b style="font-size:24px">' + fmt(c.placed) + ' <span class="mute" style="font-size:15px;font-weight:600">з ' + fmt(c.total) + '</span></b></div><b style="font-size:24px">' + P + '%</b></div>' +
      '<div class="bar" style="height:10px"><span style="flex:' + c.exact + ' 1 0;background:#111;min-width:' + (c.exact ? 4 : 0) + 'px"></span><span style="flex:' + imp + ' 1 0;background:#A1A1AA"></span><span style="flex:' + c.left + ' 1 0;background:#E4E4E7"></span></div>';
    if (!full) return '<a href="#villages" class="card" style="gap:10px">' + head + '<div class="small mute">+' + fmt(c.wk) + ' за тиждень · прогноз: ' + etaTxt + '</div></a>';
    var who = Object.keys(c.byA).sort(function (a, b) { return c.byA[b] - c.byA[a]; });
    var sec = function (t) { return '<div class="cv-sec">' + t + '</div>'; };
    return '<div class="card cv">' + head +
      '<div class="col" style="gap:8px;font-size:14px">' + leg('#111', 'Підтверджено в полі', c.exact) + leg('#A1A1AA', 'З MAPS.ME, не перевірено', imp) + leg('#E4E4E7', 'Ще не на карті', c.left) + '</div>' +

      sec('Темп внесення в полі') +
      '<div class="stgrid"><div class="sttile pace"><span>За 7 днів</span><b>+' + fmt(c.wk) + '</b></div>' +
        '<div class="sttile pace"><span>На робочий день</span><b>' + c.perDay.toFixed(1).replace('.', ',') + '</b><span style="font-size:12px">за ' + c.wd + ' ' + plural(c.wd, 'робочий день', 'робочі дні', 'робочих днів') + '</span></div></div>' +
      '<details class="fold"><summary><span class="mute" style="font-size:14px">Прогноз при такому темпі</span><span class="row" style="gap:8px"><b style="font-size:14px">' + etaTxt + '</b>' + icon('down', 16, 2.4) + '</span></summary>' +
        '<div class="col" style="gap:8px;font-size:14px;padding-top:12px">' +
        '<div class="between"><span class="mute">Щоб закрити за 12 міс.</span><b>≈' + fmt(c.need) + ' на день</b></div>' +
        '<div class="between"><span class="mute">Це на кожного з <button class="linkbtn" data-act="crewN" style="color:#111;font-weight:800">' + crew() + '</button> контролерів</span><b>≈' + fmt(Math.ceil(c.need / crew())) + ' на день</b></div>' +
        '<div class="small mute" style="line-height:1.45">Темп: точки з поля за 30 днів ÷ робочі дні (вт–сб) від першої з них. Прогноз відкладає потрібні робочі дні від сьогодні. 12 міс. = 252 робочі дні. Кількість контролерів можна змінити тапом.</div></div></details>' +

      (who.length ? sec('Хто вносив за 30 днів') + '<div class="col" style="gap:8px;font-size:14px">' + who.map(function (k) {
        var nm = k === '?' ? 'невідомо' : peerName(k) === 'я' ? (me().name || 'я') : peerName(k);
        return '<div class="between"><span class="row" style="gap:8px">' + icon('user', 16) + esc(nm) + '</span><b>' + fmt(c.byA[k]) + '</b></div>'; }).join('') + '</div>' : '') +

      queueFold() +
      '<button class="fold-row" data-act="vEdit"><span class="row" style="gap:8px">' + icon('edit', 16) + '<b>Кількість абонентів по селах</b></span>' + icon('right', 16, 2.4) + '</button></div>';
  }

  /* ---------- План на місяць ---------- */
  /* «План · села на місяць» — перший блок головної */
  function planTile() {
    var p = plan();
    return '<a href="#plan" class="tool dark" style="flex-direction:row;align-items:center;gap:14px;min-height:0;padding:16px 18px">' + icon('list', 22) +
      '<span class="col" style="gap:2px;flex:1;min-width:0;font-size:13px"><b style="margin:0;font-size:17px;color:#fff">План</b><span style="font-size:13px">' + (p ? 'села на ' + monthName().toLowerCase() + ': ' + esc(p.villages.slice().sort(ukSort).join(', ')) : 'задати села на ' + monthName().toLowerCase()) + '</span></span>' + icon('right', 18, 2.4) + '</a>';
  }
  function planCard() {
    var st = planStats();
    if (!st) return '';
    var p = plan();
    return '<a href="#plan" class="card" style="gap:10px"><div class="row" style="gap:12px;align-items:center"><span class="hico">' + icon('chart', 22) + '</span><div class="col" style="gap:2px;flex:1;min-width:0"><span class="small mute" style="font-size:13px">План · ' + monthName().toLowerCase() + ' · ' + p.villages.length + ' сіл</span>' +
      '<b style="font-size:20px">' + pct(st.done, st.act) + '% · залишилось ' + fmt(st.left) + '</b></div>' + icon('right', 18, 2.4) + '</div>' +
      '<div class="bar" style="height:8px"><span style="flex:' + st.done + ' 1 0;background:#111"></span><span style="flex:' + Math.max(st.left, 0) + ' 1 0;background:#E4E4E7"></span></div>' +
      '<div class="small mute">' + st.days + ' робочих днів до кінця місяця → ≈ <b style="color:#111">' + st.pace + ' адрес на день</b></div></a>';
  }
  function renderPlan() {
    var p = S.meta.plan && S.meta.plan.month === monthKey() ? S.meta.plan : { month: monthKey(), villages: [] };
    var vs = villages().filter(function (v) { return v.name !== 'Без села'; }), rn = S.meta.routeNo || {};
    var left = function (v) { var a = 0, d = 0; villagePoints(v).forEach(function (q) { if (q.status === 'n') return; a++; if (doneThisCycle(q)) d++; }); return { a: a, d: d }; };
    var st = planStats();
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="col"><div class="small mute">Маршрутні листи</div><h1 class="h1" style="font-size:24px">План на ' + monthName().toLowerCase() + '</h1></div>' +
      (p.villages.length ? '<button class="pill-btn" data-act="planReset" style="margin-left:auto">' + icon('close', 16, 2.4) + 'Скинути</button>' : '') + '</div>' +
      '<div class="small mute" style="line-height:1.5;padding:0 4px">Відмітьте села, які дали на цей місяць. Денний маршрут, вибір села і темп рахуються лише по них. Після будь-якого візиту цього місяця адреса виходить з планового обходу; хто не зчитаний понад ' + NORM() + ' днів, іде в «Список ' + NORM() + '» на друге коло.</div>' +
      (st ? '<div class="card dark" style="gap:8px"><div class="between"><span class="small mute">Разом по плану</span><b>' + pct(st.done, st.act) + '%</b></div>' +
        '<div style="font-size:22px;font-weight:800">' + fmt(st.left) + ' адрес залишилось</div>' +
        '<div class="small mute">' + st.days + ' робочих днів → ≈ ' + st.pace + ' на день · зараз у маршруті ' + limLabel(routeCfg().limit) + '</div>' +
        '<button class="btn" data-act="applyPace" style="background:#fff;color:#111;height:46px;font-size:14px">Ставити ' + st.pace + ' адрес у денний маршрут</button></div>' : '') +
      /* відмічені в плані — нагорі (за абеткою), далі решта (теж за абеткою) */
      (function () {
        var onV = vs.filter(function (v) { return p.villages.indexOf(v.name) >= 0; }), offV = vs.filter(function (v) { return p.villages.indexOf(v.name) < 0; });
        var rowsOf = function (list) { return list.map(function (v) {
        var on = p.villages.indexOf(v.name) >= 0, l = left(v.name);
        return '<div class="list-row" style="gap:10px"><button class="pk-row' + (on ? ' on' : '') + '" data-act="planToggle" data-v="' + esc(v.name) + '" style="flex-grow:1;min-height:52px">' +
          '<span class="col" style="gap:2px;min-width:0"><span>' + esc(v.name) + '</span><span class="small" style="opacity:.6">залишилось ' + (l.a - l.d) + ' з ' + l.a + '</span></span><span class="sw' + (on ? ' on' : '') + '"></span></button>' +
          (on ? '<input class="input" data-act="none" data-rno="' + esc(v.name) + '" value="' + esc(rn[v.name] || '') + '" placeholder="Маршрут №" style="width:110px;height:48px;font-size:14px">' : '') + '</div>';
        }).join(''); };
        var hd = function (t) { return '<div class="small mute" style="padding:8px 4px 4px;font-size:13px;font-weight:700">' + t + '</div>'; };
        return (onV.length ? hd('У плані · ' + onV.length) + '<div class="card" style="gap:0;padding:6px 12px">' + rowsOf(onV) + '</div>' : '') +
          hd(onV.length ? 'Інші села' : 'Села') + '<div class="card" style="gap:0;padding:6px 12px">' + rowsOf(offV) + '</div>';
      })() + '</div>' + tabs('home');
    document.querySelectorAll('[data-rno]').forEach(function (el) {
      el.onchange = function () { var m = Object.assign({}, S.meta.routeNo || {}); m[el.getAttribute('data-rno')] = el.value.trim(); shareSet('routeNo', m); toast('Номер маршруту збережено'); };
    });
  }
  /* скидання плану: перший тап питає, другий (протягом 3 с) скидає села і номери маршрутів цього місяця */
  function planReset(el) {
    if (!el.classList.contains('warn')) { el.classList.add('warn'); el.lastChild.textContent = 'Точно?'; clearTimeout(planReset._t); planReset._t = setTimeout(function () { if (el.isConnected) { el.classList.remove('warn'); el.lastChild.textContent = 'Скинути'; } }, 3000); return; }
    var old = (S.meta.plan && S.meta.plan.villages) || [], rn = Object.assign({}, S.meta.routeNo || {});
    old.forEach(function (v) { delete rn[v]; });
    Promise.all([shareSet('plan', { month: monthKey(), villages: [], updated: Date.now() }), shareSet('routeNo', rn)]).then(function () { S.route = null; renderPlan(); toast('План скинуто'); });
  }
  function planToggle(v) {
    var p = S.meta.plan && S.meta.plan.month === monthKey() ? Object.assign({}, S.meta.plan) : { month: monthKey(), villages: [] };
    p.villages = p.villages.indexOf(v) >= 0 ? p.villages.filter(function (x) { return x !== v; }) : p.villages.concat([v]);
    p.updated = Date.now();
    shareSet('plan', p).then(function () {
      if (p.villages.length && p.villages.indexOf(village()) < 0) { var nv = nextPlanVillage() || p.villages[0]; setMeta('village', nv); S.route = null; }
      var y = window.scrollY; renderPlan(); window.scrollTo(0, y);
    });
  }

  /* ---------- Розподіл вулиць села між контролерами ----------
     У село привозять усіх разом, і контролери ділять вулиці між собою. Два режими:
       • автоматично — вулиці діляться так, щоб у кожного було порівну РОБОТИ (хвилини), а не адрес;
       • вручну — тап по вулиці → хто її бере (як домовились усно).
     Розподіл бачать усі: QR-код з телефона на телефон без інтернету, або файл обміну; далі — сервер у реальному часі.
     Хвилини на адресу: зелена 3, червона 5, жовта 7, +1 собака, +2 після 18:00, плюс пішки 75 м/хв.
     Рахуються лише адреси, що ще чекають цього місяця; вулиця ділиться на частини, тільки якщо вона більша за норму однієї людини. */
  var SEC_COL = ['#2563EB', '#DB2777', '#0D9488', '#7C3AED', '#EA580C', '#65A30D', '#0891B2', '#B45309', '#4F46E5', '#BE123C'];
  var SVC = { g: 3, y: 7, r: 5 }, WALK = 75;
  function ptMin(p) { var t = p.tags || [], m = SVC[p.status] || 5; if (t.indexOf('dog') >= 0) m += 1; if (t.indexOf('eve') >= 0) m += 2; return m; }
  var KX = 111320 * Math.cos(50.4 * Math.PI / 180), KY = 110570;
  function fd(a, b) { var x = (a.lon - b.lon) * KX, y = (a.lat - b.lat) * KY; return Math.sqrt(x * x + y * y); }
  function tourLen(ps) { if (ps.length < 2) return 0; var o = nn(ps[0], ps.slice(1), fd), m = 0, prev = ps[0]; o.forEach(function (p) { m += fd(prev, p); prev = p; }); return m; }
  function splitOf(v) { var s = (S.meta.splits || {})[v]; return s && !s.reset && s.month === monthKey() ? s : null; }
  function myIdx(s) { if (!s) return null; var n = me().name, i = n ? s.crew.indexOf(n) : -1; if (i < 0) { var m = (S.meta.splitMine || {})[s.v]; if (m != null) i = m; } return i >= 0 ? i : null; }
  function splitIdx(p) { var s = splitOf(p.village); if (!s) return null; var a = s.assign[p.id]; return a == null ? null : a; }
  function sectorName(i, s) { return (s && s.crew[i]) || 'Контролер ' + (i + 1); }
  function crew() { return Number(S.meta.crewN) || 7; }
  function streetKey(p) { return p.street || ''; }
  /* блоки: вулиця цілком; точки без вулиці — квадрати ~150 м; дуже довга вулиця — шматки вздовж ходу */
  function makeUnits(pts, target) {
    var g = {};
    pts.forEach(function (p) { var k = p.street ? p.street : '#' + Math.round(p.lat * KY / 150) + ':' + Math.round(p.lon * KX / 150); (g[k] = g[k] || []).push(p); });
    var units = [];
    Object.keys(g).forEach(function (k) {
      var ps = g[k], o = nn(ps[0], ps.slice(1), fd); o.unshift(ps[0]);
      var wOf = function (L) { var m = 0, live = L.filter(function (p) { return !doneThisCycle(p); }); live.forEach(function (p) { m += ptMin(p); }); return Math.max(0.5, m + tourLen(live) / WALK); };
      var w = wOf(o), parts = w > target * 0.6 ? Math.ceil(w / (target * 0.5)) : 1, size = Math.ceil(o.length / parts);
      for (var i = 0; i < o.length; i += size) {
        var ch = o.slice(i, i + size), c = centroid(ch);
        units.push({ key: k, street: ch[0].street || '', pts: ch, lat: c.lat, lon: c.lon, w: wOf(ch), left: ch.filter(function (p) { return !doneThisCycle(p); }).length });
      }
    });
    return units;
  }
  function partition(units, k) {
    var total = 0; units.forEach(function (u) { total += u.w; });
    var T = total / k, c0 = centroid(units);
    /* стартові центри: найдальші точки (детерміновано — однаковий результат на всіх телефонах) */
    var C = [], far = null, fdm = -1;
    units.forEach(function (u) { var d = fd(u, c0); if (d > fdm) { fdm = d; far = u; } });
    C.push({ lat: far.lat, lon: far.lon });
    while (C.length < k) {
      var best = null, bd = -1;
      units.forEach(function (u) { var m = Infinity; C.forEach(function (c) { m = Math.min(m, fd(u, c)); }); m *= Math.sqrt(u.w); if (m > bd) { bd = m; best = u; } });
      C.push({ lat: best.lat, lon: best.lon });
    }
    var A = new Array(units.length), L;
    for (var it = 0; it < 20; it++) {
      L = C.map(function () { return 0; });
      var D = units.map(function (u) { return C.map(function (c) { return fd(u, c); }); });
      var ord = units.map(function (_, i) { var s = D[i].slice().sort(function (a, b) { return a - b; }); return { i: i, r: (s[1] || s[0]) - s[0] }; })
        .sort(function (a, b) { return b.r - a.r; });
      ord.forEach(function (o) {
        var i = o.i, u = units[i], cs = C.map(function (_, j) { return j; }).sort(function (a, b) { return D[i][a] - D[i][b]; });
        var j = cs.filter(function (j) { return L[j] + u.w <= T * 1.08; })[0];
        if (j == null) j = cs.slice(0, 3).sort(function (a, b) { return L[a] - L[b]; })[0];
        A[i] = j; L[j] += u.w;
      });
      var moved = 0;
      C = C.map(function (c, j) {
        var a = 0, b = 0, w = 0; units.forEach(function (u, i) { if (A[i] === j) { a += u.lat * u.w; b += u.lon * u.w; w += u.w; } });
        if (!w) return c; var n = { lat: a / w, lon: b / w }; moved = Math.max(moved, fd(n, c)); return n;
      });
      if (moved < 5) break;
    }
    /* шліфування меж */
    for (var pass = 0; pass < 6; pass++) {
      var ch = 0;
      units.forEach(function (u, i) {
        var a = A[i], da = fd(u, C[a]);
        C.forEach(function (c, b) {
          if (b === a || L[b] + u.w >= L[a]) return;
          var db = fd(u, c);
          if (db > da * 1.35 + 250) return;
          var before = Math.max(Math.abs(L[a] - T), Math.abs(L[b] - T)), after = Math.max(Math.abs(L[a] - u.w - T), Math.abs(L[b] + u.w - T));
          if (after < before - 1) { L[a] -= u.w; L[b] += u.w; A[i] = b; a = b; da = db; ch++; }
        });
      });
      if (!ch) break;
    }
    /* догрузка найлегшого сектора найближчими блоками сусідів (з м'якшим обмеженням відстані) */
    for (var g = 0; g < 300; g++) {
      var j = 0; L.forEach(function (l, i) { if (l < L[j]) j = i; });
      var bi = -1, bs = Infinity;
      units.forEach(function (u, i) {
        var a = A[i]; if (a === j || L[a] - u.w <= L[j]) return;
        var dj = fd(u, C[j]), da = fd(u, C[a]); if (dj > da * 2 + 1500) return;
        var after = Math.max(Math.abs(L[a] - u.w - T), Math.abs(L[j] + u.w - T)), before = Math.max(Math.abs(L[a] - T), Math.abs(L[j] - T));
        if (after >= before - 1) return;
        if (dj - da < bs) { bs = dj - da; bi = i; }
      });
      if (bi < 0) break;
      L[A[bi]] -= units[bi].w; L[j] += units[bi].w; A[bi] = j;
    }
    return { A: A, C: C, T: T };
  }
  /* підсумок по людях з довільного розподілу (pid → індекс) */
  function splitStats(v, k, assign) {
    var out = []; for (var j = 0; j < k; j++) out.push({ i: j, n: 0, left: 0, min: 0, streets: {} });
    var by = {};
    villagePoints(v).forEach(function (p) { var j = assign[p.id]; if (j == null || p.status === 'n' || !out[j]) return; var o = out[j]; o.n++; if (p.street) o.streets[p.street] = 1;
      if (!doneThisCycle(p)) { o.left++; o.min += ptMin(p); (by[j] = by[j] || []).push(p); } });
    out.forEach(function (o) { o.min += tourLen(by[o.i] || []) / WALK; o.streets = Object.keys(o.streets).length; });
    return out;
  }
  /* точки без вулиці — до того, хто має найближчу точку з вулицею (однаково рахується на всіх телефонах) */
  function fillNoStreet(v, assign) {
    var withS = villagePoints(v).filter(function (p) { return p.street && assign[p.id] != null; });
    villagePoints(v).forEach(function (p) {
      if (p.street || assign[p.id] != null) return;
      var b = null, bd = Infinity; withS.forEach(function (q) { var d = fd(p, q); if (d < bd) { bd = d; b = q; } });
      if (b) assign[p.id] = assign[b.id];
    });
    return assign;
  }
  function autoSplit(v, k) {
    var pts = villagePoints(v).filter(function (p) { return p.status !== 'n'; }); if (pts.length < k) return null;
    var tot = 0; pts.forEach(function (p) { if (!doneThisCycle(p)) tot += ptMin(p) + 1; });
    var units = makeUnits(pts, Math.max(30, tot / k)), P = partition(units, k), assign = {};
    units.forEach(function (u, i) { u.pts.forEach(function (p) { assign[p.id] = P.A[i]; }); });
    return assign;
  }
  var SP = null; /* робочий стан екрана: { v, crew, assign, focus, mode, saved } */
  function crewSuggest() {
    var a = [];
    if (me().name) a.push(me().name);
    Object.keys(S.meta.peers || {}).forEach(function (k) { var n = S.meta.peers[k].name; if (n && a.indexOf(n) < 0) a.push(n); });
    (S.meta.crewNames || []).forEach(function (n) { if (a.indexOf(n) < 0) a.push(n); });
    return a;
  }
  function renderSectors() {
    mapMode = 'sectors';
    var v = village();
    if (!SP || SP.v !== v) {
      var sv = v && v !== ALL ? splitOf(v) : null;
      SP = sv ? { v: v, crew: sv.crew.slice(), assign: Object.assign({}, sv.assign), mode: 'auto', saved: true, focus: null }
        : { v: v, crew: crewSuggest().slice(0, 3), assign: null, mode: 'auto', saved: false, focus: null };
      while (SP.crew.length < 2) SP.crew.push('Контролер ' + (SP.crew.length + 1));
    }
    app.innerHTML = '<div class="mapui" style="top:18px"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button>' + villageSelect() + '</div></div>' +
      '<div class="sheet sec-sheet" id="sec-ui"></div>';
    if (!v || v === ALL) { $('#sec-ui').innerHTML = '<div class="h2">Оберіть село</div><div class="small mute">Вулиці діляться в межах одного села, куди вас привезли.</div>'; fitSectors(); return; }
    if (!SP.assign) SP.assign = autoSplit(v, SP.crew.length) || {};
    renderSectorsUi(); fitSectors();
  }
  function fitSectors() {
    var go2 = function () { updateMap(); var ps = villagePoints().filter(function (p) { return SP && (SP.focus == null || SP.assign[p.id] === SP.focus); }); if (ps.length) fitTo(ps, Math.round(window.innerHeight * 0.58)); };
    if (mapReady) go2(); else S.pendingFit = go2;
  }
  /* скидання розподілу вулиць у селі: два тапи; «надгробок» з часом, щоб скидання дійшло колегам */
  function spReset(el) {
    if (!el.classList.contains('warn')) { el.classList.add('warn'); el.lastChild.textContent = 'Точно?'; clearTimeout(spReset._t); spReset._t = setTimeout(function () { if (el.isConnected) { el.classList.remove('warn'); el.lastChild.textContent = 'Скинути'; } }, 3000); return; }
    var v = SP.v, all = Object.assign({}, S.meta.splits || {});
    all[v] = { month: monthKey(), reset: true, made: Date.now(), by: me().id };
    setMeta('splits', all).then(function () { scheduleSync(); SP = null; S.route = null; toast('Розподіл вулиць скинуто'); renderSectors(); });
  }
  function renderSectorsUi() {
    var el = $('#sec-ui'); if (!el || !SP) return;
    var st = splitStats(SP.v, SP.crew.length, SP.assign), sv = splitOf(SP.v), mine = myIdx(sv);
    var mins = st.map(function (o) { return o.min; }), avg = mins.reduce(function (a, b) { return a + b; }, 0) / (st.length || 1);
    var spread = avg ? (Math.max.apply(null, mins) - Math.min.apply(null, mins)) / avg : 0;
    var streets = {}; villagePoints(SP.v).forEach(function (p) { if (p.status === 'n') return; var k = streetKey(p); var o = streets[k] = streets[k] || { n: 0, left: 0, who: {} }; o.n++; if (!doneThisCycle(p)) o.left++; var j = SP.assign[p.id]; if (j != null) o.who[j] = (o.who[j] || 0) + 1; });
    var names = Object.keys(streets).filter(Boolean).sort(ukSort);
    var whoOf = function (o) { var ks = Object.keys(o.who); return ks.length === 1 ? +ks[0] : ks.length ? 'mix' : null; };
    el.innerHTML = '<div class="between"><div class="col" style="gap:2px"><b style="font-size:17px">Хто якою вулицею</b><span class="small mute">' + (SP.saved ? 'Збережено' + (sv && sv.by && sv.by !== me().id ? ' · від ' + esc(peerName(sv.by)) : '') : 'Не збережено') + ' · різниця навантаження ' + Math.round(spread * 100) + '%</span></div>' +
      (sv || SP.saved ? '<button class="pill-btn" data-act="spReset">' + icon('close', 14, 2.6) + '<span>Скинути</span></button>' : '') + '</div>' +
      '<div class="col" style="gap:6px"><div class="small mute">Хто сьогодні в селі</div><div class="tags">' + SP.crew.map(function (n, i) {
        return '<span class="chip" style="background:#fff;border:1.5px solid ' + SEC_COL[i % SEC_COL.length] + ';gap:6px"><span class="dot" style="background:' + SEC_COL[i % SEC_COL.length] + '"></span>' + esc(n) +
          (SP.crew.length > 2 ? '<button class="seal-x" data-act="crewDel" data-v="' + i + '" aria-label="Прибрати" style="width:20px;height:20px;background:transparent">' + icon('close', 12, 2.6) + '</button>' : '') + '</span>';
      }).join('') + '<button class="chip" data-act="crewAdd">' + icon('plus', 14, 2.6) + 'Додати</button></div></div>' +
      '<div class="seg segw"><button data-act="spMode" data-v="auto" class="' + (SP.mode === 'auto' ? 'on' : '') + '">Автоматично</button><button data-act="spMode" data-v="manual" class="' + (SP.mode === 'manual' ? 'on' : '') + '">Вручну по вулицях</button></div>' +
      (SP.mode === 'auto' ? '<button class="btn out" data-act="spAuto" style="height:46px">Розділити порівну на ' + SP.crew.length + '</button>' : '') +
      '<div class="sec-list">' + st.map(function (o) {
        var foc = SP.focus === o.i;
        return '<button class="sec-row' + (foc ? ' on' : '') + '" data-act="secPick" data-v="' + o.i + '"><span class="dot" style="background:' + SEC_COL[o.i % SEC_COL.length] + ';width:14px;height:14px"></span>' +
          '<span class="col" style="flex-grow:1;min-width:0;gap:1px"><b>' + esc(SP.crew[o.i]) + (mine === o.i ? ' · я' : '') + '</b><span class="small mute">' + o.streets + ' вулиць · ' + o.n + ' адрес</span></span>' +
          '<b style="flex-shrink:0">' + o.left + ' чекають</b></button>' +
          (foc && SP.saved ? '<button class="btn sec" data-act="secMine" data-v="' + o.i + '" style="height:42px;font-size:13px">' + (mine === o.i ? 'Це я ✓ — мій маршрут лише по цих вулицях' : 'Це я') + '</button>' : '');
      }).join('') + '</div>' +
      (SP.mode === 'manual' ? '<div class="small mute">Торкніться вулиці, щоб вибрати, хто її бере</div><div class="col" style="gap:4px">' + names.map(function (n) {
        var o = streets[n], w = whoOf(o);
        return '<button class="sec-row" data-act="spStreet" data-v="' + esc(n) + '" style="padding:8px 12px"><span class="col" style="flex-grow:1;min-width:0;gap:0"><b>' + esc(n) + '</b><span class="small mute">' + o.left + ' з ' + o.n + ' чекають</span></span>' +
          (w === 'mix' ? '<span class="chip">кілька</span>' : w == null ? '<span class="chip">нікого</span>' : '<span class="chip" style="background:' + SEC_COL[w % SEC_COL.length] + ';color:#fff">' + esc(SP.crew[w]) + '</span>') + '</button>';
      }).join('') + (streets[''] ? '<div class="small mute" style="padding:4px">Без назви вулиці: ' + streets[''].n + ' — до найближчого сусіда</div>' : '') + '</div>' : '') +
      '<div class="row" style="gap:8px"><button class="btn" data-act="secSave" style="flex:1;height:50px">Зберегти</button><button class="btn sec" data-act="spQr" style="flex:1;height:50px">' + icon('grid', 18) + 'Показати QR</button></div>' +
      '<button class="btn sec" data-act="spScan" style="height:46px">' + icon('camera', 18) + 'Сканувати QR колеги</button>' +
      '<div class="small mute" style="line-height:1.45">QR передає розподіл з телефона на телефон без інтернету. Він також іде у файл обміну з колегами. З сервером розподіл з\'являтиметься в усіх одразу.</div>';
  }
  function spSave(from) {
    var sv = { v: SP.v, month: monthKey(), crew: SP.crew.slice(), assign: fillNoStreet(SP.v, Object.assign({}, SP.assign)), made: Date.now(), by: from || me().id };
    var all = Object.assign({}, S.meta.splits || {}); all[SP.v] = sv;
    var names = (S.meta.crewNames || []).slice(); SP.crew.forEach(function (n) { if (!/^Контролер \d+$/.test(n) && names.indexOf(n) < 0) names.push(n); });
    return Promise.all([setMeta('splits', all), setMeta('crewNames', names.slice(-20))]).then(function () { SP.saved = true; SP.assign = sv.assign; S.route = null; });
  }
  function saveSectors() { spSave().then(function () { toast('Розподіл збережено'); renderSectorsUi(); }); }
  function setMine(i) {
    var m = Object.assign({}, S.meta.splitMine || {}); m[SP.v] = m[SP.v] === i ? null : i;
    var p = me().name && SP.crew.indexOf(me().name) >= 0 && SP.crew.indexOf(me().name) !== i ? null : 1;
    setMeta('splitMine', m).then(function () { S.route = null; toast(m[SP.v] == null ? 'Маршрут — по всьому селу' : 'Ваш маршрут: лише вулиці ' + SP.crew[i]); renderSectorsUi(); });
  }
  /* QR: назви вулиць → індекс людини; змішані вулиці — по точках; точки без вулиці перераховує сам телефон */
  function spPayload() {
    var s = {}, x = {}, mix = {};
    villagePoints(SP.v).forEach(function (p) { if (!p.street) return; var j = SP.assign[p.id]; if (j == null) return; if (s[p.street] == null) s[p.street] = j; else if (s[p.street] !== j) mix[p.street] = 1; });
    villagePoints(SP.v).forEach(function (p) { if (p.street && mix[p.street]) x[p.id] = SP.assign[p.id]; });
    Object.keys(mix).forEach(function (k) { delete s[k]; });
    return JSON.stringify({ k: 'ks1', v: SP.v, m: monthKey(), c: SP.crew, s: s, x: x });
  }
  function spQr() {
    if (!SP.saved) { spSave().then(spQr); return; }
    var txt = spPayload(), qr;
    try { qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; qr = qrcode(0, 'L'); qr.addData(txt, 'Byte'); qr.make(); } catch (e) { return toast('Забагато даних для QR — надішліть файлом'); }
    closeSheet();
    var ov = document.createElement('div'); ov.id = 'picker'; ov.className = 'pk-ov show';
    ov.innerHTML = '<div class="pk-sheet" style="align-items:center"><div class="h2">' + esc(SP.v) + ' · ' + SP.crew.length + ' контролери</div>' +
      '<div class="qrbox">' + qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) + '</div>' +
      '<div class="small mute" style="text-align:center">Колеги: «Вулиці» → «Сканувати QR колеги»</div><button class="btn" data-pk="close">Готово</button></div>';
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-pk]')) closeSheet(); });
    document.body.appendChild(ov);
  }
  function applySplitCode(txt) {
    var d; try { d = JSON.parse(txt); } catch (e) { return toast('Це не QR розподілу'); }
    if (d.k !== 'ks1') return toast('Це не QR розподілу');
    var assign = {};
    S.points.forEach(function (p) { if (p.village !== d.v) return; if (d.x[p.id] != null) assign[p.id] = d.x[p.id]; else if (p.street && d.s[p.street] != null) assign[p.id] = d.s[p.street]; });
    var go2 = function () {
      SP = { v: d.v, crew: d.c, assign: assign, mode: 'auto', saved: false, focus: null };
      spSave('qr').then(function () {
        toast('Розподіл отримано: ' + d.v);
        if (!me().name || d.c.indexOf(me().name) < 0) openSheet('Хто з них ви?', d.c.map(function (n, i) { return { v: String(i), l: n }; }), null, function (i) { setMine(+i); });
        render();
      });
    };
    if (d.v !== village()) setMeta('village', d.v).then(go2); else go2();
  }
  function spScan() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('Камера недоступна');
    closeSheet();
    var ov = document.createElement('div'); ov.id = 'picker'; ov.className = 'pk-ov show scan';
    ov.innerHTML = '<video playsinline muted></video><div class="scan-frame"></div><button class="btn" data-pk="close" style="position:absolute;left:16px;right:16px;width:auto;bottom:calc(24px + var(--safe-b))">Скасувати</button>';
    document.body.appendChild(ov);
    var video = ov.querySelector('video'), stream = null, stop = false, canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    var end = function () { stop = true; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); closeSheet(); };
    ov.addEventListener('click', function (e) { if (e.target.closest('[data-pk]')) end(); });
    var det = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
    var loadJsQR = function () { return window.jsQR ? Promise.resolve() : new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = 'lib/jsQR.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); }); };
    var found = function (t) { end(); applySplitCode(t); };
    var tick = function () {
      if (stop) return;
      if (video.readyState < 2) return requestAnimationFrame(tick);
      if (det) det.detect(video).then(function (r) { if (r.length) found(r[0].rawValue); else setTimeout(tick, 150); }).catch(function () { det = null; tick(); });
      else {
        canvas.width = video.videoWidth; canvas.height = video.videoHeight; ctx.drawImage(video, 0, 0);
        var im = ctx.getImageData(0, 0, canvas.width, canvas.height), r = window.jsQR(im.data, im.width, im.height);
        if (r && r.data) found(r.data); else setTimeout(tick, 200);
      }
    };
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) { stream = s; video.srcObject = s; return video.play(); })
      .then(function () { return det ? null : loadJsQR(); }).then(tick).catch(function () { end(); toast('Немає доступу до камери'); });
  }

  /* ---------- Звіт ---------- */
  var RP = 'day', RO = 0; /* RO — зсув періоду назад: 0 поточний, -1 попередній… */
  function periodRange(k, off) {
    off = off || 0; var d = new Date(), e; d.setHours(0, 0, 0, 0);
    if (k === 'cycle') { /* розширений період аналітики: 3 міс / 6 міс / рік / увесь час / свої дати */
      if (RANGE.from) return { from: RANGE.from, to: RANGE.to || Infinity, lab: dt(RANGE.from) + ' – ' + (RANGE.to ? dt(RANGE.to - 864e5) : 'сьогодні') };
      if (!RANGE.days) { var f0 = Infinity; S.points.forEach(function (p) { var c = Date.parse(String(p.created || '').slice(0, 10)); if (c && c < f0) f0 = c; }); return { from: f0 === Infinity ? Date.now() - 365 * 864e5 : f0, to: Infinity, lab: 'Увесь час' }; }
      return { from: Date.now() - RANGE.days * 864e5, to: Infinity, lab: RANGE.days >= 365 ? 'Останній рік' : 'Останні ' + Math.round(RANGE.days / 30) + ' міс.' }; }
    if (k === 'day') { d.setDate(d.getDate() + off); e = new Date(d); e.setDate(e.getDate() + 1);
      return { from: d.getTime(), to: e.getTime(), lab: off === 0 ? 'Сьогодні' : off === -1 ? 'Вчора · ' + dt(d.getTime()) : WDN[d.getDay()] + ', ' + dt(d.getTime()) }; }
    if (k === 'week') { d.setDate(d.getDate() - (d.getDay() + 6) % 7 + off * 7); e = new Date(d); e.setDate(e.getDate() + 7);
      return { from: d.getTime(), to: e.getTime(), lab: off === 0 ? 'Цей тиждень' : dt(d.getTime()).slice(0, 5) + '–' + dt(e.getTime() - 864e5).slice(0, 5) }; }
    d.setDate(1); d.setMonth(d.getMonth() + off); e = new Date(d); e.setMonth(e.getMonth() + 1);
    return { from: d.getTime(), to: e.getTime(), lab: MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '') };
  }
  var RANGE = { days: 180 };
  var WDN = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'Пʼятниця', 'Субота'];
  function periodStart(k) { return periodRange(k, k === RP ? RO : 0).from; }
  function reportData(k) {
    var pr = periodRange(k, RO), from = pr.from, to = pr.to, vs = S.visits.filter(function (v) { return v.ts >= from && v.ts < to; }), byDay = {}, R = { total: vs.length, ok: 0, none: 0, blocked: 0, empty: 0, mine: 0, km: 0, hours: 0 };
    vs.forEach(function (v) { R[v.result] = (R[v.result] || 0) + 1; if (!v.by || v.by === me().id) R.mine++; (byDay[dayKey(v.ts)] = byDay[dayKey(v.ts)] || []).push(v); });
    /* робочий час дня = від першого до останнього візиту (+10 хв на перший), відстань — між послідовними візитами з GPS */
    Object.keys(byDay).forEach(function (d) {
      var L = byDay[d].sort(function (a, b) { return a.ts - b.ts; });
      R.hours += (L[L.length - 1].ts - L[0].ts) / 36e5 + 1 / 6;
    });
    R.none = (R.none || 0) + (R.blocked || 0); R.blocked = 0;
    R.days = Object.keys(byDay).length; R.byDay = byDay;
    /* дієвість записок: після скількох з них показник таки надійшов */
    R.noteOk = vs.filter(function (v) { return v.result === 'note' && S.visits.some(function (x) { return x.pointId === v.pointId && x.result === 'ok' && x.ts > v.ts; }); }).length;
    /* розбивка по контролерах: візити, зчитано, нові точки за період */
    var W = {}, wk = function (id) { id = canon(id || me().id); return W[id] = W[id] || { id: id, v: 0, ok: 0, miss: 0, note: 0, pts: 0 }; };
    vs.forEach(function (v) { var w = wk(v.by); w.v++; if (v.result === 'ok') w.ok++; if (v.result === 'none' || v.result === 'blocked') w.miss++; if (v.result === 'note') w.note = (w.note || 0) + 1; });
    var fromDay = dayKey(from), toDay = to === Infinity ? '9999' : dayKey(to); S.points.forEach(function (p) { if (p.createdBy && (p.created || '') >= fromDay && (p.created || '') < toDay) wk(p.createdBy).pts++; });
    R.pts = Object.keys(W).reduce(function (a, k) { return a + W[k].pts; }, 0);
    R.who = Object.keys(W).map(function (k) { return W[k]; }).sort(function (a, b) { return b.v - a.v || b.pts - a.pts; });
    return R;
  }
  /* графік за вибраний період: тиждень — 7 днів, місяць — дні місяця, 180 днів — по тижнях */
  function reportChart(k) {
    var pr = periodRange(k, RO), B = [], now = RO && k !== 'cycle' ? new Date(pr.to - 864e5) : new Date(), add = function (from, to, lab) {
      var L = S.visits.filter(function (v) { return v.ts >= from && v.ts < to; });
      B.push({ lab: lab, n: L.length, ok: L.filter(function (v) { return v.result === 'ok'; }).length });
    };
    var d0 = function (d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }, today0 = d0(now), DAY = 864e5;
    if (k === 'week') { var WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], st0 = today0 - ((now.getDay() + 5) % 7) * DAY;
            /* усі 7 днів робочого тижня: вт ср чт пт сб нд пн; вихідні (нд, пн) підписані сірим */
      for (var i = 0; i < 7; i++) { var a = st0 + i * DAY, dw = new Date(a); add(a, a + DAY, isWorkDay(dw) ? WD[dw.getDay()] : '<span style="opacity:.45">' + WD[dw.getDay()] + '</span>'); } }
    else if (k === 'month') { var m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime(); for (var t = m0; t <= today0 && t < pr.to; t += DAY) { var t0 = d0(t + 3600e3 * 3), dn = new Date(t0).getDate(); add(t0, t0 + DAY, dn === 1 || dn % 5 === 0 ? dn : ''); } }
    else { var nW = Math.ceil(NORM() / 7); for (var w = nW - 1; w >= 0; w--) { var e = today0 + DAY - w * 7 * DAY, s0 = e - 7 * DAY; add(s0, e, (w % 6 === 0) ? dt(s0).slice(0, 5) : ''); } }
    var mx = Math.max(5, Math.max.apply(null, B.map(function (x) { return x.n; })));
    return '<div class="chart14" style="grid-template-columns:repeat(' + B.length + ',minmax(0,1fr));gap:' + (B.length > 20 ? 2 : 4) + 'px">' + B.map(function (x) {
      return '<div class="c14"><div class="c14b"><span style="height:' + (x.n / mx * 100) + '%;background:#D4D4D8"></span><span style="height:' + (x.ok / mx * 100) + '%;background:#111;position:absolute;bottom:0;left:0;right:0"></span></div><span class="c14l">' + x.lab + '</span></div>';
    }).join('') + '</div><div class="row small mute" style="gap:12px"><span class="row" style="gap:4px"><span class="dot" style="background:#111"></span>зчитано</span><span class="row" style="gap:4px"><span class="dot" style="background:#D4D4D8"></span>усі відмітки</span>' + (k === 'cycle' ? '<span>· стовпчик = тиждень</span>' : '') + '</div>';
  }
  /* нові точки за проміжок днів [from, to) — так само, як рахує reportData (лише точки з автором) */
  function ptsIn(from, to) {
    var f = dayKey(from), t = to === Infinity ? '9999' : dayKey(to), L = [];
    S.points.forEach(function (p) { var c = String(p.created || ''); if (p.createdBy && c >= f && c < t) L.push(p); });
    return L;
  }
  /* графік нових точок: тиждень — 7 днів, місяць — дні місяця, 180 днів — по тижнях */
  /* графік нових точок + підсумок, середнє, прогноз; стовпчик можна натиснути (1-й тап — цифри, 2-й — відкрити цей період) */
  var PC = [], PCsel = -1, PCk = 'week';
  /* тиждень/місяць: стрічка днів, що плавно гортається пальцем (нативна прокрутка з інерцією); дні вибраного періоду — чорні */
  function ptsTimeline(k) {
    var pr = periodRange(k, RO), DAY = 864e5, d0 = function (d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); }, today0 = d0(Date.now());
    var first = today0; S.points.forEach(function (p) { var c = String(p.created || '').slice(0, 10); if (c) { var t = new Date(c + 'T00:00').getTime(); if (t < first) first = t; } });
    first = Math.max(first, today0 - 400 * DAY); first = Math.min(first, d0(pr.from)); /* для старих періодів — теж є дні */
    var cnt = {}; S.points.forEach(function (p) { if (p.createdBy) { var c = String(p.created || '').slice(0, 10); cnt[c] = (cnt[c] || 0) + 1; } });
    var B = [], WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    for (var t = first; t <= today0; t += DAY) { var t0 = d0(t + 3 * 36e5), d = new Date(t0), key = dayKey(t0), inP = t0 >= pr.from && t0 < pr.to;
      B.push({ from: t0, to: t0 + DAY, n: cnt[key] || 0, inP: inP, wd: d.getDay(), dn: d.getDate(), full: WDN[d.getDay()] + ', ' + dt(t0), L: null }); }
    PC = B; PCk = 'tl'; PCsel = -1;
    var inP = B.filter(function (x) { return x.inP; }), tot = inP.reduce(function (a, x) { return a + x.n; }, 0), act = inP.filter(function (x) { return x.n; }).length, avg = act ? tot / act : 0;
    var mx = Math.max(5, Math.max.apply(null, B.map(function (x) { return x.n; }))), best = inP.reduce(function (a, x) { return x.n > (a ? a.n : -1) ? x : a; }, null);
    var MS = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'];
    var sum = '<div class="pc-sum"><span><b>' + fmt(tot) + '</b> разом</span><span><b>' + fmt(Math.round(avg)) + '</b> в середньому за робочий день</span></div>';
    return sum + '<div class="tl-scroll" id="tl-scroll"><div class="tl-in" style="width:' + (B.length * 40) + 'px">' + B.map(function (x, i) {
      return '<button class="tl-bar pc-bar' + (x.inP ? ' in' : '') + (x.wd === 0 || x.wd === 6 ? ' we' : '') + '" data-act="pcBar" data-i="' + i + '" aria-label="' + esc(x.full) + ': ' + x.n + '"><i class="tl-n">' + (x.n || '') + '</i><span class="tl-b"><span style="height:' + (x.n / mx * 100) + '%;' + (x === best && x.n ? 'background:#16A34A' : '') + '"></span></span><span class="tl-d">' + x.dn + '</span><span class="tl-w">' + (x.dn === 1 ? MS[new Date(x.from).getMonth()] : WD[x.wd]) + '</span></button>';
    }).join('') + '</div></div>' +
      '<div id="pc-tip" class="pc-tip">Гортайте пальцем · натисніть день, щоб побачити, хто скільки вніс</div>';
  }
  function ptsChart(k) {
    if (k === 'week' || k === 'month') return ptsTimeline(k);
    var pr = periodRange(k, RO), B = [], DAY = 864e5, d0 = function (d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
    var now = RO && k !== 'cycle' ? new Date(pr.to - DAY) : new Date(), today0 = d0(now);
    var add = function (from, to, lab, full) { var L = ptsIn(from, to); B.push({ from: from, to: to, lab: lab, full: full, n: L.length, L: L }); };
    if (k === 'week') { var WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']; for (var i = 0; i < 7; i++) { var a = d0(pr.from + i * DAY + 3 * 36e5), dw = new Date(a); add(a, a + DAY, isWorkDay(dw) ? WD[dw.getDay()] : '<span style="opacity:.45">' + WD[dw.getDay()] + '</span>', dt(a)); } }
    else if (k === 'month') { for (var t = pr.from; t < pr.to && t <= today0; t += DAY) { var t0 = d0(t + 3 * 36e5), dn = new Date(t0).getDate(); add(t0, t0 + DAY, dn === 1 || dn % 5 === 0 ? dn : '', dt(t0)); } }
    else if ((Math.min(pr.to, today0 + DAY) - pr.from) / DAY > 215) { /* довгий період — по місяцях */
      var MS = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'], m0 = new Date(pr.from); m0.setDate(1); m0.setHours(0, 0, 0, 0);
      var endT = Math.min(pr.to, today0 + DAY); while (m0.getTime() < endT) { var m1 = new Date(m0); m1.setMonth(m1.getMonth() + 1); add(Math.max(m0.getTime(), pr.from), Math.min(m1.getTime(), endT), MS[m0.getMonth()], MONTHS[m0.getMonth()] + ' ' + m0.getFullYear()); m0 = m1; }
      B.forEach(function (x) { x.mon = true; }); while (B.length > 3 && !B[0].n) B.shift(); var stp = Math.ceil(B.length / 7); B.forEach(function (x, i) { if ((B.length - 1 - i) % stp) x.lab = ''; }); }
    else { var endW = Math.min(pr.to, today0 + DAY), nW = Math.max(1, Math.ceil((endW - pr.from) / (7 * DAY))); for (var w = nW - 1; w >= 0; w--) { var e = endW - w * 7 * DAY, s0 = e - 7 * DAY; add(s0, e, '', dt(s0).slice(0, 5) + '–' + dt(e - DAY).slice(0, 5)); }
      /* без порожніх тижнів до початку роботи */
      while (B.length > 4 && !B[0].n) B.shift();
      var step = Math.max(1, Math.round(B.length / 5)); B.forEach(function (x, i) { if ((B.length - 1 - i) % step === 0) x.lab = dt(x.from).slice(0, 5); }); }
    PC = B; PCk = k; PCsel = -1;
    var tot = B.reduce(function (a, x) { return a + x.n; }, 0), act = B.filter(function (x) { return x.n; }).length;
    var avg = act ? tot / act : 0, mx = Math.max(5, Math.max.apply(null, B.map(function (x) { return x.n; })));
    var isMon = B.length && B[0].mon, unit = k === 'cycle' ? (isMon ? 'місяць' : 'тиждень') : 'день', last = B[B.length - 1], best = B.reduce(function (a, x) { return x.n > a.n ? x : a; }, B[0]);
    /* прогноз: темп за останні 8 тижнів роботи → скільки ще до кінця карти */
    var fc = '';
    if (k !== 'week') { var cov = coverage(), left = Math.max(0, cov.total - cov.placed), w8 = ptsIn(Date.now() - 56 * DAY, Infinity).length / 8;
      if (left && w8 > 0) { var wk = Math.ceil(left / w8), dd = new Date(Date.now() + wk * 7 * DAY), MN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
        fc = '<div class="pc-fc">' + icon('flag', 18, 2.2) + '<span>Залишилось нанести <b>' + fmt(left) + '</b> ' + plural(left, 'точку', 'точки', 'точок') + '. За темпу ' + fmt(Math.round(w8)) + ' на тиждень це ≈ <b>' + wk + ' ' + plural(wk, 'тиждень', 'тижні', 'тижнів') + '</b>, до ' + MN[dd.getMonth()] + ' ' + dd.getFullYear() + '</span></div>'; } }
    var sum = '<div class="pc-sum"><span><b>' + fmt(tot) + '</b> разом</span><span><b>' + fmt(Math.round(avg)) + '</b> в середньому за ' + unit + '</span>' +
      (k === 'cycle' && !isMon && last && avg ? '<span>' + (RANGE.to ? 'останній тиждень' : 'цей тиждень') + ' <b style="color:' + (last.n >= avg ? '#15803D' : '#B45309') + '">' + fmt(last.n) + ' (' + (last.n >= avg ? '+' : '') + Math.round((last.n - avg) / avg * 100) + '%)</b></span>' : '') + '</div>';
    return sum + '<div class="pc-wrap"><div class="chart14" style="grid-template-columns:repeat(' + B.length + ',minmax(0,1fr));gap:' + (B.length > 20 ? 2 : 4) + 'px">' + B.map(function (x, i) {
      return '<button class="c14 pc-bar" data-act="pcBar" data-i="' + i + '" aria-label="' + esc(x.full) + ': ' + x.n + '"><div class="c14b"><span style="height:' + (x.n / mx * 100) + '%;background:' + (x === best && x.n ? '#16A34A' : '#111') + ';position:absolute;bottom:0;left:0;right:0"></span></div><span class="c14l">' + (B.length <= 7 ? '<b class="c14n">' + (x.n || '·') + '</b>' : '') + x.lab + '</span></button>';
    }).join('') + '</div>' + (avg ? '<div class="pc-avg" style="bottom:calc(' + (B.length <= 7 ? 30 : 12) + 'px + 4px + (100% - ' + (B.length <= 7 ? 30 : 12) + 'px - 4px) * ' + (avg / mx).toFixed(3) + ')"><i>середнє</i></div>' : '') + '</div>' +
      '<div id="pc-tip" class="pc-tip">Натисніть стовпчик, щоб побачити цифри' + (best && best.n ? ' · найкращий: ' + esc(best.full) + ', ' + fmt(best.n) : '') + '</div>' + fc;
  }
  function pcTap(i) {
    var w = document.querySelector('.pc-wrap'); if (w && Date.now() - (+w.dataset.scrubbed || 0) < 400) return;
    var x = PC[i]; if (!x) return;
    if (PCsel === i) { /* другий тап — відкрити цей період */
      var tk = PCk === 'cycle' ? (x.mon ? 'month' : 'week') : 'day'; if (PCk === 'tl') tk = 'day'; var mid = x.from + (x.to - x.from) / 2, ro = 0;
      for (; ro > -400; ro--) { var r = periodRange(tk, ro); if (mid >= r.from && mid < r.to) break; }
      RP = tk; RO = ro; renderReport(); window.scrollTo(0, 0); return;
    }
    pcShow(i);
  }
  function pcShow(i) {
    var x = PC[i]; if (!x) return; if (!x.L) x.L = ptsIn(x.from, x.to);
    PCsel = i; document.querySelectorAll('.pc-bar').forEach(function (b, j) { b.classList.toggle('sel', j === i); });
    var by = {}; x.L.forEach(function (p) { by[p.createdBy] = (by[p.createdBy] || 0) + 1; });
    var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).slice(0, 3).map(function (id) { return esc(id === me().id ? 'я' : (knownName(id) || 'колега').split(' ')[0]) + ' ' + by[id]; });
    var t = document.getElementById('pc-tip'); if (t) t.innerHTML = '<b>' + esc(x.full) + ' · ' + fmt(x.n) + ' ' + plural(x.n, 'точка', 'точки', 'точок') + '</b>' + (top.length ? ' · ' + top.join(', ') : '') + '<br><span class="mute">Натисніть ще раз, щоб відкрити ' + (PCk === 'cycle' ? (x.mon ? 'цей місяць' : 'цей тиждень') : 'цей день') + '</span>';
  }
  /* хто в аналітиці: показати/сховати (лише на цьому телефоні) і «це та сама людина» (для всіх) */
  function allPeople() {
    var ids = [me().id].concat(Object.keys(S.meta.peers || {}), Object.keys(S.meta.names || {}), Object.keys(S.meta.ghFiles || {}).map(function (k) { return (S.meta.ghFiles[k] || {}).id; }), Object.keys(S.meta.alias || {}));
    var cnt = {}; S.points.forEach(function (p) { if (p.createdBy) { ids.push(p.createdBy); cnt[p.createdBy] = (cnt[p.createdBy] || 0) + 1; } });
    var seen = {}, out = []; ids.forEach(function (id) { if (id && !seen[id]) { seen[id] = 1; out.push({ id: id, n: cnt[id] || 0 }); } }); return out;
  }
  /* разове правило: «А А» — це Петро Масалов (вхід під іншим іменем). Зливаємо за іменами, спільно для всіх телефонів */
  function autoAlias() {
    if (autoAlias.t && Date.now() - autoAlias.t < 60000) return; autoAlias.t = Date.now();
    var A = S.meta.alias || {}, P = allPeople(), nm = function (id) { return String(((S.meta.peers || {})[id] || {}).name || (S.meta.names || {})[id] || knownName(id) || '').toLowerCase().replace(/a/g, 'а').replace(/[.\s]+/g, ' ').trim(); };
    var aa = P.filter(function (x) { return !A[x.id] && x.id !== me().id && (nm(x.id) === 'а а' || nm(x.id) === 'аа'); }), pe = P.filter(function (x) { return !A[x.id] && x.id !== me().id && /масалов/.test(nm(x.id)); });
    if (!aa.length || !pe.length) return;
    pe.sort(function (a, b) { return b.n - a.n; }); var to = pe[0].id, A2 = Object.assign({}, A), ch = false;
    aa.concat(pe.slice(1)).forEach(function (x) { if (x.id !== to && !A2[x.id]) { A2[x.id] = to; ch = true; } });
    if (ch) shareSet('alias', A2).then(function () { scheduleSync(); });
  }
  function peopleSheet() {
    var old = document.getElementById('ppl-ov'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'ppl-ov'; ov.className = 'qa-ov';
    var nm = function (id) { return id === me().id ? (me().name || 'я') + ' (я)' : (S.meta.alias || {})[id] ? ((S.meta.peers || {})[id] || {}).name || (S.meta.names || {})[id] || 'Контролер ' + id : whoName(id); };
    var draw = function () {
      var P = allPeople(), AH = S.meta.anaHide || {}, AL = S.meta.alias || {};
      ov.innerHTML = '<div class="qa-sheet"><div class="between"><b style="font-size:19px">Хто в аналітиці</b><button class="iconbtn" data-pp="close" style="box-shadow:none;background:#F4F4F5">' + icon('close', 20, 2.4) + '</button></div>' +
        '<span class="small mute">Сховані не видаляються: їхні точки лишаються на карті й у загальних цифрах. «Об\'єднати» — якщо одна людина входила під різними іменами.</span>' +
        P.filter(function (x) { return !AL[x.id]; }).map(function (x) {
          var al = P.filter(function (y) { return AL[y.id] && canon(y.id) === x.id; }), me0 = x.id === me().id, on = !AH[x.id];
          return '<div class="ppl-row"><div class="col" style="flex:1;min-width:0;gap:2px"><b>' + esc(nm(x.id)) + '</b><span class="small mute">' + fmt(x.n + al.reduce(function (a, y) { return a + y.n; }, 0)) + ' точок' + (al.length ? ' · разом з: ' + al.map(function (y) { return esc(nm(y.id)); }).join(', ') : '') + '</span>' +
            '<span class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">' + (me0 ? '' : '<button class="chip" data-pp="merge" data-v="' + esc(x.id) + '" style="height:30px;font-size:12px">Об\'єднати з…</button>') + al.map(function (y) { return '<button class="chip" data-pp="unmerge" data-v="' + esc(y.id) + '" style="height:30px;font-size:12px">Роз\'єднати ' + esc(nm(y.id)) + '</button>'; }).join('') + '</span></div>' +
            (me0 ? '' : '<button class="sw' + (on ? ' on' : '') + '" data-pp="vis" data-v="' + esc(x.id) + '" aria-label="Показувати в аналітиці" aria-pressed="' + on + '"></button>') + '</div>';
        }).join('') + '</div>';
    };
    ov.addEventListener('click', function (e) {
      if (e.target === ov) { ov.remove(); return renderReport(); }
      var b = e.target.closest('[data-pp]'); if (!b) return; var k = b.getAttribute('data-pp'), id = b.getAttribute('data-v');
      if (k === 'close') { ov.remove(); return renderReport(); }
      if (k === 'vis') { var h = Object.assign({}, S.meta.anaHide || {}); if (h[id]) delete h[id]; else h[id] = 1; return setMeta('anaHide', h).then(draw); }
      if (k === 'unmerge') { var a1 = Object.assign({}, S.meta.alias || {}); delete a1[id]; return shareSet('alias', a1).then(function () { toast('Роз\'єднано'); draw(); }); }
      if (k === 'merge') {
        var others = allPeople().filter(function (y) { return y.id !== id && !(S.meta.alias || {})[y.id] && canon(y.id) !== id; });
        openSheet('«' + nm(id) + '» — це та сама людина, що й…', others.map(function (y) { return { v: y.id, l: nm(y.id), sub: fmt(y.n) + ' точок' }; }), '', function (to) {
          if (!to) return; var a2 = Object.assign({}, S.meta.alias || {});
          /* основним лишаємо того, хто має справжнє ім'я/більше точок — того, кого вибрали */
          a2[id] = to; Object.keys(a2).forEach(function (k2) { if (a2[k2] === id) a2[k2] = to; });
          shareSet('alias', a2).then(function () { toast('Об\'єднано з «' + nm(to) + '»'); draw(); });
        });
      }
    });
    draw(); document.body.appendChild(ov);
  }
  function renderReport() {
    autoAlias();
    var R = reportData(RP), pr = periodRange(RP, RO), mid = me().id;
    var newP = ptsIn(pr.from, pr.to), c = counts(newP);
    /* порівняння з попереднім таким самим періодом */
    var prev = RP === 'cycle' ? null : (function () { var q = periodRange(RP, RO - 1); return ptsIn(q.from, q.to).length; })();
    var prevLab = ({ day: RO === 0 ? 'учора' : 'попереднього дня', week: 'минулого тижня', month: 'минулого місяця' })[RP];
    var seg = function (s) { return '<span style="flex:' + c[s] + ' 1 0;min-width:' + (c[s] ? 3 : 0) + 'px;background:' + (s === 'n' ? '#fff;box-sizing:border-box;border:1.5px solid #A1A1AA' : ST[s].color) + '"></span>'; };
    var ar = function (dir, on) { return '<button class="rnav" data-act="ro" data-v="' + dir + '" aria-label="' + (dir < 0 ? 'Попередній період' : 'Наступний період') + '"' + (on ? '' : ' disabled') + '>' + icon(dir < 0 ? 'back' : 'right', 18, 2.4) + '</button>'; };
    /* хто скільки вніс — рейтинг за новими точками; мій рядок завжди є */
    var who = R.who.slice(), seen = {}; who.forEach(function (w) { seen[w.id] = 1; });
    /* усі відомі колеги, навіть без точок за період — щоб ніхто не «зникав» з рейтингу */
    var known = [mid].concat(Object.keys(S.meta.peers || {}), Object.keys(S.meta.names || {}), Object.keys(S.meta.ghFiles || {}).map(function (k) { return (S.meta.ghFiles[k] || {}).id; }));
    S.points.forEach(function (p) { if (p.createdBy) known.push(p.createdBy); });
    known.forEach(function (id) { id = canon(id); if (id && !seen[id]) { seen[id] = 1; who.push({ id: id, v: 0, ok: 0, pts: 0, miss: 0, note: 0 }); } });
    var AH = S.meta.anaHide || {}, hidN = who.filter(function (w) { return AH[w.id] && w.id !== mid; }).length; who = who.filter(function (w) { return !AH[w.id] || w.id === mid; });
    who.sort(function (a, b) { return b.pts - a.pts || b.v - a.v || (a.id === mid ? -1 : b.id === mid ? 1 : ukSort(whoName(a.id), whoName(b.id))); });
    var mxW = Math.max(1, Math.max.apply(null, who.map(function (w) { return w.pts; })));
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><h1 class="h1" style="font-size:24px">Аналітика</h1></div>' +
      '<div class="col" style="gap:6px"><div class="seg" style="align-self:flex-start">' + [['day', 'День'], ['week', 'Тиждень'], ['month', 'Місяць'], ['cycle', 'Більше']].map(function (x) { return '<button data-act="rp" data-v="' + x[0] + '" class="' + (RP === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (RP === 'cycle' ? '<div class="rng">' + [[90, '3 міс.'], [180, '6 міс.'], [365, 'Рік'], [0, 'Увесь час']].map(function (x) { return '<button class="chip' + (!RANGE.from && RANGE.days === x[0] ? ' on' : '') + '" data-act="rng" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
        '<button class="chip' + (RANGE.from ? ' on' : '') + '" data-act="rngOwn">' + icon('cal', 14, 2.2) + (RANGE.from ? esc(periodRange('cycle').lab) : 'Свої дати') + '</button></div>' +
        (S.rngOwn ? '<div class="rng-own"><label>з <input type="date" id="rg-f" value="' + (RANGE.from ? new Date(RANGE.from).toISOString().slice(0, 10) : '') + '"></label><label>по <input type="date" id="rg-t" value="' + (RANGE.to ? new Date(RANGE.to - 864e5).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)) + '"></label><button class="chip on" data-act="rngApply">Показати</button></div>' : '') : '') +
      (RP === 'cycle' ? '' : '<div class="rnavrow">' + ar(-1, RO > -60) + '<b>' + esc(pr.lab) + '</b>' + ar(1, RO < 0) + '</div>') + '</div>' +
      /* 1. головне — скільки нанесли */
      '<div class="card" style="gap:12px"><span class="small mute" style="font-size:14px">Нанесено на карту' + (RP === 'cycle' ? ' · ' + esc(pr.lab.toLowerCase()) : '') + '</span>' +
        '<div class="between" style="align-items:flex-end"><b style="font-size:40px;line-height:1">+' + fmt(newP.length) + ' <span class="mute" style="font-size:17px;font-weight:600">' + plural(newP.length, 'точка', 'точки', 'точок') + '</span></b>' +
        (prev != null ? '<span class="small" style="text-align:right;font-weight:700;color:' + (newP.length >= prev ? '#15803D' : '#A1A1AA') + '">' + prevLab + '<br>+' + fmt(prev) + '</span>' : '') + '</div>' +
        (newP.length ? '<div class="bar" style="height:12px">' + ST_ORDER.map(seg).join('') + '</div>' +
          '<div class="rleg">' + ST_ORDER.filter(function (s2) { return c[s2]; }).map(function (s2) { return '<span>' + dotHtml(s2) + '<b>' + c[s2] + '</b><i>' + ST[s2].label.toLowerCase() + '</i></span>'; }).join('') + '</div>' : '') +
      '</div>' +
      /* 2. хто скільки вніс */
      '<div class="card" style="gap:2px"><div class="between" style="padding-bottom:6px;gap:10px;flex-wrap:nowrap"><div class="h2" style="font-size:17px;white-space:nowrap">Хто скільки вніс</div><button class="chip ppl-btn" data-act="anaPeople" aria-label="Хто в списку">' + icon('gear', 15) + 'Список' + (hidN ? '<span class="ppl-n">−' + hidN + '</span>' : '') + '</button></div>' + who.map(function (w) {
        var my = w.id === mid;
        return '<button class="wrow" data-act="whoMap" data-v="' + esc(w.id) + '"><div class="between"><span class="row" style="gap:8px;min-width:0"><b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(my ? (me().name || 'Я') : whoName(w.id)) + '</b>' + (my ? '<span class="me-tag dk">я</span>' : '') + '</span><span class="row" style="gap:6px"><b style="font-size:18px">' + fmt(w.pts) + '</b>' + icon('right', 14, 2.4) + '</span></div>' +
          (w.pts || w.v ? '<span class="wbar"><span style="width:' + (w.pts / mxW * 100) + '%;background:' + (my ? '#111' : '#A1A1AA') + '"></span></span>' : '<span class="small mute" style="margin-top:-4px">за цей період точок немає</span>') + '</button>';
      }).join('') +
      (R.who.filter(function (w) { return w.id !== mid; }).length ? '' : '<div class="small mute" style="padding-top:8px">Колеги з\'являються після синхронізації («Я» → «Синхронізація»).</div>') + '</div>' +
      /* 3. по днях */
      (RP === 'day' ? '' : '<div class="card"><div class="h2" style="font-size:17px">' + ({ week: 'Точки по днях', month: 'Точки по днях', cycle: (function () { var p0 = periodRange('cycle'); return (Math.min(p0.to, Date.now()) - p0.from) / 864e5 > 215 ? 'Точки по місяцях' : 'Точки по тижнях'; })() })[RP] + '</div>' + ptsChart(RP) + '</div>') +
      /* 4. обхід — компактно; без відміток лише один рядок */
      (R.total ? '<div class="card" style="gap:10px"><div class="between"><div class="h2" style="font-size:17px">Обхід</div><span class="small mute">днів: ' + R.days + '</span></div>' +
          '<div class="grid2" style="gap:10px 14px">' + [[R.total, 'адрес пройдено'], [R.ok, 'зчитано · ' + pct(R.ok, R.total) + '%'], [R.none || 0, 'нема доступу'], [R.note || 0, 'записок']].map(function (x) { return '<div class="col" style="gap:0"><b style="font-size:22px">' + fmt(x[0]) + '</b><span class="small mute">' + x[1] + '</span></div>'; }).join('') + '</div></div>'
        : '<div class="card" style="padding:14px 16px"><div class="between"><b>Обхід</b><span class="small mute">показників не знімали</span></div></div>') +
      '<button class="btn" data-act="shareReport">Надіслати звіт</button>' +
      '<button class="linkbtn rlink" data-act="csvVisits">Журнал у Excel</button>' +
      '</div>' + tabs('villages');
    bindScrub();
  }
  /* стрічка днів: після відкриття — прокрутити так, щоб вибраний період був праворуч */
  function bindScrub() {
    var sc = document.getElementById('tl-scroll'); if (!sc) return;
    var last = -1; PC.forEach(function (x, i) { if (x.inP) last = i; });
    sc.scrollLeft = Math.max(0, (last + 1) * 40 - sc.clientWidth + 8);
  }


  function reportText() {
    var R = reportData(RP), st = planStats(), cv = coverage(), L = RO ? periodRange(RP, RO).lab.toLowerCase() : ({ day: 'сьогодні ' + dt(Date.now()), week: 'тиждень', month: monthName().toLowerCase(), cycle: 'останні ' + NORM() + ' днів' })[RP];
    return ['Звіт контролера' + (me().name ? ' ' + me().name : '') + ' · ' + L,
      'Адрес пройдено: ' + R.total + ', зчитано: ' + R.ok + ' (' + pct(R.ok, R.total) + '%)',
      'Візитів (залишено записок): ' + (R.note || 0) + (R.noteOk ? ', з них уже передали показник: ' + R.noteOk : ''),
      'Нема доступу: ' + ((R.none || 0) + (R.blocked || 0)) + ', не живуть: ' + (R.empty || 0),
      'Нових точок на карті: ' + (R.pts || 0) + (R.who.filter(function (w) { return w.pts; }).length > 1 ? ' (' + R.who.filter(function (w) { return w.pts; }).map(function (w) { return whoName(w.id) + ' ' + w.pts; }).join(', ') + ')' : ''),
      'Днів: ' + R.days + ', в середньому ' + (R.days ? Math.round(R.total / R.days) : 0) + ' адрес/день',
      st ? 'План ' + monthName().toLowerCase() + ': ' + pct(st.done, st.act) + '%, залишилось ' + st.left + ' адрес, ' + st.days + ' роб. днів' : '',
      'Локації на карті: ' + fmt(cv.placed) + ' з ' + fmt(cv.total) + ' (' + pct(cv.placed, cv.total) + '%)'].filter(Boolean).join('\n');
  }
  function shareReport() {
    var t = reportText();
    if (navigator.share) navigator.share({ text: t }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Звіт скопійовано'); });
    else toast(t);
  }

  /* ---------- Карта ---------- */
  var map = null, mapReady = false, mapMode = 'route';
  function showMap(on) {
    var el = $('#map');
    if (!el) { el = document.createElement('div'); el.id = 'map'; document.body.insertBefore(el, app); }
    el.style.display = on ? 'block' : 'none';
    if (on && !map) initMap();
    if (on && map) setTimeout(function () { map.resize(); }, 30);
    if (map && map.__syncComp) map.__syncComp();
  }
  function initMap() {
    var start = centroid(villagePoints().length ? villagePoints() : Array.from(S.points.values()));
    map = new maplibregl.Map({ container: 'map', style: MAP_STYLE(S.meta.layer || 'scheme'), center: [start.lon, start.lat], zoom: 15.5,
      attributionControl: { compact: true }, pitchWithRotate: false, dragRotate: true, touchPitch: false, maxPitch: 0 });
    /* обертання двома пальцями (і правою кнопкою миші); нахил вимкнено. Коли карту повернуто — з'являється компас, тап повертає північ угору */
    var comp = document.createElement('button'); comp.className = 'compass'; comp.setAttribute('aria-label', 'Північ угору');
    comp.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M12 2l4 10h-8z" fill="#DC2626"/><path d="M12 22l-4-10h8z" fill="#A1A1AA"/></svg>';
    comp.onclick = function () { map.easeTo({ bearing: 0, duration: 400 }); };
    document.body.appendChild(comp);
    var syncComp = function () {
      var bng = map.getBearing(), vis = Math.abs(bng) > 1 && document.getElementById('map').style.display !== 'none';
      comp.style.display = vis ? 'flex' : 'none'; comp.firstChild.style.transform = 'rotate(' + (-bng) + 'deg)';
    };
    map.on('idle', harvestStreets);
    map.on('rotate', syncComp); map.on('moveend', syncComp); syncComp(); map.__syncComp = syncComp;
    map.on('style.load', addLayers);
    /* супутник «відвалювався» після згортання: запити тайлів, що впали у фоні, карта більше не повторює,
       а Android може скинути графіку (WebGL). Перезавантажуємо тайли супутника при поверненні, появі мережі,
       відновленні графіки та після помилок тайлів */
    map.on('error', function (e) { if (e && e.sourceId === 'esri') refreshSat(false, 8000); });
    /* MapLibre після відновлення графіки плутає текстури (замість супутника — значки з карти), тому карту створюємо заново */
    map.on('webglcontextrestored', function () { if (thisMap !== map) return; ctxLost = true; if (document.visibilityState === 'visible') setTimeout(mapWake, 200); });
    var thisMap = map; map.getCanvas().addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); if (thisMap === map) ctxLost = true; }, false);
    /* підстраховка: якщо після зміни шару наші точки зникли, повертаємо їх */
    map.on('styledata', function () { if (map.isStyleLoaded() && !map.getLayer('pts')) addLayers(); });
    map.on('click', function (e) {
      if (mapMode !== 'route' && mapMode !== 'all') return;
      if (Date.now() - (S.dragEnd || 0) < 500) return;
      if (S.bulk) { S.bulk.c = { lat: e.lngLat.lat, lon: e.lngLat.lng }; bulkDraw(); return; }
      var x = e.point.x, y = e.point.y;
      var hl = ['pts', 'pts-pin'].filter(function (l) { return map.getLayer(l); });
      var hit = hl.length ? map.queryRenderedFeatures([[x - 14, y - 14], [x + 14, y + 14]], { layers: hl }) : [];
      if (S.adding) { startAdd(e.lngLat, e.point); return; }
      if (hit.length) { selPoint(hit[0].properties.id); return; }
      if (allOpen()) { setMeta('allMin', true); renderAll.fitNext = false; render(); return; }
      /* простий режим: точку не ставимо тапом навмання — лише «Я біля будинку» */
      if (S.meta.simple) { bigAsk({ title: 'Нова адреса', text: 'Станьте біля будинку і натисніть «Я біля будинку». Точка стане там, де ви стоїте.', a: 'Я біля будинку', b: 'Закрити' }).then(function (r) { if (r === 'a') hereAct(); }); return; }
      startAdd(e.lngLat, e.point);
    });
    /* ПЕРЕТЯГУВАННЯ ТОЧКИ: затиснути точку ~0,6 с → вона «піднімається» над пальцем і їде за ним; відпустити — стає там.
       Вістря шпильки — трохи вище пальця, щоб було видно, куди ставимо. Після — «Скасувати» на 6 с */
    (function () {
      var LIFT = 46, tmr = null, cand = null, drag = null;
      var hitAt = function (pt) { var hl = ['pts', 'pts-pin'].filter(function (l) { return map.getLayer(l); }); var h = hl.length ? map.queryRenderedFeatures([[pt.x - 14, pt.y - 14], [pt.x + 14, pt.y + 14]], { layers: hl }) : []; return h.length ? h[0].properties.id : null; };
      var dragSrc = function (ll) { var fc = { type: 'FeatureCollection', features: ll ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [ll.lng, ll.lat] }, properties: { c: drag ? drag.col : '#111111' } }] : [] };
        if (!map.getSource('drag')) { map.addSource('drag', { type: 'geojson', data: fc }); map.addLayer({ id: 'drag-pin', type: 'symbol', source: 'drag', layout: { 'icon-image': ['concat', 'pinS-', ['get', 'c']], 'icon-anchor': 'bottom', 'icon-size': 1.35, 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
          map.addLayer({ id: 'drag-dot', type: 'circle', source: 'drag', paint: { 'circle-radius': 4, 'circle-color': '#111', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } }); }
        else map.getSource('drag').setData(fc); };
      /* точне перетягування: точка зсувається рівно на стільки, на скільки зсунувся палець (без стрибка вгору) */
      var tipLL = function (pt) { return drag ? map.unproject([drag.op.x + pt.x - drag.sx, drag.op.y + pt.y - drag.sy - LIFT]) : map.unproject([pt.x, pt.y - LIFT]); };
      var cancel = function () { clearTimeout(tmr); tmr = null; cand = null; };
      var start = function (e) {
        if (S.meta.simple || S.bulk || S.adding || (mapMode !== 'route' && mapMode !== 'all')) return;
        if (e.originalEvent && e.originalEvent.touches && e.originalEvent.touches.length > 1) return cancel();
        var id = hitAt(e.point); if (!id) return;
        cand = { id: id, x: e.point.x, y: e.point.y };
        clearTimeout(tmr); tmr = setTimeout(function () {
          var p = S.points.get(cand && cand.id); if (!p) return;
          drag = { p: p, sx: cand.x, sy: cand.y, op: map.project([p.lon, p.lat]), last: { x: cand.x, y: cand.y }, from: { lat: p.lat, lon: p.lon }, col: isJur(p) ? '#7C3AED' : ({ g: '#16A34A', y: '#F59E0B', r: '#DC2626' })[p.status] || '#FFFFFF' };
          map.dragPan.disable(); if (navigator.vibrate) navigator.vibrate(35);
          S.dragId = p.id; updateMap(); dragSrc(tipLL({ x: cand.x, y: cand.y })); toast('Тягніть точку і відпустіть там, де вона має бути');
        }, 600);
      };
      var move = function (e) {
        if (drag) { if (e.originalEvent && e.originalEvent.preventDefault) e.originalEvent.preventDefault(); drag.last = { x: e.point.x, y: e.point.y }; dragSrc(tipLL(e.point)); return; }
        if (cand && (Math.abs(e.point.x - cand.x) > 10 || Math.abs(e.point.y - cand.y) > 10)) cancel();
      };
      var end = function (e) {
        cancel(); if (!drag) return;
        var d = drag, p = d.p, ll = tipLL(d.last), px = Math.hypot(d.last.x - d.sx, d.last.y - d.sy); drag = null; S.dragId = null; S.dragEnd = Date.now();
        map.dragPan.enable(); dragSrc(null);
        var moved = dist({ lat: ll.lat, lon: ll.lng }, d.from); if (px < 1) { updateMap(); return; }
        p.prevPos = { lat: d.from.lat, lon: d.from.lon, src: p.src || '', ts: p.bound || null };
        p.lat = +ll.lat.toFixed(7); p.lon = +ll.lng.toFixed(7); p.acc = null; p.src = 'перетягнуто на карті'; p.bound = Date.now();
        S.route = null; savePoint(p).then(function () { updateMap(); if (S.sel === p.id) renderSheet();
          undoBar('Точку пересунуто на ' + (moved < 1 ? Math.max(1, Math.round(moved * 100)) + ' см' : fdist(moved)), function () { p.lat = d.from.lat; p.lon = d.from.lon; p.src = p.prevPos.src; p.bound = p.prevPos.ts; delete p.prevPos; S.route = null; savePoint(p).then(function () { updateMap(); toast('Повернуто на місце'); }); }); });
      };
      map.on('touchstart', start); map.on('mousedown', start);
      map.on('touchmove', move); map.on('mousemove', move);
      map.on('touchend', end); map.on('mouseup', end); map.on('touchcancel', function () { cancel(); if (drag) { drag = null; S.dragId = null; map.dragPan.enable(); dragSrc(null); updateMap(); } });
      map.getCanvas().addEventListener('contextmenu', function (ev) { if (cand || drag) ev.preventDefault(); });
    })();
    map.on('movestart', function (e) { if (e.originalEvent) S.moved = true; });
    map.on('moveend', function () { if (mapMode === 'bind' && S.moved && $('#bindBtn')) $('#bindBtn').disabled = false; });
    map.on('error', function (e) { if (e && e.error && !/Failed to fetch|NetworkError|AJAXError/.test(e.error.message)) console.warn('map', e.error.message); });
  }
  /* Після згортання Android часто скидає графіку (WebGL): точки малюються заново, а вже завантажені тайли
     супутника і схеми — ні, лишається порожній сірий фон. Раніше перезавантаження робилось лише з інтернетом,
     тож без мережі карта лишалась порожньою. Тепер тайли перечитуються завжди (без мережі — зі збереженого),
     а якщо графіка так і не відновилась — карта створюється заново на тому ж місці */
  function reloadTiles() {
    if (!map) return;
    try { var sc = map.style && map.style.sourceCaches; ['esri', 'osm'].forEach(function (k) { if (sc && sc[k] && sc[k].reload) sc[k].reload(); }); map.triggerRepaint(); }
    catch (x) { try { mapReady = false; map.setStyle(MAP_STYLE(S.meta.layer || 'scheme'), { diff: false }); } catch (y) {} }
  }
  function rebuildMap() {
    if (!map) return;
    var c = map.getCenter(), z = map.getZoom(), bg = map.getBearing();
    var old = map; map = null; try { old.remove(); } catch (x) {}
    Array.prototype.forEach.call(document.querySelectorAll('.compass'), function (e) { e.remove(); });
    map = null; mapReady = false; var el = $('#map'); if (el) el.innerHTML = '';
    initMap(); map.jumpTo({ center: c, zoom: z, bearing: bg });
    map.once('style.load', function () { setTimeout(render, 50); });
  }
  /* Повернення в застосунок: якщо Android забирав графіку — карта створюється заново на тому ж місці (чисто, без
     залишків старих текстур). Якщо графіка ціла — нічого не перечитуємо (перечитування без мережі стирало
     вже показаний супутник і лишало схему), лише з інтернетом підтягуємо супутник, як раніше */
  var ctxLost = false, rebuilding = false;
  function mapWake() {
    if (!map) return;
    var gl = map.painter && map.painter.context && map.painter.context.gl;
    if (ctxLost || (gl && gl.isContextLost && gl.isContextLost())) {
      if (rebuilding) return; rebuilding = true;
      setTimeout(function () { rebuilding = false; ctxLost = false; if (map && $('#map')) rebuildMap(); }, 300);
      return;
    }
    refreshSat(true, 400);
  }
  var satT = 0, satTimer = null;
  function refreshSat(force, delay) {
    if (!map || (S.meta.layer || 'scheme') !== 'sat' || !navigator.onLine) return;
    clearTimeout(satTimer);
    satTimer = setTimeout(function () {
      if (!force && Date.now() - satT < 10000) return; satT = Date.now();
      try { var src = map.getSource('esri'); if (src && src.setTiles) src.setTiles(MAP_STYLE('sat').sources.esri.tiles.slice()); map.triggerRepaint(); }
      catch (x) { try { map.setStyle(MAP_STYLE('sat')); } catch (y) {} }
    }, delay || 300);
  }
  /* наближено (з цього масштабу) точки — шпильки з номером будинку */
  var PIN_Z = 17;
  /* шпилька як у макеті: кругла голівка + вістря під 45° (повернутий квадрат із заокругленими кутами), товста біла обводка */
  function pinImg(id) {
    var m = /^pin(G?)(S?)-(.*)$/.exec(id), grn = !!m[1], sel = !!m[2], col = m[3], n = col.toUpperCase() === '#FFFFFF';
    var R = 39, B = sel ? 7 : 6, cx = R + B, cy = R + B, tip = cy + R * Math.SQRT2, W = 2 * (R + B), H = Math.ceil(tip + B * 1.6);
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    /* показник цього циклу знято: та сама шпилька (номер і колір статусу), але з зеленим контуром; загальний розмір той самий */
    var E = grn ? 8 : 0, r = R - E;
    var path = function () { g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.25); g.lineTo(cx, cy + r * Math.SQRT2); g.closePath(); };
    g.lineJoin = 'miter';
    if (grn) { path(); g.lineWidth = (B + E) * 2; g.strokeStyle = '#16A34A'; g.stroke(); }
    path(); g.lineWidth = B * 2; g.strokeStyle = sel ? '#111111' : n && !grn ? '#A1A1AA' : '#FFFFFF'; g.stroke();
    path(); g.fillStyle = col; g.fill();
    map.addImage(id, g.getImageData(0, 0, W, H), { pixelRatio: 3 });
  }
  function badgeImgs() {
    var mkb = function (name, bg, draw) {
      if (map.hasImage(name)) return; var c = document.createElement('canvas'); c.width = c.height = 72; var g = c.getContext('2d'); g.scale(72 / 66, 72 / 66); g.translate(6, 6);
      g.beginPath(); g.arc(27, 27, 27, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(27, 27, 21, 0, Math.PI * 2); g.fillStyle = bg; g.fill();
      g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'; draw(g);
      map.addImage(name, g.getImageData(0, 0, 72, 72), { pixelRatio: 3 });
    };
    var bang = function (g) { g.lineWidth = 5; g.beginPath(); g.moveTo(27, 15); g.lineTo(27, 30); g.stroke(); g.beginPath(); g.arc(27, 38, 2.8, 0, Math.PI * 2); g.fill(); };
    mkb('b-bad', '#DC2626', bang);
    mkb('b-ruin', '#DC2626', function (g) { g.lineWidth = 3.5; g.beginPath(); g.moveTo(27, 13); g.lineTo(40, 37); g.lineTo(14, 37); g.closePath(); g.stroke(); g.lineWidth = 3.5; g.beginPath(); g.moveTo(27, 21); g.lineTo(27, 28); g.stroke(); g.beginPath(); g.arc(27, 32.5, 1.8, 0, Math.PI * 2); g.fill(); });
    mkb('b-dog', '#DC2626', function (g) { g.beginPath(); g.ellipse(27, 32, 7.5, 6.3, 0, 0, Math.PI * 2); g.fill(); [[17.5, 23.5, 3], [23, 17.5, 3.1], [31, 17.5, 3.1], [36.5, 23.5, 3]].forEach(function (t) { g.beginPath(); g.arc(t[0], t[1], t[2], 0, Math.PI * 2); g.fill(); }); });
    mkb('b-cam', '#DC2626', function (g) { g.beginPath(); g.roundRect ? g.roundRect(14, 19, 26, 18, 4) : g.rect(14, 19, 26, 18); g.fill(); g.beginPath(); g.rect(22, 15, 10, 5); g.fill(); g.beginPath(); g.arc(27, 28, 5, 0, Math.PI * 2); g.fillStyle = '#DC2626'; g.fill(); });
    mkb('b-bio', '#B91C1C', function (g) { g.lineWidth = 3; [[27, 20], [21, 31], [33, 31]].forEach(function (q) { g.beginPath(); g.arc(q[0], q[1], 6.5, 0, Math.PI * 2); g.stroke(); }); });
    mkb('b-theft', '#DC2626', function (g) { g.lineWidth = 0; g.beginPath(); g.moveTo(30, 12); g.lineTo(18, 30); g.lineTo(26, 30); g.lineTo(23, 42); g.lineTo(36, 24); g.lineTo(28, 24); g.closePath(); g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#DC2626'; g.beginPath(); g.moveTo(14, 14); g.lineTo(40, 40); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(16, 13); g.lineTo(41, 38); g.stroke(); });
    mkb('b-off', '#111111', function (g) { g.lineWidth = 4; g.beginPath(); g.arc(27, 29, 9, -Math.PI * 0.3, Math.PI * 1.3); g.stroke(); g.beginPath(); g.moveTo(27, 15); g.lineTo(27, 26); g.stroke(); });
    /* решта приміток — ті самі символи, що в tagIco (сітка 36×36) */
    var ln = function (name, d) { mkb(name, '#111111', function (g) { g.translate(27, 27); g.scale(1.25, 1.25); g.translate(-18, -18); g.lineWidth = 2.6; g.stroke(new Path2D(d)); }); };
    ln('b-eve', 'M26 18a8 8 0 1 1-16 0a8 8 0 1 1 16 0M18 13v5l3 2');
    ln('b-wk', 'M10 12h16v14h-16zM10 17h16M14 9.5v4M22 9.5v4');
    ln('b-owner', 'M22 14a4 4 0 1 1-8 0a4 4 0 1 1 8 0M10.5 27c1-4.5 4-7 7.5-7s6.5 2.5 7.5 7');
    ln('b-call', 'M13 10l3 4-2 2c1 3 3 5 6 6l2-2 4 3-2 3c-7 0-13-6-13-13z');
    ln('b-summer', 'M22.5 18a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M18 8.5v2M18 25.5v2M8.5 18h2M25.5 18h2M11.3 11.3l1.4 1.4M23.3 23.3l1.4 1.4M11.3 24.7l1.4-1.4M23.3 12.7l1.4-1.4');
    ln('b-facade', 'M10.5 26V17l7.5-6.5 7.5 6.5v9z');
  }
  function addLayers() {
    mapReady = true;
    badgeImgs();
    if (!addLayers.hooked) { addLayers.hooked = map; } 
    if (addLayers.hooked !== map || !map.__pinHook) { map.__pinHook = true; addLayers.hooked = map; map.on('styleimagemissing', function (e) { if (e.id && /^pinG?S?-/.test(e.id) && !map.hasImage(e.id)) pinImg(e.id); }); }
    if (!map.getSource('route')) {
      map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('pts', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('me', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addSource('lbl', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    }
    /* межа обраного села (OpenStreetMap): тонкий червоний штрих-пунктир з білою обводкою, під маршрутом і точками */
    if (!map.getSource('vbound')) map.addSource('vbound', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'vbound-case', type: 'line', source: 'vbound', layout: { 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 4.5, 'line-opacity': 0.85 } });
    map.addLayer({ id: 'vbound', type: 'line', source: 'vbound', layout: { 'line-join': 'round' }, paint: { 'line-color': '#DC2626', 'line-width': 2.2, 'line-dasharray': [5, 2, 1, 2] } });
    map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 7 } });
    map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#111111', 'line-width': 3.5 } });
    map.addLayer({ id: 'pts', type: 'circle', source: 'pts', maxzoom: PIN_Z, paint: {
      'circle-radius': ['case', ['has', 'vr'], 0, ['==', ['get', 'sel'], true], 14, ['>', ['get', 'num'], 0], 10, 6],
      /* коло — ще не був; відвідані малює шар pts-v квадратами, коло під ними ховаємо */
      'circle-color': ['case', ['has', 'col'], ['get', 'col'], ['==', ['get', 'jur'], true], '#7C3AED', ['match', ['get', 'st'], 'g', '#16A34A', 'y', '#F59E0B', 'r', '#DC2626', '#FFFFFF']],
      'circle-stroke-color': ['case', ['==', ['get', 'sel'], true], '#111111', ['==', ['get', 'rd'], true], '#16A34A', ['has', 'vr'], '#FFFFFF', ['==', ['get', 'st'], 'n'], '#A1A1AA', '#FFFFFF'],
      'circle-stroke-width': ['case', ['==', ['get', 'sel'], true], 3, ['==', ['get', 'rd'], true], 3.5, 2],
      'circle-opacity': ['case', ['==', ['get', 'dim'], true], 0.12, ['==', ['get', 'fa'], true], 0.35, 1], 'circle-stroke-opacity': ['case', ['==', ['get', 'dim'], true], 0.12, ['==', ['get', 'fa'], true], 0.35, 1] } });
    /* відвідані цього місяця — квадрат замість кола: синій з ✓ — показник знято; білий із синьою рамкою — був без показника.
       Малюємо самі (canvas), щоб не залежати від шрифтів карти без інтернету */
    var mk = function (name, fill, border, check) {
      if (map.hasImage(name)) return;
      var n = 60, c = document.createElement('canvas'); c.width = c.height = n; var g = c.getContext('2d');
      var rr = function (x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
      rr(4, 4, n - 8, n - 8, 12); g.fillStyle = '#FFFFFF'; g.fill();
      rr(9, 9, n - 18, n - 18, 8); g.fillStyle = fill; g.fill(); g.lineWidth = 6; g.strokeStyle = border; g.stroke();
      if (check) { g.strokeStyle = '#FFFFFF'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(19, 31); g.lineTo(27, 39); g.lineTo(42, 22); g.stroke(); }
      map.addImage(name, g.getImageData(0, 0, n, n), { pixelRatio: 3 });
    };
    if (!map.hasImage('v-off')) { var oc = document.createElement('canvas'); oc.width = oc.height = 33; var og = oc.getContext('2d');
      og.beginPath(); og.arc(16.5, 16.5, 14, 0, Math.PI * 2); og.fillStyle = '#111'; og.fill(); og.lineWidth = 3; og.strokeStyle = '#fff'; og.stroke();
      og.strokeStyle = '#fff'; og.lineWidth = 3.5; og.lineCap = 'round'; og.beginPath(); og.arc(16.5, 17.5, 6.5, -Math.PI * 0.3, Math.PI * 1.3); og.stroke(); og.beginPath(); og.moveTo(16.5, 8); og.lineTo(16.5, 15); og.stroke();
      map.addImage('v-off', og.getImageData(0, 0, 33, 33), { pixelRatio: 3 }); }
    /* аварійний будинок: червоний трикутник «!» зліва над точкою (значок відключення — справа) */
    if (!map.hasImage('v-ruin')) { var rc = document.createElement('canvas'); rc.width = rc.height = 36; var rg = rc.getContext('2d');
      rg.lineJoin = 'round'; rg.beginPath(); rg.moveTo(18, 3); rg.lineTo(33.5, 31); rg.lineTo(2.5, 31); rg.closePath(); rg.fillStyle = '#DC2626'; rg.fill(); rg.lineWidth = 3; rg.strokeStyle = '#fff'; rg.stroke();
      rg.strokeStyle = '#fff'; rg.lineWidth = 3.5; rg.lineCap = 'round'; rg.beginPath(); rg.moveTo(18, 12); rg.lineTo(18, 20); rg.stroke(); rg.beginPath(); rg.arc(18, 25.5, 1.8, 0, Math.PI * 2); rg.fillStyle = '#fff'; rg.fill();
      map.addImage('v-ruin', rg.getImageData(0, 0, 36, 36), { pixelRatio: 3 }); }
    /* небезпека ліворуч від точки, на рівні точки (не налазить на підпис адреси знизу), жовта:
       трикутник «!» — неадекватний споживач, лапа — собака, камера — камера */
    var yel = function (name, draw) {
      if (map.hasImage(name)) return; var c = document.createElement('canvas'); c.width = c.height = 36; var g = c.getContext('2d');
      if (name === 'v-bad') { g.lineJoin = 'round'; g.beginPath(); g.moveTo(18, 3); g.lineTo(33.5, 31); g.lineTo(2.5, 31); g.closePath(); }
      else { g.beginPath(); g.arc(18, 18, 15.5, 0, Math.PI * 2); }
      g.fillStyle = '#F59E0B'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = '#111'; g.strokeStyle = '#111'; draw(g);
      map.addImage(name, g.getImageData(0, 0, 36, 36), { pixelRatio: 3 });
    };
    if (!map.hasImage('v-bio')) { var bc = document.createElement('canvas'); bc.width = bc.height = 36; var bg = bc.getContext('2d');
      bg.beginPath(); bg.arc(18, 18, 16, 0, Math.PI * 2); bg.fillStyle = '#B91C1C'; bg.fill(); bg.lineWidth = 2.5; bg.strokeStyle = '#fff'; bg.stroke();
      bg.lineWidth = 2.6; [[18, 12.2], [12.9, 21], [23.1, 21]].forEach(function (c) { bg.beginPath(); bg.arc(c[0], c[1], 5.6, 0, Math.PI * 2); bg.stroke(); });
      bg.beginPath(); bg.arc(18, 18, 2.4, 0, Math.PI * 2); bg.fillStyle = '#fff'; bg.fill();
      map.addImage('v-bio', bg.getImageData(0, 0, 36, 36), { pixelRatio: 3 }); }
    yel('v-bad', function (g) { g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(18, 12); g.lineTo(18, 20); g.stroke(); g.beginPath(); g.arc(18, 25.5, 1.8, 0, Math.PI * 2); g.fill(); });
    yel('v-dog', function (g) {
      g.beginPath(); g.ellipse(18, 22.5, 6.2, 5.2, 0, 0, Math.PI * 2); g.fill();
      [[10.5, 15.5, 2.4], [14.8, 10.8, 2.5], [21.2, 10.8, 2.5], [25.5, 15.5, 2.4]].forEach(function (t) { g.beginPath(); g.arc(t[0], t[1], t[2], 0, Math.PI * 2); g.fill(); });
    });
    yel('v-cam', function (g) {
      g.beginPath(); g.moveTo(10, 13); g.lineTo(14, 13); g.lineTo(15.5, 10.5); g.lineTo(20.5, 10.5); g.lineTo(22, 13); g.lineTo(26, 13); g.quadraticCurveTo(28, 13, 28, 15); g.lineTo(28, 24); g.quadraticCurveTo(28, 26, 26, 26); g.lineTo(10, 26); g.quadraticCurveTo(8, 26, 8, 24); g.lineTo(8, 15); g.quadraticCurveTo(8, 13, 10, 13); g.closePath(); g.fill();
      g.beginPath(); g.arc(18, 19.3, 4.2, 0, Math.PI * 2); g.fillStyle = '#F59E0B'; g.fill(); g.beginPath(); g.arc(18, 19.3, 2.2, 0, Math.PI * 2); g.fillStyle = '#111'; g.fill();
    });
    /* ВІДДАЛЕНО: мала точка + крапка-позначка (червона — небезпека, чорна — відключено), без значків, що налазять */
    map.addLayer({ id: 'pts-flag', type: 'circle', source: 'pts', maxzoom: PIN_Z, filter: ['has', 'dng'], paint: {
      'circle-radius': 4, 'circle-color': '#DC2626', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5, 'circle-translate': [6, -6],
      'circle-opacity': ['case', ['==', ['get', 'dim'], true], 0.12, ['==', ['get', 'fa'], true], 0.35, 1], 'circle-stroke-opacity': ['case', ['==', ['get', 'dim'], true], 0.12, 1] } });
    map.addLayer({ id: 'pts-flag-off', type: 'circle', source: 'pts', maxzoom: PIN_Z, filter: ['==', ['get', 'off'], true], paint: {
      'circle-radius': 4, 'circle-color': '#111', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5, 'circle-translate': [-6, -6],
      'circle-opacity': ['case', ['==', ['get', 'dim'], true], 0.12, ['==', ['get', 'fa'], true], 0.35, 1], 'circle-stroke-opacity': ['case', ['==', ['get', 'dim'], true], 0.12, 1] } });
    /* БЛИЗЬКО: шпилька кольору доступу з номером будинку, вістря — на будинок. Картинку шпильки малюємо під колір (pinImg) */
    var PIN_COL = ['case', ['has', 'col'], ['get', 'col'], ['==', ['get', 'jur'], true], '#7C3AED', ['match', ['get', 'st'], 'g', '#16A34A', 'y', '#F59E0B', 'r', '#DC2626', '#FFFFFF']];
    var OPA = ['case', ['==', ['get', 'dim'], true], 0.12, ['==', ['get', 'fa'], true], 0.35, 1];
    map.addLayer({ id: 'pts-pin', type: 'symbol', source: 'pts', minzoom: PIN_Z, filter: ['!', ['has', 'vr']], layout: {
      'icon-image': ['concat', ['case', ['==', ['get', 'rd'], true], 'pinG', 'pin'], ['case', ['==', ['get', 'sel'], true], 'S-', '-'], PIN_COL], 'icon-anchor': 'bottom', 'icon-size': ['*', ['coalesce', ['get', 'k'], 1], ['case', ['==', ['get', 'sel'], true], 1.2, 1]],
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'symbol-sort-key': ['case', ['==', ['get', 'sel'], true], 2, ['==', ['get', 'dim'], true], 0, 1],
      'text-field': ['get', 'h'], 'text-font': ['Noto Sans Bold'],
      'text-size': ['*', ['coalesce', ['get', 'k'], 1], ['case', ['>', ['length', ['get', 'h']], 4], 9, ['>', ['length', ['get', 'h']], 2], 10.5, 13]],
      'text-offset': ['case', ['==', ['get', 'sel'], true], ['case', ['>', ['length', ['get', 'h']], 4], ['literal', [0, -2.89]], ['>', ['length', ['get', 'h']], 2], ['literal', [0, -2.48]], ['literal', [0, -2.0]]], ['case', ['>', ['length', ['get', 'h']], 4], ['literal', [0, -2.41]], ['>', ['length', ['get', 'h']], 2], ['literal', [0, -2.07]], ['literal', [0, -1.67]]]], 'text-anchor': 'center',
      'text-allow-overlap': true, 'text-ignore-placement': true, 'text-optional': true, 'text-max-width': 4 },
      paint: { 'icon-opacity': OPA, 'text-opacity': OPA, 'text-color': ['case', ['==', ['get', 'st'], 'n'], '#52525B', '#FFFFFF'] } });
    /* назва вулиці під вістрям шпильки (ховається, якщо підписи накладаються) */
    map.addLayer({ id: 'pts-street', type: 'symbol', source: 'pts', minzoom: PIN_Z + 0.5, filter: ['all', ['!', ['has', 'vr']], ['!=', ['get', 's'], ''], ['!=', ['get', 'dim'], true]], layout: {
      'text-field': ['get', 's'], 'text-font': ['Noto Sans Bold'], 'text-size': 10, 'text-anchor': 'top', 'text-offset': [0, 0.3], 'text-max-width': 10, 'text-optional': true, 'text-padding': 1 },
      paint: { 'text-color': '#111111', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8, 'text-opacity': ['case', ['==', ['get', 'fa'], true], 0.35, 1] } });
    /* значок мітки торкається голівки шпильки зовні (під 45°): праворуч — головна примітка, ліворуч — друга. Небезпека червона, решта чорні */
    map.addLayer({ id: 'pts-badge', type: 'symbol', source: 'pts', minzoom: PIN_Z, filter: ['all', ['!', ['has', 'vr']], ['has', 'm1']], layout: {
      'icon-size': ['coalesce', ['get', 'k'], 1],
      'icon-image': ['get', 'm1'],
      'icon-offset': ['case', ['==', ['get', 'sel'], true], ['literal', [18.5, -44.5]], ['literal', [16.3, -38]]], 'icon-allow-overlap': true, 'icon-ignore-placement': true },
      paint: { 'icon-opacity': OPA } });
    map.addLayer({ id: 'pts-badge-off', type: 'symbol', source: 'pts', minzoom: PIN_Z, filter: ['all', ['!', ['has', 'vr']], ['has', 'm2']], layout: {
      'icon-image': ['get', 'm2'], 'icon-size': ['coalesce', ['get', 'k'], 1], 'icon-offset': ['case', ['==', ['get', 'sel'], true], ['literal', [-18.5, -44.5]], ['literal', [-16.3, -38]]], 'icon-allow-overlap': true, 'icon-ignore-placement': true },
      paint: { 'icon-opacity': OPA } });
    mk('v-ok', '#2563EB', '#2563EB', true);
    mk('v-no', '#FFFFFF', '#2563EB', false);
    map.addLayer({ id: 'pts-v', type: 'symbol', source: 'pts', filter: ['has', 'vr'], layout: {
      'icon-image': ['match', ['get', 'vr'], 'ok', 'v-ok', 'v-no'], 'icon-size': ['case', ['==', ['get', 'sel'], true], 1.7, 1.25],
      'icon-allow-overlap': true, 'icon-ignore-placement': true },
      paint: { 'icon-opacity': ['case', ['==', ['get', 'dim'], true], 0.12, ['==', ['get', 'fa'], true], 0.35, 1] } });
    /* підписи адрес — окреме джерело: якщо шрифти не завантажились без інтернету, точки все одно видно */
    map.addLayer({ id: 'lbl', type: 'symbol', source: 'lbl', minzoom: 16, maxzoom: PIN_Z, layout: {
      'text-field': ['step', ['zoom'], ['get', 'h'], 17.6, ['get', 'a']], 'text-font': ['Noto Sans Bold'], 'text-size': 11,
      'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 9 },
      paint: { 'text-color': '#111111', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.6 } });
    updateMap();
    if (S.pendingFit) { var f = S.pendingFit; S.pendingFit = null; f(); }
  }
  /* моя позиція — окрема HTML-мітка: видно на будь-якому шарі, з колом точності */
  var meMarker = null;
  function updateMe() {
    if (!map) return;
    if (!S.pos) { if (meMarker) { meMarker.remove(); meMarker = null; } return; }
    if (!meMarker) {
      var el = document.createElement('div'); el.className = 'me';
      el.innerHTML = '<span class="me-acc"></span><span class="me-dot"></span>';
      meMarker = new maplibregl.Marker({ element: el }).setLngLat([S.pos.lon, S.pos.lat]).addTo(map);
      map.on('zoom', sizeAcc);
    }
    meMarker.setLngLat([S.pos.lon, S.pos.lat]); meMarker.getElement().classList.toggle('stale', !!S.pos.stale); sizeAcc();
  }
  function sizeAcc() {
    if (!meMarker || !S.pos) return;
    var mpp = 156543.03 * Math.cos(S.pos.lat * Math.PI / 180) / Math.pow(2, map.getZoom());
    var d = Math.max(28, Math.min(400, 2 * (S.pos.acc || 10) / mpp));
    var a = meMarker.getElement().querySelector('.me-acc'); a.style.width = a.style.height = d + 'px';
  }
  var vbTried = {};
  /* автозбереження для офлайну: обрали село, є інтернет — супутник села (і схема вулиць, якщо її ще немає) качаються у фоні */
  var autoTried = {};
  /* будь-яке з'єднання (Wi-Fi чи мобільний), крім увімкненого режиму економії трафіку */
  function onWifi() { var c = navigator.connection; return navigator.onLine && !(c && c.saveData); }
  function autoOffline() {
    var v = village(); if (!v || v === ALL || !onWifi()) return;
    if (!S.meta.offline && !S.offBusy && !autoTried['_scheme']) { autoTried['_scheme'] = 1; downloadOffline(null); }
    if (!(S.meta.satOff || {})[v] && !satBusy && !autoTried[v] && villagePoints(v).length) { autoTried[v] = 1; if (!satQuiet()) toast('Зберігаю супутник «' + v + '» для роботи без інтернету…'); satDownload(v); }
  }
  function drawBound() {
    if (!map || !mapReady || !map.getSource('vbound')) return;
    setTimeout(autoOffline, 1500);
    var v = village(), g = v && v !== ALL ? (S.meta.satGeo || {})[v] : null;
    var fs = g && g.rings ? g.rings.map(function (r) { return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: r.concat([r[0]]) } }; }) : [];
    map.getSource('vbound').setData({ type: 'FeatureCollection', features: fs });
    /* межі ще немає на телефоні — один раз за сеанс пробуємо завантажити (потрібен інтернет) */
    if (!g && v && v !== ALL && !vbTried.__all && navigator.onLine) { vbTried.__all = 1; vbTried[v] = 1; fetchAllBounds(false).then(function () { if ((S.meta.satGeo || {})[v]) { if (village() === v) drawBound(); } else satGeo(v).then(function (r) { if (r && village() === v) drawBound(); }); }).catch(function () { satGeo(v).then(function (r) { if (r && village() === v) drawBound(); }); }); return; }
    if (!g && v && v !== ALL && !vbTried[v] && navigator.onLine) { vbTried[v] = 1; satGeo(v).then(function (r) { if (r && village() === v) drawBound(); else if (!r && village() === v) toast('Межі села «' + v + '» на карті OpenStreetMap не знайдено'); }); }
  }
  /* коротка назва вулиці для підпису на карті: «Олександра Довженка» → «Довженка» (провулки й номерні лишаємо як є) */
  function shortSt(st) { st = String(st || '').trim(); var w = st.split(/\s+/); return w.length > 1 && !/\.$/.test(w[0]) && /^[А-ЯІЇЄҐ][а-яіїєґ']+$/.test(w[0]) && /^[А-ЯІЇЄҐ]/.test(w[w.length - 1]) ? w.slice(1).join(' ') : st; }
  function updateMap() {
    if (!map || !mapReady || !map.getSource('pts')) return;
    drawBound();
    if (mapMode === 'sectors') {
      (S.markers || []).forEach(function (mk) { mk.remove(); }); S.markers = [];
      var sf = [], asg = SP && SP.assign ? SP.assign : {};
      villagePoints().forEach(function (p) {
        var j = asg[p.id], col = j == null ? '#A1A1AA' : SEC_COL[j % SEC_COL.length];
        sf.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { id: p.id, st: p.status, col: col, num: 0, sel: false, dim: SP && SP.focus != null && SP.focus !== j } });
      });
      map.getSource('pts').setData({ type: 'FeatureCollection', features: sf });
      map.getSource('lbl').setData({ type: 'FeatureCollection', features: [] });
      map.getSource('route').setData({ type: 'FeatureCollection', features: [] });
      updateMe(); return;
    }
    var r = mapMode === 'route' ? ensureRoute() : null, order = {};
    if (r) r.ids.forEach(function (id, i) { order[id] = i + 1; });
    var feats = [], lbl = [];
    var list = mapMode === 'all' ? allFiltered() : villagePoints(), cm = cycleMap();
    var TT = mapMode === 'route' && trailOn() && !S.filter && !(S.meta.simple && !S.simpleRoute) ? todayTouched() : null; if (TT && !TT.__n) TT = null;
    /* коло 180: на карті маршруту лише точки, не зчитані довше за норму (+ відвідані сьогодні, щоб бачити пройдене) */
    if (mapMode === 'route') { list = routePts(list); var SFr = streetSet(); if (SFr) list = list.filter(function (p) { return SFr[p.id] || p.id === S.sel; }); }
    list.forEach(function (p) {
      var num = order[p.id] || 0;
      var dim = p.id === S.sel ? false : mapMode === 'route' ? (S.filter ? !stMatch(p, S.filter) : (r && r.off ? false : !num)) : mapMode === 'all' ? false : true;
      var g = { type: 'Point', coordinates: [p.lon, p.lat] };
      var cvv = vstate(p); if (cvv && mapMode === 'route' && !S.filter) dim = false; /* відвідані не гасимо: видно, де вже був */
      var fa = !!TT && !TT[p.id] && p.id !== S.sel && !num;
      var pr = { k: S.meta.simple ? 1.15 : 1, h: String(p.house || ''), s: S.meta.simple ? '' : shortSt(p.street), fa: fa, id: p.id, off: isOff(p), jur: isJur(p), st: p.status, num: S.filter ? 0 : num, sel: p.id === S.sel, dim: dim || (!!cvv && !!S.meta.hideDone && p.id !== S.sel) };
      if (S.dragId === p.id) pr.dim = true;
      var mk0 = marksOf(p); if (mk0.some(function (k) { return MARK_DG[k]; })) pr.dng = true; if (mk0[0]) pr.m1 = 'b-' + mk0[0]; if (mk0[1]) pr.m2 = 'b-' + mk0[1];
      var vs0 = vstate(p), cvx = cm[p.id]; if (vs0 === 'ok' || (cvx && cvx.result === 'empty')) pr.rd = true; else if (vs0) pr.vr = vs0;
      feats.push({ type: 'Feature', geometry: g, properties: pr });
      if (!dim || (mapMode === 'route' && !S.filter)) lbl.push({ type: 'Feature', geometry: g, properties: { h: (p.house || '') + (isOff(p) ? ' · відкл.' : ''), a: addr(p) } });
    });
    map.getSource('pts').setData({ type: 'FeatureCollection', features: feats });
    if (map.getSource('lbl')) map.getSource('lbl').setData({ type: 'FeatureCollection', features: lbl });
    var tcp = document.querySelector('[data-act=trail]'); if (tcp) tcp.outerHTML = trailChip();
    /* номери маршруту — HTML-мітки: не залежать від шрифтів карти і працюють без інтернету */
    (S.markers || []).forEach(function (mk) { mk.remove(); });
    S.markers = [];
    if (r && !S.filter && mapMode === 'route') {
      r.ids.forEach(function (id, i) {
        var p = S.points.get(id), sel = id === S.sel, el = document.createElement('button');
        el.type = 'button'; el.className = 'rnum' + (sel ? ' sel' : '') + ' st-' + p.status; el.textContent = i + 1;
        el.setAttribute('aria-label', '№' + (i + 1) + ' ' + addr(p));
        el.onclick = function (e) { e.stopPropagation(); selPoint(id); };
        S.markers.push(new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(map));
      });
    }
    var line = [];
    if (r && !S.filter && mapMode === 'route' && r.ids.length) {
      var lw = S.meta.lastWalk;
      if (r.walk) line = r.walk;
      else if (lw && lw.key === r.key) { line = lw.coords; r.walk = lw.coords; r.meters = lw.meters; }
      else { line.push([r.start.lon, r.start.lat]); r.ids.forEach(function (id) { var p = S.points.get(id); line.push([p.lon, p.lat]); }); }
    }
    map.getSource('route').setData({ type: 'FeatureCollection', features: line.length > 1 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: {} }] : [] });
    updateMe();
  }
  function fitTo(ps, bottom) {
    if (!map || !ps.length) return;
    map.resize();
    if (ps.length === 1) return map.easeTo({ center: [ps[0].lon, ps[0].lat], zoom: 17.5 });
    /* точки, віднесені до села помилково (за десятки км), не мають віддаляти карту: беремо ядро в радіусі 4 км від медіани */
    if (ps.length > 20) {
      var med = function (arr) { arr = arr.slice().sort(function (x, y) { return x - y; }); return arr[arr.length >> 1]; };
      var c0 = { lat: med(ps.map(function (p) { return p.lat; })), lon: med(ps.map(function (p) { return p.lon; })) };
      var core = ps.filter(function (p) { return dist(c0, p) < 4000; });
      if (core.length >= ps.length * 0.6) ps = core;
    }
    var b = new maplibregl.LngLatBounds();
    ps.forEach(function (p) { b.extend([p.lon, p.lat]); });
    map.fitBounds(b, { padding: { top: bottom ? 90 : 190, bottom: bottom || 280, left: 40, right: 40 }, maxZoom: 17.5, duration: 0 });
  }
  function setLayer(l) {
    setMeta('layer', l); mapReady = false;
    map.setStyle(MAP_STYLE(l), { diff: false });
    if (l === 'sat' && !navigator.onLine) toast('Супутник доступний лише з інтернетом');
  }
  /* точки, які показує карта «Маршрут»: у колі 180 лише не зчитані довше за норму (+ обрана і відвідані сьогодні) */
  function routePts(list) {
    if (routeCfg().round !== '180') return list;
    return list.filter(function (p) { return p.id === S.sel || (p.status !== 'n' && in180(p)) || visitedToday(p); });
  }
  function renderMap() {
    mapMode = 'route';
    var r = ensureRoute();
    if (!S.sel || routeIndex(S.sel) < 0 && !S.points.get(S.sel)) S.sel = r && r.ids[0];
    if (r && r.off && !S.sel && S.pos && !S.meta.simple) { var bp = null, bd = Infinity; routePts(villagePoints()).forEach(function (p) { var d = dist(S.pos, p); if (d < bd && p.status !== 'n') { bd = d; bp = p; } }); S.sel = bp && bp.id; }
    var c = counts(routePts(villagePoints())), lay = S.meta.layer || 'scheme';
    /* Обхід: зверху лише село і тонкий рядок статусів; кнопки карти — праворуч унизу під пальцем; налаштування маршруту — у панелі */
    setMeta('mapTab', 'map');
    app.innerHTML = '<div class="mapui" style="top:18px;display:flex;flex-direction:column;gap:10px">' +
      searchBar() + '<div id="apanel" style="display:flex;flex-direction:column;gap:10px;align-items:flex-start' + (AQ ? ';display:none' : '') + '">' +
      '<div class="between" style="width:100%;gap:8px">' + villageSelect('vsel').replace('class="vsel"', 'class="vsel mrow-l"') + (S.meta.simple ? '' : mapSeg('map')) + '</div>' + streetPill() +
      (S.meta.simple && S.simpleRoute ? '<button class="btn here-btn" data-act="here">' + icon('pin', 22) + 'Я біля будинку</button>' : '') + satLine() +
      /* лічильники й фільтри — сховані, відкриваються кнопкою праворуч (більше місця під карту); активний фільтр видно і так */
      '<div class="pill tilebar"' + (S.tbOpen || S.filter ? '' : ' hidden') + ' style="padding:4px 6px;gap:0;max-width:100%;flex-wrap:wrap;height:auto;row-gap:2px">' + ST_ORDER.map(function (s) {
        return '<button class="tb-item' + (S.filter === s ? ' on' : '') + (S.filter && S.filter !== s ? ' off' : '') + '" data-act="filter" data-st="' + s + '" aria-label="' + ST[s].label + '">' + dotHtml(s) + '<b>' + c[s] + '</b></button>';
      }).join('') + (function () { var nj = villagePoints().filter(isJur).length; return nj ? '<button class="tb-item' + (S.filter === 'jur' ? ' on' : '') + (S.filter && S.filter !== 'jur' ? ' off' : '') + '" data-act="filter" data-st="jur" aria-label="Юридичні"><span class="dot" style="background:#7C3AED"></span><b>' + nj + '</b></button>' : ''; })() + '<span class="tb-sep"></span>' + doneChip() + '<span class="tb-sep"></span>' + trailChip() + '<span class="tb-sep"></span><button class="tb-item" data-act="routeCfg" aria-label="Налаштування маршруту">' + icon('gear', 16) + '<b style="font-size:14px">Маршрут</b></button></div>' +
      '</div></div>' +
      fabsHtml(true) +
      '<div id="sheet"></div>' + tabs('map');
    bindVillageSelect('vsel');
    renderSheet(); bindSearch();
    var doFit = function () { updateMap(); var sel = S.points.get(S.sel);
      if (renderMap.fitNext !== false && S.meta.simple && !S.simpleRoute && !sel && posFresh()) { map.jumpTo({ center: [S.pos.lon, S.pos.lat], zoom: 17.6 }); renderMap.fitNext = false; return; }
      if (renderMap.fitNext !== false) { var vp = villagePoints(), c180 = routeCfg().round === '180' ? vp.filter(function (p) { return p.status !== 'n' && in180(p); }) : []; var SFf = streetSet(), stp = SFf ? vp.filter(function (p) { return SFf[p.id]; }) : null; fitTo(sel && !stp ? [sel] : stp && stp.length ? stp : c180.length ? c180 : vp); } renderMap.fitNext = true; };
    if (mapReady) doFit(); else S.pendingFit = doFit;
    startGps();
    var lastRecalc = 0;
    onGps(function () {
      updateMe(); renderSheetSoft();
      if (!S.adding && !typingInSheet() && S.route && !S.route.fromGps && Date.now() - lastRecalc > 20000) { lastRecalc = Date.now(); S.route = computeRoute(); S.sel = S.route.ids[0]; updateMap(); renderSheet(); }
    });
  }
  function sheetSwipe(el) {
    var sh = el.firstElementChild; if (!sh || S.adding) return;
    var y0 = null;
    sh.addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; }, { passive: true });
    sh.addEventListener('touchend', function (e) {
      if (y0 === null) return; var dy = e.changedTouches[0].clientY - y0; y0 = null;
      if (dy > 40 && !S.meta.sheetMin) { setMeta('sheetMin', true); renderSheet(); }
      else if (dy < -40 && S.meta.sheetMin) { setMeta('sheetMin', false); renderSheet(); }
    });
  }
  /* швидкий результат прямо з карти — без відкриття картки; «Інше…» відкриває повний екран */
  /* скільки адрес у селі вже відвідано цього місяця; тап — приглушити відвідані на карті */
  /* «пройдене за період»: точки, де за вибраний період був будь-хто з контролерів — будь-яка відмітка
     (показник, записка, нема доступу), нова точка, редагування, прив'язка. Решта точок на карті тьмяніша */
  var TRAIL_OPTS = [['0', 'Вимкнено', 'усі точки однаково яскраві'], ['1', 'Сьогодні', ''], ['3', '3 дні', ''], ['7', 'Тиждень', ''], ['14', '2 тижні', ''], ['m', 'Цей місяць', 'з 1 числа']];
  function trailMode() { var t = S.meta.trail; return t === false ? '0' : t == null || t === true ? '1' : String(t); }
  function trailOn() { return trailMode() !== '0'; }
  function trailFrom() {
    var t = trailMode(), d = new Date(); d.setHours(0, 0, 0, 0);
    if (t === 'm') d.setDate(1); else d.setDate(d.getDate() - (Number(t) - 1));
    return d.getTime();
  }
  function todayTouched() {
    var from = trailFrom(), m = {}, n = 0;
    S.visits.forEach(function (v) { if (v.ts >= from && !m[v.pointId]) { m[v.pointId] = 1; n++; } });
    S.points.forEach(function (p) { if (m[p.id]) return; var cr = p.created ? new Date(p.created + 'T12:00:00').getTime() : 0; if ((p.updated && p.updated >= from) || cr >= from) { m[p.id] = 1; n++; } });
    m.__n = n; return m;
  }
  function trailChip() {
    var on = trailOn(), n = 0; if (on) { var tt = todayTouched(); villagePoints().forEach(function (p) { if (tt[p.id]) n++; }); }
    var lab = { '1': 'сьогодні', '3': '3 дні', '7': 'тиждень', '14': '2 тижні', 'm': 'місяць' }[trailMode()];
    return '<button class="tb-item' + (on && n ? ' on' : '') + '" data-act="trail" aria-label="Пройдене за період"><span class="row" style="gap:3px">' + icon('nav', 13, 2.6) + '</span><b>' + (on ? n : '—') + '</b>' + (on ? '<span class="small" style="margin-left:3px;opacity:.75">' + lab + '</span>' : '') + '</button>';
  }
  function refreshDone() { document.querySelectorAll('[data-act=hideDone]').forEach(function (el) { el.outerHTML = doneChip(el.textContent.indexOf('зчитано') >= 0); }); }
  function doneChip(full) {
    var cm = cycleMap(), ok = 0, v = 0;
    villagePoints().forEach(function (p) { var x = vstate(p); if (x === 'ok') ok++; else if (x === 'v') v++; });
    return '<button class="tb-item' + (S.meta.hideDone ? ' on' : '') + '" data-act="hideDone" aria-label="Приглушити відвідані"><span class="vsq ok"></span><b>' + ok + '</b>' + (full ? '<span class="small mute" style="margin-left:2px">зчитано за ' + NORM() + ' дн.</span>' : '') +
      '<span class="vsq" style="margin-left:8px"></span><b>' + v + '</b>' + (full ? '<span class="small mute" style="margin-left:2px">без показника цього міс.</span>' : '') + '</button>';
  }
  /* № лічильника і ПІБ (з даних обленерго; після синхронізації заповнюються самі) */
  function sheetIds(p) {
    var f = p.fields || {};
    return '<div class="ids">' + (f.serial ? '<span class="ids-n">№ <b>' + esc(f.serial) + '</b></span>' : '') + '<span class="ids-f">' + (f.fio ? esc(String(f.fio).trim()) : '<span class="mute">ПІБ —</span>') + '</span></div>';
  }
  function quickHtml(p, idx) {
    var cv = cycleMap()[p.id];
    if (S.quickOk === p.id) return '<div class="row" style="gap:8px"><input id="q-r" class="input" inputmode="numeric" placeholder="Показник (можна пропустити)" style="height:52px;min-width:0">' +
      '<button class="btn" data-act="quickSave" data-id="' + p.id + '" style="width:auto;padding:0 18px;height:52px;flex-shrink:0">' + icon('check', 18, 2.6) + '</button>' +
      '<button class="iconbtn" data-act="quickCancel" aria-label="Скасувати" style="width:52px;height:52px;background:#F1F1F3;box-shadow:none;flex-shrink:0">' + icon('close', 18, 2.4) + '</button></div>';
    var b = function (v, l, dark) { return '<button class="qbtn' + (dark ? ' dark' : '') + '" data-act="quick" data-v="' + v + '" data-id="' + p.id + '">' + l + '</button>'; };
    var lq = S.lastQuick && Date.now() - S.lastQuick.ts < 60000 ? S.lastQuick : null, undo = lq && lq.pid === p.id;
    var lqp = lq && !undo && S.points.get(lq.pid);
    return (cv ? '<div class="vdone' + (cv.result === 'ok' ? ' ok' : '') + '">' + icon('check', 16, 3) + '<span>' + monthName() + ': <b>' + esc(RESNAME[cv.result].toLowerCase()) + '</b> ' + dt(cv.ts) + (cv.reading ? ' · ' + fmt(cv.reading) : '') + (cv.by && cv.by !== me().id ? ' · ' + esc(peerName(cv.by)) : '') + '</span>' +
        (undo ? '<button class="chip" data-act="quickUndo" data-id="' + p.id + '">Скасувати</button>' : '') + '</div>' : '') +
      (lqp ? '<div class="vdone">' + icon('check', 16, 3) + '<span>' + esc(addr(lqp)) + ': <b>' + esc(RESNAME[lq.res].toLowerCase()) + '</b></span><button class="chip" data-act="quickUndo" data-id="' + lqp.id + '">Скасувати</button></div>' : '') +
      '';
  }
  function quickVisit(id, res) {
    var p = S.points.get(id); if (!p) return;
    var wasRoute = routeIndex(id) >= 0;
    var reading = res === 'ok' && $('#q-r') ? $('#q-r').value.replace(/\s/g, '') : '';
    if (reading && !/^\d+(\.\d+)?$/.test(reading)) return toast('Показник: лише цифри');
    if (res === 'empty' && p.status !== 'n') { p.status = 'n'; savePoint(p); }
    var v = newVisit({ pointId: id, result: res, prof: p.status, reading: reading || null, method: reading ? 'зчитано' : null, note: null,
      pos: S.pos && !S.pos.stale ? { lat: S.pos.lat, lon: S.pos.lon, acc: Math.round(S.pos.acc) } : null });
    /* «Повідомлення про візит»: до лічильника не потрапили, залишили записку — усі пломби отримують статус «Немає доступу» */
    if (res === 'note') {
      var L0 = (R && R.id === id && R.L && R.L.length ? R.L : sealList(p)).filter(function (x) { return x.n; });
      v.sealList = L0.map(function (x) { return { n: x.n, place: x.place, st: 'Немає доступу' }; });
      v.seals = 'немає доступу';
    }
    S.quickOk = null;
    put('visits', v).then(function (k) {
      v.id = k; S.visits.push(v); invalidate(); S.lastQuick = { pid: id, key: k, uid: v.uid, ts: Date.now(), res: res }; refreshDone();
      S.route = computeRoute(); var nx = S.route && S.route.ids[0]; S.sel = (S.route && !S.route.off && nx) || id;
      updateMap(); renderSheet();
      var np = nx && S.points.get(nx);
      toast(RESNAME[res] + (reading ? ' · ' + fmt(reading) : '') + (np ? ' → далі: ' + addr(np) : ''));
      if (/^#(read|card)\//.test(location.hash)) { R = {}; S.sel = nx || id; renderMap.fitNext = false; go('#map'); var sp = S.points.get(S.sel); setTimeout(function () { if (map && sp) map.easeTo({ center: [sp.lon, sp.lat], zoom: Math.max(map.getZoom(), 17) }); }, 300); return; }
      if (np && map) map.easeTo({ center: [np.lon, np.lat], zoom: Math.max(map.getZoom(), 16.5) });
    });
  }
  /* фонове оновлення панелі (GPS, синхронізація, пішохідний маршрут): не перемальовуємо, поки людина друкує в полі панелі,
     інакше поле зникає і клавіатура закривається щоразу, як приходить нова GPS-позиція */
  function typingInSheet() { var ae = document.activeElement; return !!(ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.closest && ae.closest('#sheet')); }
  function renderSheetSoft() { if (S.adding || typingInSheet()) return; renderSheet(); }
  function renderSheet() {
    renderSheetInner(); sheetSwipe($('#sheet') || document.createElement('div'));
    placeFabs();
  }
  /* кнопки карти (шар, моя позиція) і компас тримаємо над нижньою панеллю */
  /* однакові кнопки карти праворуч унизу: [налаштування маршруту] · шар · моя позиція */
  /* скільки моїх змін ще не на сервері; тап — синхронізувати */
  function pendingSync() {
    if (!gh()) return 0; var t = S.meta.ghLast || 0, me0 = me().id, n = 0;
    S.visits.forEach(function (v) { if (v.by === me0 && v.ts > t) n++; });
    S.points.forEach(function (p) { if (p.by === me0 && (p.updated || 0) > t) n++; });
    return n;
  }
  function syncBadge() {
    if (!gh()) return '';
    var n = pendingSync(), off = !navigator.onLine;
    if (!n && !off) return '';
    return '<button class="iconbtn sync-badge' + (off ? ' off' : '') + '" data-act="ghSync" aria-label="' + (off ? 'Офлайн' : 'Синхронізувати') + '">' + icon('cloud', 18) + (n ? '<span>' + n + '</span>' : '') + '</button>';
  }
  function refreshSyncBadge() { var f = $('#fabs'); if (!f) return; var old = f.querySelector('.sync-badge'); if (old) old.remove(); var h = syncBadge(); if (h) f.insertAdjacentHTML('afterbegin', h); placeFabs(); }
  function searchBar() {
    return '<div class="row" style="width:100%"><label class="pill" for="aq" style="flex-grow:1;box-shadow:0 6px 20px rgba(0,0,0,.06);min-width:0">' + icon('search', 18) + '<input id="aq" autocomplete="off" placeholder="Село, адреса, ПІБ, № лічильника" value="' + esc(AQ) + '" style="border:0;outline:0;background:transparent;width:100%;font-weight:600;min-width:0"></label>' +
      (AQ ? '<button class="iconbtn" data-act="aqClear" aria-label="Очистити пошук">' + icon('close', 18, 2.4) + '</button>' : '') + '</div><div id="aqres" style="width:100%"></div>';
  }
  function bindSearch() {
    var aq = $('#aq'); if (!aq) return;
    aq.oninput = function () { clearTimeout(aq._t); aq._t = setTimeout(function () { AQ = aq.value.trim(); drawAq(); }, 150); };
    drawAq();
    if (S.focusSearch) { S.focusSearch = false; aq.focus(); }
  }
  function mapSeg(cur) {
    /* перемикач без рамки: темна напівпрозора основа, біла плашка з'їжджає під вибраний пункт */
    return '<div class="mseg mseg2 ' + (cur === 'all' ? 'r' : 'l') + '" role="tablist"><span class="mseg-th"></span><a href="#map" class="' + (cur === 'map' ? 'on' : '') + '" data-act="mapTab" data-v="map">' + icon('nav', 16) + 'Маршрут</a><a href="#all" class="' + (cur === 'all' ? 'on' : '') + '" data-act="mapTab" data-v="all">' + icon('pin', 16) + 'Усі</a></div>';
  }
  function fabsHtml(route) {
    var lay = S.meta.layer || 'scheme';
    return '<div class="fabs" id="fabs">' + syncBadge() + (route ? '<button class="iconbtn" data-act="tbToggle" aria-label="Лічильники, фільтри і маршрут" aria-expanded="' + (S.tbOpen ? 'true' : 'false') + '"' + (S.tbOpen || S.filter ? ' style="background:#111;color:#fff"' : routeCfg().auto ? '' : ' style="color:#A1A1AA"') + '>' + icon('gear', 20) + '</button>' : '') +
      '<button class="iconbtn" data-act="layer" data-l="' + (lay === 'sat' ? 'scheme' : 'sat') + '" aria-label="' + (lay === 'sat' ? 'Схема' : 'Супутник') + '"' + (lay === 'sat' ? ' style="background:#111;color:#fff"' : '') + '>' + icon('globe', 20) + '</button>' +
      '<button class="iconbtn" data-act="locate" aria-label="Моя позиція">' + icon('locate') + '</button></div>';
  }
  function placeFabs() {
    var f = $('#fabs'), sh = $('#sheet'); if (!f) return;
    var inner = sh && sh.firstElementChild, top = inner ? inner.getBoundingClientRect().top : window.innerHeight - 120;
    var b = Math.max(110, window.innerHeight - top + 12); f.style.bottom = b + 'px';
    var cp = document.querySelector('.compass'); if (cp) { cp.style.top = 'auto'; cp.style.bottom = (b + f.offsetHeight + 10) + 'px'; }
  }
  function renderSheetInner() {
    var el = $('#sheet'); if (!el) return;
    if (S.adding) return renderAddSheet(el);
    var r = mapMode === 'route' ? S.route : null, p = S.points.get(S.sel);
    if (!p && mapMode === 'all') { el.innerHTML = '<div class="sheet mini"><div class="between" style="gap:10px"><div class="small mute" style="padding:4px">Торкніться точки, щоб відкрити, або порожнього місця, щоб додати нову</div>' +
      '<a class="btn" href="#bind/new" style="width:auto;flex-shrink:0;height:44px;padding:0 14px;font-size:13px">' + icon('pin', 16) + 'За GPS</a></div></div>'; return; }
    if (!p) {
      var nv = r && !r.ids.length && village() !== ALL ? nextPlanVillage(village()) : null;
      /* нове село без жодної точки: це не «маршрут пройдено», а початок нанесення */
      if (village() !== ALL && !villagePoints().length) { el.innerHTML = '<div class="sheet"><div class="h2">Нове село: точок ще немає</div><div class="small mute">Торкніться карти там, де стоїть будинок абонента, або додайте точку за GPS, стоячи біля нього.</div>' +
        '<a class="btn" href="#bind/new">' + icon('pin', 18) + 'Додати точку за GPS</a></div>'; return; }
      if (S.meta.simple && !S.simpleRoute) { el.innerHTML = '<div class="sheet simple-sheet sm-here"><button class="btn sh-go" data-act="here">' + icon('pin', 26, 2.4) + 'Я біля будинку</button><span class="sh-mute" style="text-align:center">відкриє адресу поруч або додасть нову там, де ви стоїте</span></div>'; return; }
      if (r && r.off) { el.innerHTML = '<div class="sheet mini"><div class="between" style="gap:10px"><div class="small mute" style="padding:4px">Торкніться точки на карті. Маршрут вимкнено: увімкнути — шестерня праворуч</div></div></div>'; return; }
      el.innerHTML = r && !r.ids.length ? '<div class="sheet"><div class="h2">Усі адреси в цьому селі пройдено</div><div class="small mute">' + (routeCfg().round === '180' ? 'Список ' + NORM() + ' тут порожній.' : 'Планові адреси пройдено. Далі — друге коло по «Списку ' + NORM() + '».') + '</div>' + (routeCfg().round !== '180' && villagePoints().some(in180) ? '<button class="btn out" data-act="round" data-v="180">Почати коло ' + NORM() + ' · ' + villagePoints().filter(in180).length + ' адрес</button>' : '') +
        (nv ? '<button class="btn" data-act="pickVillage" data-v="' + esc(nv) + '" data-stay="1">Наступне село плану: ' + esc(nv) + icon('arrow', 18, 2.4) + '</button>' : '') + '</div>' : ''; return;
    }
    var idx = routeIndex(p.id);
    var d = S.pos ? fdist(dist(S.pos, p)) : '';
    /* простий режим: лише адреса і дві великі кнопки */
    if (S.meta.simple) {
      var cvs = cycleMap()[p.id];
      el.innerHTML = '<div class="sheet simple-sheet">' + bioBox(p) + '<span class="sh-mute">' + (idx === 0 ? 'Наступна адреса' : idx > 0 ? 'Адреса в маршруті' : 'Адреса') + (d ? ' · ' + d : '') + '</span>' +
        '<div class="row" style="gap:10px">' + pDot(p) + '<span class="sh-addr">' + esc(addr(p)) + '</span></div>' +
        (cvs ? '<div class="vdone' + (cvs.result === 'ok' ? ' ok' : '') + '">' + icon('check', 16, 3) + '<span>' + esc(RESNAME[cvs.result]) + ' ' + dt(cvs.ts) + '</span></div>' : '') +
        '<a class="btn sh-go" href="#card/' + p.id + '">Відкрити адресу</a>' +
        (idx >= 0 ? '<button class="btn sec sh-skip" data-act="skip">Пропустити, далі</button>' : '') +
        (S.simpleRoute ? '<button class="linkbtn rlink" data-act="simpleEnd">Закінчити обхід</button>' : '<button class="linkbtn rlink" data-act="simpleUnsel">Закрити</button>') + '</div>';
      return;
    }
    if (S.meta.sheetMin) {
      el.innerHTML = '<div class="sheet mini"><button class="grip" data-act="toggleSheet" aria-label="Розгорнути панель"></button>' +
        '<div class="row"><button class="row" data-act="toggleSheet" style="flex-grow:1;min-width:0;border:0;background:transparent;padding:0;font-size:16px;font-weight:800;color:#111;text-align:left">' +
        (idx >= 0 ? '<span class="numbadge">' + (idx + 1) + '</span>' : pDot(p)) +
        '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(addr(p)) + '</span>' + (d ? '<span class="small mute" style="flex-shrink:0">' + d + '</span>' : '') + '</button>' +
        '<button class="iconbtn" data-act="editPoint" data-id="' + p.id + '" aria-label="Редагувати точку" style="width:44px;height:44px;border:1.5px solid #E4E4E7;box-shadow:none;flex-shrink:0">' + icon('edit', 16) + '</button>' +
        '<a class="iconbtn" href="#card/' + p.id + '" aria-label="Відкрити картку" style="background:#111;color:#fff;box-shadow:none;width:44px;height:44px">' + icon('arrow', 18, 2.4) + '</a></div></div>';
      return;
    }
    el.innerHTML = '<div class="sheet"><button class="grip" data-act="toggleSheet" aria-label="Згорнути панель"></button>' + bioBox(p) +
      '<div class="between" style="align-items:flex-start"><div class="col" style="gap:4px;min-width:0">' +
      /* рядки про маршрут — лише коли він увімкнений і точка в ньому; доступ видно кольоровою крапкою */
      (r && !r.off ? '<div class="small mute">' + r.ids.length + ' з ' + r.total + ' адрес · ' + fdist(r.meters) + (r.walk ? ' пішки' : '') + '</div>' : '') +
      '<div class="row" style="font-size:18px;font-weight:800">' + (idx >= 0 ? '<span class="numbadge">' + (idx + 1) + '</span>' : '') + '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(addr(p)) + '</span></div>' +
      sheetIds(p) +
      (idx >= 0 ? '<div class="small mute">' + (idx === 0 ? 'Наступна' : 'У маршруті') + (d ? ' · ' + d : '') + '</div>' : '') +
      '</div>' + pDot(p) + '</div>' +
      quickHtml(p, idx) +
      '<div class="row"><a class="btn" href="#card/' + p.id + '" style="flex-grow:1;height:52px">Відкрити картку ' + icon('arrow', 18, 2.4) + '</a>' +
      '<button class="iconbtn" data-act="editPoint" data-id="' + p.id + '" aria-label="Редагувати точку" style="width:52px;height:52px;border:1.5px solid #E4E4E7;box-shadow:none">' + icon('edit', 18) + '</button>' +
      (idx >= 0 ? '<button class="iconbtn" data-act="skip" aria-label="Пропустити адресу" style="width:46px;height:46px;border:1.5px solid #E4E4E7;box-shadow:none">' + icon('skip') + '</button>' : '') + '</div></div>';
    var qr = $('#q-r'); if (qr) { qr.focus(); qr.onkeydown = function (e) { if (e.key === 'Enter') quickVisit(p.id, 'ok'); }; }
  }

  /* ---------- Нова точка тапом по карті ---------- */
  var addMarker = null;
  function cleanStreet(n) { return String(n || '').replace(/^(вулиця|вул\.|провулок|пров\.)\s+/i, '').replace(/\s+(вулиця|провулок)$/i, '').trim(); }
  function nearestFeature(feats, pt) {
    var best = null, bd = Infinity;
    feats.forEach(function (f) {
      var cs = f.geometry.type === 'Point' ? [f.geometry.coordinates] : f.geometry.type === 'LineString' ? f.geometry.coordinates : f.geometry.type === 'MultiLineString' ? [].concat.apply([], f.geometry.coordinates) : [];
      cs.forEach(function (c) { var q = map.project(c), d = Math.hypot(q.x - pt.x, q.y - pt.y); if (d < bd) { bd = d; best = f; } });
    });
    return best;
  }
  /* село для нової точки: більшість серед 7 найближчих точок у радіусі 1,5 км; поруч нікого — вибране зараз село */
  /* село для нової точки: якщо на головній/карті вибрано конкретне село — завжди воно (ти ходиш саме по ньому);
     вгадування за сусідніми точками — лише коли вибрано «Уся дільниця» */
  function guessVillage(pos) {
    var sel = newVillage(); if (sel) return { v: sel, how: 'вибране село' };
    var near = [];
    S.points.forEach(function (q) { if (!q.village) return; var d = dist(pos, q); if (d < 1500) near.push({ v: q.village, d: d }); });
    near.sort(function (a, b) { return a.d - b.d; }); near = near.slice(0, 7);
    if (!near.length) return { v: newVillage(), how: newVillage() ? 'вибране село' : 'поруч немає точок' };
    var c = {}; near.forEach(function (x) { c[x.v] = (c[x.v] || 0) + 1; });
    var v = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0];
    return { v: v, how: 'за сусідніми точками, найближча ' + Math.round(near[0].d) + ' м' };
  }
  /* номер будинку: цифрова клавіатура + кнопки для літер і дробу (6а, 2/1), клавіатура не ховається */
  function houseKeys(id) { return '<div class="hkeys" data-for="' + id + '">' + ['а', 'б', 'в', 'г', 'д', '/'].map(function (t) { return '<button type="button" class="hk" data-t="' + t + '">' + t + '</button>'; }).join('') + '<button type="button" class="hk hk-abc" data-t="abc">' + ((document.getElementById(id) || {}).getAttribute && document.getElementById(id).getAttribute('inputmode') === 'text' ? 'Цифри' : 'Букви') + '</button></div>'; }
  function villageRow(cur, how, act) {
    return '<button type="button" class="input selbtn" data-act="' + act + '" style="height:56px"><span class="col" style="gap:1px;align-items:flex-start;min-width:0"><span class="small mute" style="font-size:11px">Село' + (how ? ' · ' + esc(how) : '') + '</span>' +
      '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%">' + esc(cur || 'Без села') + '</span></span>' + icon('down', 18, 2.4) + '</button>';
  }
  /* нове село: назва з великої літери, без зайвих пробілів; якщо таке вже є (без урахування регістру) — беремо наявне */
  function addVillage(cb) {
    var n = (prompt('Назва нового населеного пункту') || '').trim().replace(/\s+/g, ' ');
    if (!n) return;
    n = n.charAt(0).toUpperCase() + n.slice(1);
    var key = function (t) { return t.toLowerCase().replace(/[^а-яіїєґa-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' '); };
    var same = villages().filter(function (x) { return key(x.name) === key(n); })[0];
    /* село вже є (наприклад, бачу його через свої точки) — все одно позначаємо як додане зараз, щоб воно дійшло й до колег */
    if (same) { var ad0 = Object.assign({}, S.meta.villAdded || {}); ad0[same.name] = Date.now(); var ex0 = (S.meta.extraVillages || []).filter(function (v) { return v !== same.name; }).concat([same.name]);
      return Promise.all([setMeta('villAdded', ad0), setMeta('extraVillages', ex0)]).then(function () { toast('Таке село вже є: ' + same.name + '. Позначено для колег'); cb(same.name); }); }
    var ex = (S.meta.extraVillages || []).concat([n]), ad = Object.assign({}, S.meta.villAdded || {}); ad[n] = Date.now();
    Promise.all([setMeta('extraVillages', ex), setMeta('villAdded', ad)]).then(function () { toast('Додано село: ' + n); cb(n); });
  }
  var NEW_V = { v: '__newv', l: '+ Додати нове село', sub: 'якого ще немає в списку', hot: true };
  function pickVillageFor(cur, cb) {
    var vs = villages().filter(function (x) { return x.name !== 'Без села'; });
    var hv = village() && village() !== ALL ? village() : null, list = vs.map(function (x) { return { v: x.name, l: x.name, sub: x.n + ' точок' }; });
    var pinned = hv ? list.filter(function (o) { return o.v === hv; }).map(function (o) { return Object.assign({}, o, { head: 'Обране на головній', hot: true }); }) : [];
    var rest = letterHeads(list.filter(function (o) { return o.v !== hv; }));
    openSheet('У яке село', pinned.concat(rest, [{ v: '', l: 'Без села', sub: 'уточнити пізніше' }]), cur || '', function (v) { if (v === '__newv') addVillage(cb); else cb(v); }, { btn: { v: '__newv', l: 'Нове' }, pin: pinned.length, search: 'Пошук села' });
  }
  /* «вулиця, якою йду»: після збереження точки її вулиця підставляється в наступні нові точки цього села,
     поки не скинеш або не почнеш іншу вулицю; щодня обнуляється */
  function stickyStreet(v) { var x = S.meta.stickyStreet; return x && x.day === today() && x.street && (x.village || null) === (v || null) ? x.street : ''; }
  /* велике питання на весь низ екрана (для старших контролерів системне вікно confirm задрібне) */
  function bigAsk(o) {
    return new Promise(function (ok) {
      var d = document.createElement('div'); d.className = 'bigask';
      d.innerHTML = '<div class="bigask-sh" role="dialog" aria-modal="true"><div class="bigask-ic">' + icon('alert', 28, 2.4) + '</div><div class="bigask-t">' + esc(o.title) + '</div>' +
        (o.text ? '<div class="bigask-x">' + esc(o.text) + '</div>' : '') +
        (o.a ? '<button class="btn" data-k="a">' + esc(o.a) + '</button>' : '') + '<button class="btn sec" data-k="b">' + esc(o.b || 'Скасувати') + '</button>' +
        (o.c ? '<button class="bigask-c" data-k="c">' + esc(o.c) + '</button>' : '') + '</div>';
      d.addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (!b && e.target !== d) return; e.stopPropagation(); d.remove(); ok(b ? b.getAttribute('data-k') : null); });
      document.body.appendChild(d);
    });
  }
  /* точка далеко від людини або від села — головна помилка без супутника: тап «навмання» за кілометр від села */
  function posFresh() { return S.pos && !S.pos.stale && (S.pos.acc || 999) <= 100 && Date.now() - (S.pos.ts || 0) < 180000; }
  function farWhy(lat, lon, v) {
    var c = { lat: lat, lon: lon };
    if (posFresh()) { var d = dist(S.pos, c); if (d > 150) return { title: 'Точка за ' + fdist(d) + ' від вас', text: 'Будинок абонента має бути там, де ви зараз стоїте.', me: true }; }
    var vp = v ? villagePoints(v) : []; if (vp.length >= 3) { var bd = Infinity; vp.forEach(function (p) { var dd = dist(p, c); if (dd < bd) bd = dd; });
      if (bd > 700) return { title: 'Точка далеко від села ' + v, text: 'До найближчої адреси села ' + fdist(bd) + '. Перевірте, чи ви не помилились місцем.', me: posFresh() }; }
    return null;
  }
  function farAsk(w) { return bigAsk({ title: w.title, text: w.text, a: w.me ? 'Поставити там, де я стою' : '', b: 'Скасувати', c: 'Все одно поставити там' }); }
  /* чи є зараз знімок супутника: з мережею, або село збережене офлайн */
  /* чи є знімок супутника: з мережею, або збережене село. «Уся дільниця» — село найближчої до центру карти точки */
  function satAvail() {
    if (navigator.onLine) return true;
    var so = S.meta.satOff || {}, v = village();
    if (v === ALL && map) { var c = map.getCenter(), best = null, bd = Infinity; S.points.forEach(function (p) { var d = Math.abs(p.lat - c.lat) + Math.abs(p.lon - c.lng); if (d < bd) { bd = d; best = p; } }); v = best ? best.village : v; }
    return !!so[v];
  }
  /* попередження лише в простому режимі, і його можна закрити (до перезапуску застосунку) */
  /* звичайний режим: хід збереження супутника — тихий рядок під фільтрами, а не повідомлення поверх кнопок */
  function satNowText() { return S.satNow.done ? 'Супутник збережено' : 'Зберігаю супутник · ' + S.satNow.p + '%'; }
  function satNowHtml() { return S.satNow ? '<div class="satln quiet" id="satnow" style="width:auto;align-self:flex-start">' + icon('globe', 16, 2.4) + '<span>' + satNowText() + '</span></div>' : ''; }
  function satNote(st) {
    S.satNow = st; var e = $('#satnow'), a = $('#apanel');
    if (!st) { if (e) e.remove(); return; }
    if (e) e.querySelector('span').textContent = satNowText(); else if (a && !S.meta.simple) a.insertAdjacentHTML('beforeend', satNowHtml());
    if (st.done) setTimeout(function () { if (S.satNow === st) satNote(null); }, 4000);
  }
  function satQuiet() { return !S.meta.simple && /^#(map|all)/.test(location.hash); }
  function satLine() {
    if (!S.meta.simple) return satNowHtml();
    var sat = (S.meta.layer || 'scheme') === 'sat';
    if (sat && satAvail()) return '<div class="satln ok">' + icon('check', 18, 2.6) + '<span>Супутник є' + (posFresh() ? '. Ви на карті: ±' + Math.round(S.pos.acc) + ' м' : '') + '</span></div>';
    if (S.satHide) return '';
    /* тихий рядок замість великої жовтої плашки; сам зникає за 6 с */
    clearTimeout(satLine._t); satLine._t = setTimeout(function () { S.satHide = true; var e = document.querySelector('.satln.quiet'); if (e) e.remove(); }, 6000);
    return '<div class="satln quiet">' + icon('globe', 16, 2.4) + '<span>Будинків не видно? Ставте точку кнопкою «Я біля будинку»</span></div>';
  }
  /* простий режим: адреса поруч — лише 4 великі кнопки доступу і «Зберегти»; решта — за «Більше» */
  function quickAccess(p) {
    var old = document.getElementById('qa-ov'); if (old) old.remove();
    var st = p.status, ov = document.createElement('div'); ov.id = 'qa-ov'; ov.className = 'qa-ov';
    var draw = function () {
      ov.innerHTML = '<div class="qa-sheet"><div class="between" style="align-items:flex-start;gap:10px"><div class="col" style="gap:2px;min-width:0"><span class="sh-mute">Ви біля адреси' + (S.pos ? ' · ' + fdist(dist(S.pos, p)) : '') + '</span><span class="sh-addr">' + esc(addr(p)) + '</span></div>' +
        '<button class="iconbtn" data-qa="close" aria-label="Закрити" style="box-shadow:none;background:#F4F4F5;flex-shrink:0">' + icon('close', 20, 2.4) + '</button></div>' +
        bioBox(p) + '<span class="sh-mute">Доступ до лічильника</span>' +
        '<div class="qa-grid">' + ST_ORDER.map(function (k) { return '<button class="qa-st' + (st === k ? ' on' : '') + '" data-qa="st" data-v="' + k + '">' + dotHtml(k) + '<b>' + ST[k].label + '</b></button>'; }).join('') + '</div>' +
        '<button class="btn qa-save" data-qa="save">Зберегти</button>' +
        '<button class="btn sec" data-qa="more" style="height:52px">Більше: мітки, фото, адреса</button></div>';
    };
    ov.addEventListener('click', function (e) {
      if (e.target === ov) return ov.remove();
      var b = e.target.closest('[data-qa]'); if (!b) return; var k = b.getAttribute('data-qa');
      if (k === 'close') return ov.remove();
      if (k === 'st') { st = b.getAttribute('data-v'); return draw(); }
      if (k === 'more') { ov.remove(); return go('#card/' + p.id); }
      if (k === 'save') { var ch = p.status !== st; p.status = st; savePoint(p).then(function () { ov.remove(); toast(ch ? 'Збережено · ' + ST[st].label.toLowerCase() : 'Збережено'); S.route = null; if (/^#(map|all)/.test(location.hash || '#home')) { updateMap(); renderSheet(); } }); }
    });
    draw(); document.body.appendChild(ov);
  }
  /* «Я біля будинку»: поруч є точка — відкриваємо її; немає — додаємо нову за GPS там, де людина стоїть */
  function hereAct() {
    if (!S.pos) { toast('Шукаю, де ви… Вийдіть на відкрите місце'); startGps(); return; }
    var best = null, bd = 25; S.points.forEach(function (p) { var d = dist(S.pos, p); if (d < bd) { bd = d; best = p; } });
    if (best) { if (S.meta.simple) quickAccess(best); else go('#card/' + best.id); } else go('#bind/new');
  }
  /* ---------- Видалення кількох точок у колі (неправильно нанесений будинок) ---------- */
  function normSt(x) { return String(x || '').toLowerCase().replace(/(вулиця|вул\.?|провулок|пров\.?)/g, '').replace(/[^а-яіїєґa-z0-9]/g, ''); }
  function bulkList() {
    var b = S.bulk; if (!b) return [];
    var out = []; S.points.forEach(function (p) { if (dist(b.c, p) > b.r) return; if (b.only && b.st && p.street && normSt(p.street) !== b.st) return; out.push(p); });
    return out;
  }
  function bulkStart(p) {
    S.bulk = { c: { lat: p.lat, lon: p.lon }, r: 40, st: normSt(p.street), stName: p.street || '', only: !!p.street };
    S.sel = null; renderMap.fitNext = false;
    go('#map');
    setTimeout(function () { if (map) map.easeTo({ center: [p.lon, p.lat], zoom: 18.3, duration: 400 }); bulkDraw(); }, 300);
  }
  function bulkCircle() {
    var b = S.bulk, cs = [], kx = 111320 * Math.cos(b.c.lat * Math.PI / 180);
    for (var i = 0; i <= 64; i++) { var a = i / 64 * 2 * Math.PI; cs.push([b.c.lon + Math.cos(a) * b.r / kx, b.c.lat + Math.sin(a) * b.r / 110540]); }
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [cs] }, properties: {} };
  }
  function bulkDraw() {
    var b = S.bulk, ui = $('#bulkui');
    if (!b) { if (ui) ui.remove(); if (map && map.getLayer('bulk-f')) { map.removeLayer('bulk-f'); map.removeLayer('bulk-l'); map.removeSource('bulk'); } return; }
    if (map && mapReady) {
      var fc = { type: 'FeatureCollection', features: [bulkCircle()] };
      if (map.getSource('bulk')) map.getSource('bulk').setData(fc);
      else { map.addSource('bulk', { type: 'geojson', data: fc }); map.addLayer({ id: 'bulk-f', type: 'fill', source: 'bulk', paint: { 'fill-color': '#DC2626', 'fill-opacity': 0.18 } }); map.addLayer({ id: 'bulk-l', type: 'line', source: 'bulk', paint: { 'line-color': '#DC2626', 'line-width': 3 } }); }
    }
    var L = bulkList();
    if (!ui) { ui = document.createElement('div'); ui.id = 'bulkui'; ui.className = 'bulkui'; document.body.appendChild(ui);
      ui.addEventListener('click', function (e) { var t = e.target.closest('[data-bk]'); if (!t) return; var k = t.getAttribute('data-bk');
        if (k === 'r') { S.bulk.r = +t.getAttribute('data-v'); bulkDraw();
          /* велике коло — віддаляємо карту, щоб його було видно цілком */
          if (map) { var bb = bulkCircle().geometry.coordinates[0], lo = bb.map(function (q) { return q[0]; }), la = bb.map(function (q) { return q[1]; });
            map.fitBounds([[Math.min.apply(null, lo), Math.min.apply(null, la)], [Math.max.apply(null, lo), Math.max.apply(null, la)]], { padding: { top: 140, bottom: Math.round(innerHeight * 0.45), left: 30, right: 30 }, maxZoom: 18.3, duration: 400 }); } }
        else if (k === 'only') { S.bulk.only = !S.bulk.only; bulkDraw(); }
        else if (k === 'x') { S.bulk = null; bulkDraw(); render(); }
        else if (k === 'go') bulkDel();
        else if (k === 'vil') bulkVillage(); }); }
    ui.innerHTML = '<div class="bigask-sh" style="gap:10px"><div class="between"><b style="font-size:20px">Точки в червоному колі</b><button class="iconbtn" data-bk="x" aria-label="Скасувати" style="box-shadow:none;background:#F1F1F3;width:40px;height:40px">' + icon('close', 18, 2.4) + '</button></div>' +
      '<div class="small mute">Торкніться карти, щоб пересунути коло. Розмір кола:</div>' +
      '<div class="bk-rs">' + [15, 40, 100, 250, 500, 1000, 2000, 3000, 5000].map(function (r) { return '<button class="chip' + (b.r === r ? ' on' : '') + '" data-bk="r" data-v="' + r + '">' + (r >= 1000 ? r / 1000 + ' км' : r + ' м') + '</button>'; }).join('') + '</div>' +
      (b.st ? '<button class="chip' + (b.only ? ' on' : '') + '" data-bk="only" style="height:40px;align-self:flex-start">' + (b.only ? '✓ ' : '') + 'Лише вулиця ' + esc(b.stName) + '</button>' : '') +
      (L.length > 40 ? '<div class="small" style="line-height:1.4"><b>За селами:</b> ' + (function () { var c = {}; L.forEach(function (p) { var k = p.village || 'Без села'; c[k] = (c[k] || 0) + 1; }); return Object.keys(c).sort(function (x, y) { return c[y] - c[x]; }).map(function (k) { return esc(k) + ' ' + c[k]; }).join(' · '); })() + '</div>' :
      '<div class="small" style="max-height:72px;overflow:auto;line-height:1.4">' + (L.length ? L.slice(0, 40).map(function (p) { return esc(addr0(p)); }).join(' · ') + (L.length > 40 ? ' …' : '') : 'У колі немає точок') + '</div>') +
      '<div class="row" style="gap:8px"><button class="btn" data-bk="vil" style="height:60px;font-size:17px;flex:1"' + (L.length ? '' : ' disabled') + '>Змінити село (' + L.length + ')</button>' +
      (b.r > 100 ? '' : '<button class="btn" data-bk="go" style="height:60px;background:#B91C1C;font-size:17px;flex:1"' + (L.length ? '' : ' disabled') + '>Видалити (' + L.length + ')</button>') + '</div>' +
      (b.r > 100 ? '<div class="small mute">Видалення доступне лише для кола до 100 м, щоб випадково не стерти пів села.</div>' : '') + '</div>';
  }
  /* перенести всі точки кола в інше село (наприклад, внесли в сусіднє село помилково) */
  function bulkVillage() {
    var L = bulkList(); if (!L.length) return;
    var cnt = {}; L.forEach(function (p) { var k = p.village || 'Без села'; cnt[k] = (cnt[k] || 0) + 1; });
    var cur = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
    pickVillageFor(cur === 'Без села' ? null : cur, function (v) {
      if (!v) return;
      var n = L.filter(function (p) { return p.village !== v; }).length; if (!n) return toast('Усі точки вже в селі ' + v);
      bigAsk({ title: 'Перенести ' + n + ' ' + plural(n, 'точку', 'точки', 'точок') + ' в село ' + v + '?', text: 'Зараз: ' + Object.keys(cnt).map(function (k) { return k + ' ' + cnt[k]; }).join(', ') + '. Зміниться на всіх телефонах після синхронізації.', a: 'Так, перенести', b: 'Скасувати' }).then(function (r) {
        if (r !== 'a') return;
        Promise.all(L.filter(function (p) { return p.village !== v; }).map(function (p) { p.village = v; return savePoint(p); })).then(function () {
          S.route = null; invalidate(); toast('Перенесено в ' + v + ': ' + n); bulkDraw(); render(); });
      });
    });
  }
  function bulkDel() {
    var L = bulkList(); if (!L.length) return;
    bigAsk({ title: 'Видалити ' + L.length + ' ' + plural(L.length, 'точку', 'точки', 'точок') + '?', text: 'Їх буде видалено на всіх телефонах. Відмітки візитів зникнуть з карти. Повернути не можна.', a: 'Так, видалити', b: 'Скасувати' }).then(function (r) {
      if (r !== 'a') return;
      var tb = Object.assign({}, S.meta.deleted || {}), now = Date.now();
      L.forEach(function (p) { S.points.delete(p.id); tb[p.id] = now; });
      Promise.all([setMeta('deleted', tb)].concat(L.map(function (p) { return del('points', p.id); }))).then(function () {
        S.route = null; S.sel = null; invalidate(); S.bulk = null; bulkDraw(); toast('Видалено ' + L.length + ' ' + plural(L.length, 'точку', 'точки', 'точок')); render(); });
    });
  }
  function startAdd(ll, pt) {
    var street = '', house = '';
    try {
      var box = [[pt.x - 70, pt.y - 70], [pt.x + 70, pt.y + 70]];
      var hn = map.getLayer('housenumber') ? map.queryRenderedFeatures(box, { layers: ['housenumber'] }) : [];
      var nh = nearestFeature(hn, pt); if (nh) house = nh.properties.housenumber || '';
      var sn = map.getLayer('street-name') ? map.queryRenderedFeatures([[pt.x - 160, pt.y - 160], [pt.x + 160, pt.y + 160]], { layers: ['street-name'] }) : [];
      var ns = nearestFeature(sn, pt); if (ns) street = cleanStreet(ns.properties.name);
    } catch (x) { /* карта без даних — поля порожні */ }
    var gv = guessVillage({ lat: ll.lat, lon: ll.lng });
    var ss = stickyStreet(gv.v);
    S.adding = { lat: ll.lat, lon: ll.lng, street: ss || street, house: house, st: 'y', auto: !!(street || house) && !ss, sticky: !!ss, village: gv.v, how: gv.how, vSet: false };
    if (!addMarker) {
      var el = document.createElement('div'); el.className = 'addpin';
      el.innerHTML = '<svg width="34" height="44" viewBox="0 0 40 52" aria-hidden="true"><path d="M20 50s-17-15-17-29A17 17 0 0137 21c0 14-17 29-17 29z" fill="#111" stroke="#fff" stroke-width="3"/><circle cx="20" cy="21" r="7" fill="#fff"/></svg>';
      addMarker = new maplibregl.Marker({ element: el, anchor: 'bottom', draggable: true }).setLngLat(ll).addTo(map);
      addMarker.on('dragend', function () { var c = addMarker.getLngLat(); if (S.adding) { S.adding.lat = c.lat; S.adding.lon = c.lng; if (!S.adding.vSet) { var g = guessVillage({ lat: c.lat, lon: c.lng }); S.adding.village = g.v; S.adding.how = g.how; renderSheet(); } } });
    } else addMarker.setLngLat(ll);
    if (S.meta.sheetMin) setMeta('sheetMin', false);
    renderSheet();
  }
  function cancelAdd(quiet) { S.adding = null; if (addMarker) { addMarker.remove(); addMarker = null; } if (!quiet) renderSheet(); }
  function renderAddSheet(el) {
    var a = S.adding;
    el.innerHTML = '<div class="sheet add-sheet"><div class="between"><div class="h2">Нова точка тут</div><button class="iconbtn" data-act="addCancel" aria-label="Скасувати" style="box-shadow:none;background:#F1F1F3;width:40px;height:40px">' + icon('close', 18, 2.4) + '</button></div>' +
      '<div class="grid2" style="grid-template-columns:2fr 1fr;gap:8px"><input id="ad-s" class="input" placeholder="Вулиця" value="' + esc(a.street) + '"><input id="ad-h" class="input" inputmode="numeric" data-house="1" autocomplete="off" placeholder="Будинок" value="' + esc(a.house) + '"></div>' +
      (a.sticky && stickyStreet(a.village) ? '<div class="sticky-row add-extra">' + icon('pin', 14) + '<span>Вулиця тримається до кінця дня</span><button class="chip" data-act="stickyOff">Інша вулиця</button></div>' : '') +
      '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px">' + ST_ORDER.map(function (s) {
        return '<button class="opt' + (a.st === s ? ' on' : '') + '" data-act="addSt" data-v="' + s + '" style="min-height:44px;align-items:center;padding:6px 4px">' + dotHtml(s) + '<small style="opacity:1;font-weight:700">' + ST[s].short + '</small></button>';
      }).join('') + '</div>' +
      villageRow(a.village, a.vSet ? 'вибрано вручну' : a.how, 'addVillage').replace('class="input selbtn"', 'class="input selbtn add-extra"') +
      '<div class="small mute add-extra">' + (a.auto ? 'Адресу підставлено з карти, перевірте. ' : '') + 'Мітку можна перетягнути.</div>' +
      '<button class="btn" data-act="addSave">' + icon('pin') + 'Зберегти точку</button></div>';
    $('#ad-s').oninput = function () { a.street = this.value; };
    $('#ad-h').oninput = function () { a.house = this.value; };
    /* «→ / Готово» на клавіатурі зберігає точку: не треба ховати клавіатуру і шукати кнопку */
    ['#ad-s', '#ad-h'].forEach(function (sel) { var i = $(sel); if (i) { i.setAttribute('enterkeyhint', sel === '#ad-h' ? 'done' : 'next'); i.onkeydown = function (e) { if (e.key !== 'Enter') return; e.preventDefault(); if (sel === '#ad-s') { var h = $('#ad-h'); if (h) h.focus(); return; } this.blur(); saveAdd(); }; } });
  }
  function saveAdd() {
    var a = S.adding; if (!a) return;
    if (!a.farOk) { var fw = farWhy(a.lat, a.lon, a.vSet ? a.village : (a.village || village())); if (fw) return farAsk(fw).then(function (r) {
      if (r === 'a' && S.pos) { a.lat = S.pos.lat; a.lon = S.pos.lon; if (addMarker) addMarker.setLngLat([S.pos.lon, S.pos.lat]); a.farOk = true; saveAdd(); }
      else if (r === 'c') { a.farOk = true; saveAdd(); } }); }
    var s = a.street.trim(), h = a.house.trim(), near = null, bd = Infinity;
    S.points.forEach(function (q) { var d = dist(a, q); if (d < bd && q.village) { bd = d; near = q; } });
    var p = { id: newPid(), lat: +a.lat.toFixed(6), lon: +a.lon.toFixed(6), village: a.village || null,
      street: s, house: h, status: a.st, tags: a.jur ? ['jur'] : [], note: '', src: 'вручну (карта)', created: today(), createdBy: me().id,
      flags: [].concat(s ? [] : ['no_street'], h ? [] : ['no_house']) };
    if (!dupGuard(p)) { cancelAdd(true); return; }
    S.points.set(p.id, p); S.route = null; cancelAdd(true); S.sel = p.id;
    if (s) setMeta('stickyStreet', { street: s, village: p.village || null, day: today() });
    savePoint(p).then(function () { toast('Точку додано: ' + addr(p) + ' · ' + (p.village || 'без села')); updateMap(); renderSheet(); });
  }

  /* ---------- Усі мітки з фільтрами ---------- */
  function CY() { return [['ok', 'Зчитано вчасно'], ['miss', 'Список ' + NORM()], ['todo', 'Немає даних']]; }
  function cycleState(p) { return readThisCycle(p) ? 'ok' : in180(p) ? 'miss' : 'todo'; }
  /* вибрана вулиця (або кілька) в обраному селі — спільна для карти обходу, «Усіх точок» і маршруту */
  function streetSel() { var v = village(); if (!v || v === ALL) return null; var L = (routeCfg().streets || {})[v] || []; return L.length ? L : null; }
  function streetSet() {
    var L = streetSel(); if (!L) return null;
    var k = village() + '|' + L.join('|') + '|' + S.points.size + '|' + Math.floor(Date.now() / 1000);
    if (streetSet.k === k) return streetSet.m;
    var m = {}; villagePoints().forEach(function (p) { if (L.indexOf(p.street) >= 0) m[p.id] = 1; });
    streetSet.k = k; streetSet.m = m; return m;
  }
  function streetPill() {
    var v = village(); if (!v || v === ALL || S.meta.simple) return '';
    var L = streetSel();
    return '<div class="row" style="gap:6px;max-width:100%"><button class="pill strpill' + (L ? ' on' : '') + '" data-act="pickStreet">' + icon('streets', 16) + '<span class="strpill-t">' + (L ? (L.length === 1 ? esc(L[0]) : L.length + ' ' + plural(L.length, 'вулиця', 'вулиці', 'вулиць')) : 'Усі вулиці') + '</span>' + icon('down', 14, 2.4) + '</button>' +
      (L ? '<button class="pill strx" data-act="clearStreet" aria-label="Показати всі вулиці">' + icon('close', 16, 2.6) + '</button>' : '') + '</div>';
  }
  function setStreet(val) {
    var v = village(); if (!v || v === ALL) return;
    var nc = Object.assign({}, S.meta.routeCfg || {}); nc.streets = Object.assign({}, nc.streets || {}); nc.streets[v] = val ? [val] : [];
    setMeta('routeCfg', nc).then(function () { S.route = null; S.sel = null; renderMap.fitNext = true; renderAll.fitNext = true; render(); });
  }
  /* точка явно не в цьому селі: поза межею села (якщо межа є) і далі 1 км від його середини; без межі — далі 3 км.
     Так видно точки, які записали не в те село (напр. Здолбунів → Здовбиця) */
  function farFromVillage(v) {
    var ps = villagePoints(v); if (ps.length < 5) return {};
    var med = function (a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1]; };
    var c = { lat: med(ps.map(function (p) { return p.lat; })), lon: med(ps.map(function (p) { return p.lon; })) };
    var rings = ((S.meta.satGeo || {})[v] || {}).rings || [];
    var inPoly = function (p) { var inn = false; rings.forEach(function (r) { for (var i = 0, j = r.length - 1; i < r.length; j = i++) { var yi = r[i][1], yj = r[j][1], xi = r[i][0], xj = r[j][0]; if ((yi > p.lat) !== (yj > p.lat) && p.lon < (xj - xi) * (p.lat - yi) / (yj - yi) + xi) inn = !inn; } }); return inn; };
    /* без межі поріг залежить від розміру села: місто (Здолбунів) ширше за село — не позначаємо його окраїни */
    var ds = ps.map(function (p) { return dist(p, c); }).sort(function (x, y) { return x - y; }), thr = Math.max(3000, ds[Math.floor(ds.length * 0.75)] * 2.5);
    var out = {}; ps.forEach(function (p) { if (rings.length ? !inPoly(p) && dist(p, c) > 1000 : dist(p, c) > thr) out[p.id] = 1; });
    return out;
  }
  function pickStreet() {
    var v = village(); if (!v || v === ALL) return;
    var far = farFromVillage(v), cnt = {}, fc = {};
    villagePoints().forEach(function (p) { if (!p.street) return; cnt[p.street] = (cnt[p.street] || 0) + 1; if (far[p.id]) fc[p.street] = (fc[p.street] || 0) + 1; });
    var mk = function (n) { var f = fc[n] || 0; return { v: n, l: n, sub: cnt[n] + ' ' + plural(cnt[n], 'точка', 'точки', 'точок') + (f ? ' · ' + (f === cnt[n] ? 'усі' : f) + ' далеко від села' : '') }; };
    var names = Object.keys(cnt).sort(ukSort);
    /* вулиці, де всі точки далеко від села, — окремо внизу: швидше за все, їх записали не в те село */
    var ok = names.filter(function (n) { return (fc[n] || 0) < cnt[n]; }), bad = names.filter(function (n) { return (fc[n] || 0) === cnt[n]; });
    var L = streetSel();
    openSheet('Вулиця · ' + v, [{ v: '', l: 'Усі вулиці', sub: 'показати все село' }].concat(letterHeads(ok.map(mk)),
      bad.map(function (n, i) { var o = mk(n); if (!i) o.head = 'Схоже, з іншого села: перевірте, де стоять точки'; return o; })), L && L.length === 1 ? L[0] : '', setStreet, { search: 'Частина назви вулиці', searchBtn: true });
  }
  function allF() { return S.meta.allF || { st: [], cy: [] }; }
  var vbCache = {};
  function visitedBy(who) { var key = who + ':' + S.visits.length; if (vbCache.k === key) return vbCache.m; var m = {}; S.visits.forEach(function (v) { if ((v.by || me().id) === who) m[v.pointId] = 1; }); vbCache = { k: key, m: m }; return m; }
  function authors() { var a = {}; a[me().id] = 1; S.visits.forEach(function (v) { if (v.by) a[v.by] = 1; }); S.points.forEach(function (p) { if (p.createdBy) a[p.createdBy] = 1; }); return Object.keys(a); }
  /* skip: група фільтра, яку не враховуємо (для лічильників на чипах цієї ж групи) */
  function allPass(p, F, skip) {
    var SF = streetSet(); if (SF && !SF[p.id]) return false;
    if (skip !== 'st' && F.st.length && !F.st.some(function (f) { return stMatch(p, f); })) return false;
    if (skip !== 'cy' && F.cy.length && F.cy.indexOf(cycleState(p)) < 0) return false;
    var who = F.who || (F.mine ? me().id : null);
    if (skip !== 'who' && who && canon(p.createdBy) !== who && !visitedBy(who)[p.id] && !Object.keys(S.meta.alias || {}).some(function (a) { return canon(a) === who && (p.createdBy === a || visitedBy(a)[p.id]); })) return false;
    return true;
  }
  function allFiltered() {
    var F = allF(), out = [];
    S.points.forEach(function (p) { if (allPass(p, F)) out.push(p); });
    return out;
  }
  function allActive(F) { return F.st.length + F.cy.length + (F.mine || F.who ? 1 : 0); }
  function allOpen() { return mapMode === 'all' && S.meta.allMin === false; }
  /* фільтри і картка точки не відкриті одночасно */
  function selPoint(id) {
    S.sel = id;
    if (allOpen()) { setMeta('allMin', true); renderAll.fitNext = false; render(); return; }
    updateMap(); renderSheet();
  }
  /* пошук прямо на карті «Мітки»: адреса, ПІБ, серійний, номер прилада, телефон; найближчі — першими */
  var AQ = '', AQ_ST = {};
  function searchPoints(q, max) {
    q = q.toLowerCase(); var res = [];
    S.points.forEach(function (p) {
      var f = p.fields || {};
      var hay = [p.village, p.street, p.house, p.orig, p.note, f.fio, f.serial, f.devicePlace, f.phone, f.account].join(' ').toLowerCase();
      if (q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; })) res.push(p);
    });
    var ref = S.pos || centroid(villagePoints().length ? villagePoints() : res.length ? res : [{ lat: 50.4, lon: 26.2 }]);
    /* точний збіг номера будинку — першим: «Шосова 4» ставить буд. 4 вище за 40 і 48 */
    var words = q.split(/\s+/), exact = function (p) { return words.indexOf(String(p.house || '').toLowerCase()) >= 0 ? 0 : 1; };
    res.sort(function (a, b) { return exact(a) - exact(b) || dist(ref, a) - dist(ref, b); });
    return { list: res.slice(0, max || 8), total: res.length, ref: ref };
  }
  /* довідник вулиць з карти OpenStreetMap: збираємо назви з уже завантажених ділянок карти (і зі збережених офлайн),
     щоб шукати вулицю навіть там, де ще немає жодної нашої точки. Зберігається на телефоні, росте з кожним переглядом */
  var streetIdx = null, harvestT = 0, harvestSave = null;
  function stIdx() { if (!streetIdx) streetIdx = Object.assign({}, S.meta.osmStreets || {}); return streetIdx; }
  function harvestStreets() {
    if (!map || !map.getSource || !map.getSource('osm') || Date.now() - harvestT < 2500) return; harvestT = Date.now();
    var idx = stIdx(), add = 0, fs;
    try { fs = map.querySourceFeatures('osm', { sourceLayer: 'transportation_name' }); } catch (x) { return; }
    fs.forEach(function (f) {
      var n = f.properties && (f.properties['name:uk'] || f.properties.name); if (!n || n.length < 3) return;
      var g = f.geometry, cs = g.type === 'LineString' ? g.coordinates : g.type === 'MultiLineString' ? [].concat.apply([], g.coordinates) : null; if (!cs || !cs.length) return;
      var lon = 0, lat = 0, w = 180, e = -180, so = 90, no = -90; cs.forEach(function (c) { w = Math.min(w, c[0]); e = Math.max(e, c[0]); so = Math.min(so, c[1]); no = Math.max(no, c[1]); });
      lon = (w + e) / 2; lat = (so + no) / 2;
      /* та сама назва в іншому селі — окремий запис (ключ: назва + клітинка ~5 км) */
      var key = n + '|' + Math.round(lat * 20) + ':' + Math.round(lon * 14), o = idx[key];
      if (!o) { idx[key] = { n: n, b: [+w.toFixed(5), +so.toFixed(5), +e.toFixed(5), +no.toFixed(5)] }; add++; }
      else { var b = o.b, nb = [Math.min(b[0], w), Math.min(b[1], so), Math.max(b[2], e), Math.max(b[3], no)].map(function (x) { return +x.toFixed(5); }); if (nb.join() !== b.join()) { o.b = nb; add++; } }
    });
    if (add) { var ks = Object.keys(idx); if (ks.length > 6000) ks.slice(0, ks.length - 6000).forEach(function (k) { delete idx[k]; });
      clearTimeout(harvestSave); harvestSave = setTimeout(function () { setMeta('osmStreets', idx); }, 4000); }
  }
  function searchStreets(q, ref) {
    var stop = { 'вул': 1, 'вул.': 1, 'вулиця': 1, 'пров': 1, 'пров.': 1, 'провулок': 1 };
    var ws = q.toLowerCase().split(/[\s,]+/).filter(function (w) { return w.length > 1 && !stop[w] && !/^\d/.test(w); });
    if (!ws.length) return [];
    var idx = stIdx(), out = [];
    Object.keys(idx).forEach(function (k) { var o = idx[k], nl = o.n.toLowerCase(); if (ws.every(function (w) { return nl.indexOf(w) >= 0; })) {
      var c = { lat: (o.b[1] + o.b[3]) / 2, lon: (o.b[0] + o.b[2]) / 2 }; out.push({ k: k, n: o.n, b: o.b, c: c, d: ref ? dist(ref, c) : 0 }); } });
    out.sort(function (a, b) { return a.d - b.d; });
    /* село — за найближчою нашою точкою (до 3 км) */
    return out.slice(0, 4).map(function (s0) { var best = null, bd = 3000; S.points.forEach(function (p) { if (!p.village) return; var d = dist(s0.c, p); if (d < bd) { bd = d; best = p.village; } }); s0.v = best; return s0; });
  }
  function drawAq() {
    var box = $('#aqres'); if (!box) return;
    var sh = $('#sheet'); if (sh) sh.style.display = AQ ? 'none' : '';
    var ap = $('#apanel'); if (ap) ap.style.display = AQ ? 'none' : 'flex';
    if (!AQ) { box.innerHTML = ''; return; }
    var r = searchPoints(AQ, 8), ql = AQ.toLowerCase();
    var vs = villages().filter(function (v) { return v.name !== 'Без села' && v.name.toLowerCase().split(/[\s-]+/).concat([v.name.toLowerCase()]).some(function (w) { return w.indexOf(ql) === 0; }); }).slice(0, 4);
    var vh = vs.map(function (v) { return '<button class="list-row" data-act="aqVillage" data-v="' + esc(v.name) + '" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left">' + icon('village', 18) + '<div class="col" style="flex-grow:1;min-width:0"><b>' + esc(v.name) + '</b><span class="small mute">село · ' + v.n + ' точок · відкрити маршрут</span></div>' + icon('right', 16, 2.4) + '</button>'; }).join('');
    /* вулиці з карти: показуємо, коли серед наших точок такої вулиці немає або запит саме про вулицю без номера */
    var streetsHave = {}; r.list.forEach(function (p) { if (p.street) streetsHave[p.street.toLowerCase()] = 1; });
    var ss = searchStreets(AQ, S.pos || (map && map.getCenter ? { lat: map.getCenter().lat, lon: map.getCenter().lng } : null)).filter(function (x) {
      return !Object.keys(streetsHave).some(function (h) { return x.n.toLowerCase().indexOf(h) >= 0 || h.indexOf(x.n.toLowerCase()) >= 0; }); }).slice(0, 3);
    AQ_ST = {}; ss.forEach(function (x) { AQ_ST[x.k] = x.b; });
    var sh2 = ss.map(function (x) { return '<button class="list-row" data-act="aqStreet" data-v="' + esc(x.k) + '" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left">' + icon('streets', 18) + '<div class="col" style="flex-grow:1;min-width:0"><b>' + esc(x.n) + '</b><span class="small mute">' + (x.v ? esc(x.v) + ' · ' : '') + 'вулиця на карті, точок ще немає</span></div>' + (x.d ? '<span class="small mute">' + fdist(x.d) + '</span>' : '') + '</button>'; }).join('');
    box.innerHTML = '<div class="card" style="padding:6px 14px;gap:0;box-shadow:0 6px 20px rgba(0,0,0,.08);max-height:46vh;overflow-y:auto">' + vh +
      (r.list.length || vs.length || ss.length ? sh2 + r.list.map(function (p) {
        return '<button class="list-row" data-act="aqPick" data-id="' + p.id + '" style="width:100%;background:none;border-left:0;border-right:0;border-bottom:0;text-align:left">' + pDot(p) + '<div class="col" style="flex-grow:1;min-width:0"><b>' + esc(addr(p)) + '</b><span class="small mute">' + esc(p.village || 'Без села') + ((p.fields || {}).fio ? ' · ' + esc(p.fields.fio) : '') + '</span></div><span class="small">' + fdist(dist(r.ref, p)) + '</span></button>';
      }).join('') + (r.total > 8 ? '<div class="small mute" style="padding:8px 0">Ще ' + (r.total - 8) + ' — уточніть запит</div>' : '')
        : '<div class="small mute" style="padding:12px 0">Нічого не знайдено. Торкніться карти там, де лічильник, щоб додати точку.</div>') + '</div>';
  }
  function renderAll() {
    mapMode = 'all';
    var F = allF(), shown = allFiltered(), cs = { g: 0, y: 0, r: 0, n: 0, jur: 0 }, cc = { ok: 0, miss: 0, todo: 0 };
    S.points.forEach(function (p) {
      if (allPass(p, F, 'st')) { cs[p.status]++; if (isJur(p)) cs.jur++; }
      if (allPass(p, F, 'cy')) cc[cycleState(p)]++;
    });
    var chip = function (grp, v, label, n, dot) {
      var on = F[grp].indexOf(v) >= 0;
      return '<button class="chip fchip' + (on ? ' on' : '') + '" data-act="allF" data-g="' + grp + '" data-v="' + v + '">' + (dot ? dotHtml(v) : '') + label + ' <span style="opacity:.6">' + fmt(n) + '</span></button>';
    };
    var open = S.meta.allMin === false;
    var panel = '<div class="between" style="gap:8px"><button class="pill tilebar mrow-l fbtn" data-act="toggleAll" aria-expanded="' + (open ? 'true' : 'false') + '">' + icon('grid', 18) + '<span class="fbtn-t">Фільтри</span>' + (allActive(F) ? '<span class="fbadge">' + allActive(F) + '</span>' : '') + '<span class="fbtn-n">' + fmt(shown.length) + ' т.</span><span style="display:flex;flex-shrink:0' + (open ? ';transform:rotate(180deg)' : '') + '">' + icon('down', 18, 2.6) + '</span></button>' + mapSeg('all') + '</div>' + streetPill() + (!open ? ''
      : '<div class="card" style="padding:12px;gap:10px;box-shadow:0 6px 20px rgba(0,0,0,.06)">' +
        '<div class="small mute">Доступ</div><div class="tags">' + ST_ORDER.map(function (s) { return chip('st', s, ST[s].short, cs[s], true); }).join('') + chip('st', 'jur', 'Юридичні', cs.jur, true) + '</div>' +
        '<div class="small mute">Норма ' + NORM() + ' днів</div><div class="tags">' + CY().map(function (c) { return chip('cy', c[0], c[1], cc[c[0]]); }).join('') + '</div>' +
        '<div class="small mute">Контролер: внесені або відвідані ним точки</div><div class="tags"><button class="chip fchip' + (!F.who && !F.mine ? ' on' : '') + '" data-act="allWho" data-v="">Усі</button>' + authors().map(function (id) {
          var on = (F.who || (F.mine ? me().id : '')) === id;
          return '<button class="chip fchip' + (on ? ' on' : '') + '" data-act="allWho" data-v="' + esc(id) + '">' + icon('user', 14, 2.4) + esc(whoName(id)) + '</button>'; }).join('') + '</div>' +
        '<div class="between"><span class="small">Показано ' + fmt(shown.length) + ' з ' + fmt(S.points.size) + '</span><span class="row">' +
        (allActive(F) ? '<button class="chip" data-act="allReset">Скинути</button>' : '') +
        '</span></div></div>');
    var lay = S.meta.layer || 'scheme';
    setMeta('mapTab', 'all');
    app.innerHTML = '<div class="mapui" style="top:18px;display:flex;flex-direction:column;gap:10px">' +
      searchBar() + '<div id="apanel" style="display:flex;flex-direction:column;gap:10px' + (AQ ? ';display:none' : '') + '">' + panel +
      '</div></div>' + fabsHtml(false) + '<div id="sheet"></div>' + tabs('all');
    if (S.sel && shown.indexOf(S.points.get(S.sel)) < 0) S.sel = null;
    if (open) S.sel = null;
    document.body.classList.toggle('fopen', open);
    renderSheet();
    var fit = function () { updateMap(); if (renderAll.fitNext !== false) fitTo(shown.length ? shown : Array.from(S.points.values())); renderAll.fitNext = true; };
    if (mapReady) fit(); else S.pendingFit = fit;
    startGps(); onGps(function () { updateMe(); });
    bindSearch();
  }

  /* ---------- Картка ---------- */
  function lastReading(pid) { var v = visitsOf(pid).filter(function (x) { return x.reading != null && x.reading !== ''; }); return v; }
  function renderCard(id) {
    var p = S.points.get(id); if (!p) return go('#home');
    var idx = routeIndex(p.id), cv = cycleMap()[p.id], rd = lastReading(p.id), f = p.fields || {};
    var last = rd[0], prev = rd[1];
    var prevIdx = (p.fields || {}).prevIndex;
    if (!last && prevIdx) last = { reading: prevIdx, ts: null, fromList: true };
    var delta = last && prev ? Number(last.reading) - Number(prev.reading) : null;
    var flags = (p.flags || []).filter(function (x) { return FLAGNAME[x]; });
    var phone = (f.phone || '').replace(/[^\d+]/g, '');
    var navUrl = 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + p.lat + ',' + p.lon;
    /* після записки картка відкривається одразу на «Показниках»: чекаємо показник по телефону */
    if (S.cardId !== id) { S.cardTab = cv && cv.result === 'note' ? 'read' : 'find'; S.cardId = id; }
    var tab = S.cardTab || 'find';
    app.innerHTML = '<div class="screen" style="padding-bottom:40px">' +
      '<div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="small mute" style="font-size:13px">' + esc(p.village || 'Без села') + (idx >= 0 ? ' · №' + (idx + 1) + ' у маршруті' : '') + '</div></div>' +
      '<div class="card big" style="gap:14px">' +
        '<h1 class="h1" style="font-size:26px">' + esc(addr(p)) + '</h1>' +
        (p.orig && p.orig.replace(/\s/g, '').toLowerCase() !== addr(p).replace(/\s/g, '').toLowerCase() ? '<div class="small mute" style="margin-top:-8px">У MAPS.ME: ' + esc(p.orig) + '</div>' : '') +
        bioBox(p) + '<div class="tags">' + (isJur(p) ? '<span class="chip" style="background:#7C3AED;color:#fff">Юридичний</span>' : '') + (isRuin(p) ? '<span class="chip" style="background:#DC2626;color:#fff">Аварійний будинок</span>' : '') + (isOff(p) ? '<span class="chip" style="background:#111;color:#fff">Лічильник відключено</span>' : '') + '<span class="chip">' + dotHtml(p.status) + ST[p.status].label + '</span>' + (in180(p) ? '<span class="chip" style="background:#FEF3C7;color:#92400E">Список ' + NORM() + ' · ' + daysLabel(p) + '</span>' : okMap()[p.id] ? '<span class="chip mute">Зчитано ' + daysLabel(p) + '</span>' : '') + '<span class="chip mute">' + monthName() + ': ' + (cv ? RESNAME[cv.result].toLowerCase() + ' ' + dt(cv.ts) + (cv.by && cv.by !== me().id ? ' · ' + esc(peerName(cv.by)) : '') : 'не відвідано') + '</span>' +
          (splitIdx(p) != null ? '<span class="chip mute"><span class="dot" style="background:' + SEC_COL[splitIdx(p) % SEC_COL.length] + '"></span>' + esc(sectorName(splitIdx(p), splitOf(p.village))) + '</span>' : '') + '</div>' +
        (cv && cv.result === 'note' ? '<div class="small" style="background:#F6F6F7;border-radius:14px;padding:10px 12px;font-weight:700;line-height:1.4">Записку залишено ' + dt(cv.ts) + '. Коли передадуть показник, внесіть його у вкладці «Показники»: він зарахується як «по телефону».</div>' : '') +
        (flags.length ? '<div class="tags">' + flags.map(function (x) { return '<span class="chip" style="background:#FEF3C7;color:#92400E">' + FLAGNAME[x] + '</span>'; }).join('') + '</div>' : '') +
        '<a class="btn" href="#visit/' + p.id + '">' + icon('check', 20, 2.6) + 'Відмітити результат</a>' +
        '<div class="row" style="gap:8px"><button class="btn sec" data-act="showOnMap" data-id="' + p.id + '" style="flex:1">' + icon('map', 18) + 'На карті</button>' +
        '<a class="iconbtn" href="' + navUrl + '" target="_blank" rel="noopener" aria-label="Навігація в Google Maps" style="width:48px;height:48px;border:1.5px solid #E4E4E7;box-shadow:none">' + icon('nav', 18) + '</a>' +
        (phone ? '<a class="iconbtn" href="tel:' + esc(phone) + '" aria-label="Подзвонити" style="width:48px;height:48px;background:#111;color:#fff;box-shadow:none">' + icon('phone', 18) + '</a>' : '') + '</div>' +
      '</div>' +
      dupBox(p) +
      '<div class="seg segw ctabs" style="background:#fff;box-shadow:none;height:48px">' + [['find', 'Як знайти'], ['read', 'Показники'], ['data', 'Дані абонента']].map(function (t) { return '<button data-act="ctab" data-v="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '" style="height:40px">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="cpane col" data-pane="find" style="gap:20px' + (tab === 'find' ? '' : ';display:none') + '">' +
      '<div class="card"><div class="h2" style="font-size:15px">Як знайти</div>' +
        ((p.tags || []).length ? '<div class="tags">' + p.tags.map(function (t) { return '<span class="chip on">' + tagIco(t) + esc(TAGNAME[t] || t) + '</span>'; }).join('') + '</div>' : '') +
        '<div id="photos" class="photos"></div>' +
        '<div class="grid2" style="gap:8px"><label class="btn sec" for="ph-m" style="height:46px">' + icon('camera', 18) + 'Лічильник</label><label class="btn sec" for="ph-h" style="height:46px">' + icon('camera', 18) + 'Будинок, хвіртка</label></div>' +
        '<input id="ph-m" type="file" accept="image/*" capture="environment" hidden data-kind="Лічильник"><input id="ph-h" type="file" accept="image/*" capture="environment" hidden data-kind="Будинок">' + galRow('ph') +
        '<textarea id="note" class="input" placeholder="Орієнтир: колір хвіртки, де лічильник, коли вдома">' + esc(p.note || '') + '</textarea></div>' +
      '<div class="card"><div class="between"><div class="h2">Адреса на карті</div><span class="small mute">вніс: ' + esc(authorOf(p)) + (p.created ? ' · ' + esc(p.created.split('-').reverse().join('.')) : '') + '</span></div>' +
        '<div class="field"><label for="a-v">Село</label><input id="a-v" class="input" list="vlist" value="' + esc(p.village || '') + '"><datalist id="vlist">' + villages().map(function (v) { return '<option value="' + esc(v.name) + '">'; }).join('') + '</datalist></div>' +
        '<div class="grid2" style="grid-template-columns:2fr 1fr;gap:8px"><div class="field"><label for="a-s">Вулиця</label><input id="a-s" class="input" value="' + esc(p.street || '') + '"></div><div class="field"><label for="a-h">Будинок</label><input id="a-h" class="input" inputmode="numeric" data-house="1" autocomplete="off" value="' + esc(p.house || '') + '"></div></div>' +
        '<a class="btn sec" href="#bind/' + p.id + '" style="justify-content:space-between;padding:0 14px"><span class="row" style="gap:8px">' + icon('pin', 18) + 'Уточнити розташування</span><span class="small mute">' + (p.acc ? '±' + Math.round(p.acc) + ' м · ' : '') + esc(p.src || '') + '</span></a>' +
      '</div>' +
      '<button class="btn" data-act="saveCard" data-id="' + p.id + '">Зберегти</button>' +
      '</div>' +
      '<div class="cpane col" data-pane="read" style="gap:20px' + (tab === 'read' ? '' : ';display:none') + '">' +
      '<div class="card"><div class="h2">Показники</div>' +
        '<div class="grid2" style="gap:8px"><div class="card dark" style="padding:12px 14px;gap:2px;border-radius:18px"><span class="small mute">Останній</span><span style="font-size:24px;font-weight:800">' + (last ? fmt(last.reading) : '—') + '</span><span class="small mute">' + (last ? (last.fromList ? 'з маршрутного листа' : dt(last.ts) + ' · ' + tm(last.ts)) : 'ще немає') + '</span></div>' +
        '<div class="card" style="background:#F6F6F7;padding:12px 14px;gap:2px;border-radius:18px"><span class="small mute">З попереднього</span><span style="font-size:24px;font-weight:800">' + (delta != null ? (delta >= 0 ? '+' : '') + fmt(delta) : '—') + '</span><span class="small mute">кВт·год</span></div></div>' +
        '<a class="btn" href="#read/' + p.id + '">' + icon('check', 20, 2.6) + 'Зняти показник на місці</a>' +
        '<div class="field" style="margin-top:6px"><label for="rdg">Передали по телефону</label><input id="rdg" class="input" inputmode="decimal" placeholder="Показник зі слів"></div>' +
        '<button class="btn out" data-act="saveReading" data-id="' + p.id + '">Зберегти як «по телефону»</button>' +
        (rd.length ? '<button class="btn sec" data-act="toggleHist" style="justify-content:space-between;padding:0 14px;border:0;background:#F6F6F7">Історія показників · ' + rd.length + icon('down', 18, 2.4) + '</button>' +
          '<div id="hist" style="display:none">' + rd.map(function (v, i) {
            var nx = rd[i + 1], dd = nx ? Number(v.reading) - Number(nx.reading) : null;
            return '<div class="list-row" style="justify-content:space-between"><div class="col"><b>' + dt(v.ts) + '</b><span class="small mute">' + tm(v.ts) + (v.method ? ' · ' + esc(v.method) : '') + '</span></div><div class="col" style="align-items:flex-end"><b style="font-size:16px">' + fmt(v.reading) + '</b><span class="small mute">' + (dd != null ? (dd >= 0 ? '+' : '') + fmt(dd) : '—') + '</span></div></div>';
          }).join('') + '</div>' : '') +
      '</div>' +
      visitsCard(p) +
      '</div>' +
      '<div class="cpane col" data-pane="data" style="gap:20px' + (tab === 'data' ? '' : ';display:none') + '">' +
      '<div class="card"><div class="col" style="gap:2px"><div class="h2">Дані абонента</div><div class="small mute">Усі поля офіційного застосунку, в тому ж порядку</div></div>' +
        OFFICIAL.map(function (o, i) {
          var val = f[o[0]] || '', inp;
          if (o[2] === 'info') inp = '<div style="font-weight:700">' + (last ? fmt(last.reading) + (last.fromList ? ' · з маршрутного листа' : ' · ' + dt(last.ts)) : 'Вкладка «Показники»') + '</div>';
          else if (o[2] === 'select') inp = pickBtn(o[0], val, 'Вибрати');
          else if (o[2] === 'textarea') inp = '<div id="seals" class="seals"></div>';
          else if (o[2] === 'tel') inp = '<div class="row" style="gap:8px"><input class="input" data-f="phone" id="f-phone" type="tel" inputmode="tel" value="' + esc(val) + '" placeholder="Номер телефону">' +
            '<button type="button" class="iconbtn" data-act="callPhone" aria-label="Подзвонити" style="width:52px;height:52px;border-radius:16px;background:#111;color:#fff;box-shadow:none">' + icon('phone', 20) + '</button></div>';
          else inp = '<input class="input" data-f="' + o[0] + '" type="text" value="' + esc(val) + '">';
          return '<div class="field"><label><span style="color:#A1A1AA;margin-right:6px">' + (i + 1) + '</span>' + esc(o[1]) + '</label>' + inp + '</div>';
        }).join('') +
        '<button class="btn" data-act="saveCard" data-id="' + p.id + '">Зберегти</button>' +
      '</div>' +
      '<button class="btn sec" data-act="deletePoint" data-id="' + p.id + '" style="color:#B91C1C">Видалити точку (дубль)</button>' +
      '</div></div>';
    loadPhotos(p.id); bindPhotoInputs(p.id); renderSeals(p.id);
  }
  /* усі відмітки по точці: хто, коли, що */
  function visitsCard(p) {
    var L = visitsOf(p.id);
    return '<div class="card" style="gap:4px"><div class="h2" style="font-size:15px">Відмітки · ' + L.length + '</div>' +
      (L.length ? L.slice(0, 30).map(function (v) {
        return '<div class="list-row" style="justify-content:space-between"><div class="col" style="min-width:0"><b>' + esc(RESNAME[v.result] || v.result) + (v.reading ? ' · ' + fmt(v.reading) : '') + '</b><span class="small mute">' + dt(v.ts) + ' ' + tm(v.ts) + ' · ' + esc(whoName(v.by || me().id)) + (v.method && v.method !== 'зчитано' ? ' · ' + esc(v.method) : '') + '</span></div></div>';
      }).join('') : '<div class="small mute" style="padding:6px 0">Ще не відмічали</div>') + '</div>';
  }
  function dupBox(p) {
    if ((p.flags || []).indexOf('dup') < 0) return '';
    var o = p.dupOf && S.points.get(p.dupOf) ? { p: S.points.get(p.dupOf), d: dist(p, S.points.get(p.dupOf)) } : findDup(p);
    if (!o) return '';
    return '<div class="card" style="background:#FEF3C7;gap:10px"><div class="h2" style="font-size:15px;color:#92400E">Можливий дубль</div>' +
      '<a class="list-row" href="#card/' + o.p.id + '" style="border:0;padding:0">' + pDot(o.p) + '<div class="col" style="flex-grow:1"><b>' + esc(addr(o.p)) + '</b><span class="small mute">' + Math.round(o.d) + ' м · вніс: ' + esc(authorOf(o.p)) + '</span></div>' + icon('right', 16, 2.4) + '</a>' +
      '<div class="row" style="gap:8px"><button class="btn" data-act="dupMerge" data-id="' + p.id + '" data-o="' + o.p.id + '" style="flex:1;height:46px;font-size:14px">Об\'єднати в цю</button>' +
      '<button class="btn sec" data-act="dupNo" data-id="' + p.id + '" data-o="' + o.p.id + '" style="flex:1;height:46px">Це різні</button></div></div>';
  }
  function loadPhotos(pid, boxSel) {
    var box = $(boxSel || '#photos'); if (!box) return;
    (S.phUrls || []).forEach(function (u) { URL.revokeObjectURL(u); }); S.phUrls = [];
    photosOf(pid).then(function (ph) {
      box.innerHTML = ph.map(function (x) {
        var u = URL.createObjectURL(x.blob); S.phUrls.push(u);
        return '<button class="ph" data-act="viewPhoto" data-pid="' + x.id + '" data-url="' + u + '" data-kind="' + esc(x.kind || '') + '" data-ts="' + x.ts + '"><img src="' + u + '" alt="' + esc(x.kind || 'Фото') + '"><span>' + esc(x.kind || '') + '</span></button>';
      }).join('');
      box.style.display = ph.length ? '' : 'none';
    });
  }
  /* фото з галереї (кілька за раз) — поруч із кнопками камери */
  function galRow(pre) {
    return '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><span class="small mute">З галереї:</span>' +
      '<label class="chip" for="' + pre + '-mg">Лічильник</label><label class="chip" for="' + pre + '-hg">Будинок, хвіртка</label></div>' +
      '<input id="' + pre + '-mg" type="file" accept="image/*" multiple hidden data-kind="Лічильник"><input id="' + pre + '-hg" type="file" accept="image/*" multiple hidden data-kind="Будинок">';
  }
  function bindPhotoInputs(pid, sels, boxSel) {
    (sels || ['#ph-m', '#ph-h']).reduce(function (a, s0) { return a.concat([s0, s0 + 'g']); }, []).forEach(function (sel) {
      var inp = $(sel); if (!inp) return;
      inp.onchange = function () {
        var files = Array.prototype.slice.call(inp.files || []); if (!files.length) return;
        toast(files.length > 1 ? 'Зберігаю ' + files.length + ' фото…' : 'Зберігаю фото…');
        files.reduce(function (pr, file, i) { return pr.then(function () { return compress(file); }).then(function (b) { return put('photos', { pointId: pid, ts: Date.now() + i, kind: inp.getAttribute('data-kind'), blob: b }); }); }, Promise.resolve())
          .then(function () { inp.value = ''; toast(files.length > 1 ? 'Збережено ' + files.length + ' фото' : 'Фото збережено'); loadPhotos(pid, boxSel); if (boxSel && $('#photos')) loadPhotos(pid); })
          .catch(function () { toast('Не вдалося зберегти фото'); });
      };
    });
  }
  function viewPhoto(el) {
    closeSheet();
    var ov = document.createElement('div'); ov.id = 'picker'; ov.className = 'pk-ov show ph-view';
    ov.innerHTML = '<img src="' + el.getAttribute('data-url') + '" alt="">' +
      '<div class="ph-bar"><span>' + esc(el.getAttribute('data-kind')) + ' · ' + dt(+el.getAttribute('data-ts')) + '</span>' +
      '<button class="chip" data-pk="del" style="background:#fff;color:#B91C1C">Видалити</button><button class="chip" data-pk="close" style="background:#fff">Закрити</button></div>';
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pk]');
      if (b && b.getAttribute('data-pk') === 'del') {
        if (!confirm('Видалити фото?')) return;
        del('photos', +el.getAttribute('data-pid')).then(function () { closeSheet(); toast('Фото видалено'); loadPhotos(location.hash.split('/')[1]); });
        return;
      }
      closeSheet();
    });
    document.body.appendChild(ov);
  }
  /* ---------- статуси пломб: список пломб, у кожної місце і статус ---------- */
  var SEAL_PLACES = ['ЛІЧИЛЬНИК', 'КОРПУС ЛІЧИЛЬНИКА', 'КЛЕМНА КРИШКА', 'ВВІДНИЙ АВТОМАТ', 'ШАФА ОБЛІКУ', 'ТРАНСФОРМАТОР СТРУМУ', 'ІНШЕ'];
  var SEAL_ST = ['Наявна', 'Відсутня', 'Пошкоджена', 'В шафі обліку', 'Немає доступу'];
  function sealList(p) {
    var f = p.fields || {};
    if (f.sealList) return f.sealList;
    /* перенесення старого текстового формату «НОМЕР: місце» */
    return String(f.sealStatuses || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
      var m = l.split(':'); return { n: m[0].trim(), place: (m[1] || 'ЛІЧИЛЬНИК').trim().toUpperCase(), st: '' };
    });
  }
  function saveSeals(pid, list) {
    var p = S.points.get(pid); p.fields = Object.assign({}, p.fields || {}, { sealList: list });
    return savePoint(p);
  }
  function renderSeals(pid) {
    var box = $('#seals'); if (!box) return;
    var p = S.points.get(pid), L = sealList(p);
    var done = L.filter(function (x) { return x.st; }).length;
    box.innerHTML = (L.length ? '<div class="small mute" style="padding:0 2px">Відмічено ' + done + ' з ' + L.length + '</div>' : '') +
      L.map(function (x, i) {
        var bad = x.st === 'Відсутня' || x.st === 'Пошкоджена';
        return '<div class="seal' + (bad ? ' bad' : '') + '"><div class="col" style="min-width:0;flex-grow:1"><b style="font-size:15px">' + esc(x.n) + '</b><span class="small mute">' + esc(x.place) + '</span></div>' +
          '<button class="seal-st' + (x.st ? ' on' : '') + '" data-act="sealSt" data-i="' + i + '" data-id="' + pid + '">' + esc(x.st || 'Статус') + icon('down', 14, 2.6) + '</button>' +
          '<button class="seal-x" data-act="sealDel" data-i="' + i + '" data-id="' + pid + '" aria-label="Видалити пломбу">' + icon('close', 14, 2.4) + '</button></div>';
      }).join('') +
      '<div class="seal add"><input id="seal-n" class="input" placeholder="Номер пломби" style="height:44px;font-size:15px;flex-grow:1;min-width:0">' +
      '<button class="seal-st" data-act="sealPlace" id="seal-p" data-v="ЛІЧИЛЬНИК">ЛІЧИЛЬНИК' + icon('down', 14, 2.6) + '</button>' +
      '<button class="seal-x" data-act="sealAdd" data-id="' + pid + '" aria-label="Додати пломбу" style="background:#111;color:#fff">' + icon('plus', 16, 2.6) + '</button></div>';
  }
  function sealAction(a, el) {
    var pid = el.getAttribute('data-id'), i = +el.getAttribute('data-i');
    if (a === 'sealPlace') return openSheet('Місце пломби', SEAL_PLACES, el.getAttribute('data-v'), function (v) { el.setAttribute('data-v', v); el.firstChild.textContent = v; });
    var L = sealList(S.points.get(pid)).map(function (x) { return Object.assign({}, x); });
    if (a === 'sealSt') return openSheet('Пломба ' + L[i].n, SEAL_ST, L[i].st, function (v) { L[i].st = v; saveSeals(pid, L).then(function () { renderSeals(pid); }); });
    if (a === 'sealDel') { if (!confirm('Видалити пломбу ' + L[i].n + '?')) return; L.splice(i, 1); return saveSeals(pid, L).then(function () { renderSeals(pid); }); }
    if (a === 'sealAdd') {
      var n = ($('#seal-n').value || '').trim().toUpperCase(); if (!n) { toast('Введіть номер пломби'); return $('#seal-n').focus(); }
      L.push({ n: n, place: $('#seal-p').getAttribute('data-v'), st: '' });
      return saveSeals(pid, L).then(function () { renderSeals(pid); toast('Пломбу додано'); });
    }
  }
  function saveCard(id) {
    var p = S.points.get(id); if (!p) return;
    /* показник, вписаний у поле, але не збережений окремою кнопкою — зберігаємо разом з карткою, щоб не загубився */
    var pend = ($('#rdg') && $('#rdg').value || '').replace(/\s/g, '');
    if (pend) { if (!/^\d+(\.\d+)?$/.test(pend)) return toast('Показник: лише цифри'); var keep = {}; document.querySelectorAll('[data-f]').forEach(function (el) { keep[el.getAttribute('data-f')] = el.tagName === 'BUTTON' ? el.getAttribute('data-val') : el.value; }); var nt = $('#note').value, av = [$('#a-v').value, $('#a-s').value, $('#a-h').value];
      return saveReading(id).then(function () {
        document.querySelectorAll('[data-f]').forEach(function (el) { var k = el.getAttribute('data-f'); if (keep[k] == null) return; if (el.tagName === 'BUTTON') el.setAttribute('data-val', keep[k]); else el.value = keep[k]; });
        $('#note').value = nt; $('#a-v').value = av[0]; $('#a-s').value = av[1]; $('#a-h').value = av[2]; return saveCard(id);
      }); }
    var f = Object.assign({}, p.fields || {});
    document.querySelectorAll('[data-f]').forEach(function (el) { f[el.getAttribute('data-f')] = (el.tagName === 'BUTTON' ? el.getAttribute('data-val') : el.value).trim(); });
    p.fields = f; p.note = $('#note').value.trim();
    var v = $('#a-v').value.trim(), s = $('#a-s').value.trim(), h = $('#a-h').value.trim();
    if (v !== (p.village || '')) { p.village = v || null; S.route = null; }
    p.street = s; p.house = h;
    var same = 0;
    S.points.forEach(function (q) { if (q.id !== p.id && s && h && q.village === p.village && (q.street || '').toLowerCase() === s.toLowerCase() && (q.house || '').toLowerCase() === h.toLowerCase()) same++; });
    p.flags = (p.flags || []).filter(function (x) {
      if (x === 'no_street') return !s;
      if (x === 'no_house') return !h;
      if (x === 'no_village' || x === 'village_guess' || x === 'village_check') return !v;
      if (x === 'dup') return same > 0;
      return true;
    });
    return savePoint(p).then(function () { toast('Збережено'); });
  }

  /* ---------- Зчитування на місці: лічильник → показник → пломби ----------
     1. Звірити серійний номер лічильника з даними (і адресу з маршрутом).
     2. Внести фактичний показник. Якщо він менший, ніж у системі (нарахування за середнім), потрібне фото
        лічильника, а в примітку йде «Показ з фотофіксацією»: це фіксується у вивантаженні для обленерго.
     3. Пломби: одна кнопка «Усі на місці» або статус кожної. Без стану пломб показник не зберігається:
        показник може бути правильний, а пломби зірвані, і тоді після вивантаження викликають бригаду. */
  var R = {};
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; }
  function sysReading(p) {
    var rd = lastReading(p.id)[0], f = p.fields || {};
    if (rd) return { v: Number(rd.reading), src: 'останній ' + dt(rd.ts) };
    if (f.prevIndex) return { v: Number(f.prevIndex), src: 'з маршрутного листа' };
    return null;
  }
  function sealsFlat(L) {
    var c = {}; L.forEach(function (x) { if (x.st && x.st !== 'Наявна') c[x.st] = (c[x.st] || 0) + 1; });
    return Object.keys(c).map(function (k) { return k.toLowerCase() + ' ' + c[k]; }).join(', ');
  }
  /* підсумок «Пломби», як у старому застосунку: зі статусів кожної пломби, а якщо пломб у даних немає — вибір вручну */
  function sealSum() {
    if (!R.L.length) return R.sealsSel || null;
    if (!R.L.every(function (x) { return x.st; })) return null;
    return R.L.some(function (x) { return x.st === 'Відсутня'; }) ? 'Відсутня' : R.L.some(function (x) { return x.st === 'Пошкоджена'; }) ? 'Пошкоджена' : 'all';
  }
  function readState(p) {
    var sys = sysReading(p), v = Number(R.val), has = R.val !== '' && /^\d+(\.\d+)?$/.test(R.val);
    var lower = has && sys && v < sys.v, big = has && sys && v - sys.v > 3000;
    var serialOk = R.serial === 'ok' || (R.serial === 'diff' && R.serialFact) || R.serial === 'skip';
    if (R.L.length) R.sealsSel = sealSum();
    var sealsOk = !!R.sealsSel && R.L.every(function (x) { return x.st; });
    var miss = [], at = [];
    var add = function (t, sel) { miss.push(t); at.push(sel); };
    if (!has) add('внесіть показник', '#r-val');
    var off = isOff(p);
    if (off && !R.photo) add('зробіть фото лічильника (лічильник відключено)', '.photo-btn');
    else if (lower && !R.photo) add('зробіть фото лічильника (показник менший за попередній)', '.photo-btn');
    if (R.photo && !off && (R.form || {}).noteSel !== PH_NOTE) add('у примітці виберіть «' + PH_NOTE + '»', '#r-note');
    if (R.L.length && !R.L.every(function (x) { return x.st; })) add('відмітьте статус кожної пломби', '#r-seals');
    else if (!R.sealsSel) add('виберіть стан пломб', '#r-seals');
    if (R.serial === 'diff' && !R.serialFact) add('впишіть номер з лічильника', '#r-sf');
    var need = miss.length ? miss[0] : null;
    return { sys: sys, has: has, lower: lower, big: big, serialOk: serialOk, sealsOk: sealsOk, need: need, miss: miss, at: at };
  }
  function stepHead(n, t, done, sub) {
    return '<div class="rstep"><span class="rnum' + (done ? ' done' : '') + '">' + (done ? icon('check', 16, 3) : n) + '</span><div class="col" style="gap:1px;min-width:0"><div class="h2" style="font-size:17px">' + t + '</div>' + (sub ? '<span class="small mute">' + sub + '</span>' : '') + '</div></div>';
  }
  var R_OPTS = {
    serial: [{ v: 'ok', l: 'Збігається' }, { v: 'diff', l: 'Інший номер' }, { v: 'skip', l: 'Не видно номера' }],
    seals: [{ v: 'all', l: 'Без зауважень' }, { v: 'Відсутня', l: 'Відсутня пломба' }, { v: 'Пошкоджена', l: 'Пошкоджена пломба' }]
  };
  function rSel(k, val, ph, id) {
    var lab = ''; R_OPTS[k].forEach(function (o) { if (o.v === val) lab = o.l; });
    if (k === 'serial' && val === 'diff' && !((S.points.get(id) || {}).fields || {}).serial) lab = 'Переписати з лічильника';
    return '<button type="button" class="input selbtn" data-act="rPick" data-k="' + k + '" data-id="' + id + '"><span class="' + (lab ? '' : 'mute') + '">' + esc(lab || ph) + '</span>' + icon('down', 18, 2.4) + '</button>';
  }
  function renderRead(id) {
    var p = S.points.get(id); if (!p) return go('#home');
    var f = p.fields || {};
    if (R.id !== id) {
      var L0 = sealList(p).map(function (x) { return Object.assign({}, x, { st: '' }); });
      R = { id: id, serial: null, serialFact: '', val: '', photo: null, photoUrl: null, seals: null, L: L0, sealsSel: L0.length ? null : 'all', note: S.readNote || '',
        form: { alarm: f.alarm || 'Ні', placement2: f.placement2 || f.placement || '', noteSel: '', zko: f.zko || 'Без зауважень', av: 'Відсутній', feeder: f.feeder || f.feederOld || '' } };
      S.readNote = null;
    }
    var st = readState(p), idx = routeIndex(id), rn = (S.meta.routeNo || {})[p.village] || '', F = R.form;
    var serial = (f.serial || '').trim(), nL = R.L.length, phone = (f.phone || '').replace(/[^\d+]/g, '');
    var b = function (act, v, l, on) { return '<button class="opt' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + v + '" data-id="' + id + '"><b style="font-size:15px">' + l + '</b></button>'; };
    var row = function (k, v) { return v ? '<div class="kv"><span>' + k + '</span><b>' + v + '</b></div>' : ''; };
    var fld = function (label, inner) { return '<div class="field"><label>' + label + '</label>' + inner + '</div>'; };
    var old = function (label, v) { return v ? '<div class="kv old"><span>' + label + '</span><b>' + esc(v) + '</b></div>' : ''; };
    /* пофідерна прив'язка: як у старому застосунку, змінюються лише номер ТП і фідера */
    var fm = /^(.*TS)(\d+)(.*F)(\d+)$/.exec(F.feeder);
    var feederHtml = fm ? '<div class="feeder">' + esc(fm[1]) + '<input data-fd="1" inputmode="numeric" value="' + esc(fm[2]) + '" style="width:' + (fm[2].length + 1) + 'ch">' + esc(fm[3]) + '<input data-fd="2" inputmode="numeric" value="' + esc(fm[4]) + '" style="width:' + (fm[4].length + 1) + 'ch"></div>'
      : '<input class="input" data-fd="all" value="' + esc(F.feeder) + '" placeholder="R07-TS0000-R000-S1-K00-F00">';
    var isCard = location.hash.indexOf('#card/') === 0;
    var done = R.L.filter(function (x) { return x.st; }).length;
    var sealsLabel = R.sealsSel === 'all' ? 'Без зауважень' : R.sealsSel ? R.sealsSel + ' пломба' : '';
    if (nL && done === nL) { var bad0 = sealsFlat(R.L); sealsLabel = bad0 ? bad0 : 'Без зауважень · ' + nL + '/' + nL; }
    var sealsBad = !!R.sealsSel && R.sealsSel !== 'all';
    /* рядок вибору: назва зліва, значення справа; вибір відкривається вікном поверх екрана. «змінено» — якщо відрізняється від бази */
    var prow = function (label, field, val, ph, changed, rid) {
      return '<button type="button" class="prow' + (field === 'alarm' && val === 'Так' ? ' badv' : '') + '" data-act="pick" data-f="' + field + '" data-val="' + esc(val || '') + '"' + (rid ? ' id="' + rid + '"' : '') + '><span class="pl">' + label + (changed ? ' <i class="chg">змінено</i>' : '') + '</span><span class="pv' + (val ? '' : ' mute') + '">' + esc(val || ph) + '</span>' + icon('right', 16, 2.4) + '</button>';
    };
    var b2 = function (act, v, l, on, kind) { return '<button type="button" class="s2' + (on ? ' on ' + kind : '') + '" data-act="' + act + '" data-v="' + v + '" data-id="' + id + '">' + l + '</button>'; };
    /* порядок і склад полів — точно як «Візит контролера» в старому застосунку */
    app.innerHTML = '<div class="screen" style="padding-bottom:40px">' +
      (isCard ? cardTop(p, cardFind(p)) + cardPhotos() : '<div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="col" style="min-width:0"><div class="small mute">' + esc(p.village || '') + (idx >= 0 ? ' · №' + (idx + 1) + ' у маршруті' : '') + (rn ? ' · маршрут ' + esc(rn) : '') + '</div><div style="font-size:20px;font-weight:800">Візит контролера</div></div></div>') +
      '<div class="card visit">' +
        /* дані абонента згорнуті в один рядок: ПІБ і № лічильника видно одразу, решта по тапу */
        /* дані абонента завжди розгорнуті, як у старому застосунку */
        '<div class="subj">' +
        '<div class="kvs">' + row('Абонент', esc(f.fio || '—')) + row('Адреса', esc(f.address || addr(p))) +
          (phone ? '<div class="kv"><span>Телефон</span><a href="tel:' + esc(phone) + '" style="font-weight:700">' + esc(f.phone) + '</a></div>' : row('Телефон', '—')) +
          row('Серійний номер', '<span class="mono">' + esc(serial || '—') + '</span>') + row('Тип', esc(f.mtype || '—')) + row('Статус установки', esc(f.instStatus || '—')) +
          row('Розміщення', esc(f.placement || '—')) + row('Місце прилада', esc(f.devicePlace || '—')) + '</div>' +
          '<button class="btn sec" data-act="subjEdit" data-id="' + id + '" style="height:46px;margin-top:6px">' + icon('edit', 18) + 'Редагувати дані абонента</button></div>' +
        /* звірка номера лічильника з базою — у тому ж рядку, без окремого кроку */
        '<div class="sercheck" id="r-serial"><div class="between" style="gap:8px"><span class="pl">Номер на лічильнику</span><b class="mono">' + esc(serial || 'немає в базі') + '</b></div>' +
          '<div class="seg2">' + (serial ? b2('rSerial', 'ok', icon('check', 16, 3) + 'Збігається', R.serial === 'ok', 'ok') + b2('rSerial', 'diff', 'Інший', R.serial === 'diff', 'bad') : b2('rSerial', 'diff', 'Переписати', R.serial === 'diff', '')) + b2('rSerial', 'skip', 'Не видно', R.serial === 'skip', '') + '</div>' +
          (R.serial === 'diff' ? '<input id="r-sf" class="input mono" autocapitalize="characters" autocomplete="off" placeholder="Номер з лічильника" value="' + esc(R.serialFact) + '">' : '') + '</div>' +
        prow('Сигнал тривоги на лічильнику', 'alarm', F.alarm, 'Вибрати', false, 'r-alarm') +

        '<div class="v-sec">Показники</div>' +
        '<label for="r-val" class="v-lab">Загальний (попередній: ' + (st.sys ? fmt(st.sys.v) : '—') + ')</label>' +
        '<div class="row" style="gap:8px"><input id="r-val" class="input" inputmode="decimal" value="' + esc(R.val) + '" style="height:56px;font-size:22px;font-weight:800;min-width:0;flex:1">' +
          '<label for="r-cam" class="photo-btn">' + icon('camera', 20) + '<span>Зробити фото</span></label></div>' +
        '<div id="r-cmp"></div><div id="r-ph"></div>' +
        '<label for="r-gal" class="small mute" style="align-self:flex-start;text-decoration:underline;padding:2px 0">або вибрати фото з галереї</label>' +
        '<input id="r-cam" type="file" accept="image/*" capture="environment" hidden><input id="r-gal" type="file" accept="image/*" hidden>' +
        '<div class="prows">' +
        prow('Розміщення', 'placement2', F.placement2, 'Вибрати', !!f.placement && F.placement2 !== f.placement) +
        prow('Примітка', 'noteSel', F.noteSel, 'Без примітки', false, 'r-note') +
        prow('ЗКО', 'zko', F.zko, 'Вибрати', F.zko !== (f.zko || 'Без зауважень')) +
        /* пломби: якщо вони є в базі — підсумок рахується зі статусів кожної, тап відкриває «Статуси пломб» */
        (nL ? '<button type="button" class="prow' + (sealsBad ? ' badv' : '') + '" data-act="rSealsOpen" data-id="' + id + '" id="r-seals"><span class="pl">Пломби</span><span class="pv' + (done < nL ? ' mute' : '') + '">' +
            (done < nL ? 'Відмітьте · ' + done + '/' + nL : esc(sealsLabel)) + '</span>' + icon('right', 16, 2.4) + '</button>'
          : '<button type="button" class="prow" data-act="rPick" data-k="seals" data-id="' + id + '" id="r-seals"><span class="pl">Пломби</span><span class="pv' + (R.sealsSel ? '' : ' mute') + '">' + esc(sealsLabel || 'Вибрати') + '</span>' + icon('right', 16, 2.4) + '</button>') +
        '<div class="prow ro"><span class="pl">Номінал автомата (старе значення)</span><span class="pv">' + esc(f.avOld || '—') + '</span></div>' +
        prow('Номінал автомата', 'av', F.av, 'Вибрати', F.av !== 'Відсутній') +
        '<div class="prow ro"><span class="pl">Пофідерна прив\'язка (старе значення)</span><span class="pv mono" style="font-size:13px">' + esc(f.feederOld || '—') + '</span></div>' +
        '<div class="prow ro" style="flex-direction:column;align-items:stretch;gap:6px"><span class="pl">Пофідерна прив\'язка</span>' + feederHtml + '</div>' +
        '</div>' +
      '</div>' +
      '<div id="r-miss" class="miss" style="display:none"></div>' +
      /* три кнопки як у старому застосунку: Повідомлення про візит · Зберегти · Пломби */
      '<button class="btn vbtn note-btn" data-act="quick" data-v="note" data-id="' + id + '">Повідомлення про візит</button>' +
      '<button id="r-save" class="btn vbtn save-btn" data-act="rSave" data-id="' + id + '">Зберегти</button>' +
      '<button class="btn vbtn seals-btn' + (nL && done === nL ? ' done' : '') + '" data-act="rSealsOpen" data-id="' + id + '">Пломби' + (nL ? ' · ' + done + ' з ' + nL : '') + '</button>' +
      (isCard ? cardBottom(p) : '') +
      (S.meta.simple ? '<button class="btn sec sh-all" data-act="showAll">Усі поля, як у старому застосунку</button>' : '') +
      '</div>';
    var sf = $('#r-sf'); if (sf) sf.oninput = function () { R.serialFact = sf.value.trim().toUpperCase(); readUi(); };
    $('#r-val').oninput = function () { R.val = this.value.replace(/\s/g, '').replace(',', '.'); readUi(); };
    if ($('#r-note')) $('#r-note').oninput = function () { R.note = this.value; };
    $('#r-cam').onchange = $('#r-gal').onchange = function () {
      var file = this.files[0]; if (!file) return; toast('Обробляю фото…');
      compress(file).then(function (bl) {
        if (R.photoUrl) URL.revokeObjectURL(R.photoUrl); R.photo = bl; R.photoUrl = URL.createObjectURL(bl);
        /* фото → у примітці одразу «Показник із фотофіксацією» */
        var nb = document.querySelector('#app [data-f="noteSel"]'); if (nb && !isOff(S.points.get(R.id))) { nb.setAttribute('data-val', PH_NOTE); var nsp = nb.querySelector('.pv') || nb.querySelector('span'); nsp.textContent = PH_NOTE; nsp.classList.remove('mute'); }
        readCollect(); readUi();
      });
    };
    if (isCard) { loadPhotos(id); bindPhotoInputs(id); }
    readUi();
  }
  /* картка абонента = сторінка «Візит контролера» як у старому застосунку; зверху статус і навігація, знизу «Як знайти» та історія */
  function cardTop(p, inner) {
    var idx = routeIndex(p.id), cv = cycleMap()[p.id], f = p.fields || {}, phone = (f.phone || '').replace(/[^\d+]/g, '');
    var flags = (p.flags || []).filter(function (x) { return FLAGNAME[x]; });
    var navUrl = 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + p.lat + ',' + p.lon;
    return '<div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="col" style="min-width:0;align-items:flex-start;gap:4px"><button class="vchip" data-act="pointVillage" data-id="' + p.id + '" aria-label="Змінити село">' + icon('village', 14) + esc(p.village || 'Без села') + icon('down', 14, 2.6) + '</button>' + (idx >= 0 ? '<div class="small mute">№' + (idx + 1) + ' у маршруті</div>' : '') + '<div style="font-size:22px;font-weight:800;line-height:1.2">' + esc(addr(p)) + '</div></div></div>' +
      '<div class="card" style="gap:12px">' +
        bioBox(p) + '<div class="tags">' + (isJur(p) ? '<span class="chip" style="background:#7C3AED;color:#fff">Юридичний</span>' : '') + (isRuin(p) ? '<span class="chip" style="background:#DC2626;color:#fff">Аварійний будинок</span>' : '') + (isOff(p) ? '<span class="chip" style="background:#111;color:#fff">Лічильник відключено</span>' : '') + '<span class="chip">' + dotHtml(p.status) + ST[p.status].label + '</span>' + (in180(p) ? '<span class="chip" style="background:#FEF3C7;color:#92400E">Список ' + NORM() + ' · ' + daysLabel(p) + '</span>' : okMap()[p.id] ? '<span class="chip mute">Зчитано ' + daysLabel(p) + '</span>' : '') +
          '<span class="chip mute">' + monthName() + ': ' + (cv ? RESNAME[cv.result].toLowerCase() + ' ' + dt(cv.ts) + (cv.by && cv.by !== me().id ? ' · ' + esc(peerName(cv.by)) : '') : 'не відвідано') + '</span>' +
          flags.map(function (x) { return '<span class="chip" style="background:#FEF3C7;color:#92400E">' + FLAGNAME[x] + '</span>'; }).join('') + '</div>' +
        (cv && cv.result === 'note' ? '<div class="small" style="background:#F6F6F7;border-radius:14px;padding:10px 12px;font-weight:700;line-height:1.4">Записку залишено ' + dt(cv.ts) + '. Показник, переданий по телефону, внесіть в «Історії» нижче.</div>' : '') +
        '<div class="row" style="gap:8px"><button class="btn sec" data-act="showOnMap" data-id="' + p.id + '" style="flex:1;height:46px">' + icon('map', 18) + 'На карті</button>' +
        '<button class="iconbtn" data-act="editPoint" data-id="' + p.id + '" aria-label="Редагувати точку" style="width:46px;height:46px;border:1.5px solid #E4E4E7;box-shadow:none">' + icon('edit', 18) + '</button>' +
        '<a class="iconbtn" href="' + navUrl + '" target="_blank" rel="noopener" aria-label="Навігація" style="width:46px;height:46px;border:1.5px solid #E4E4E7;box-shadow:none">' + icon('nav', 18) + '</a>' +
        (phone ? '<a class="iconbtn" href="tel:' + esc(phone) + '" aria-label="Подзвонити" style="width:46px;height:46px;background:#111;color:#fff;box-shadow:none">' + icon('phone', 18) + '</a>' : '') + '</div>' +
      (inner || '') + '</div>' + dupBox(p);
  }
  /* фото в картку абонента — окремо від зчитування: зберігається одразу, без показника і пломб */
  function cardPhotos() {
    return '<div class="card" style="gap:10px"><div class="between"><b>Фото</b><span class="small mute">зберігається одразу, без показника</span></div>' +
      '<div id="photos" class="photos"></div>' +
      '<div class="grid2" style="gap:8px"><label class="btn sec" for="ph-m" style="height:46px">' + icon('camera', 18) + 'Лічильник</label><label class="btn sec" for="ph-h" style="height:46px">' + icon('camera', 18) + 'Будинок, хвіртка</label></div>' +
      '<input id="ph-m" type="file" accept="image/*" capture="environment" hidden data-kind="Лічильник"><input id="ph-h" type="file" accept="image/*" capture="environment" hidden data-kind="Будинок">' + galRow('ph') + '</div>';
  }
  function cardFind(p) {
    return '<details class="fold-card fold-in"><summary><span class="row" style="gap:10px">' + icon('pin', 18) + '<b>Як знайти адресата</b></span>' + icon('down', 18, 2.4) + '</summary><div class="fold-body">' +
        ((p.tags || []).length ? '<div class="tags">' + p.tags.map(function (t) { return '<span class="chip on">' + tagIco(t) + esc(TAGNAME[t] || t) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="field"><label for="note">Орієнтир</label><textarea id="note" class="input" placeholder="Колір хвіртки, де лічильник, коли вдома">' + esc(p.note || '') + '</textarea></div>' +
        '<div class="v-sec" style="text-align:left;font-size:15px">Адреса на карті</div>' +
        '<div class="field"><label for="a-v">Село</label><input id="a-v" class="input" list="vlist" value="' + esc(p.village || '') + '"><datalist id="vlist">' + villages().map(function (v) { return '<option value="' + esc(v.name) + '">'; }).join('') + '</datalist></div>' +
        '<div class="grid2" style="grid-template-columns:2fr 1fr;gap:8px"><div class="field"><label for="a-s">Вулиця</label><input id="a-s" class="input" value="' + esc(p.street || '') + '"></div><div class="field"><label for="a-h">Будинок</label><input id="a-h" class="input" inputmode="numeric" data-house="1" autocomplete="off" value="' + esc(p.house || '') + '"></div></div>' +
        '<a class="btn sec" href="#bind/' + p.id + '" style="justify-content:space-between;padding:0 14px;gap:10px"><span class="row" style="gap:8px;white-space:nowrap">' + icon('pin', 18) + 'Уточнити розташування</span><span class="small mute" style="text-align:right">' + (p.acc ? '±' + Math.round(p.acc) + ' м · ' : '') + esc(p.src || '') + '</span></a>' +
        '<div class="small mute">Вніс: ' + esc(authorOf(p)) + (p.created ? ' · ' + esc(p.created.split('-').reverse().join('.')) : '') + '</div>' +
        '<button class="btn" data-act="saveFind" data-id="' + p.id + '">Зберегти орієнтир і адресу</button></div></details>';
  }
  function cardBottom(p) {
    var rd = lastReading(p.id);
    return '<details class="card fold-card"' + ((cycleMap()[p.id] || {}).result === 'note' ? ' open' : '') + '><summary><span class="row" style="gap:10px">' + icon('list', 18) + '<b>Історія · ' + visitsOf(p.id).length + '</b></span>' + icon('down', 18, 2.4) + '</summary><div class="fold-body">' +
        '<div class="field"><label for="rdg">Показник передали по телефону</label><div class="row" style="gap:8px"><input id="rdg" class="input" inputmode="decimal" placeholder="Показник зі слів" style="min-width:0;flex:1"><button class="btn out" data-act="saveReading" data-id="' + p.id + '" style="width:auto;padding:0 16px">Зберегти</button></div></div>' +
        (rd.length ? '<div class="col" style="gap:0">' + rd.map(function (v, i) {
          var nx = rd[i + 1], dd = nx ? Number(v.reading) - Number(nx.reading) : null;
          return '<div class="list-row" style="justify-content:space-between"><div class="col"><b>' + dt(v.ts) + '</b><span class="small mute">' + tm(v.ts) + (v.method ? ' · ' + esc(v.method) : '') + '</span></div><div class="col" style="align-items:flex-end"><b style="font-size:16px">' + fmt(v.reading) + '</b><span class="small mute">' + (dd != null ? (dd >= 0 ? '+' : '') + fmt(dd) : '—') + '</span></div></div>';
        }).join('') + '</div>' : '') +
        visitsCard(p).replace('class="card"', 'class="col"') + '</div></details>' +
      '';
  }
  function saveFind(id) {
    var p = S.points.get(id); if (!p) return;
    p.note = $('#note').value.trim();
    return applyAddr(p, $('#a-v').value.trim(), $('#a-s').value.trim(), $('#a-h').value.trim()).then(function () { toast('Збережено'); });
  }
  function applyAddr(p, v, s, h) {
    if (v !== (p.village || '')) { p.village = v || null; S.route = null; }
    p.street = s; p.house = h;
    var same = 0;
    S.points.forEach(function (q) { if (q.id !== p.id && s && h && q.village === p.village && (q.street || '').toLowerCase() === s.toLowerCase() && (q.house || '').toLowerCase() === h.toLowerCase()) same++; });
    p.flags = (p.flags || []).filter(function (x) {
      if (x === 'no_street') return !s; if (x === 'no_house') return !h;
      if (x === 'no_village' || x === 'village_guess' || x === 'village_check') return !v;
      if (x === 'dup') return same > 0; return true;
    });
    return savePoint(p);
  }
  /* редагування точки з карти (Обхід, Мітки) і з картки: адреса, доступ, орієнтир, розташування */
  /* ручне введення даних абонента (поступово, для орієнтації). Зберігається лише на цьому телефоні:
     на сервер синхронізації дані абонентів не йдуть */
  var SUBJ_F = [['fio', 'Прізвище, ім\'я, по батькові', 'text'], ['phone', 'Телефон', 'tel'], ['serial', 'Номер лічильника', 'text'], ['mtype', 'Тип лічильника', 'text'],
    ['instStatus', 'Статус установки', 'text'], ['placement', 'Розміщення', 'text'], ['devicePlace', 'Місце прилада (код)', 'numeric'], ['prevIndex', 'Попередній показник', 'decimal'], ['account', 'Особовий рахунок', 'numeric']];
  function openSubjEditor(id) {
    var p = S.points.get(id); if (!p) return;
    var f = p.fields || {}, ov = document.createElement('div'); ov.className = 'seals-ov';
    ov.innerHTML = '<div class="seals-head"><button class="iconbtn" data-se="close" aria-label="Закрити">' + icon('close', 20, 2.4) + '</button><div class="col"><div class="small mute">' + esc(addr(p)) + '</div><div style="font-size:20px;font-weight:800">Дані абонента</div></div></div>' +
      '<div class="seals-body"><div class="card" style="gap:12px">' + SUBJ_F.map(function (x) {
        return '<div class="field"><label for="se-' + x[0] + '">' + x[1] + '</label><input id="se-' + x[0] + '" class="input"' + (x[2] === 'tel' ? ' type="tel"' : x[2] !== 'text' ? ' inputmode="' + x[2] + '"' : '') + ' autocomplete="off" value="' + esc(f[x[0]] || '') + '"' + (x[0] === 'fio' ? ' autocapitalize="words"' : x[0] === 'serial' ? ' autocapitalize="characters" spellcheck="false"' : '') + '></div>';
      }).join('') + '</div><div class="small mute" style="line-height:1.5;padding:0 4px">Заповнюйте поступово, що відомо. Дані абонента зберігаються лише на цьому телефоні і в резервній копії; на сервер синхронізації вони не йдуть.</div></div>' +
      '<div class="seals-foot"><button class="btn" data-se="save" style="height:58px">Зберегти</button></div>';
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-se]'); if (!b) return;
      if (b.getAttribute('data-se') === 'close') return ov.remove();
      var nf = Object.assign({}, p.fields || {});
      SUBJ_F.forEach(function (x) { var v = ov.querySelector('#se-' + x[0]).value.trim(); if (x[0] === 'serial') v = v.toUpperCase(); if (v) nf[x[0]] = v; else delete nf[x[0]]; });
      p.fields = nf;
      savePoint(p).then(function () { ov.remove(); toast('Дані абонента збережено'); if (R && R.id === id) R.subjOpen = true; var y = window.scrollY; render(); window.scrollTo(0, y); });
    });
    document.body.appendChild(ov);
    setTimeout(function () { var i = ov.querySelector('#se-fio'); if (i && !i.value) i.focus(); }, 60);
  }
  function openPointEditor(id) {
    var p = S.points.get(id); if (!p) return;
    var E = { theftNote: p.theftNote || '', menu: false, addr: false, st: p.status, v: p.village || '', off: isOff(p), tags: (p.tags || []).slice() };
    var ov = document.createElement('div'); ov.id = 'pe-ov'; ov.className = 'seals-ov';
    var draw = function () {
      var keep = ov.querySelector('#pe-s') ? { s: ov.querySelector('#pe-s').value, h: ov.querySelector('#pe-h').value, n: ov.querySelector('#pe-n').value } : { s: p.street || '', h: p.house || '', n: p.note || '' };
      ov.innerHTML = '<div class="seals-head"><button class="iconbtn" data-pe="close" aria-label="Закрити">' + icon('close', 20, 2.4) + '</button><div class="col" style="flex:1;min-width:0"><div style="font-size:20px;font-weight:800">' + esc(addr(p)) + '</div><div class="small mute">' + esc(E.v || 'Без села') + '</div></div>' +'</div>' +
        '<div class="seals-body">' +
        '<div class="pe-lab">Адреса</div><div class="card" style="gap:10px">' + '<button type="button" class="pe-vill" data-pe="v" aria-label="Змінити село">' + icon('village', 22, 2.2) + '<span class="col" style="gap:0;min-width:0;flex:1;text-align:left"><small>Село</small><b>' + esc(E.v || 'Без села') + '</b></span><span class="pe-vill-ch">змінити' + icon('down', 16, 2.6) + '</span></button>' +
          '<div class="grid2" style="grid-template-columns:2fr 1fr;gap:8px"><div class="field"><label for="pe-s">Вулиця</label><input id="pe-s" class="input" value="' + esc(keep.s) + '"></div><div class="field"><label for="pe-h">Будинок</label><input id="pe-h" class="input" inputmode="numeric" data-house="1" autocomplete="off" value="' + esc(keep.h) + '"></div></div>' +'</div>' +
        '<div class="pe-lab">Доступ до лічильника</div><div class="card pe-acc"><div class="grid2" style="gap:8px">' + ST_ORDER.map(function (k) {
          return '<button class="opt' + (E.st === k ? ' on' : '') + '" data-pe="st" data-v="' + k + '" style="flex-direction:row;align-items:center;justify-content:flex-start;gap:8px;min-height:46px;padding:0 12px">' + dotHtml(k) + '<b style="font-size:14px;white-space:nowrap">' + ST[k].label + '</b></button>';
        }).join('') + '</div></div>' +
        '<div class="pe-lab between">Особливості точки' + infoBtn('ptflags') + '</div><div class="card pe-feat"><button class="opt' + (E.tags.indexOf('jur') >= 0 ? ' on jur' : '') + '" data-pe="tag" data-v="jur" style="flex-direction:row;align-items:center;justify-content:space-between;min-height:56px"><span class="row" style="gap:12px">' + '<span class="fico" style="color:#7C3AED">' + icon('case', 18, 2) + '</span>' + '<b style="font-size:15px">Юридичний споживач</b></span><span class="sw' + (E.tags.indexOf('jur') >= 0 ? ' on' : '') + '"></span></button>' +
          '<button class="opt' + (E.off ? ' on' : '') + '" data-pe="off" style="flex-direction:row;align-items:center;justify-content:space-between;min-height:56px"><span class="row" style="gap:12px">' + '<span class="fico" style="color:#111">' + icon('power', 18, 2.2) + '</span>' + '<b style="font-size:15px">Лічильник відключено</b></span><span class="sw' + (E.off ? ' on' : '') + '"></span></button>' +
          /* аварійний будинок — такий самий перемикач, як юридичний і відключений */
          '<button class="opt' + (E.tags.indexOf('ruin') >= 0 ? ' on ruin' : '') + '" data-pe="tag" data-v="ruin" style="flex-direction:row;align-items:center;justify-content:space-between;min-height:56px"><span class="row" style="gap:12px">' + '<span class="fico" style="color:#DC2626">' + icon('alert', 18, 2) + '</span>' + '<b style="font-size:15px">Аварійний будинок</b></span><span class="sw' + (E.tags.indexOf('ruin') >= 0 ? ' on ruin' : '') + '"></span></button>' +
          '<button class="opt' + (E.tags.indexOf('theft') >= 0 ? ' on ruin' : '') + '" data-pe="tag" data-v="theft" style="flex-direction:row;align-items:center;justify-content:space-between;min-height:56px"><span class="row" style="gap:12px">' + '<span class="fico" style="color:#DC2626">' + icon('bolt', 18, 2) + '</span>' + '<b style="font-size:15px">Крадіжка електроенергії</b></span><span class="sw' + (E.tags.indexOf('theft') >= 0 ? ' on ruin' : '') + '"></span></button>' +
          (E.tags.indexOf('theft') >= 0 ? '<div class="col" style="gap:6px;padding:10px 0 4px"><input id="pe-th" class="input" placeholder="Що виявлено: наброс, обхід лічильника, зірвана пломба" value="' + esc(E.theftNote) + '"><span class="small" style="color:#B45309;font-weight:700">Зробіть фото доказу: кнопки «Лічильник» і «Будинок» нижче</span></div>' : '') +
          TAG_GROUPS.map(function (gr) { return '<div class="tg-lab">' + gr[0] + '</div><div class="tg-wrap">' + gr[2].map(function (t) { var on = E.tags.indexOf(t) >= 0; return '<button class="tg' + (on ? ' on' + (gr[1] ? ' dg' : '') : '') + '" data-pe="tag" data-v="' + t + '" aria-pressed="' + on + '">' + '<span class="tgi" style="color:' + (TAG_COL[t] || '#111') + '">' + icon(TAG_LI[t] || 'pin', 16, 2.2) + '</span>' + (TAG_SHORT[t] || TAGNAME[t]) + '</button>'; }).join('') + '</div>'; }).join('') +
          '</div>' +
        '<div class="pe-lab">Як знайти</div><div class="card"><textarea id="pe-n" class="input" placeholder="Орієнтир: колір хвіртки, де лічильник, коли вдома">' + esc(keep.n) + '</textarea>' +
          '<div class="grid2" style="gap:8px"><label class="btn sec" for="pe-ph-m" style="height:50px">' + icon('camera', 18) + 'Лічильник</label><label class="btn sec" for="pe-ph-h" style="height:50px">' + icon('camera', 18) + 'Будинок</label></div>' +
          '<input id="pe-ph-m" type="file" accept="image/*" multiple hidden data-kind="Лічильник"><input id="pe-ph-h" type="file" accept="image/*" multiple hidden data-kind="Будинок">' +
          '<div id="pe-photos" class="photos"></div>' +
          '<button class="btn sec" data-pe="bind" style="height:48px">' + icon('pin', 18) + 'Пересунути точку на карті</button></div>' +
        '<div class="pe-lab">Інше</div><div class="card pe-other">' +
          '<button data-pe="bulk"><span class="po-ic">' + icon('pin', 20, 2.2) + '</span><span class="po-t"><b>Кілька точок навколо</b><small>змінити село або видалити</small></span>' + icon('right', 16, 2.4) + '</button>' +
          '<button data-pe="del" class="po-del"><span class="po-ic">' + icon('close', 20, 2.4) + '</span><span class="po-t"><b>Видалити точку</b><small>якщо це дубль</small></span>' + icon('right', 16, 2.4) + '</button></div>' +
        '</div><div class="seals-foot"><button class="btn" data-pe="save" style="height:58px">Зберегти</button></div>';
    };
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pe]'); if (!b) return;
      var k = b.getAttribute('data-pe');
      if (k === 'close') return ov.remove();
      if (k === 'menu') { E.menu = !E.menu; return draw(); }
      if (k === 'addr') { E.addr = !E.addr; return draw(); }
      if (k === 'st') { E.st = b.getAttribute('data-v'); return draw(); }
      if (k === 'off') { E.off = !E.off; return draw(); }
      if (k === 'tag') { var thi = ov.querySelector('#pe-th'); if (thi) E.theftNote = thi.value; var tv = b.getAttribute('data-v'), ti = E.tags.indexOf(tv); if (ti >= 0) E.tags.splice(ti, 1); else { E.tags.push(tv); if (tv === 'ruin') E.st = 'n'; } return draw(); }
      if (k === 'bulk') { ov.remove(); return bulkStart(p); }
      if (k === 'del') { ov.remove(); var db = document.createElement('button'); db.setAttribute('data-act', 'deletePoint'); db.setAttribute('data-id', id); document.body.appendChild(db); db.click(); db.remove(); return; }
      if (k === 'v') return pickVillageFor(E.v, function (v) { E.v = v || ''; draw(); });
      if (k === 'bind') { ov.remove(); return go('#bind/' + id); }
      if (k === 'save') {
        var st0 = p.status; p.status = E.st; p.off = E.off; p.tags = E.tags.slice(); p.note = ov.querySelector('#pe-n').value.trim();
        var thIn = ov.querySelector('#pe-th'); if (E.tags.indexOf('theft') >= 0) { p.theftNote = (thIn ? thIn.value : E.theftNote).trim(); if (!p.theftTs) p.theftTs = Date.now(); }
        applyAddr(p, E.v, ov.querySelector('#pe-s').value.trim(), ov.querySelector('#pe-h').value.trim()).then(function () {
          ov.remove(); toast('Точку збережено' + (st0 !== E.st ? ' · ' + ST[E.st].label.toLowerCase() : ''));
          S.route = null; if (/^#(map|all)/.test(location.hash || '#home')) { updateMap(); renderSheet(); } else { var y = window.scrollY; render(); window.scrollTo(0, y); }
        });
      }
    });
    /* перемальовування (мітка, доступ, село) не скидає прокрутку: лишаємось там, де натиснули */
    var draw0 = draw; draw = function () { var sb = ov.querySelector('.seals-body'), y = sb ? sb.scrollTop : 0, oy = ov.scrollTop; draw0(); var sb2 = ov.querySelector('.seals-body'); if (sb2) sb2.scrollTop = y; ov.scrollTop = oy;
      ['#pe-s', '#pe-h'].forEach(function (sel) { var i = ov.querySelector(sel); if (!i) return; i.setAttribute('enterkeyhint', 'done'); i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); this.blur(); var b = ov.querySelector('[data-pe=save]'); if (b) b.click(); } }; }); loadPhotos(id, '#pe-photos'); bindPhotoInputs(id, ['#pe-ph-m', '#pe-ph-h'], '#pe-photos'); };
    document.body.appendChild(ov); draw();
  }
  /* значення полів-виборів і пофідерної прив'язки зберігаємо в R.form перед перемальовуванням */
  function readCollect() {
    if (!R.form) return;
    ['alarm', 'placement2', 'noteSel', 'zko', 'av'].forEach(function (k) { var el = document.querySelector('#app [data-f="' + k + '"]'); if (el) R.form[k] = el.getAttribute('data-val') || ''; });
    var a = document.querySelector('[data-fd="all"]'), f1 = document.querySelector('[data-fd="1"]'), f2 = document.querySelector('[data-fd="2"]');
    if (a) R.form.feeder = a.value.trim();
    else if (f1 && f2) { var m = /^(.*TS)(\d+)(.*F)(\d+)$/.exec(R.form.feeder); if (m) R.form.feeder = m[1] + f1.value.trim() + m[3] + f2.value.trim(); }
  }
  function readPhotoHtml(st) {
    if (R.photo) return '<div class="row" style="gap:10px"><img src="' + R.photoUrl + '" alt="Фото лічильника" style="width:64px;height:64px;object-fit:cover;border-radius:14px"><div class="col" style="flex-grow:1;gap:2px"><b>Показ з фотофіксацією</b><span class="small mute">Так і піде в примітку</span></div><label for="r-cam" class="chip">Перезняти</label></div>';
    return '';
  }
  function readUi() {
    var p = S.points.get(R.id); if (!p) return;
    var st = readState(p), c = $('#r-cmp'), v = Number(R.val);
    if (c) c.innerHTML = !st.has || !st.sys ? '' : st.lower
      ? '<div class="cmp bad"><b>Менше, ніж у системі, на ' + fmt(Math.round((st.sys.v - v) * 100) / 100) + '</b><span>Схоже, нараховано за середнім. Внесіть фактичний показник і зробіть фото лічильника.</span></div>'
      : st.big ? '<div class="cmp warn"><b>+' + fmt(Math.round((v - st.sys.v) * 100) / 100) + ' від системи</b><span>Велика різниця. Перевірте цифри.</span></div>'
      : '<div class="cmp ok"><b>+' + fmt(Math.round((v - st.sys.v) * 100) / 100) + ' від системи</b></div>';
    var ph = $('#r-ph'); if (ph) ph.innerHTML = readPhotoHtml(st);
    var pb = $('.photo-btn'); if (pb) { pb.classList.toggle('done', !!R.photo); pb.classList.toggle('need', (!!st.lower || isOff(p)) && !R.photo); pb.lastChild.textContent = R.photo ? 'Фото є' : 'Зробити фото'; }
    var s = $('#r-save'); if (!s) return;
    var next = S.route && routeIndex(R.id) >= 0;
    s.disabled = false; s.classList.remove('wait');
    s.innerHTML = 'Зберегти';
    var h = $('#r-miss'); if (h) {
      h.className = 'miss' + (R.tried ? '' : ' soft');
      h.innerHTML = !st.need ? '' : R.tried ? '<b>Щоб зберегти:</b><ul>' + st.miss.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' : 'Бракує: ' + esc(st.miss.join(', '));
      h.style.display = st.need ? '' : 'none'; }
    document.querySelectorAll('#app .need-f').forEach(function (x) { x.classList.remove('need-f'); });
    if (R.tried) st.at.forEach(function (sel) { var e = document.querySelector('#app ' + sel); if (e) e.classList.add('need-f'); });
    /* галочки в заголовках кроків */
    var nums = document.querySelectorAll('.rnum');
    [st.serialOk, st.has && (!st.lower || !!R.photo), st.sealsOk].forEach(function (d, i) { if (nums[i]) { nums[i].classList.toggle('done', d); nums[i].innerHTML = d ? icon('check', 16, 3) : i + 1; } });
  }
  function readKeep() { var sj = document.querySelector('.subj'); if (sj) R.subjOpen = sj.open; readCollect(); var y = window.scrollY; renderRead(R.id); window.scrollTo(0, y); }
  function readAction(a, el) {
    var i = +el.getAttribute('data-i');
    if (a === 'rSerial') { var v = el.getAttribute('data-v'); R.serial = R.serial === v ? null : v; return readKeep(); }
    if (a === 'rSealsOpen') return openSealsScreen();
    if (a === 'rPick') {
      var k = el.getAttribute('data-k'), opts = R_OPTS[k];
      if (el.getAttribute('data-nodata')) opts = [{ v: 'diff', l: 'Переписати з лічильника' }, { v: 'skip', l: 'Не видно номера' }];
      readCollect();
      return openSheet(k === 'serial' ? 'Серійний номер' : 'Пломби', opts, k === 'serial' ? R.serial : R.sealsSel, function (v) {
        if (k === 'serial') { R.serial = v; return readKeep(); }
        R.sealsSel = v; readKeep();
      });
    }
    if (a === 'rSave') { readCollect(); var stt = readState(S.points.get(R.id)); if (stt.need) { R.tried = true; var scr0 = document.querySelector('#app .screen'); if (scr0) scr0.classList.add('showall'); readUi(); var hh = document.querySelector(stt.at[0]) || $('#r-miss'); if (hh) hh.scrollIntoView({ block: 'center', behavior: 'smooth' }); return toast('Не все заповнено: ' + stt.need); } return saveRead(R.id); }
  }
  /* «Статуси пломб» — окремий екран, як у старому застосунку, плюс кнопка «Наявні всі» */
  function openSealsScreen() {
    readCollect();
    var T = R.L.map(function (x) { return Object.assign({}, x); });
    var ov = document.createElement('div'); ov.id = 'seals-ov'; ov.className = 'seals-ov';
    var draw = function () {
      var done = T.filter(function (x) { return x.st; }).length;
      ov.innerHTML = '<div class="seals-head"><button class="iconbtn" data-so="close" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="col"><div class="small mute">Відмічено ' + done + ' з ' + T.length + '</div><div style="font-size:20px;font-weight:800">Статуси пломб</div></div></div>' +
        '<div class="seals-body"><button class="btn" data-so="all" style="height:56px">' + icon('check', 20, 2.8) + 'Наявні всі</button>' +
        T.map(function (x, i) {
          var bad = x.st && x.st !== 'Наявна';
          return '<div class="card seal-card' + (bad ? ' bad' : '') + '"><div class="between"><div class="col" style="gap:2px"><b style="font-size:17px">' + esc(x.n || 'Без номера') + '</b><span class="small mute">' + esc(x.place) + '</span></div>' +
            (x.added ? '<button class="seal-x" data-so="del" data-i="' + i + '" aria-label="Прибрати">' + icon('close', 14, 2.4) + '</button>' : '') + '</div>' +
            '<button type="button" class="input selbtn" data-so="st" data-i="' + i + '"><span class="' + (x.st ? '' : 'mute') + '">' + esc(x.st || 'Виберіть статус') + '</span>' + icon('down', 18, 2.4) + '</button></div>';
        }).join('') +
        '<button class="btn sec" data-so="add" style="height:46px">' + icon('plus', 16, 2.6) + 'Пломба, якої немає в списку</button></div>' +
        '<div class="seals-foot"><button class="btn" data-so="save" style="height:58px">Зберегти</button></div>';
    };
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('[data-so]'); if (!b) return;
      var k = b.getAttribute('data-so'), i = +b.getAttribute('data-i');
      if (k === 'close') return ov.remove();
      if (k === 'all') { T.forEach(function (x) { x.st = 'Наявна'; }); return draw(); }
      if (k === 'st') return openSheet(T[i].n || 'Пломба', SEAL_ST, T[i].st, function (v) { T[i].st = v; draw(); });
      if (k === 'del') { T.splice(i, 1); return draw(); }
      if (k === 'add') {
        var n = (prompt('Номер пломби') || '').trim().toUpperCase(); if (!n) return;
        return openSheet('Де пломба ' + n, SEAL_PLACES, 'ЛІЧИЛЬНИК', function (pl) { T.push({ n: n, place: pl, st: '', added: true }); draw(); });
      }
      if (k === 'save') { R.L = T; var sm = sealSum(); if (sm) R.sealsSel = sm; ov.remove(); var y = window.scrollY; renderRead(R.id); window.scrollTo(0, y); }
    });
    var draw0 = draw; draw = function () { var sb = ov.querySelector('.seals-body'), y = sb ? sb.scrollTop : 0; draw0(); var sb2 = ov.querySelector('.seals-body'); if (sb2) sb2.scrollTop = y; };
    draw(); document.body.appendChild(ov);
  }
  function saveRead(id) {
    readCollect();
    var p = S.points.get(id), st = readState(p); if (st.need) return toast(st.need);
    var f = Object.assign({}, p.fields || {}), F = R.form;
    ['alarm', 'placement2', 'zko', 'av', 'feeder'].forEach(function (k) { if (F[k]) f[k] = F[k]; });
    var L = R.L.map(function (x) { return { n: x.n, place: x.place, st: x.st }; }), sum = R.sealsSel;
    var issues = sealsFlat(L) || (sum !== 'all' ? sum.toLowerCase() + ' пломба' : '');
    var notes = [];
    if (F.noteSel) notes.push(F.noteSel);
    if (issues) notes.push('Пломби: ' + issues);
    if (R.note.trim()) notes.push(R.note.trim());
    var v = newVisit({ pointId: id, result: 'ok', prof: p.status, reading: R.val, method: R.photo ? 'зчитано, фотофіксація' : 'зчитано', note: notes.join('; ') || null,
      serial: f.serial || '',
      seals: sum === 'all' ? 'без зауважень' : sum.toLowerCase() + ' пломба', form: { alarm: F.alarm, placement: F.placement2, noteSel: F.noteSel, zko: F.zko, av: F.av, feeder: F.feeder }, sealList: L.filter(function (x) { return x.n || x.st; }), photo: !!R.photo, sysReading: st.sys ? st.sys.v : null,
      pos: S.pos && !S.pos.stale ? { lat: S.pos.lat, lon: S.pos.lon, acc: Math.round(S.pos.acc) } : null });
    /* у картку: статуси пломб, підсумок «Пломби», серійний (якщо його не було) */
    if (L.some(function (x) { return x.n; })) f.sealList = L.filter(function (x) { return x.n; });
    f.seals = sum === 'all' ? 'Без зауважень' : sum + ' пломба';
    if (!f.serial && R.serialFact) f.serial = R.serialFact;
    p.fields = f;
    var ph = R.photo;
    put('visits', v).then(function (k) { v.id = k; S.visits.push(v); invalidate(); return savePoint(p); })
      .then(function () { return ph ? put('photos', { pointId: id, ts: v.ts, kind: 'Показник ' + fmt(v.reading), visit: v.uid, blob: ph }) : null; })
      .then(function () {
        if (R.photoUrl) URL.revokeObjectURL(R.photoUrl); R = {};
        S.route = computeRoute(); toast('Зчитано · ' + fmt(v.reading) + (issues ? ' · пломби: ' + issues : ''));
        /* одразу назад в «Обхід»: наступна адреса маршруту, а без маршруту — ця ж точка з результатом */
        var nx = S.route && S.route.ids[0], sel = nx || id, sp = S.points.get(sel);
        S.sel = sel; renderMap.fitNext = false; go('#map');
        setTimeout(function () { if (map && sp) map.easeTo({ center: [sp.lon, sp.lat], zoom: Math.max(map.getZoom(), 17) }); }, 300);
      });
  }

  /* ---------- Візит ---------- */
  var V = {};
  function renderVisit(id) {
    var p = S.points.get(id); if (!p) return go('#home');
    if (V.id !== id) V = { id: id, res: null, prof: p.status, tags: (p.tags || []).slice() };
    var idx = routeIndex(id), next = S.route && S.route.ids[idx >= 0 ? idx + 1 : 0];
    app.innerHTML = '<div class="screen" style="padding-bottom:120px">' +
      '<div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="col"><div class="small mute">' + (idx >= 0 ? '№' + (idx + 1) + ' · ' : '') + monthName().toLowerCase() + '</div><div style="font-size:18px;font-weight:800">' + esc(addr(p)) + '</div></div></div>' +
      '<div class="card"><div class="h2">1. Що сьогодні?</div><div class="grid2" style="gap:8px">' + RESULTS.map(function (r) {
        return '<button class="opt' + (V.res === r[0] ? ' on' : '') + '" data-act="res" data-v="' + r[0] + '"' + (r[0] === 'note' ? ' style="grid-column:1/-1"' : '') + '><b style="font-size:15px">' + r[1] + '</b><small>' + r[2] + '</small></button>';
      }).join('') + '</div>' +
      (V.res === 'ok' ? '<div class="small" style="background:#F6F6F7;border-radius:14px;padding:10px 12px;line-height:1.4">Далі: звірка лічильника, показник і пломби.</div>' : '') +
      '</div>' +
      '<div class="card"><div class="col" style="gap:2px"><div class="h2">2. Доступ до лічильника</div><div class="small mute">Зберігається на наступні місяці</div></div><div class="grid2" style="gap:8px">' + ST_ORDER.map(function (s) {
        return '<button class="opt' + (V.prof === s ? ' on' : '') + '" data-act="prof" data-v="' + s + '" style="flex-direction:row;align-items:center;justify-content:flex-start;gap:10px;min-height:48px">' + dotHtml(s) + '<b style="font-size:14px">' + ST[s].label + '</b></button>';
      }).join('') + '</div></div>' +
      '<div class="card"><div class="h2">3. Мітки</div><div class="tags">' + TAGS.map(function (t) {
        return '<button class="tag' + (V.tags.indexOf(t[0]) >= 0 ? ' on' : '') + '" data-act="vtag" data-v="' + t[0] + '">' + tagIco(t[0]) + t[1] + '</button>';
      }).join('') + '</div><textarea id="vn" class="input" placeholder="Нотатка (необов\'язково)"></textarea></div>' +
      '</div>' +
      '<div style="position:fixed;left:16px;right:16px;bottom:calc(16px + var(--safe-b))"><button class="btn" data-act="saveVisit" data-id="' + id + '" ' + (V.res ? '' : 'disabled') + ' style="height:58px">' +
      (V.res === 'ok' ? 'Далі: показник і пломби' : next ? 'Зберегти · до наступної' : 'Зберегти') + icon('arrow', 20, 2.4) + '</button></div>';
  }
  function saveVisit(id) {
    var p = S.points.get(id); if (!p || !V.res) return;
    var reading = $('#vr') ? $('#vr').value.replace(/\s/g, '').replace(',', '.') : '';
    if (reading && !/^\d+(\.\d+)?$/.test(reading)) return toast('Показник: лише цифри');
    var note = $('#vn').value.trim();
    /* «Зчитано» — без візиту тут: доступ і мітки зберігаємо в точку, далі крок зчитування з пломбами */
    if (V.res === 'ok') { p.status = V.prof; p.tags = V.tags.slice(); S.readNote = note; return savePoint(p).then(function () { V = {}; R = {}; location.replace('#read/' + id); }); }
    var v = newVisit({ pointId: id, result: V.res, prof: V.prof, reading: reading || null, method: reading ? (($('#vmw [data-f]') || {}).getAttribute ? $('#vmw [data-f]').getAttribute('data-val') : 'зчитано') : null, note: note || null,
      pos: S.pos && !S.pos.stale ? { lat: S.pos.lat, lon: S.pos.lon, acc: Math.round(S.pos.acc) } : null });
    if (V.res === 'empty') V.prof = 'n';
    p.status = V.prof; p.tags = V.tags.slice();
    if (note) p.note = p.note ? p.note + '; ' + note : note;
    var inRoute = routeIndex(id) >= 0;
    put('visits', v).then(function (k) { v.id = k; S.visits.push(v); invalidate(); return savePoint(p); }).then(function () {
      V = {}; S.route = computeRoute(); toast('Збережено: ' + RESNAME[v.result]);
      /* з маршруту — далі до наступної адреси; відкрито окремо (пошук, мітки) — повертаємось у картку */
      if (inRoute) { S.sel = S.route && S.route.ids[0]; renderMap.fitNext = true; go('#map'); } else go('#card/' + id);
    });
  }
  function saveReading(id) {
    var val = ($('#rdg').value || '').replace(/\s/g, '').replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(val)) return toast('Введіть показник цифрами');
    var lastM = cycleMap()[id], afterNote = lastM && lastM.result === 'note';
    var v = newVisit({ pointId: id, result: 'ok', prof: S.points.get(id).status, reading: val, method: afterNote ? 'по телефону (після записки)' : 'по телефону', note: null,
      pos: S.pos && !S.pos.stale ? { lat: S.pos.lat, lon: S.pos.lon, acc: Math.round(S.pos.acc) } : null });
    return put('visits', v).then(function (k) { v.id = k; S.visits.push(v); invalidate(); S.route = null; toast('Показник збережено: ' + fmt(val)); var y = window.scrollY; R = {}; renderRead(id); window.scrollTo(0, y); });
  }

  /* ---------- Прив'язка: GPS або вручну по карті/супутнику ----------
     GPS — коли точність ±15 м або краща. Вручну — посуваєте карту (краще супутник), поки мітка не стане на дах/лічильник;
     зберігається центр карти, джерело «вручну». Стара позиція показана сірим колом для порівняння. */
  var B = {};
  function renderBind(id) {
    mapMode = 'bind'; S.moved = false;
    var p = id && id !== 'new' ? S.points.get(id) : null;
    B = { id: id, p: p, mode: p ? 'manual' : 'gps' };
    /* для ручного уточнення одразу вмикаємо супутник, після виходу повертаємо попередній шар */
    if (p && navigator.onLine && (S.meta.layer || 'scheme') !== 'sat') { S.layerBeforeBind = S.meta.layer || 'scheme'; if (map) setLayer('sat'); else S.meta.layer = 'sat'; }
    app.innerHTML = '<svg class="crosshair" width="40" height="52" viewBox="0 0 40 52" role="img" aria-label="Точка лічильника"><path d="M20 50s-17-15-17-29A17 17 0 0137 21c0 14-17 29-17 29z" fill="#111" stroke="#fff" stroke-width="3"/><circle cx="20" cy="21" r="7" fill="' + (p ? ST[p.status].color : '#F59E0B') + '"/></svg>' +
      '<div class="mapui" style="top:18px;display:flex;flex-direction:column;gap:10px"><div class="row"><button class="iconbtn" data-act="back" aria-label="Скасувати">' + icon('close', 20, 2.4) + '</button>' +
      '<div class="pill" style="flex-grow:1;height:48px;flex-direction:column;align-items:flex-start;justify-content:center;gap:0;box-shadow:0 6px 20px rgba(0,0,0,.06);min-width:0"><span class="small mute" style="font-size:11px">' + (p ? 'Розташування точки' : 'Нова точка') + '</span><span style="font-size:14px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%">' + esc(p ? addr(p) : 'Стань біля лічильника') + '</span></div></div>' +
      '<div class="between"><button class="iconbtn" data-act="locate" aria-label="Моя позиція">' + icon('locate') + '</button><div class="seg" id="bind-lay"></div></div></div>' +
      '<div class="sheet" style="bottom:calc(16px + var(--safe-b))" id="bind-sheet"></div>';
    renderBindUi();
    var c = p ? [p.lon, p.lat] : S.pos ? [S.pos.lon, S.pos.lat] : null;
    var setup = function () { updateMap(); if (c) pinJump(c, 18.5); };
    if (mapReady) setup(); else S.pendingFit = setup;
    var first = !p;
    startGps();
    onGps(function (pos) {
      B.acc = Math.round(pos.acc); renderBindAcc();
      if (B.mode === 'gps' && !S.moved && first) { pinJump([pos.lon, pos.lat], Math.max(map.getZoom(), 18)); first = false; }
      updateMe();
    });
    if (S.pos) { B.acc = Math.round(S.pos.acc); renderBindAcc(); }
  }
  function renderBindUi() {
    var lay = S.meta.layer || 'scheme', p = B.p, el = $('#bind-sheet'); if (!el) return;
    $('#bind-lay').innerHTML = '<button data-act="bindLayer" data-l="scheme" class="' + (lay === 'scheme' ? 'on' : '') + '">Схема</button><button data-act="bindLayer" data-l="sat" class="' + (lay === 'sat' ? 'on' : '') + '">Супутник</button>';
    var keep = { s: $('#nb-s') ? $('#nb-s').value : '', h: $('#nb-h') ? $('#nb-h').value : '' };
    el.innerHTML = '<div class="seg" style="width:100%;box-shadow:none;background:#F1F1F3;height:44px"><button data-act="bindMode" data-v="gps" class="' + (B.mode === 'gps' ? 'on' : '') + '" style="flex:1;height:36px;font-size:13px">' + 'За GPS</button>' +
        '<button data-act="bindMode" data-v="manual" class="' + (B.mode === 'manual' ? 'on' : '') + '" style="flex:1;height:36px;font-size:13px">Вручну на карті</button></div>' +
      (B.mode === 'gps'
        ? '<div class="row" style="gap:14px"><div class="acc"><b id="accv">—</b><span class="small mute">метри</span></div><div class="col" style="gap:6px;flex-grow:1"><div id="acct" style="font-size:16px;font-weight:800">Шукаю GPS…</div>' +
          '<div class="row" style="gap:4px" id="accbar">' + [1, 2, 3, 4].map(function () { return '<span style="height:6px;flex-grow:1;border-radius:3px;background:#E4E4E7"></span>'; }).join('') + '</div>' +
          '<div class="small mute">Стань біля лічильника. Кнопка активна при ±15 м</div></div></div>'
        : '<div class="small" style="line-height:1.5;font-weight:600">Посуньте карту так, щоб чорна мітка стала на будинок або місце лічильника. На супутнику видно дахи й хвіртки.' +
          (p && p.src ? '<br><span class="mute">Зараз: ' + esc(p.src === 'MAPS.ME' ? 'мітка з MAPS.ME' : p.src) + (p.acc ? ' ±' + Math.round(p.acc) + ' м' : '') + '</span>' : '') + '</div>') +
      (p ? '' : villageRow(bindVillage().v, B.vSet ? 'вибрано вручну' : bindVillage().how, 'bindVillage')) +
      (p ? '' : '<div class="grid2" style="grid-template-columns:2fr 1fr;gap:8px"><input id="nb-s" class="input" placeholder="Вулиця" value="' + esc(keep.s) + '"><input id="nb-h" class="input" inputmode="numeric" data-house="1" autocomplete="off" placeholder="Будинок" value="' + esc(keep.h) + '"></div>') +
      '<button class="btn" id="bindBtn" data-act="doBind">' + icon('pin') + (B.mode === 'gps' ? 'Прив\'язати за GPS' : 'Зберегти тут') + '</button>';
    renderBindAcc();
  }
  function bindVillage() { if (B.vSet) return { v: B.village, how: 'вибрано вручну' }; var c = map ? pinLngLat() : null, pos = B.mode === 'gps' && S.pos ? S.pos : c ? { lat: c.lat, lon: c.lng } : S.pos; return pos ? guessVillage(pos) : { v: newVillage(), how: '' }; }
  function renderBindAcc() {
    var btn = $('#bindBtn'); if (!btn) return;
    if (B.mode !== 'gps') { btn.disabled = false; return; }
    var a = B.acc; btn.disabled = !(a != null && a <= 15);
    if (a == null || !$('#accv')) return;
    var lvl = a <= 5 ? 4 : a <= 10 ? 3 : a <= 15 ? 2 : a <= 40 ? 1 : 0;
    $('#accv').textContent = '±' + a;
    $('#acct').innerHTML = (lvl >= 2 ? dotHtml('g') + ' Точність добра' : lvl === 1 ? dotHtml('y') + ' Слабка — краще вручну' : dotHtml('r') + ' Погана — прив\'яжіть вручну');
    document.querySelectorAll('#accbar span').forEach(function (s, i) { s.style.background = i < lvl ? '#111' : '#E4E4E7'; });
  }
  /* вістря чорної мітки на екрані: мітка стоїть не в центрі карти (42% висоти, вістря внизу),
     тому координати беремо саме з-під вістря, а не центр карти, інакше точка зсувалась нижче */
  function pinPx() {
    var el = document.querySelector('.crosshair'), box = map.getContainer().getBoundingClientRect();
    if (!el) return { x: box.width / 2, y: box.height / 2 };
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - box.left, y: r.top + r.height * (50 / 52) - box.top };
  }
  function pinLngLat() { var p = pinPx(); return map.unproject([p.x, p.y]); }
  /* поставити карту так, щоб координата c опинилась під вістрям мітки */
  function pinJump(c, zoom) {
    map.jumpTo({ center: c, zoom: zoom });
    var p = pinPx(), box = map.getContainer().getBoundingClientRect();
    map.panBy([box.width / 2 - p.x, box.height / 2 - p.y], { animate: false });
  }
  function doBind() {
    var c = pinLngLat(), useGps = B.mode === 'gps' && S.pos;
    var lat = useGps ? S.pos.lat : c.lat, lon = useGps ? S.pos.lon : c.lng, acc = useGps ? S.pos.acc : null;
    var src = useGps ? 'GPS' : (S.meta.layer === 'sat' ? 'вручну (супутник)' : 'вручну (карта)');
    if (!useGps && !B.farOk) { var fw = farWhy(lat, lon, B.p ? B.p.village : (B.vSet ? B.village : village())); if (fw) return farAsk(fw).then(function (r) {
      if (r === 'a' && S.pos) { B.mode = 'gps'; B.farOk = true; doBind(); } else if (r === 'c') { B.farOk = true; doBind(); } }); }
    var p = B.p;
    if (!p) {
      var s = $('#nb-s').value.trim(), h = $('#nb-h').value.trim();
      var bv = B.vSet ? { v: B.village } : guessVillage({ lat: lat, lon: lon });
      p = { id: newPid(), createdBy: me().id, village: bv.v || null, street: s, house: h, status: 'y', tags: [], note: '',
        created: today(), flags: [].concat(s ? [] : ['no_street'], h ? [] : ['no_house']) };
      p.lat = lat; p.lon = lon;
      if (!dupGuard(p)) return;
      S.points.set(p.id, p);
    } else if (p.lat != null) {
      p.prevPos = { lat: p.lat, lon: p.lon, src: p.src || '', ts: p.bound || null };
    }
    p.lat = +lat.toFixed(6); p.lon = +lon.toFixed(6); p.acc = acc ? Math.round(acc) : null; p.src = src; p.bound = Date.now();
    S.route = null;
    savePoint(p).then(function () { toast('Розташування збережено · ' + src); go('#card/' + p.id); });
  }

  /* ---------- Села ---------- */
  /* «Лише карта»: застосунок не підключений до бази обленерго, тож показники, пломби, норма 180 днів ховаються.
     Нічого не видаляється — вимикається перемикачем у «Налаштуваннях» */
  function mapOnly() { return true; }
  function mapHome() { return false; }
  function mapOnlyTop() {
    var all = Array.from(S.points.values()), c = counts(all), cov = coverage(), P = pct(cov.placed, cov.total);
    var today = dayKey(Date.now()), td = all.filter(function (p) { return String(p.created || '').slice(0, 10) === today; }).length;
    var seg = function (s) { return '<span style="flex:' + c[s] + ' 1 0;min-width:' + (c[s] ? 3 : 0) + 'px;background:' + (s === 'n' ? 'transparent;box-sizing:border-box;border:1.5px solid #A1A1AA' : ST[s].color) + '"></span>'; };
    /* чорна картка — головне на екрані: прогрес карти великим, доступ — компактно смугою і легендою */
    return '<div class="card big dark ovhero" style="gap:14px"><div class="col" style="gap:2px"><span style="font-size:14px;color:#A1A1AA">Нанесено на карту</span>' +
      '<div class="between" style="align-items:flex-end"><b style="font-size:36px;line-height:1.05">' + fmt(cov.placed) + ' <span style="font-size:17px;font-weight:600;color:#A1A1AA">з ' + fmt(cov.total) + '</span></b><b style="font-size:32px">' + P + '%</b></div></div>' +
      '<div class="bar" style="height:10px;background:#2A2A2E"><span style="flex:' + cov.placed + ' 1 0;background:#fff"></span><span style="flex:' + Math.max(0, cov.total - cov.placed) + ' 1 0;background:#2A2A2E"></span></div>' +
      (td ? '<span style="font-size:15px;font-weight:700;color:#4ADE80">Сьогодні +' + fmt(td) + '</span>' : '') +
      '<div class="col" style="gap:10px;padding-top:12px;border-top:1px solid #2A2A2E"><span style="font-size:13px;color:#A1A1AA">Доступ на нанесених точках</span>' +
        '<div class="bar" style="height:10px;gap:3px;background:transparent">' + ST_ORDER.map(seg).join('') + '</div>' +
        '<div class="ovleg">' + ST_ORDER.map(function (s2) { return '<span>' + dotHtml(s2) + '<b>' + fmt(c[s2]) + '</b><i>' + pct(c[s2], all.length) + '% · ' + ST[s2].label.toLowerCase() + '</i></span>'; }).join('') + '</div></div>' +
      '<a class="btn ovbtn" href="#report">' + icon('chart', 20) + 'Хто скільки вніс' + icon('right', 16, 2.6) + '</a></div>';
  }
  function renderVillages() {
    var vs = villages(), allActive = 0, allRead = 0, vt = S.meta.vTotals || {};
    if (S.vEdit) return renderVillageTotals(vs, vt);
    /* спершу села плану, потім решта за абеткою; «Без села» в кінці */
    var pl = (plan() || {}).villages || [];
    vs = vs.slice().sort(function (a, b) {
      if ((a.name === 'Без села') !== (b.name === 'Без села')) return a.name === 'Без села' ? 1 : -1;
      /* села плану — першими, далі решта; всередині кожної групи за абеткою */
      var pa = pl.indexOf(a.name) >= 0, pb = pl.indexOf(b.name) >= 0; if (pa !== pb) return pa ? -1 : 1;
      return a.name.localeCompare(b.name, 'uk');
    });
    var rows = []; rows = vs.map(function (v) {
      var head = '';
      var ps = villagePoints(v.name === 'Без села' ? null : v.name);
      if (v.name === 'Без села') ps = Array.from(S.points.values()).filter(function (p) { return !p.village; });
      var c = counts(ps), act = ps.filter(function (p) { return p.status !== 'n'; }), rd = act.filter(readThisCycle).length;
      allActive += act.length; allRead += rd;
      var seg = function (s) { return '<span style="flex:' + c[s] + ' 1 0;min-width:' + (c[s] ? 3 : 0) + 'px;background:' + (s === 'n' ? '#fff;box-sizing:border-box;border:1.5px solid #A1A1AA' : ST[s].color) + '"></span>'; };
      var inP = pl.indexOf(v.name) >= 0, R0 = pct(rd, act.length);
      /* заголовки груп: «План місяця» → «Інші села» */
      if (pl.length && inP && !rows.planHead) { rows.planHead = 1; head = '<div class="vgrp">План · ' + monthName().toLowerCase() + '</div>'; }
      if (pl.length && !inP && !rows.restHead) { rows.restHead = 1; head = '<div class="vgrp">Інші села</div>'; }
      return head + '<a class="vrow" href="#village/' + encodeURIComponent(v.name) + '">' +
        '<span class="col" style="flex:1;min-width:0;gap:4px"><span class="row" style="gap:6px;min-width:0"><b class="vname">' + esc(v.name) + '</b>' + '<span class="small mute" style="margin-left:auto;white-space:nowrap">' + fmt(v.n) + ' т.</span></span>' +
        '<span class="bar vbar"' + (mapOnly() ? ' style="height:12px"' : '') + '>' + ST_ORDER.map(seg).join('') + '</span>' +
        (mapOnly() ? '<span class="vleg">' + ST_ORDER.filter(function (s) { return c[s]; }).map(function (s) { return '<span class="vli">' + dotHtml(s) + '<b>' + pct(c[s], ps.length) + '%</b></span>'; }).join('') + '</span>' : '') + '</span>' +
        (mapOnly() ? (vt[v.name] ? '<b class="vpct" title="нанесено з абонентів села">' + pct(v.n, vt[v.name]) + '%</b>' : '<span class="vpct"></span>') : '<b class="vpct">' + R0 + '%</b>') + icon('right', 16, 2.4) + '</a>';
    });
    var q = queuePoints().length;
    var needBackup = !S.meta.lastBackup || Date.now() - S.meta.lastBackup > 3 * 864e5;
    app.innerHTML = '<div class="screen"><div class="col" style="gap:2px;padding:6px 4px 0"><div class="small mute" style="font-size:13px">Здолбунівська дільниця</div><h1 class="h1">Огляд</h1></div>' +
      /* 1. зведення дільниці: зчитано за норму + план місяця (у «Лише карта» — нанесення на карту) */
      (mapOnly() ? mapOnlyTop() : districtCard()) +
      /* 2. звіт і бригада поруч; бригада — світло-червона, як на головній */
      brigadeCard() + (function () { var T = theftList(); return T.new.length + T.act.length ? theftCard(true) : ''; })() +

      /* наповнення карти — перед списком сіл, темний згорнутий рядок */
      (mapOnly() ? '' : (function () { var c = coverage(); return foldBlock('cov', 'Локації на карті', '<span class="small" style="color:#A1A1AA">' + fmt(c.placed) + ' з ' + fmt(c.total) + ' · ' + pct(c.placed, c.total) + '%</span>', coverageCard(true), 'card fold-card dark-fold'); })()) +
      (mapOnly() ? '<div class="between" style="padding:10px 4px 0"><b style="font-size:20px">Села</b><span class="small mute">справа — % нанесених</span></div>' : '') + '<div class="small mute" style="padding:8px 4px 0;font-size:13px' + (mapOnly() ? ';display:none' : '') + '">' + (mapOnly() ? '' : 'Села · смуга — доступ, % — зчитано за ' + NORM() + ' днів') + '</div>' +
      '<div class="card vlist">' + rows.join('') + '</div>' +
      '<button class="btn sec" data-act="newVillage">' + icon('plus', 18) + 'Додати нове село</button></div>' + tabs('villages');
  }
  /* сторінка села з «Огляду»: стан доступу, зчитування, вулиці, хто працював */
  function renderVillage(name) {
    var none = name === 'Без села', ps = none ? Array.from(S.points.values()).filter(function (p) { return !p.village; }) : villagePoints(name);
    var c = counts(ps), act = ps.filter(function (p) { return p.status !== 'n'; }), cm = cycleMap();
    var rd = act.filter(readThisCycle).length, l180 = act.filter(in180).length, vt = (S.meta.vTotals || {})[name];
    var mOk = 0, mNo = 0, by = {}; ps.forEach(function (p) { var x = cm[p.id]; if (!x) return; if (x.result === 'ok') mOk++; else mNo++; var w = x.by || me().id; by[w] = (by[w] || 0) + 1; });
    var q = ps.filter(function (p) { return (p.flags || []).some(function (f) { return QUEUE_FLAGS.indexOf(f) >= 0; }); }).length;
    var st = {}; ps.forEach(function (p) { var k = p.street || 'Без вулиці'; var o = st[k] = st[k] || { n: 0, rd: 0, v: 0, c: { g: 0, y: 0, r: 0, n: 0 } }; o.n++; o.c[p.status]++; if (p.status !== 'n' && readThisCycle(p)) o.rd++; if (cm[p.id]) o.v++; });
    var streets = Object.keys(st).sort(function (a, b) { if ((a === 'Без вулиці') !== (b === 'Без вулиці')) return a === 'Без вулиці' ? 1 : -1; return a.localeCompare(b, 'uk'); });
    var inPl = ((plan() || {}).villages || []).indexOf(name) >= 0, rn = (S.meta.routeNo || {})[name];
    var seg = function (cc, s) { return '<span style="flex:' + cc[s] + ' 1 0;min-width:' + (cc[s] ? 3 : 0) + 'px;background:' + (s === 'n' ? '#fff;box-sizing:border-box;border:1.5px solid #A1A1AA' : ST[s].color) + '"></span>'; };
    var kv = function (k, v) { return '<div class="between" style="font-size:15px"><span class="mute">' + k + '</span><b>' + v + '</b></div>'; };
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="col"><div class="small mute">Огляд' + (inPl ? ' · у плані на ' + monthName().toLowerCase() : '') + (rn ? ' · маршрут ' + esc(rn) : '') + '</div><h1 class="h1" style="font-size:26px">' + esc(name) + '</h1></div></div>' +
      '<div class="card" style="gap:12px"><div class="between" style="align-items:flex-end"><div class="col"><span class="small mute">Точок на карті</span><b style="font-size:26px">' + fmt(ps.length) + (vt ? ' <span class="mute" style="font-size:15px;font-weight:600">з ' + fmt(vt) + '</span>' : '') + '</b></div>' + (vt ? '<b style="font-size:22px">' + pct(ps.length, vt) + '%</b>' : '') + '</div>' +
        '<div class="bar" style="height:10px">' + ST_ORDER.map(function (s2) { return seg(c, s2); }).join('') + '</div>' +
        '<div class="col" style="gap:8px">' + ST_ORDER.map(function (s2) { return '<div class="between" style="font-size:15px"><span class="row" style="gap:8px">' + dotHtml(s2) + ST[s2].label + '</span><b>' + c[s2] + ' <span class="mute" style="font-weight:600;margin-left:4px">· ' + pct(c[s2], ps.length) + '%</span></b></div>'; }).join('') + '</div></div>' +
      '<div class="card" style="gap:10px"><div class="h2" style="font-size:16px">Зчитування</div>' +
        kv('Зчитано за ' + NORM() + ' днів', fmt(rd) + ' з ' + fmt(act.length) + ' · ' + pct(rd, act.length) + '%') +
        kv('У «Списку ' + NORM() + '»', fmt(l180)) +
        kv(monthName() + ': зчитано', fmt(mOk)) + kv(monthName() + ': без показника', fmt(mNo)) +
        (Object.keys(by).length ? '<div class="small mute" style="padding-top:4px">Хто працював у ' + monthName().toLowerCase() + '</div>' + Object.keys(by).sort(function (a, b) { return by[b] - by[a]; }).map(function (k) { return kv(esc(whoName(k)), fmt(by[k])); }).join('') : '') + '</div>' +
      (q ? '<a class="card" href="#queue" style="gap:4px"><div class="between"><b>Уточнити в полі</b><span class="numbadge" style="background:#F59E0B;color:#111">' + q + '</span></div><span class="small mute">Без вулиці, номера, можливі дублі</span></a>' : '') +
      '<div class="card" style="gap:0;padding:8px 16px"><div class="between" style="padding:6px 0 8px"><div class="h2" style="font-size:16px">Вулиці · ' + streets.length + '</div><span class="small mute">зчитано</span></div>' + streets.map(function (k) { var o = st[k], a2 = o.n - o.c.n;
        return '<div class="list-row" style="flex-direction:column;align-items:stretch;gap:6px"><div class="between"><b style="font-size:15px">' + esc(k) + '</b><span class="small"><b>' + pct(o.rd, a2) + '%</b> <span class="mute">· ' + o.n + ' точок</span></span></div><div class="bar" style="height:6px">' + ST_ORDER.map(function (s2) { return seg(o.c, s2); }).join('') + '</div></div>'; }).join('') + '</div>' +
      (none ? '' : '<button class="btn" data-act="pickVillage" data-v="' + esc(name) + '" data-stay="1">' + icon('map', 18) + 'Відкрити на карті</button>' +
        '<button class="btn sec" data-act="delVillage" data-v="' + esc(name) + '" style="color:#B91C1C">Видалити населений пункт</button>') +
      '</div>' + tabs('villages');
  }
  /* видалення села: 1) вибір, що робити з точками; 2) підтвердження введенням назви */
  function delVillage(name) {
    var ps = villagePoints(name), n = ps.length;
    var step2 = function (mode) {
      var typed = prompt('Друге підтвердження.\n' + (mode === 'all' ? 'Буде видалено село «' + name + '» і ' + n + ' точок разом з ним. Це не можна скасувати.' : 'Село «' + name + '» буде видалено, ' + n + ' точок перейдуть у «Без села».') + '\n\nВведіть назву села, щоб підтвердити:');
      if (typed == null) return;
      if (typed.trim().toLowerCase() !== name.toLowerCase()) return toast('Назва не збігається, нічого не видалено');
      var jobs = [], tb = Object.assign({}, S.meta.deleted || {}), now = Date.now();
      ps.forEach(function (p) {
        if (mode === 'all') { tb[p.id] = now; S.points.delete(p.id); jobs.push(del('points', p.id)); }
        else { p.village = null; p.flags = (p.flags || []).filter(function (f) { return f !== 'no_village'; }).concat(['no_village']); jobs.push(savePoint(p)); }
      });
      var dv = Object.assign({}, S.meta.deletedVillages || {}); dv[name] = now;
      var pl = S.meta.plan ? Object.assign({}, S.meta.plan, { villages: (S.meta.plan.villages || []).filter(function (v) { return v !== name; }), updated: now }) : null;
      var strip = function (k) { var o = Object.assign({}, S.meta[k] || {}); delete o[name]; return setMeta(k, o); };
      jobs.push(setMeta('deleted', tb), setMeta('deletedVillages', dv), setMeta('extraVillages', (S.meta.extraVillages || []).filter(function (v) { return v !== name; })),
        strip('vTotals'), strip('routeNo'), strip('splits'));
      if (pl) jobs.push(shareSet('plan', pl));
      if (S.meta.village === name) jobs.push(setMeta('village', null));
      Promise.all(jobs).then(function () { S.route = null; invalidate(); scheduleSync(); toast('Село «' + name + '» видалено' + (n ? mode === 'all' ? ' разом з ' + n + ' точками' : ', точки в «Без села»' : '')); go('#villages'); });
    };
    if (!n) return step2('empty');
    openSheet('Видалити «' + name + '»', [
      { v: 'move', l: 'Видалити село, точки залишити', sub: n + ' точок перейдуть у «Без села», їх можна буде перенести в інше село' },
      { v: 'all', l: 'Видалити село разом з ' + n + ' точками', sub: 'точки зникнуть з карти в усіх після синхронізації' }
    ], null, function (v) { step2(v); });
  }
  function renderVillageTotals(vs, vt) {
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="vEdit" aria-label="Готово">' + icon('back', 20, 2.4) + '</button><h1 class="h1" style="font-size:24px">Абонентів по селах</h1></div>' +
      '<div class="small mute" style="line-height:1.5;padding:0 4px">Скільки абонентів є за даними обленерго. Від цього рахується відсоток внесених локацій. Порожнє — не враховується по селу.</div>' +
      '<div class="card"><div class="field"><label for="tot">Уся дільниця</label><input id="tot" class="input" inputmode="numeric" value="' + (Number(S.meta.totalSubs) || TOTAL_DEFAULT) + '"></div></div>' +
      '<div class="card" style="gap:0;padding:6px 16px">' + vs.filter(function (v) { return v.name !== 'Без села'; }).map(function (v) {
        return '<div class="list-row"><div class="col" style="flex-grow:1"><b>' + esc(v.name) + '</b><span class="small mute">на карті ' + v.n + '</span></div>' +
          '<input class="input" data-vt="' + esc(v.name) + '" inputmode="numeric" value="' + (vt[v.name] || '') + '" placeholder="—" style="width:110px;height:46px"></div>';
      }).join('') + '</div><button class="btn" data-act="vEditSave">Зберегти</button></div>' + tabs('villages');
  }
  function queuePoints() { var out = []; S.points.forEach(function (p) { if ((p.flags || []).some(function (f) { return QUEUE_FLAGS.indexOf(f) >= 0; })) out.push(p); }); return out; }
  var QF = null;
  function renderQueue() {
    var qp = queuePoints(), c = {}, cur = village() && village() !== ALL ? village() : null;
    qp.forEach(function (p) { p.flags.forEach(function (f) { if (QUEUE_FLAGS.indexOf(f) >= 0) c[f] = (c[f] || 0) + 1; }); });
    var list = qp.filter(function (p) { return !QF || p.flags.indexOf(QF) >= 0; });
    var ref = S.pos || centroid(villagePoints().length ? villagePoints() : qp);
    /* групи за селами: вибране село першим, далі за абеткою; всередині — за відстанню */
    var g = {}; list.forEach(function (p) { var k = p.village || 'Без села'; (g[k] = g[k] || []).push(p); });
    var keys = Object.keys(g).sort(function (a2, b2) { if (a2 === cur) return -1; if (b2 === cur) return 1; return ukSort(a2, b2); });
    var row = function (p) { return '<a class="list-row" href="#card/' + p.id + '">' + pDot(p) + '<div class="col" style="flex-grow:1;min-width:0"><b>' + esc(addr(p)) + '</b><span class="small mute">' + p.flags.filter(function (f) { return QUEUE_FLAGS.indexOf(f) >= 0; }).map(function (f) { return FLAGNAME[f]; }).join(', ') + '</span></div>' + (S.pos ? '<span class="small">' + fdist(dist(ref, p)) + '</span>' : '') + '</a>'; };
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><h1 class="h1" style="font-size:24px">Уточнити в полі</h1></div>' +
      '<div class="tags"><button class="chip' + (!QF ? ' on' : '') + '" data-act="qf" data-v="">Усі · ' + qp.length + '</button>' + QUEUE_FLAGS.filter(function (f) { return c[f]; }).map(function (f) {
        return '<button class="chip' + (QF === f ? ' on' : '') + '" data-act="qf" data-v="' + f + '">' + FLAGNAME[f] + ' · ' + c[f] + '</button>';
      }).join('') + '</div>' +
      keys.map(function (k, i) {
        var ps = g[k].sort(function (a2, b2) { return dist(ref, a2) - dist(ref, b2); }), open = k === cur || (i === 0 && !cur);
        return '<details class="card fold-card"' + (open ? ' open' : '') + '><summary><span class="row" style="gap:10px"><b>' + esc(k) + '</b>' + (k === cur ? '<span class="chip" style="height:22px;font-size:11px;padding:0 8px">вибране</span>' : '') + '</span><span class="row" style="gap:8px"><span class="numbadge" style="background:#F59E0B;color:#111">' + ps.length + '</span>' + icon('down', 18, 2.4) + '</span></summary>' +
          '<div class="fold-body" style="gap:0">' + ps.slice(0, 100).map(row).join('') + (ps.length > 100 ? '<div class="small mute" style="padding-top:8px">Показано 100 з ' + ps.length + '</div>' : '') + '</div></details>';
      }).join('') + '</div>' + tabs('villages');
  }

  /* ---------- Бригада: проблемні точки після обходу ----------
     Причини беруться з останньої відмітки з показником (пломби, ЗКО, сигнал тривоги, примітка) і з даних точки.
     Стан задачі: нова → передано бригаді → виконано. Якщо після «виконано» знову знайшли проблему — задача повертається як нова. */
  var BR_NOTES = ['Самовільне підключення', 'Не працює 1-ф лічильник', 'Не працює 3-ф лічильник', 'Відсутня/порушена пломба ДП на лічильнику', 'Відсутня/порушена пломба постачальника на клемній', 'Відсутня/порушена пломба постачальника на ввідному'];
  /* причини з однієї відмітки (і для синхронізації: йдуть на сервер без ПІБ і показників) */
  function visitWhy(v) {
    if (!v) return []; if (v.br) return v.br.slice();
    var why = []; (v.sealList || []).forEach(function (x) { if (x.st === 'Відсутня' || x.st === 'Пошкоджена') why.push('Пломба ' + x.st.toLowerCase() + (x.n ? ' ' + x.n : '') + (x.place ? ' (' + x.place.toLowerCase() + ')' : '')); });
    var fm = v.form || {}; if (fm.zko && fm.zko !== 'Без зауважень') why.push('ЗКО: ' + fm.zko.toLowerCase()); if (fm.alarm === 'Так') why.push('Сигнал тривоги на лічильнику');
    var nt = (fm.noteSel || '') + ' ' + (v.note || ''); BR_NOTES.forEach(function (n) { if (nt.indexOf(n) >= 0 && why.indexOf(n) < 0) why.push(n); });
    return why;
  }
  var RUIN_WHY = 'Аварійний будинок: ніхто не живе, загроза обриву проводів';
  function brigadeIssue(p) {
    var f = p.fields || {}, vs = visitsOf(p.id).filter(function (v) { return (v.form || v.sealList || v.br) && v.result !== 'note'; }), v = vs[0], why = [];
    var ruin = (p.tags || []).indexOf('ruin') >= 0 ? RUIN_WHY : null;
    if (v) { why = visitWhy(v); if (ruin) why.unshift(ruin); return why.length ? { p: p, why: why, ts: Math.max(v.ts, ruin ? p.ruinTs || 0 : 0), by: v.by } : null; }
    if (ruin) why.push(ruin);
    var L = v && v.sealList ? v.sealList : (f.sealList || []);
    L.forEach(function (x) { if (x.st === 'Відсутня' || x.st === 'Пошкоджена') why.push('Пломба ' + x.st.toLowerCase() + (x.n ? ' ' + x.n : '') + (x.place ? ' (' + x.place.toLowerCase() + ')' : '')); });
    if (!why.length && /Відсутня|Пошкоджена/.test(f.seals || '')) why.push(f.seals);
    var zko = (v && v.form && v.form.zko) || f.zko; if (zko && zko !== 'Без зауважень') why.push('ЗКО: ' + zko.toLowerCase());
    var al = (v && v.form && v.form.alarm) || f.alarm; if (al === 'Так') why.push('Сигнал тривоги на лічильнику');
    var nt = ((v && v.form && v.form.noteSel) || '') + ' ' + ((v && v.note) || ''); BR_NOTES.forEach(function (n) { if (nt.indexOf(n) >= 0 && why.indexOf(n) < 0) why.push(n); });
    if (!why.length) return null;
    return { p: p, why: why, ts: v ? v.ts : (ruin && p.ruinTs) || p.updated || 0, by: v ? v.by : p.by };
  }
  function brigadeList() {
    var st = S.meta.brigade || {}, out = { new: [], sent: [], done: [] };
    S.points.forEach(function (p) {
      var it = brigadeIssue(p); if (!it) return;
      var s = st[p.id];
      if (!s || it.ts > s.ts) out.new.push(it); else { it.state = s; (s.st === 'done' ? out.done : out.sent).push(it); }
    });
    ['new', 'sent', 'done'].forEach(function (k) { out[k].sort(function (a, b) { return ukSort(a.p.village || 'Без села', b.p.village || 'Без села') || (b.ts - a.ts); }); });
    return out;
  }
  var BRT = 'new';
  function renderBrigade() {
    var L = brigadeList(), list = L[BRT], seg = [['new', 'Нові'], ['sent', 'Передано'], ['done', 'Виконано']];
    var g = {}; list.forEach(function (it) { var k = it.p.village || 'Без села'; (g[k] = g[k] || []).push(it); });
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="col"><div class="small mute">Пломби, ЗКО, аварійні будинки</div><h1 class="h1" style="font-size:24px">Викликати бригаду</h1></div></div>' +
      '<div class="seg segw" style="background:#fff;box-shadow:none;height:48px">' + seg.map(function (t) { return '<button data-act="brT" data-v="' + t[0] + '" class="' + (BRT === t[0] ? 'on' : '') + '" style="height:40px">' + t[1] + ' · ' + L[t[0]].length + '</button>'; }).join('') + '</div>' +
      (list.length ? Object.keys(g).sort(ukSort).map(function (k) {
        return '<div class="small mute" style="padding:6px 4px 0;font-size:13px;font-weight:700">' + esc(k) + ' · ' + g[k].length + '</div><div class="card" style="gap:0;padding:4px 16px">' + g[k].map(function (it) {
          var p = it.p;
          return '<div class="list-row" style="flex-direction:column;align-items:stretch;gap:8px;padding:12px 0">' +
            '<a class="between" href="#card/' + p.id + '" style="color:inherit;text-decoration:none"><div class="col" style="min-width:0;gap:2px"><b style="font-size:16px">' + esc(addr(p)) + '</b><span class="small mute">' + (p.fields && p.fields.serial ? '№ ' + esc(p.fields.serial) + ' · ' : '') + (it.ts ? dt(it.ts) : '') + (it.by ? ' · ' + esc(whoName(it.by)) : '') + '</span></div>' + icon('right', 16, 2.4) + '</a>' +
            '<div class="tags">' + it.why.map(function (w) { return '<span class="chip" style="background:#FEE2E2;color:#991B1B;height:auto;min-height:28px;white-space:normal;padding:4px 10px">' + esc(w) + '</span>'; }).join('') + '</div>' +
            (BRT === 'new' ? '<button class="btn sec" data-act="brSet" data-v="sent" data-id="' + p.id + '" style="height:44px">Передано бригаді</button>' :
             BRT === 'sent' ? '<div class="grid2" style="gap:8px"><button class="btn" data-act="brSet" data-v="done" data-id="' + p.id + '" style="height:44px">Виконано</button><button class="btn sec" data-act="brSet" data-v="" data-id="' + p.id + '" style="height:44px">Повернути в нові</button></div>' :
             '<div class="small mute">Виконано ' + dt(it.state.ts) + (it.state.by ? ' · ' + esc(whoName(it.state.by)) : '') + '</div>') + '</div>';
        }).join('') + '</div>';
      }).join('') : '<div class="card"><div class="small mute" style="padding:8px 0">' + (BRT === 'new' ? 'Нових проблемних точок немає. Вони з\'являються самі, коли під час зчитування відмічено відсутню чи пошкоджену пломбу, зауваження до ЗКО, сигнал тривоги, несправність лічильника, або точку позначено міткою «Аварійний будинок».' : 'Порожньо') + '</div></div>') +
      (list.length && BRT !== 'done' ? '<div class="grid2" style="gap:8px"><button class="btn sec" data-act="brShare">Надіслати список</button><button class="btn sec" data-act="brCsv">Таблиця Excel</button></div>' : '') +
      '</div>' + tabs('villages');
  }
  function brSet(id, st) {
    var m = Object.assign({}, S.meta.brigade || {});
    if (!st) delete m[id]; else m[id] = { st: st, ts: Date.now(), by: me().id };
    setMeta('brigade', m).then(function () { scheduleSync(); toast(st === 'sent' ? 'Позначено: передано бригаді' : st === 'done' ? 'Позначено: виконано' : 'Повернуто в нові'); var y = window.scrollY; render(); window.scrollTo(0, y); });
  }
  function brText() {
    var L = brigadeList()[BRT];
    return 'Викликати бригаду · ' + dt(Date.now()) + ' · ' + L.length + ' адрес\n\n' + L.map(function (it, i) {
      var f = it.p.fields || {};
      return (i + 1) + '. ' + (it.p.village || 'Без села') + ', ' + addr(it.p) + (f.serial ? ' · № ' + f.serial : '') + '\n   ' + it.why.join('; ');
    }).join('\n');
  }
  function brShare() {
    var t = brText();
    if (navigator.share) navigator.share({ title: 'Викликати бригаду', text: t }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Список скопійовано'); });
  }
  function brCsv() {
    var rows = [['Село', 'Адреса', '№ лічильника', 'ПІБ', 'Причини', 'Дата', 'Хто', 'Стан']];
    brigadeList()[BRT].forEach(function (it) { var f = it.p.fields || {}; rows.push([it.p.village || '', addr(it.p), f.serial || '', f.fio || '', it.why.join('; '), it.ts ? dt(it.ts) : '', it.by ? whoName(it.by) : '', BRT === 'new' ? 'нова' : BRT === 'sent' ? 'передано' : 'виконано']); });
    download('kontroler-bryhada-' + today() + '.csv', '﻿' + rows.map(function (r) { return r.map(csvCell).join(';'); }).join('\r\n'), 'text/csv;charset=utf-8');
  }
  /* ---------- КРАДІЖКИ Е/Е: точки з позначкою «Крадіжка електроенергії»; стан (нова → акт → закрито) спільний ---------- */
  function theftList() {
    var st = S.meta.theft || {}, out = { new: [], act: [], done: [] };
    S.points.forEach(function (p) {
      if (!isTheft(p)) return; var ts = p.theftTs || p.updated || 0, s = st[p.id], it = { p: p, ts: ts, by: p.by };
      if (!s || ts > s.ts) out.new.push(it); else { it.state = s; (s.st === 'done' ? out.done : out.act).push(it); }
    });
    ['new', 'act', 'done'].forEach(function (k) { out[k].sort(function (a, b) { return ukSort(a.p.village || 'Без села', b.p.village || 'Без села') || (b.ts - a.ts); }); });
    return out;
  }
  var THT = 'new';
  function theftCard(always) {
    var L = theftList(), n = L.new.length, a = L.act.length;
    if (!n && !always) return '';
    return '<a href="#theft" class="card" style="gap:6px;background:#FEF2F2"><div class="row" style="gap:12px;align-items:center"><span class="hico" style="background:#FEE2E2;color:#B91C1C">' + icon('bolt', 22) + '</span><div class="col" style="flex:1;gap:2px"><span class="small mute" style="font-size:13px">Наброси, обхід лічильника</span><b style="font-size:18px">Крадіжки е/е' + (n ? ' · ' + n : '') + '</b>' +
      (!n ? '<span class="small mute">нових немає' + (a ? ' · складено акт ' + a : '') + '</span>' : a ? '<span class="small mute">ще складено акт ' + a + '</span>' : '') + '</div>' + icon('right', 18, 2.4) + '</div></a>';
  }
  function renderTheft() {
    var L = theftList(), list = L[THT], seg = [['new', 'Нові'], ['act', 'Складено акт'], ['done', 'Закрито']];
    var g = {}; list.forEach(function (it) { var k = it.p.village || 'Без села'; (g[k] = g[k] || []).push(it); });
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><div class="col"><div class="small mute">Наброси, обхід лічильника</div><h1 class="h1" style="font-size:24px">Крадіжки е/е</h1></div></div>' +
      '<div class="seg segw" style="background:#fff;box-shadow:none;height:48px">' + seg.map(function (t) { return '<button data-act="thT" data-v="' + t[0] + '" class="' + (THT === t[0] ? 'on' : '') + '" style="height:40px">' + t[1] + ' · ' + L[t[0]].length + '</button>'; }).join('') + '</div>' +
      (list.length ? Object.keys(g).sort(ukSort).map(function (k) {
        return '<div class="small mute" style="padding:6px 4px 0;font-size:13px;font-weight:700">' + esc(k) + ' · ' + g[k].length + '</div><div class="card" style="gap:0;padding:4px 16px">' + g[k].map(function (it) {
          var p = it.p, ph = (p.photos || []).length;
          return '<div class="list-row" style="flex-direction:column;align-items:stretch;gap:8px;padding:12px 0">' +
            '<a class="between" href="#card/' + p.id + '" style="color:inherit;text-decoration:none"><div class="col" style="min-width:0;gap:2px"><b style="font-size:16px">' + esc(addr(p)) + '</b><span class="small mute">' + (p.fields && p.fields.serial ? '№ ' + esc(p.fields.serial) + ' · ' : '') + 'виявлено ' + (it.ts ? dt(it.ts) : '—') + (it.by ? ' · ' + esc(whoName(it.by)) : '') + (ph ? ' · фото ' + ph : ' · без фото') + '</span></div>' + icon('right', 16, 2.4) + '</a>' +
            '<span class="chip" style="background:#FEE2E2;color:#991B1B;height:auto;min-height:28px;white-space:normal;padding:4px 10px;align-self:flex-start">' + esc(p.theftNote || 'Крадіжка електроенергії') + '</span>' +
            (THT === 'new' ? '<button class="btn sec" data-act="thSet" data-v="act" data-id="' + p.id + '" style="height:44px">Складено акт</button>' :
             THT === 'act' ? '<div class="grid2" style="gap:8px"><button class="btn" data-act="thSet" data-v="done" data-id="' + p.id + '" style="height:44px">Закрито</button><button class="btn sec" data-act="thSet" data-v="" data-id="' + p.id + '" style="height:44px">Повернути в нові</button></div>' :
             '<div class="small mute">Закрито ' + dt(it.state.ts) + (it.state.by ? ' · ' + esc(whoName(it.state.by)) : '') + '</div>') + '</div>';
        }).join('') + '</div>';
      }).join('') : '<div class="card"><div class="small mute" style="padding:8px 0">' + (THT === 'new' ? 'Нових крадіжок немає. Щоб додати: відкрийте точку → «Редагувати» → «Особливості точки» → «Крадіжка електроенергії».' : 'Тут порожньо.') + '</div></div>') +
      (list.length && THT !== 'done' ? '<button class="btn sec" data-act="thShare">Надіслати список</button>' : '') +
      '</div>' + tabs('villages');
  }
  function thSet(id, st) {
    var m = Object.assign({}, S.meta.theft || {});
    if (!st) delete m[id]; else m[id] = { st: st, ts: Date.now(), by: me().id };
    setMeta('theft', m).then(function () { scheduleSync(); toast(st === 'act' ? 'Позначено: складено акт' : st === 'done' ? 'Позначено: закрито' : 'Повернуто в нові'); var y = window.scrollY; render(); window.scrollTo(0, y); });
  }
  function thShare() {
    var L = theftList()[THT];
    var t = 'Крадіжки електроенергії · ' + dt(Date.now()) + ' · ' + L.length + ' адрес\n\n' + L.map(function (it, i) { var f = it.p.fields || {}; return (i + 1) + '. ' + (it.p.village || 'Без села') + ', ' + addr(it.p) + (f.serial ? ' · № ' + f.serial : '') + '\n   ' + (it.p.theftNote || 'крадіжка') + (it.ts ? ' · ' + dt(it.ts) : ''); }).join('\n');
    if (navigator.share) navigator.share({ title: 'Крадіжки електроенергії', text: t }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Список скопійовано'); });
  }
  function brigadeCard() {
    /* картка завжди на головній і завжди в червоному стилі: одразу видно, що це про проблеми */
    var L = brigadeList(), n = L.new.length, sent = L.sent.length;
    return '<a href="#brigade" class="card" style="gap:6px;background:#FEF2F2"><div class="row" style="gap:12px;align-items:center"><span class="hico" style="background:#FEE2E2;color:#B91C1C">' + icon('alert', 22) + '</span><div class="col" style="flex:1;gap:2px"><span class="small mute" style="font-size:13px">Пломби, ЗКО, аварійні будинки</span><b style="font-size:17px">Викликати бригаду' + (n ? ' · ' + n : '') + '</b>' +
      (!n ? '<span class="small mute">нових немає' + (sent ? ' · передано бригаді ' + sent : '') + '</span>' : sent ? '<span class="small mute">ще передано бригаді ' + sent + '</span>' : '') + '</div>' + icon('right', 18, 2.4) + '</div></a>';
  }

  /* ---------- екран не гасне під час обходу (Wake Lock) ---------- */
  var wakeLock = null;
  function wantAwake() { return document.visibilityState === 'visible' && /^#(map|all|card|read|bind)/.test(location.hash || '') && S.meta.keepAwake !== false; }
  function syncWake() {
    if (!('wakeLock' in navigator)) return;
    if (wantAwake()) { if (!wakeLock) navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; l.addEventListener('release', function () { wakeLock = null; }); }).catch(function () {}); }
    else if (wakeLock) { wakeLock.release().catch(function () {}); wakeLock = null; }
  }

  /* ---------- встановлення як застосунок ---------- */
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; if (/^#(home|me)?$/.test(location.hash || '')) bgRender(); });
  window.addEventListener('appinstalled', function () { installEvt = null; setMeta('installed', Date.now()); toast('Застосунок встановлено'); });
  function isStandalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function installCard(compact) {
    if (isStandalone()) return '';
    if (compact && S.meta.installHide) return '';
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (!installEvt && !ios && compact) return '';
    return '<div class="card" style="gap:10px"><div class="row" style="gap:12px;align-items:center"><span class="hico">' + icon('home', 22) + '</span><div class="col" style="flex:1;gap:2px"><b style="font-size:16px">Встановити на телефон</b><span class="small mute">Іконка на головному екрані, на весь екран, без браузера</span></div>' +
      (compact ? '<button class="seal-x" data-act="installHide" aria-label="Сховати">' + icon('close', 14, 2.4) + '</button>' : '') + '</div>' +
      (installEvt ? '<button class="btn" data-act="install">Встановити</button>' : ios ? '<div class="small" style="line-height:1.5">У Safari: кнопка «Поділитися» ⬆️ → «На початковий екран».</div>' : '<div class="small" style="line-height:1.5">У Chrome: меню ⋮ → «Додати на головний екран» або «Встановити застосунок».</div>') + '</div>';
  }

  /* ---------- Список / пошук ---------- */
  var LQ = '';
  function renderList() {
    app.innerHTML = '<div class="screen"><div class="row"><label class="pill" style="flex-grow:1;height:52px" for="lq">' + icon('search', 18) + '<input id="lq" value="' + esc(LQ) + '" placeholder="Адреса, рахунок, ПІБ, серійник" style="border:0;outline:0;background:transparent;width:100%;font-weight:600"></label></div>' +
      '<div class="row"><a class="btn sec" href="#bind/new" style="height:44px">' + icon('plus', 18) + 'Нова точка тут</a></div>' +
      '<div id="lres" class="card" style="gap:0;padding:6px 16px"></div></div>' + tabs('list');
    var inp = $('#lq');
    var run = function () {
      LQ = inp.value.trim().toLowerCase();
      var ref = S.pos, res = [];
      S.points.forEach(function (p) {
        if (!LQ) { if (village() === ALL || p.village === village()) res.push(p); return; }
        var f = p.fields || {};
        var hay = [p.village, p.street, p.house, p.orig, p.note, f.fio, f.serial, f.devicePlace, f.phone, f.account].join(' ').toLowerCase();
        if (LQ.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; })) res.push(p);
      });
      if (ref) res.sort(function (a, b) { return dist(ref, a) - dist(ref, b); });
      else res.sort(function (a, b) { return (a.street || '').localeCompare(b.street || '', 'uk') || (parseInt(a.house) || 0) - (parseInt(b.house) || 0); });
      $('#lres').innerHTML = res.length ? res.slice(0, 120).map(function (p) {
        return '<a class="list-row" href="#card/' + p.id + '">' + pDot(p) + '<div class="col" style="flex-grow:1;min-width:0"><b>' + esc(addr(p)) + '</b><span class="small mute">' + esc(p.village || 'Без села') + ((p.fields || {}).fio ? ' · ' + esc(p.fields.fio) : '') + '</span></div>' + (ref ? '<span class="small">' + fdist(dist(ref, p)) + '</span>' : '') + '</a>';
      }).join('') : '<div class="list-row mute">Нічого не знайдено</div>';
    };
    inp.oninput = function () { clearTimeout(run._t); run._t = setTimeout(run, 150); };
    run(); startGps();
  }

  /* ---------- Налаштування ---------- */
  /* «Я»: спершу те, чим користуються щодня (мої дані, обмін), далі налаштування обходу, внизу — рідкісне (таблиці, офлайн-карта, копія) */
  /* норма зчитування — налаштування всієї дільниці, окремо від щоденної цілі */
  function normHtml() {
    var nd = NORM();
    return '<div class="col" style="gap:8px"><div class="small mute">Норма зчитування: хто не зчитаний довше, іде в «Список ' + nd + '»</div>' +
      '<div class="tags">' + [90, 180, 365].map(function (c) { return '<button class="chip fchip' + (nd === c ? ' on' : '') + '" data-act="cycle" data-v="' + c + '">' + c + ' днів</button>'; }).join('') + '</div></div>';
  }
  /* згортаний блок; стан (відкрито/закрито) пам'ятаємо, поки застосунок відкритий */
  function foldBlock(key, title, side, body, cls) {
    var o = (S.meFold || {})[key];
    return '<details class="' + (cls || 'card fold-card') + '" data-fold="' + key + '"' + (o ? ' open' : '') + '><summary><span class="row" style="gap:10px;min-width:0"><b>' + title + '</b>' + (side || '') + '</span>' + icon('down', 18, 2.4) + '</summary><div class="fold-body">' + body + '</div></details>';
  }
  function routeCardHtml() {
    var nd = NORM();
    var gh = goalHint(), g = routeCfg().limit;
    return '<div class="card"><div class="h2">Ціль на день</div>' + sliderHtml('dl', g, 'Адрес зі знятим показником') +
      '<div class="small mute">Стільки найближчих адрес у маршруті на карті. Прогрес видно на картці «Почати обхід».</div>' +
      (gh ? '<div class="between" style="background:#F6F6F7;border-radius:14px;padding:10px 12px;gap:10px"><span class="small">Щоб закрити план за ' + gh.days + ' роб. дн.: ≈ <b>' + gh.raw + '</b> на кожного з ' + gh.crew + '</span>' +
        (g === gh.n ? '<span class="small mute">стоїть</span>' : '<button class="chip" data-act="goalSet" data-v="' + gh.n + '">Поставити ' + gh.n + '</button>') + '</div>' : '') +
      '</div>';
  }
  function settingsBody(inMe) {
    autoAlias();
    var persisted = S.meta._persist, peers = S.meta.peers || {}, off = S.meta.offline, nd = NORM();
    var mine = S.visits.filter(function (v) { return v.by === me().id || !v.by; }).length;
    var sec = function (t) { return '<div class="small mute" style="padding:8px 4px 0;font-size:13px">' + t + '</div>'; };
    var exchange = '<div class="sync-sub" style="border-top:1px solid var(--bg);padding-top:14px">' + icon('user', 18) + '<b>Без інтернету</b></div>' +
        '<div class="grid2" style="gap:8px"><button class="btn sec" data-act="syncOut" style="height:50px">Надіслати</button>' +
        '<label class="btn sec" for="imp3" style="height:50px">Прийняти</label></div><input id="imp3" type="file" accept="application/json,application/octet-stream,text/plain,.json" hidden>';
    var pk = Object.keys(peers).filter(function (k) { return !peers[k].local; });
    var team = pk.length ? '<div class="sync-sub" style="border-top:1px solid var(--bg);padding-top:14px"><b>Колеги · ' + pk.length + '</b></div><div class="col" style="gap:0">' + pk.map(function (k) { var x = peers[k];
          return '<div class="list-row" style="padding:8px 0">' + icon('user', 18) + '<div class="col" style="flex-grow:1;min-width:0"><b>' + esc(x.name) + '</b><span class="small mute">' + (x.last ? fmt(x.visits || 0) + ' відміток · ' + dt(x.last) : 'ще не надсилав сам') + '</span>' +
            (x.last && Date.now() - x.last > 3 * 864e5 ? '<span class="small" style="color:#B45309;font-weight:700">не синхронізувався ' + Math.floor((Date.now() - x.last) / 864e5) + ' дн. · перевірте токен на його телефоні</span>' : '') +
            ((S.meta.alias || {})[k] ? '<span class="small" style="color:#15803D;font-weight:700">об\'єднано з «' + esc(knownName(k)) + '»</span>' : '') + '</div>' +
            '<button class="seal-x" data-act="peerDel" data-v="' + esc(k) + '" aria-label="Прибрати ' + esc(x.name) + '">' + icon('close', 14, 2.4) + '</button></div>'; }).join('') + '</div>' : '';
    /* прибрані колеги видно тут же, з датою і кнопкою «Повернути» — щоб не шукати їх у довідці */
    var hidK = Object.keys(S.meta.peersHidden || {}).filter(function (k) { return k !== me().id && peerHidden(k) && knownName(k); });
    if (hidK.length) team += '<div class="col" style="gap:0;margin-top:6px"><span class="small mute" style="padding-top:6px">Прибрані зі списку</span>' + hidK.map(function (k) {
      return '<div class="list-row" style="padding:8px 0;opacity:.75">' + icon('user', 18) + '<div class="col" style="flex-grow:1;min-width:0"><b>' + esc(knownName(k)) + '</b><span class="small mute">прибрано ' + dt(S.meta.peersHidden[k]) + '</span></div>' +
        '<button class="chip" data-act="peerShow" data-v="' + esc(k) + '">Повернути</button></div>'; }).join('') + '</div>';
    var syncCard = '<div class="card" style="gap:12px"><div class="between"><div class="row" style="gap:10px">' + icon('sync', 22) + '<div class="h2">Синхронізація</div></div>' + infoBtn('sync') + '</div>' + ghCard() + straysBlock() + foldBlock('xch', 'Обмін без інтернету' + (pk.length ? ' · колеги (' + pk.length + ')' : '') + (hidK.length ? ' · прибрані (' + hidK.length + ')' : ''), '', exchange + team, 'fold-card fold-in') + '</div>';
    var route = routeCardHtml();
    var tables = '<div class="card"><div class="row" style="gap:10px">' + icon('table', 22) + '<div class="h2">Таблиці для Excel</div></div>' +
        '<button class="btn sec" data-act="csvPoints">Абоненти: адреси, статуси, показники</button>' +
        '<button class="btn sec" data-act="csvVisits">Журнал відміток</button>' +
        '<button class="btn sec" data-act="kml">Карта в KML (MAPS.ME, Google)</button></div>';
    /* підготовка до виїзду: два рядки — схема дільниці і супутник по селах; стан — зеленим/жовтим, дія — праворуч */
    var offline = '<div class="prow2"><span class="prow2-ic">' + icon('map', 20) + '</span><span class="col" style="flex:1;min-width:0;gap:2px"><b>Схема вулиць</b>' +
        '<span class="small" id="off-st" style="' + (off ? 'color:#15803D' : 'color:#B45309') + ';font-weight:700">' + (off ? '✓ уся дільниця · ' + dt(off.ts) + (off.fail ? ' · не вдалося ' + off.fail : '') : 'не збережено') + '</span></span>' +
        '<button class="chip pchip" data-act="offline">' + (off ? 'Оновити' : 'Зберегти') + '</button></div>';
    offline += satCard();
    var backup = '<div class="card"><div class="between"><div class="h2">Резервна копія</div><span class="small ' + (S.meta.lastBackup ? 'mute' : '') + '" style="' + (S.meta.lastBackup ? '' : 'color:#B45309') + '">' + (S.meta.lastBackup ? 'остання ' + dt(S.meta.lastBackup) : 'ще не робили') + '</span></div>' +
        '<button class="btn" data-act="backup">Зберегти копію (з фото)</button>' +
        '<label class="btn sec" for="imp2">Відновити з файлу</label><input id="imp2" type="file" accept="application/json,application/octet-stream,text/plain,.json" hidden>' +
        '<div class="small mute" style="line-height:1.5">На телефоні ' + fmt(S.points.size) + ' точок і ' + fmt(S.visits.length) + ' відміток. Вони зберігаються лише тут' + (persisted ? ', захист від автоочищення браузером увімкнено' : '') + '. Робіть копію хоча б раз на кілька днів.</div></div>';
    var phone = installCard(false) + '<div class="col" style="gap:8px"><button class="opt' + (S.meta.keepAwake !== false ? ' on' : '') + '" data-act="keepAwake" style="flex-direction:row;align-items:center;justify-content:space-between;min-height:56px"><span class="col" style="gap:2px;text-align:left"><b style="font-size:15px">Екран не гасне під час обходу</b><small>на карті і в картці абонента</small></span><span class="sw' + (S.meta.keepAwake !== false ? ' on' : '') + '"></span></button></div>';
    /* «Я»: щоденне розгорнуте (синхронізація, підготовка до виїзду), рідкісне — у згорнутих «Налаштування» і «Дані та копія» */
    /* згорнуто: видно лише, чи все збережено для роботи без інтернету */
    var sm = S.meta.satOff || {}, sn = Object.keys(sm).length, cv = village() && village() !== ALL ? village() : null, ready = off && sn && (!cv || sm[cv]);
    var snW = sn % 10 === 1 && sn % 100 !== 11 ? 'село' : sn % 10 >= 2 && sn % 10 <= 4 && (sn % 100 < 12 || sn % 100 > 14) ? 'села' : 'сіл';
    var prep = foldBlock('prep', '<span class="row" style="gap:10px">' + icon('cloud', 20) + 'Підготовка до виїзду</span>', '<span class="small" style="flex-shrink:0;font-weight:700;color:' + (ready ? '#15803D">✓ ' + sn + ' ' + snW : '#B45309">не готово') + '</span>',
      '<span class="small mute">Супутник села й схема вулиць зберігаються самі, коли ви обираєте село і є інтернет</span>' + offline);
    var oldBk = !S.meta.lastBackup || Date.now() - S.meta.lastBackup > 3 * 864e5;
    var bkSide = '<span class="small" style="' + (oldBk ? 'color:#B45309;font-weight:700' : 'color:#71717A') + '">' + (S.meta.lastBackup ? 'копія ' + dt(S.meta.lastBackup) : 'копії ще немає') + '</span>';
    return syncCard + prep +
      foldBlock('set', '<span class="row" style="gap:10px">' + icon('gear', 20) + (S.meta.simple ? 'Налаштування' : 'Норма й екран') + '</span>', '', normHtml() + phone) +
      foldBlock('data', '<span class="row" style="gap:10px">' + icon('db', 20) + 'Дані та копія</span>', bkSide, '<div class="prep">' + backup + tables + '</div>' +
        '<button class="btn" data-act="chkUpd"><span style="color:#22C55E;display:inline-flex">' + icon('sync', 18, 2.6) + '</span>Перевірити оновлення · v' + VERSION + '</button>' +
        '<div class="small mute">Версія ' + VERSION + ' · пристрій ' + esc(dev()) + ' · карта © OpenStreetMap, супутник © Esri</div>');
  }
  function bindSettings() {
    if ($('#imp2')) $('#imp2').onchange = importFile; if ($('#imp3')) $('#imp3').onchange = importFile;
    bindSlider('dl', function (n) { setLimit(n).then(function () { toast('Ціль на день: ' + limLabel(n) + ' адрес'); var y = window.scrollY; render(); window.scrollTo(0, y); }); });
  }
  function renderSettings() {
    var full = S.points.size && me().login;
    if (full && S.meta.simple) return location.replace('#me');
    app.innerHTML = '<div class="screen"><div class="row"><button class="iconbtn" data-act="back" aria-label="Назад">' + icon('back', 20, 2.4) + '</button><h1 class="h1" style="font-size:24px">' + (full ? 'Налаштування' : 'Дані й налаштування') + '</h1></div>' + settingsBody(!!full) + '</div>' + (full ? tabs('me') : '');
    bindSettings();
  }

  /* ---------- події ---------- */
  function onClick(e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var a = el.getAttribute('data-act'), id = el.getAttribute('data-id');
    switch (a) {
      case 'goalSet': var gn = +el.getAttribute('data-v'); setLimit(gn).then(function () { toast('Ціль: ' + gn + ' адрес на день'); var y = window.scrollY; render(); window.scrollTo(0, y); }); break;
      case 'startRoute': S.filter = null; S.route = computeRoute(); S.sel = S.route && S.route.ids[0]; renderMap.fitNext = true; if (S.route && !S.route.ids.length && !S.route.off) toast(routeCfg().round === '180' ? 'Немає адрес кола ' + NORM() + ' на сьогодні в цьому селі' : 'Усі адреси цього місяця вже пройдені'); break;
      case 'filter': e.preventDefault(); var st = el.getAttribute('data-st'); S.filter = S.filter === st ? null : st; S.sel = null;
        if (location.hash !== '#map') go('#map'); else { updateMap(); renderMap.fitNext = false; render(); fitTo(villagePoints().filter(function (p) { return !S.filter || stMatch(p, S.filter); })); } break;
      case 'locate': if (S.pos) { updateMe(); if (mapMode === 'bind') { S.moved = true; pinJump([S.pos.lon, S.pos.lat], Math.max(map.getZoom(), 18)); } else map.easeTo({ center: [S.pos.lon, S.pos.lat], zoom: Math.max(map.getZoom(), 16.5) }); if (S.pos.stale) toast('Остання відома позиція (сіра). GPS ще шукає супутники'); } else gpsWhy(); break;
      case 'layer': setLayer(el.getAttribute('data-l')); render(); break;
      case 'skip': S.skipped[S.sel] = 1; S.route = computeRoute(); S.sel = S.route && S.route.ids[0]; updateMap(); renderSheet(); toast('Адресу пропущено до кінця дня'); break;
      case 'saveCard': saveCard(id); break;
      case 'deletePoint': if (confirm('Видалити цю точку? Візити теж зникнуть з карти.')) { S.points.delete(id); S.route = null; var tb = Object.assign({}, S.meta.deleted || {}); tb[id] = Date.now(); setMeta('deleted', tb); del('points', id).then(function () {
          toast('Точку видалено'); if (S.sel === id) S.sel = null; S.lastQuick = null;
          /* лишаємось там, звідки відкрили картку: Обхід, Мітки, Огляд села… */
          var st = S.nav || []; while (st.length && st[st.length - 1].indexOf(id) >= 0) st.pop();
          var prev = st[st.length - 1] || '#map'; renderMap.fitNext = false; if (location.hash === prev) render(); else location.hash = prev;
        }); } break;
      case 'toggleHist': var h = $('#hist'); h.style.display = h.style.display === 'none' ? 'block' : 'none'; el.querySelector('svg').style.transform = h.style.display === 'none' ? '' : 'rotate(180deg)'; break;
      case 'saveReading': saveReading(id); break;
      case 'res': V.res = el.getAttribute('data-v'); if (V.res === 'empty') V.prof = 'n'; renderVisitKeep(); break;
      case 'prof': V.prof = el.getAttribute('data-v'); renderVisitKeep(); break;
      case 'vtag': var t = el.getAttribute('data-v'), i = V.tags.indexOf(t); if (i >= 0) V.tags.splice(i, 1); else V.tags.push(t); renderVisitKeep(); break;
      case 'saveVisit': saveVisit(id); break;
      case 'doBind': doBind(); break;
      case 'pickVillage': var v = el.getAttribute('data-v'), stay = el.getAttribute('data-stay'); setMeta('village', v === 'Без села' ? null : v).then(function () { S.route = null; S.sel = null; S.filter = null; renderMap.fitNext = true; go(stay ? '#map' : '#home'); }); break;
      case 'vEdit': S.vEdit = !S.vEdit; render(); break;
      case 'vEditSave': var vt2 = {}; document.querySelectorAll('[data-vt]').forEach(function (x) { var n = parseInt(x.value, 10); if (n > 0) vt2[x.getAttribute('data-vt')] = n; });
        var tot = parseInt($('#tot').value, 10); Promise.all([shareSet('vTotals', vt2), shareSet('totalSubs', tot > 0 ? tot : TOTAL_DEFAULT)]).then(function () { S.vEdit = false; toast('Збережено'); render(); }); break;
      case 'round': var rc = Object.assign({}, S.meta.routeCfg || {}); rc.round = el.getAttribute('data-v'); setMeta('routeCfg', rc).then(function () { S.route = null; S.sel = null; renderMap.fitNext = true; render(); }); break;
      case 'dupMerge': if (confirm('Об\'єднати дві точки в одну? Візити, фото й дані перейдуть у цю картку.')) mergeDup(id, el.getAttribute('data-o')); break;
      case 'dupNo': notDup(id, el.getAttribute('data-o')); break;
      case 'login': loginSubmit(); break;
      case 'loginAs': var lu = (S.meta.users || []).concat(S.meta.me ? [S.meta.me] : []).filter(function (x) { return x.id === el.getAttribute('data-v'); })[0]; if (lu) doLogin({ id: lu.id, name: lu.name, tab: lu.tab || '' }); break;
      case 'logout': if (!confirm('Вийти з облікового запису ' + (me().name || '') + '?\n\nДані на телефоні лишаються. Увійти знову можна тапом по імені.')) break;
        setMeta('me', Object.assign({}, me(), { login: false })).then(function () { S.route = null; go('#login'); }); break;
      case 'userForget': (function () { var id = el.getAttribute('data-v'), u = (S.meta.users || []).filter(function (x) { return x.id === id; })[0];
        if (!confirm('Прибрати «' + (u ? u.name : id) + '» зі списку входу? Записи цього контролера на телефоні лишаться.')) return;
        setMeta('users', (S.meta.users || []).filter(function (x) { return x.id !== id; })).then(render); })(); break;
      case 'myPoints': setMeta('allF', { st: [], cy: [], mine: true }).then(function () { go('#all'); }); break;
      case 'allWho': var nf = Object.assign({ st: [], cy: [] }, S.meta.allF || {}); nf.mine = false; nf.who = el.getAttribute('data-v') || null; setMeta('allF', nf); renderAll.fitNext = true; render(); break;
      case 'whoMap': setMeta('allF', { st: [], cy: [], who: el.getAttribute('data-v') }).then(function () { setMeta('allMin', true); renderAll.fitNext = true; go('#all'); }); break;
      case 'allMine': setMeta('allF', Object.assign({ st: [], cy: [] }, S.meta.allF || {}, { mine: !(S.meta.allF || {}).mine })); render(); break;
      case 'addVillage': pickVillageFor(S.adding.village, function (v) { S.adding.village = v || null; S.adding.vSet = true; renderSheet(); }); break;
      case 'bindVillage': pickVillageFor(bindVillage().v, function (v) { B.village = v || null; B.vSet = true; renderBindUi(); }); break;
      case 'newVillage': addVillage(function () { render(); }); break;
      case 'ctab': S.cardTab = el.getAttribute('data-v');
        document.querySelectorAll('.cpane').forEach(function (x) { x.style.display = x.getAttribute('data-pane') === S.cardTab ? '' : 'none'; });
        document.querySelectorAll('.ctabs button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-v') === S.cardTab); }); break;
      case 'back': goBack(); break;
      case 'aqPick': var ap = S.points.get(id); AQ = '';
        if (mapMode === 'route' && ap && village() !== ALL && ap.village !== village()) { S.meta.village = ap.village || null; setMeta('village', ap.village || null); S.route = null; }
        if (mapMode !== 'route') { setMeta('allF', { st: [], cy: [] }); setMeta('allMin', true); }
        S.sel = id; renderAll.fitNext = false; renderMap.fitNext = false; render(); if (ap) fitTo([ap]); break;
      case 'aqClear': AQ = ''; render(); break;
      case 'search': S.focusSearch = true; go('#all'); break;
      case 'quick': if (el.getAttribute('data-v') === 'ok') go('#read/' + id); else quickVisit(id, el.getAttribute('data-v')); break;
      case 'quickSave': quickVisit(id, 'ok'); break;
      case 'quickCancel': S.quickOk = null; renderSheet(); break;
      case 'profileSave': profileSave(); break;
      case 'planToggle': planToggle(el.getAttribute('data-v')); break;
      case 'planReset': planReset(el); break;
      case 'satGet': satDownload(village()); break;
      case 'satPick': (function () {
        var m0 = S.meta.satOff || {}, pl = (plan() || {}).villages || [];
        var list = villages().filter(function (x) { return x.name !== 'Без села'; }).map(function (x) { return { v: x.name, l: x.name, sub: x.n + ' точок' + (m0[x.name] ? ' · збережено ' + dt(m0[x.name].ts) : '') }; });
        var inPl = list.filter(function (o) { return pl.indexOf(o.v) >= 0; }).map(function (o, i) { return Object.assign({}, o, { head: i ? '' : 'Села плану', hot: true }); });
        openSheet('Супутник офлайн: яке село', inPl.concat(letterHeads(list.filter(function (o) { return pl.indexOf(o.v) < 0; }))), '', function (v) { if (v) satDownload(v); }, { search: 'Пошук села' });
      })(); break;
      case 'satDel': if (confirm('Видалити збережений супутник для «' + el.getAttribute('data-v') + '»?')) satRemove(el.getAttribute('data-v')); break;
      case 'stickyOff': setMeta('stickyStreet', null); if (S.adding) { S.adding.street = ''; S.adding.sticky = false; } renderSheet(); setTimeout(function () { var i = $('#ad-s'); if (i) i.focus(); }, 50); break;
      case 'addJur': S.adding.jur = !S.adding.jur; renderSheet(); break;
      case 'pointVillage': (function (pid) { var pt = S.points.get(pid); if (!pt) return; pickVillageFor(pt.village, function (v) {
          var old = pt.village; if ((v || null) === (old || null)) return;
          applyAddr(pt, v || '', pt.street || '', pt.house || '').then(function () { invalidate(); S.route = null; toast('Перенесено: ' + (old || 'без села') + ' → ' + (v || 'без села')); var y = window.scrollY; render(); window.scrollTo(0, y); });
        }); })(id); break;
      case 'subjEdit': readCollect(); openSubjEditor(id); break;
      case 'spReset': spReset(el); break;
      case 'brT': BRT = el.getAttribute('data-v'); render(); break;
      case 'brSet': brSet(id, el.getAttribute('data-v')); break;
      case 'brShare': brShare(); break;
      case 'thT': THT = el.getAttribute('data-v'); render(); break;
      case 'thSet': thSet(id, el.getAttribute('data-v')); break;
      case 'thShare': thShare(); break;
      case 'brCsv': brCsv(); break;
      case 'install': if (installEvt) { installEvt.prompt(); installEvt.userChoice.then(function () { installEvt = null; render(); }); } break;
      case 'installHide': setMeta('installHide', true).then(render); break;
      case 'keepAwake': setMeta('keepAwake', S.meta.keepAwake === false).then(function () { syncWake(); var y = window.scrollY; render(); window.scrollTo(0, y); }); break;
      case 'here': hereAct(); break;
      case 'boundsAll': (function () { var st = $('#bnd-st'); if (st) st.textContent = 'Шукаю межі в OpenStreetMap… до 1–2 хв'; var force = !Object.keys(S.meta.satGeo || {}).length ? false : !villages().some(function (x) { return x.name !== 'Без села' && !(S.meta.satGeo || {})[x.name]; });
        fetchAllBounds(force).then(function (r) { if (!r) { toast('Потрібен інтернет'); if (st) st.textContent = ''; return; } toast('Межі: знайдено ' + r.found + (r.missing.length ? ', немає в OSM: ' + r.missing.length : '')); var y = window.scrollY; render(); window.scrollTo(0, y); drawBound && drawBound(); })
          .catch(function () { if (st) st.textContent = 'OpenStreetMap не відповів, спробуйте пізніше'; }); })(); break;
      case 'simpleBrowse': S.simpleRoute = false; S.sel = null; S.route = null; renderMap.fitNext = true; if ((location.hash || '') === '#map') render(); else go('#map'); break;
      case 'simpleRoute': S.simpleRoute = true; S.sel = null; S.route = null; renderMap.fitNext = true; if ((location.hash || '') === '#map') render(); else go('#map'); break;
      case 'simpleEnd': S.simpleRoute = false; S.sel = null; S.route = null; render(); break;
      case 'simpleUnsel': S.sel = null; updateMap(); renderSheet(); break;
      case 'satHide': S.satHide = true; render(); break;
      case 'showAll': (function () { var sc = document.querySelector('#app .screen'); if (sc) { sc.classList.toggle('showall'); el.textContent = sc.classList.contains('showall') ? 'Сховати зайві поля' : 'Усі поля, як у старому застосунку'; } })(); break;
      case 'simpleMode': (function () { var on = !S.meta.simple; setMeta('simple', on).then(function () { if (on && (S.meta.layer || 'scheme') !== 'sat') { if (map) setLayer('sat'); else setMeta('layer', 'sat'); } toast(on ? 'Простий режим увімкнено' : 'Звичайний режим'); render(); }); })(); break;
      case 'aqStreet': (function () { var b = AQ_ST[el.getAttribute('data-v')]; AQ = ''; S.sel = null; renderAll.fitNext = false; renderMap.fitNext = false; render(); if (b && map) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: 80, maxZoom: 17.5, duration: 600 }); })(); break;
      case 'aqVillage': AQ = ''; setMeta('village', el.getAttribute('data-v')).then(function () { S.route = null; S.sel = null; S.filter = null; renderMap.fitNext = true; go('#map'); }); break;
      case 'mapTab': e.preventDefault(); (function () { var v = el.getAttribute('data-v'), sg = el.closest('.mseg'); if (el.classList.contains('on')) return;
        S.sel = null; renderMap.fitNext = false; renderAll.fitNext = false;
        /* перемикаємо одразу, без затримки */
        if (sg) { sg.classList.remove('l', 'r'); sg.classList.add(v === 'all' ? 'r' : 'l'); sg.querySelectorAll('a').forEach(function (a) { a.classList.toggle('on', a === el); }); go('#' + v); } else go('#' + v); })(); break;
      case 'crewN': var cn = parseInt(prompt('Скільки контролерів працює на дільниці?', crew()), 10); if (cn > 0 && cn < 100) shareSet('crewN', cn).then(function () { var y = window.scrollY; render(); window.scrollTo(0, y); var f = document.querySelector('.cv details'); if (f) f.open = true; }); break;
      case 'delVillage': delVillage(el.getAttribute('data-v')); break;
      case 'info': showInfo(el.getAttribute('data-v')); break;
      case 'peerDel': peerDel(el.getAttribute('data-v')); break;
      case 'peerShow': peerShow(el.getAttribute('data-v')); break;
      case 'ghConnect': ghConnect(); break;
      case 'ghToken': ghToken(); break;
      case 'ghJoin': ghJoin(); break;
      case 'ghBase': closeSheet(); ghBaseUpload(); break;
      case 'ghSync': ghSync(true); break;
      case 'straysMine': straysMine(); break;
      case 'meMon': (function () { var c = monthKey(), m0 = S.meMon && S.meMon < c ? S.meMon : c, y = +m0.slice(0, 4), mo = +m0.slice(5) - 1 + (+el.getAttribute('data-v')); var k = monthKey(new Date(y, mo, 1)); S.meMon = k >= c ? null : k; var sy = window.scrollY; render(); window.scrollTo(0, sy); })(); break;
      case 'ghOff': closeSheet(); if (confirm('Відключити синхронізацію на цьому телефоні? Дані на телефоні лишаться.')) Promise.all([setMeta('gh', null), setMeta('ghSeen', {}), setMeta('ghLast', null), setMeta('ghErr', null)]).then(function () { render(); }); break;
      case 'noRead': openSheet('Чому не знято', [{ v: 'none', l: 'Нема доступу', sub: 'нікого немає, закрито, собака' }, { v: 'empty', l: 'Не живуть', sub: 'прибрати з обходу' }], null, function (v) { quickVisit(id, v); }); break;
      case 'editPoint': openPointEditor(id); break;
      case 'trail': openSheet('Пройдене: яскраві точки, де був будь-хто з контролерів', TRAIL_OPTS.map(function (o) { return { v: o[0], l: o[1], sub: o[2] }; }), trailMode(), function (v) {
          setMeta('trail', v); renderMap.fitNext = false; render(); toast(v === '0' ? 'Усі точки однаково яскраві' : 'Решта точок тьмяніша');
        }); break;
      case 'hideDone': setMeta('hideDone', !S.meta.hideDone); renderMap.fitNext = false; render(); break;
      case 'quickUndo': if (S.lastQuick && S.lastQuick.pid === id) { var lq = S.lastQuick; S.lastQuick = null; del('visits', lq.key).then(function () { S.visits = S.visits.filter(function (x) { return x.uid !== lq.uid; }); invalidate(); S.route = computeRoute(); S.sel = id; updateMap(); renderSheet(); refreshDone(); toast('Відмітку скасовано'); }); } break;
      case 'saveFind': saveFind(id); break;
      case 'rSerial': case 'rSealsOpen': case 'rPick': case 'rSealSt': case 'rSealDel': case 'rSealAdd': case 'rSave': readAction(a, el); break;
      case 'applyPace': var ps0 = planStats(); if (ps0) setLimit(Math.max(10, Math.min(150, Math.ceil(ps0.pace / 5) * 5))).then(function () { toast('У денному маршруті: ' + limLabel(routeCfg().limit) + ' адрес'); renderPlan(); }); break;
      case 'bindMode': B.mode = el.getAttribute('data-v'); if (B.mode === 'manual' && (S.meta.layer || 'scheme') !== 'sat' && navigator.onLine) setLayer('sat'); renderBindUi(); break;
      case 'bindLayer': setLayer(el.getAttribute('data-l')); renderBindUi(); break;
      case 'csvPoints': exportCsv('points'); break;
      case 'csvVisits': exportCsv('visits'); break;
      case 'syncOut': exportSync(); break;
      case 'offline': downloadOffline(el); break;
      case 'cycle': setMeta('normDays', +el.getAttribute('data-v')).then(function () { invalidate(); S.route = null; var y1 = window.scrollY; render(); window.scrollTo(0, y1); }); break;
      case 'secPick': SP.focus = SP.focus === +el.getAttribute('data-v') ? null : +el.getAttribute('data-v'); renderSectorsUi(); fitSectors(); break;
      case 'secSave': saveSectors(); break;
      case 'secMine': setMine(+el.getAttribute('data-v')); break;
      case 'spMode': SP.mode = el.getAttribute('data-v'); renderSectorsUi(); break;
      case 'spAuto': SP.assign = autoSplit(SP.v, SP.crew.length) || {}; SP.saved = false; SP.focus = null; renderSectorsUi(); updateMap(); break;
      case 'crewDel': SP.crew.splice(+el.getAttribute('data-v'), 1); SP.assign = autoSplit(SP.v, SP.crew.length) || {}; SP.saved = false; SP.focus = null; renderSectorsUi(); updateMap(); break;
      case 'crewAdd': var sug = crewSuggest().filter(function (n) { return SP.crew.indexOf(n) < 0; });
        openSheet('Хто ще в селі', sug.map(function (n) { return { v: n, l: n }; }).concat([{ v: '__new', l: 'Інше ім\'я…', head: sug.length ? 'Або' : '' }]), null, function (n) {
          if (n === '__new') { n = (prompt('Ім\'я контролера') || '').trim(); if (!n) return; }
          SP.crew.push(n); SP.assign = autoSplit(SP.v, SP.crew.length) || {}; SP.saved = false; renderSectorsUi(); updateMap();
        }); break;
      case 'spStreet': var stn = el.getAttribute('data-v');
        openSheet(stn, SP.crew.map(function (n, i) { return { v: String(i), l: n }; }), null, function (i) {
          villagePoints(SP.v).forEach(function (p) { if (p.street === stn) SP.assign[p.id] = +i; }); SP.saved = false; renderSectorsUi(); updateMap();
        }); break;
      case 'spQr': spQr(); break;
      case 'spScan': spScan(); break;
      case 'rp': RP = el.getAttribute('data-v'); RO = 0; renderReport(); break;
      case 'pcBar': pcTap(+el.getAttribute('data-i')); break;
      case 'anaPeople': peopleSheet(); break;
      case 'rng': RANGE = { days: +el.getAttribute('data-v') }; S.rngOwn = false; renderReport(); break;
      case 'rngOwn': S.rngOwn = !S.rngOwn; renderReport(); break;
      case 'rngApply': (function () { var f = $('#rg-f').value, t = $('#rg-t').value; if (!f) return toast('Вкажіть дату початку'); var F = new Date(f + 'T00:00').getTime(), T = t ? new Date(t + 'T00:00').getTime() + 864e5 : 0; if (T && T <= F) return toast('Кінець раніше за початок'); RANGE = { from: F, to: T }; S.rngOwn = false; renderReport(); })(); break;
      case 'ro': RO = Math.min(0, RO + (+el.getAttribute('data-v'))); var sy0 = window.scrollY; renderReport(); window.scrollTo(0, sy0); break;
      case 'shareReport': shareReport(); break;
      case 'pick': doPick(el); break;
      case 'routeCfg': routeCfgSheet(); break;
      case 'tbToggle': S.tbOpen = !S.tbOpen; renderMap.fitNext = false; render(); break;
      case 'showOnMap': var sp = S.points.get(id); if (!sp) break;
        var goMap = function () { S.sel = id; S.filter = null; renderMap.fitNext = true; go('#map'); };
        if (sp.village && village() !== ALL && sp.village !== village()) setMeta('village', sp.village).then(function () { S.route = null; goMap(); }); else goMap();
        break;
      case 'callPhone': var num = ($('#f-phone').value || '').replace(/[^\d+]/g, ''); if (num.length < 5) { toast('Введіть номер телефону'); $('#f-phone').focus(); } else location.href = 'tel:' + num; break;
      case 'viewPhoto': viewPhoto(el); break;
      case 'sealSt': case 'sealDel': case 'sealAdd': case 'sealPlace': sealAction(a, el); break;
      case 'addCancel': cancelAdd(); break;
      case 'addSt': S.adding.st = el.getAttribute('data-v'); renderSheet(); break;
      case 'addSave': saveAdd(); break;
      case 'allF': var F = Object.assign({ st: [], cy: [] }, S.meta.allF || {}), g = el.getAttribute('data-g'), vv = el.getAttribute('data-v');
        F[g] = F[g].indexOf(vv) >= 0 ? F[g].filter(function (x) { return x !== vv; }) : F[g].concat([vv]);
        setMeta('allF', F); render(); break;
      case 'pickStreet': pickStreet(); break;
      case 'clearStreet': setStreet(''); break;
      case 'allReset': setMeta('allF', { st: [], cy: [] }); render(); break;
      case 'toggleAll': setMeta('allMin', !(S.meta.allMin !== false)); renderAll.fitNext = false; render(); break;
      case 'toggleSheet': setMeta('sheetMin', !S.meta.sheetMin); renderSheet(); break;
      case 'toggleTiles': setMeta('tilesMin', !S.meta.tilesMin); renderMap.fitNext = false; render(); break;
      case 'pickVillageSheet': pickVillage(); break;
      case 'qf': QF = el.getAttribute('data-v') || null; render(); break;
      case 'backup': exportBackup(); break;
      case 'chkUpd': checkUpdate(true); break;
      case 'kml': exportKml(); break;
    }
  }
  function renderVisitKeep() {
    var vr = $('#vr') ? $('#vr').value : '', vn = $('#vn') ? $('#vn').value : '', y = window.scrollY;
    renderVisit(V.id);
    if ($('#vr')) $('#vr').value = vr; if ($('#vn')) $('#vn').value = vn; window.scrollTo(0, y);
  }

  /* ---------- запуск ---------- */
  function load() {
    return Promise.all([all('points'), all('visits'), all('meta')]).then(function (r) {
      S.points = new Map(r[0].map(function (p) { return [p.id, p]; }));
      S.visits = r[1]; S.meta = {}; r[2].forEach(function (m) { S.meta[m.k] = m.v; }); invalidate(); S.route = null;
      /* старі візити без коду: детермінований код, однаковий на всіх телефонах з тією ж копією */
      S.visits.forEach(function (v) { if (!v.uid) v.uid = 'x-' + v.pointId + '-' + v.ts; });
      var mg = S.meta.merged || {}; S.visits.forEach(function (v) { if (mg[v.pointId]) v.pointId = mg[v.pointId]; });
      if (!S.meta.device) setMeta('device', (S.meta.me && S.meta.me.id && !S.meta.me.login ? S.meta.me.id : Math.random().toString(36).slice(2, 8)));
      if (!S.meta.me) return setMeta('me', { id: Math.random().toString(36).slice(2, 8), name: '' });
    }).then(fixStreets);
  }
  function boot() {
    app = $('#app');
    document.addEventListener('click', onClick);
    window.addEventListener('hashchange', render);
    openDb().then(load).then(function () {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(function (ok) { S.meta._persist = ok; });
      if (axGate()) { checkAccess(); return; }
      render();
      setTimeout(function () { ghSync(false); }, 2500);
      setTimeout(checkAccess, 1500);
    }).catch(function (e) { app.innerHTML = '<div class="screen"><h1 class="h1">Помилка сховища</h1><p>' + esc(e && e.message) + '</p></div>'; });
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').then(function (r) { swReg = r; r.update(); }).catch(function () {});
    checkUpdate(false, true);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') S.hiddenAt = Date.now(); syncWake(); if (document.visibilityState === 'visible') { var awayMs = Date.now() - (S.hiddenAt || Date.now()); if (awayMs > 5000 || ctxLost) setTimeout(mapWake, 400); if (awayMs > 60000 && watchId !== null) restartGps(); checkUpdate(); if (!S.meta.ghLast || Date.now() - S.meta.ghLast > 120000) ghSync(false); } });
    window.addEventListener('online', function () { refreshSyncBadge(); refreshSat(true, 800); ghSync(false); checkAccess(); });
    window.addEventListener('offline', function () { refreshSyncBadge(); });
    window.addEventListener('resize', function () { placeFabs(); });
    /* відкрита клавіатура: повноекранні вікна (редагування точки, дані абонента, пломби) стискаються до видимої частини,
       щоб кнопка «Зберегти» лишалась над клавіатурою; нижня панель вкладок ховається */
    if (window.visualViewport) {
      var kb = function () {
        var vv = window.visualViewport, h = vv.height; if (!kb.max || Math.abs(window.innerWidth - (kb.w || 0)) > 50) { kb.max = h; kb.w = window.innerWidth; } kb.max = Math.max(kb.max, h); var open = h < kb.max * 0.8;
        document.documentElement.style.setProperty('--vvh', h + 'px'); document.documentElement.style.setProperty('--vvt', (vv.offsetTop || 0) + 'px');
        var ae = document.activeElement || {};
        document.body.classList.toggle('kb-open', !!open && /^(INPUT|TEXTAREA)$/.test(ae.tagName || ''));
        /* фокус у верхній панелі карти (пошук): її не ховаємо, інакше поле зникає, клавіатура закривається і все повторюється по колу */
        document.body.classList.toggle('kb-ui', !!(ae.closest && ae.closest('.mapui')));
      };
      window.visualViewport.addEventListener('resize', kb); window.visualViewport.addEventListener('scroll', kb);
      document.addEventListener('focusin', function () { setTimeout(kb, 300); }); document.addEventListener('focusout', function () { setTimeout(kb, 300); });
    }
    /* поле «Будинок»: під рядком з'являються кнопки а б в г д / (поки поле у фокусі); «абв» — звичайна клавіатура */
    document.addEventListener('focusin', function (e) {
      var inp = e.target; if (!inp.matches || !inp.matches('[data-house]')) return;
      var row = inp.closest('.grid2'); if (!row) return;
      var nx = row.nextElementSibling; if (!nx || !nx.classList.contains('hkeys')) row.insertAdjacentHTML('afterend', houseKeys(inp.id));
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.hk-abc'); if (!b) return;
      var inp = document.getElementById(b.parentNode.getAttribute('data-for')); if (!inp) return;
      var txt = inp.getAttribute('inputmode') !== 'text';
      /* Gboard та інші клавіатури не перечитують тип поля, поки воно у фокусі. Тому підміняємо поле новим
         (те саме значення й обробники) і фокусуємо його в тому ж дотику: телефон відкриває нову клавіатуру */
      var nw = inp.cloneNode(true); nw.value = inp.value; nw.oninput = inp.oninput; nw.onchange = inp.onchange;
      nw.setAttribute('inputmode', txt ? 'text' : 'numeric');
      inp.parentNode.replaceChild(nw, inp);
      nw.focus(); try { var n = nw.value.length; nw.setSelectionRange(n, n); } catch (x) {}
      b.textContent = txt ? 'Цифри' : 'Букви';
    });
    document.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('.hk'); if (!b) return;
      e.preventDefault();
      var inp = document.getElementById(b.parentNode.getAttribute('data-for')); if (!inp) return;
      var t = b.getAttribute('data-t');
      if (t === 'abc') return; /* перемикання клавіатури — у click: Android відкриває клавіатуру лише у відповідь на дотик */
      inp.value = inp.value + t; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus();
    });
    setInterval(function () { if (document.visibilityState === 'visible') ghSync(false); }, 5 * 60 * 1000);
    setInterval(function () { if (document.visibilityState === 'visible') checkUpdate(); }, 5 * 60 * 1000);
    /* нова версія вже знайдена, але людина була зайнята — пробуємо оновитись, щойно звільниться */
    setInterval(function () { if (S.updPending) autoUpdate(); }, 15000);
    window.addEventListener('hashchange', function () { if (S.updPending) setTimeout(autoUpdate, 800); });
  }
  /* --- доступ (приватно, без UI): access.json у приватному репо керує доступом телефонів --- */
  function axKeys() { return [me().id, me().id + '-' + dev(), inst()].filter(Boolean); }
  function axDays() { var d = +S.meta.axDays; return d >= 1 ? d : 21; }
  function axDecision(a, keys) {
    if (!a) return 'ok';
    var hit = function (l) { return Array.isArray(l) && l.some(function (x) { return keys.indexOf(x) >= 0; }); };
    if (a.wipe_all || hit(a.wipe)) return 'wipe';
    if (a.block_all || hit(a.block)) return 'block';
    return 'ok';
  }
  function axLockScreen() {
    S.locked = true;
    try { document.body.innerHTML = '<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#fff;padding:32px;font-family:Inter,system-ui,sans-serif">' +
      '<div style="max-width:300px;text-align:center"><div style="font-size:19px;font-weight:700;color:#111;margin-bottom:8px">Сервіс недоступний</div>' +
      '<div style="font-size:15px;color:#555;line-height:1.45">Не вдалося підтвердити доступ. Підключіться до інтернету та зверніться до адміністратора.</div></div></div>'; } catch (e) {}
  }
  /* стирання: прибираємо всі дані й токен, але лишаємо в базі лише мітку замка, щоб телефон лишався замкненим і після
     перезапуску (видалення всієї бази відкрило б чистий застосунок). Кеш оболонки й service worker теж чистимо. */
  function axWipe() {
    S.wiping = true;
    var safe = function (p) { return Promise.resolve(p).catch(function () {}); };
    var jobs = [];
    try { jobs.push(new Promise(function (res) {
      try {
        var tx = db.transaction(['points', 'visits', 'photos', 'meta'], 'readwrite');
        ['points', 'visits', 'photos'].forEach(function (st) { try { tx.objectStore(st).clear(); } catch (e) {} });
        var m = tx.objectStore('meta'); m.clear(); m.put({ k: 'axLock', v: 'block' });
        tx.oncomplete = function () { res(); }; tx.onerror = function () { res(); };
      } catch (e) { res(); }
      setTimeout(res, 3000);
    })); } catch (e) {}
    try { localStorage.clear(); } catch (e) {}
    try { if (window.caches) jobs.push(safe(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }))); } catch (e) {}
    try { if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) jobs.push(safe(navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }))); } catch (e) {}
    return Promise.all(jobs).catch(function () {});
  }
  /* блокування на старті: стійкий замок або 21 день без підтвердження доступу. true — застосунок далі не малюємо */
  function axGate() {
    if (S.meta.axLock === 'block') { axLockScreen(); return true; }
    var ok = S.meta.axOk || 0;
    if (ok && Date.now() - ok > axDays() * 864e5) { axLockScreen(); return true; }
    if (!S.meta.axOk) setMeta('axOk', Date.now());
    return false;
  }
  function checkAccess() {
    if (!gh() || !navigator.onLine) return Promise.resolve();
    return ghReq('/contents/access.json', { raw: true }).then(function (r) { if (r.status === 404) return null; if (!r.ok) throw 0; return r.json(); }).then(function (a) {
      if (a && typeof a.offline_days === 'number') setMeta('axDays', a.offline_days);
      var d = axDecision(a, axKeys());
      if (d === 'wipe') { axLockScreen(); return axWipe(); }
      if (d === 'block') { setMeta('axLock', 'block'); if (!S.locked) axLockScreen(); return; }
      return Promise.all([setMeta('axOk', Date.now()), S.meta.axLock ? setMeta('axLock', null) : null]).then(function () { if (S.locked) location.reload(); });
    }).catch(function () {});
  }
  /* оновлення: version.json завжди з мережі, без кешу; якщо там новіша версія — плашка «Оновити» */
  var swReg = null;
  function verNum(v) { return String(v || '0').split('.').reduce(function (a, x) { return a * 1000 + (+x || 0); }, 0); }
  function checkUpdate(manual, onBoot) {
    if (!navigator.onLine) { if (manual) toast('Немає інтернету'); return Promise.resolve(); }
    return fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (verNum(j.v) > verNum(VERSION)) {
        /* автооновлення: щойно нічого не вводиться і не зберігається — перезапускаємось у новій версії самі.
           Один раз на версію (щоб не зациклитись, якщо GitHub Pages ще кілька хвилин віддає старий код) */
        S.updPending = j.v;
        if (autoUpdate()) return;
        showUpdate(j.v);
      }
      else if (manual) toast('У вас остання версія ' + VERSION);
    }).catch(function () { if (manual) toast('Не вдалося перевірити'); });
  }
  function showUpdate(v) {
    var b = $('#upd');
    if (!b) { b = document.createElement('button'); b.id = 'upd'; b.className = 'upd'; document.body.appendChild(b); b.addEventListener('click', applyUpdate); }
    b.innerHTML = icon('sync', 18) + '<span>Є нова версія ' + esc(v) + '</span><b>Оновити</b>';
  }
  /* чи можна зараз непомітно перезапуститись: не друкуємо, не додаємо точку, немає відкритих вікон, не почато зчитування, не йде синхронізація чи завантаження */
  function updSafe() {
    if (typingNow() || S.adding || syncBusy || S.offBusy || satBusy) return false;
    if (document.querySelector('#picker, .seals-ov, .pk-ov, .ov-full, #pe-ov, .sheet-ov')) return false;
    if (/^#(read|bind|visit)/.test(location.hash || '')) return false;
    if (/^#card/.test(location.hash || '') && R && (R.val || R.photo || (R.L || []).some(function (x) { return x.st; }) || R.serial)) return false;
    return true;
  }
  function autoUpdate() {
    var v = S.updPending; if (!v || verNum(v) <= verNum(VERSION) || !updSafe()) return false;
    var k = 'kc-upd-' + v, tried = false; try { tried = sessionStorage.getItem(k); sessionStorage.setItem(k, '1'); } catch (e) { tried = true; }
    if (tried) return false;
    applyUpdate(); return true;
  }
  function applyUpdate() {
    var b = $('#upd'); if (b) b.querySelector('b').textContent = '…';
    var go = function () { location.replace(location.pathname + '?u=' + Date.now() + location.hash); };
    var jobs = [];
    if (window.caches) jobs.push(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return /^shell-/.test(k); }).map(function (k) { return caches.delete(k); })); }));
    if (swReg) jobs.push(swReg.update().catch(function () {}));
    Promise.all(jobs).then(go, go); setTimeout(go, 4000);
  }
  window.__app = { S: S, invalidate: function () { invalidate(); }, computeRoute: computeRoute, autoSplit: autoSplit, applySplitCode: applySplitCode, spPayload: function () { return spPayload(); }, map: function () { return map; }, selPoint: function (id) { selPoint(id); }, satTiles: satTiles, mapWake: function () { mapWake(); }, rebuildMap: function () { rebuildMap(); } };
  boot();
})();
