import { buildExcel } from './excel-export.js';
import { amapActions, amapDayLink, amapLinks, amapRouteLink, mapView } from './trip-map.js';

const workspace = document.querySelector('#workspace');
const placeCategories = { sight: 'Tham quan', food: 'Ăn uống', hotel: 'Lưu trú', transit: 'Di chuyển' };
const tabs = {
  'lich-trinh': 'Lịch trình từng ngày',
  'dia-diem': 'Địa điểm đã lưu',
  'an-uong': 'Ăn gì, ở đâu',
  'chi-phi': 'Ngân sách dự kiến',
  'chuan-bi': 'Chuẩn bị trước chuyến đi',
};
const dayThemes = ['Bay đêm', 'Hồ Tây', 'Lụa và trà', 'Tây Sách', 'Bến Thượng Hải', 'Disneyland', 'Dự Viên'];
const budgetCap = 20000000;
const money = (amount) => new Intl.NumberFormat('vi-VN').format(amount) + ' ₫';
const personEstimate = (markdown) => {
  const match = markdown.match(/Tạm tính mỗi người[\s\S]*?\*\*([\d.]+)đ\*\*/);
  return match ? Number(match[1].replace(/\./g, '')) : null;
};
let data;
let mapDisposers = [];

function clearMaps() {
  for (const dispose of mapDisposers) dispose?.();
  mapDisposers = [];
}

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function saveStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { /* The current session remains usable when storage is disabled. */ }
}

async function copyText(value) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
    await Promise.race([
      navigator.clipboard.writeText(value),
      new Promise((_, reject) => setTimeout(() => reject(new Error('clipboard timeout')), 700)),
    ]);
    return true;
  } catch {
    const field = element('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    return copied;
  }
}

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.append(content);
  return node;
}

function externalLink(label, url) {
  const link = element('a', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function naturalText(text) {
  if (/https?:\/\//.test(text)) return text;
  return text
    .replace(/\bcheck (lại|kỹ)/gi, (word, qualifier) => (/^C/.test(word) ? 'Kiểm tra ' : 'kiểm tra ') + qualifier)
    .replace(/\b(backup|budget|optional|weekday|voucher|skip|order|book|quote|metro)\b/gi, (word) => {
      const vietnamese = {
        backup: 'dự phòng', budget: 'ngân sách', optional: 'tùy chọn', weekday: 'ngày thường',
        voucher: 'mã ưu đãi', skip: 'bỏ qua', order: 'gọi món', book: 'đặt chỗ', quote: 'báo giá', metro: 'tàu điện ngầm',
      }[word.toLowerCase()];
      return /^[A-Z]/.test(word) ? vietnamese[0].toUpperCase() + vietnamese.slice(1) : vietnamese;
    })
    .replaceAll('đặting khách sạn', 'xác nhận đặt phòng')
    .replace(/\bKS\b/g, 'khách sạn');
}

function inline(node, content, normalize = naturalText) {
  const tokens = /(\*\*([^*]+)\*\*|\x60([^\x60]+)\x60|\*([^*]+)\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let cursor = 0;
  for (const match of content.matchAll(tokens)) {
    node.append(normalize(content.slice(cursor, match.index)));
    const [, token, bold, code, italic, label, url] = match;
    node.append(bold ? element('strong', normalize(bold)) : code ? element('code', code) :
      italic ? element('em', normalize(italic)) : externalLink(label, url));
    cursor = match.index + token.length;
  }
  node.append(normalize(content.slice(cursor)));
  return node;
}

function splitIdeas(text, splitSentences) {
  // Only split between complete thoughts. Keep URLs, inline markup, and quotations intact.
  const protectedText = [];
  const plain = text.replace(/\[[^\]]+\]\(https?:\/\/[^)\s]+\)|https?:\/\/\S+|\x60[^\x60]+\x60|\*\*[^*]+\*\*|\*[^*]+\*|“[^”]+”/g, (span) => {
    protectedText.push(span);
    return '\u0001' + (protectedText.length - 1) + '\u0002';
  });
  const delimiter = splitSentences
    ? /[·\s]*•\s*|(?<=[.!?])\s+(?=\p{Lu})|;\s+/u
    : /[·\s]*•\s*/;
  return plain.split(delimiter).map((part) => part.replace(/\u0001(\d+)\u0002/g, (_, index) => protectedText[index])
    .trim().replace(/\s+·$/, '')).filter(Boolean);
}

function bulletList(items) {
  const list = element('ul', null, 'idea-list');
  for (const idea of items) list.append(inline(element('li'), idea));
  return list;
}

function cells(line) {
  return line.trim().slice(1, -1).split('|').map((cell) => cell.trim());
}

function table(lines) {
  const wrapper = element('div', null, 'table-wrap');
  wrapper.tabIndex = 0;
  wrapper.setAttribute('role', 'region');
  wrapper.setAttribute('aria-label', 'Bảng thông tin');
  const grid = element('table');
  const head = grid.createTHead().insertRow();
  for (const value of cells(lines[0])) {
    const header = inline(element('th'), value);
    header.scope = 'col';
    head.append(header);
  }
  const body = grid.createTBody();
  for (const line of lines.slice(2)) {
    const row = body.insertRow();
    for (const value of cells(line)) {
      const cell = row.insertCell();
      const ideas = splitIdeas(value, value.length > 140);
      if (ideas.length > 1) cell.append(bulletList(ideas));
      else inline(cell, ideas[0] || '');
    }
  }
  wrapper.append(grid);
  return wrapper;
}

function markdown(content) {
  const root = element('div', null, 'rich');
  const lines = content.split('\n').map((line) => line.trim());
  for (let index = 0; index < lines.length;) {
    const line = lines[index++];
    if (!line || line === '---') continue;
    if (line.startsWith('|') && lines[index]?.startsWith('|')) {
      const rows = [line];
      while (lines[index]?.startsWith('|')) rows.push(lines[index++]);
      root.append(table(rows));
      continue;
    }
    const marker = /^([-*]|\d+\.)\s+/.exec(line);
    if (marker) {
      const pattern = /^\d/.test(marker[0]) ? /^\d+\.\s+/ : /^[-*]\s+/;
      const list = element(/^\d/.test(marker[0]) ? 'ol' : 'ul');
      list.append(inline(element('li'), line.replace(pattern, '')));
      while (pattern.test(lines[index] || '')) list.append(inline(element('li'), lines[index++].replace(pattern, '')));
      root.append(list);
      continue;
    }
    const tag = line.startsWith('#') ? 'h3' : line.startsWith('> ') ? 'blockquote' : 'p';
    const content = line.replace(/^(#+|>)\s+/, '');
    const ideas = tag === 'p' ? splitIdeas(content, content.length > 145) : [content];
    if (ideas.length > 1) root.append(bulletList(ideas));
    else root.append(inline(element(tag), ideas[0] || '', tag === 'blockquote' ? (value) => value : naturalText));
  }
  return root;
}

function disclosure(title, body) {
  const details = element('details');
  details.append(element('summary', title), markdown(body));
  return details;
}

function pipeRows(content) {
  const lines = content.split('\n').map((line) => line.trim()).filter((line) => line.startsWith('|'));
  if (lines.length < 3) return [];
  const headers = cells(lines[0]);
  return lines.slice(2).map((line) => Object.fromEntries(headers.map((header, index) => [header, cells(line)[index] || ''])));
}

function placeName(value) {
  const match = value.match(/^(.+?)\s*\((.+)\)\s*$/);
  return match ? { title: match[1], alias: match[2] } : { title: value, alias: '' };
}

function sightsList(content) {
  const rows = pipeRows(content);
  if (!rows.length) return markdown(content);
  const list = element('div', null, 'sights-list');
  for (const row of rows) {
    const item = element('article', null, 'sight-item');
    const { title, alias } = placeName(row['Điểm đến'] || '');
    const head = element('div', null, 'sight-head');
    head.append(element('h4', title));
    if (alias) head.append(element('p', alias, 'sight-alias'));
    const meta = element('div', null, 'sight-meta');
    for (const [label, key, kind] of [['Thành phố', 'Thành phố', 'city'], ['Thời điểm', 'Thời điểm', 'when'], ['Mức', 'Mức', 'level']]) {
      const value = row[key];
      if (!value) continue;
      const chip = element('span', value, 'sight-chip');
      chip.dataset.kind = kind;
      if (kind === 'level') chip.dataset.level = /giữ/i.test(value) ? 'keep' : 'go';
      chip.title = label;
      meta.append(chip);
    }
    item.append(head, meta);
    if (row['Vì sao nên đi']) item.append(element('p', row['Vì sao nên đi'], 'sight-why'));
    list.append(item);
  }
  return list;
}

const activityIcons = [
  [/^(?:phòng chờ|lounge)/iu, 'armchair', 'sight'],
  [/^(?:VJ\d+|nhập cảnh|lấy hành lý.*sân bay)/iu, 'plane', 'air'],
  [/^(?:xe buýt|xe khách)/iu, 'bus', 'bus'],
  [/^(?:(?:đi |chờ )?tàu|từ Nam Kinh Đông)/iu, 'train', 'rail'],
  [/^(?:(?:đi )?Didi|taxi)/iu, 'car', 'taxi'],
  [/^(?:nhận phòng|trả phòng)/iu, 'bed', 'stay'],
  [/^(?:ăn|sáng ăn|trưa|tối|(?:小杨生煎))/iu, 'utensils', 'food'],
  [/^lụa và trà/iu, 'coffee', 'tea'],
  [/^(?:TRON|Disneyland)/iu, 'tree', 'park'],
];

const lineIconPaths = {
  plane: 'M3 11.5 21 3l-8.5 18-2.2-7.3L3 11.5Z',
  bus: 'M6 17h12a2 2 0 0 0 2-2V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2Zm-2-6h16M7 17v3m10-3v3M7 7h.01M17 7h.01',
  train: 'M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-3 9h16M8 18l-2 3m10-3 2 3M8 7h.01M16 7h.01',
  car: 'M5 16h14l1-5-2-5H6l-2 5 1 5Zm0 0v2m14-2v2M7 11h10M7 14h.01M17 14h.01',
  bed: 'M3 18v-8m0 4h18v4M3 14V9a2 2 0 0 1 2-2h4a3 3 0 0 1 3 3v3m0 0v-2a3 3 0 0 1 3-3h4a2 2 0 0 1 2 2v3',
  utensils: 'M7 3v7m-3-7v4a3 3 0 0 0 6 0V3M7 10v11m10-18v18m0-18a4 4 0 0 0-4 4v4h4',
  coffee: 'M5 8h12v8a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V8Zm12 2h2a2 2 0 1 1 0 4h-2M8 3v2m4-2v2',
  tree: 'm12 3 4 5h-2l4 5h-4l3 4H7l3-4H6l4-5H8l4-5Zm0 14v4',
  camera: 'M4 7h3l2-2h6l2 2h3v12H4V7Zm8 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  armchair: 'M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M5 11a2 2 0 0 0-2 2v4h18v-4a2 2 0 0 0-2-2M6 17v3m12-3v3M5 11h14',
  walk: 'M13 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM9 21l2-6-3-3 2-5 4 2 3 4 3 1M10 8 7 12l-3 2m8 1 4 2 1 4',
  bike: 'M5 17a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm14 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM5 14l4-7h4l3 7H9l3-5m1-2h3',
  pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  chat: 'M5 6h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-4 3v-3H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
  check: 'M5 12.5 9.5 17 19 7.5',
};

function lineIcon(name, className = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', lineIconPaths[name] || lineIconPaths.pin);
  svg.append(path);
  return svg;
}

function activityIcon(label) {
  const title = label.replace(/^\*\*/, '');
  const [, name, color] = activityIcons.find(([pattern]) => pattern.test(title)) || [null, 'camera', 'sight'];
  const icon = element('span', null, 'event-icon');
  icon.dataset.category = color;
  icon.setAttribute('aria-hidden', 'true');
  icon.append(lineIcon(name));
  return icon;
}

const routeExtraKeys = {
  homeinn_hz: ['ve khach san', 'five-star bay'],
  xinfeng: ['新丰小吃'],
  qixin: ['齐心老弄堂面馆'],
  ahma_in77: ['阿嬷手作', 'ah ma handmade'],
  heytea_in77: ['喜茶', 'heytea'],
  chagee_hubin: ['chagee'],
  qiaoliqiao_tea: ['kieu ly kieu'],
  nanjing_walk: ['nam kinh lo'],
  molly_daimaru: ['茉莉奶白', 'molly tea'],
  chagee_nanjing: ['第一百货'],
  bund: ['ben thuong hai'],
  xiesanbao_sh: ['xiesanbao', '蟹叁寳'],
  lujiazui: ['luc gia chuy'],
  luckin_bund: ['luckin'],
  dexing: ['德兴面馆', 'duc hung'],
  cafe_13demarzo: ['an phuc', '13de marzo'],
  yuyuan_gate1: ['豫园商城1号门', 'cong 1'],
  nanxiang: ['南翔馒头店'],
  ahma_yuyuan: ['阿嬷手作', 'ah ma handmade'],
  sushi_sh: ['lay hanh ly', 've khach san', 'sushi light'],
};

function shortPinLabel(pin) {
  const raw = (pin.vi || pin.name || '').split(/[·(/—]/)[0].trim();
  return raw ? raw.charAt(0).toLocaleUpperCase('vi') + raw.slice(1) : (pin.name || '');
}

function pinMatchesActivity(activity, pin) {
  const low = searchable(activity);
  if (pin.zh && activity.includes(pin.zh)) return true;
  if (pin.name) {
    const base = pin.name.split(/[（(·]/)[0].trim();
    if (base.length >= 2 && activity.includes(base)) return true;
  }
  const viBase = (pin.vi || '').split(/[·(/—]/)[0].trim();
  if (viBase.length >= 4 && low.includes(searchable(viBase))) return true;
  for (const key of (routeExtraKeys[pin.id] || [])) {
    if (activity.includes(key) || low.includes(searchable(key))) return true;
  }
  return false;
}

function assignDayRouteLegs(rows, route, pinsById) {
  if (!route?.length) return rows.map(() => []);
  const claimedByZh = new Map();
  let zhCursor = 0;
  for (let r = 0; r < rows.length; r++) {
    for (let k = zhCursor; k < route.length; k++) {
      const pin = pinsById.get(route[k][0]);
      if (pin?.zh && rows[r].includes(pin.zh)) {
        claimedByZh.set(k, r);
        zhCursor = k + 1;
      }
    }
  }
  const perRow = rows.map(() => []);
  let cursor = 0;
  for (let r = 0; r < rows.length; r++) {
    for (let k = cursor; k < route.length; k++) {
      if (claimedByZh.has(k) && claimedByZh.get(k) > r) break;
      const pin = pinsById.get(route[k][0]);
      if (!pin) continue;
      if (claimedByZh.get(k) === r || pinMatchesActivity(rows[r], pin)) {
        const from = k > 0 ? pinsById.get(route[k - 1][0]) : null;
        perRow[r].push({ k, from, to: pin, mode: route[k][2] || '' });
        cursor = k + 1;
      } else if (perRow[r].length > 0 && k > perRow[r].at(-1).k + 1) {
        break;
      }
    }
  }
  return perRow;
}

function amapNavIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', 'M3 11.5 21 3l-8.5 18-2.2-7.3L3 11.5Z');
  svg.append(path);
  return svg;
}

function renderCardRoutes(legs, communication = null) {
  const validLegs = (legs || []).map((leg) => {
    const { from, to, mode } = leg;
    const href = (from && mode && amapRouteLink(from, to, mode, navigator.userAgent, navigator.maxTouchPoints))
      || amapLinks(to, navigator.userAgent, navigator.maxTouchPoints).app;
    return href ? { from, to, mode, href } : null;
  }).filter(Boolean);
  if (!validLegs.length && !communication) return null;

  const modeIcons = { walk: 'walk', car: 'car', bus: 'bus', ride: 'bike' };
  const wrap = element('div', null, 'event-routes');
  const rows = validLegs.length ? validLegs : [{ communicationOnly: true }];
  for (const [index, leg] of rows.entries()) {
    const row = element('div', null, 'event-route');
    if (!leg.communicationOnly) {
      const { from, to, mode, href } = leg;
      const info = element('span', null, 'event-route-info');
      const modeEl = element('span', null, 'event-route-mode');
      modeEl.append(lineIcon(modeIcons[mode] || 'pin'));
      const text = from ? shortPinLabel(from) + ' → ' + shortPinLabel(to) : shortPinLabel(to);
      info.append(modeEl, element('span', text, 'event-route-path'));
      row.append(info);
      const controls = element('span', null, 'event-route-actions');
      if (index === 0 && communication) controls.append(communication);
      const btn = element('a', null, 'event-amap-btn');
      btn.href = href;
      btn.rel = 'noopener noreferrer';
      btn.title = from ? 'Mở chỉ đường Amap: ' + text : 'Mở ' + text + ' trên Amap';
      btn.setAttribute('aria-label', btn.title);
      btn.append(amapNavIcon());
      controls.append(btn);
      row.append(controls);
    } else {
      const controls = element('span', null, 'event-route-actions');
      controls.append(communication);
      row.append(controls);
    }
    wrap.append(row);
  }
  return wrap;
}

function dayRouteKey(index) {
  return String(7 + index).padStart(2, '0') + '-01';
}

function dayOverview(index) {
  const route = data.routes?.[dayRouteKey(index)] || [];
  const pinsById = new Map(data.pins.map((pin) => [pin.id, pin]));
  const routePins = route.map(([id]) => pinsById.get(id)).filter(Boolean);
  const overviewPins = routePins.length > 3 && routePins[0] === routePins.at(-1)
    ? routePins.slice(0, -1)
    : routePins;
  const { userAgent, maxTouchPoints } = navigator;
  return { routePins, href: amapDayLink(overviewPins, userAgent, maxTouchPoints) };
}

function dayCardSummary(plan, index) {
  const summary = element('summary', null, 'day-summary');
  const { routePins, href } = dayOverview(index);
  const labels = routePins.map(shortPinLabel).filter((label, i, all) => i === 0 || label !== all[i - 1]);
  const header = element('span', null, 'day-summary-header');
  const copy = element('span', null, 'day-summary-copy');
  copy.append(
    element('strong', dayThemes[index]),
    element('small', routePins.length + ' điểm dừng')
  );
  if (href) {
    const link = element('a', null, 'day-summary-map-link');
    link.href = href;
    link.rel = 'noopener noreferrer';
    link.title = 'Mở toàn tuyến ngày ' + dayRouteKey(index).replace('-', '/') + ' trên Amap';
    link.setAttribute('aria-label', link.title);
    link.addEventListener('click', (event) => event.stopPropagation());
    const icon = element('span', null, 'day-summary-icon');
    icon.append(amapNavIcon());
    link.append(icon);
    header.append(link);
  }
  header.append(copy);
  summary.append(header, element('span', labels.join(' → '), 'day-summary-route'));
  return summary;
}


function communicationScenario(text) {
  const value = text.toLowerCase();
  if (/(didi|滴滴|taxi|出租车|打车|叫车|司机)/i.test(value)) return 'ride';
  if (/(khách sạn|nhận phòng|trả phòng|酒店|入住|退房)/i.test(value)) return 'hotel';
  if (/(vé tàu|vé xe|tàu cao tốc|xe khách|火车票|车票|客运站|候车)/i.test(value)) return 'transport-ticket';
  if (/(mua vé|vé vào|vé tham quan|vé người lớn|ticket|门票|购票|售票)/i.test(value)) return 'admission';
  if (/(ăn sáng|ăn trưa|ăn tối|ăn ở|nhà hàng|quán |mì |lẩu|cơm cua|trà sữa|餐厅|点餐|菜单|用餐)/i.test(value)) return 'food';
  if (/(mua quà|mua sắm|mua |cửa hàng|tiệm |shop|购物|买东西|护手霜|茶叶|纪念品)/i.test(value)) return 'shopping';
  if (/(ga |bến |sân bay|đổi tuyến|lên tàu|xuống tàu|火车站|汽车站|机场|站台|换乘)/i.test(value)) return 'station';
  return null;
}

function communicationCopy(type, destination) {
  const phrases = {
    ride: {
      title: 'Gọi xe Didi / trao đổi với tài xế',
      zh: '师傅您好，麻烦您送我们到' + (destination || '这个目的地') + '，请尽量停在方便上下车的入口附近，我们一共两位乘客，谢谢！',
      vi: 'Chào anh tài xế, phiền anh chở chúng tôi đến ' + (destination || 'địa điểm này') + ' và vui lòng dừng ở khu vực lối vào thuận tiện lên xuống xe; chúng tôi có hai hành khách, cảm ơn anh!',
    },
    hotel: {
      title: 'Nhận phòng / trao đổi với khách sạn',
      zh: '您好，我们已经预订了今天入住的房间，一共两位客人，请问现在可以办理入住吗？如果需要的话，我们可以出示护照和预订确认信息，谢谢！',
      vi: 'Xin chào, chúng tôi đã đặt phòng nhận hôm nay cho hai khách; xin hỏi hiện tại chúng tôi có thể làm thủ tục nhận phòng chưa? Nếu cần, chúng tôi có thể xuất trình hộ chiếu và xác nhận đặt phòng, cảm ơn!',
    },
    'transport-ticket': {
      title: 'Mua vé tàu / xe khách',
      zh: '您好，我们两位想购买前往' + (destination || '目的地') + '的车票，请问今天还有合适的班次吗，票价是多少，应该在哪里候车？谢谢！',
      vi: 'Xin chào, hai chúng tôi muốn mua vé đi ' + (destination || 'điểm đến') + '; xin hỏi hôm nay còn chuyến phù hợp không, giá vé bao nhiêu và chúng tôi cần chờ xe ở đâu? Cảm ơn!',
    },
    admission: {
      title: 'Mua vé tham quan',
      zh: '您好，我们两位想购买今天的成人门票，请问可以在现场购票吗，两张票一共多少钱，是否需要出示护照？谢谢！',
      vi: 'Xin chào, hai chúng tôi muốn mua vé người lớn tham quan hôm nay; xin hỏi có thể mua vé trực tiếp tại đây không, tổng giá hai vé là bao nhiêu và có cần xuất trình hộ chiếu không? Cảm ơn!',
    },
    food: {
      title: 'Vào quán / gọi món',
      zh: '您好，我们两位想在这里用餐，请问现在还有两个人的座位吗，可以给我们看一下菜单并推荐几道店里的招牌菜吗？谢谢！',
      vi: 'Xin chào, hai chúng tôi muốn dùng bữa tại đây; xin hỏi hiện còn bàn cho hai người không, anh/chị có thể cho chúng tôi xem thực đơn và gợi ý vài món đặc trưng của quán được không? Cảm ơn!',
    },
    shopping: {
      title: 'Mua sắm / hỏi giá',
      zh: '您好，请问这个商品多少钱？如果我们买两件或多件，价格可以优惠一些吗？方便的话，也请您介绍一下规格和区别，谢谢！',
      vi: 'Xin chào, món hàng này giá bao nhiêu? Nếu chúng tôi mua hai món hoặc nhiều hơn thì cửa hàng có thể giảm giá một chút không? Nếu tiện, vui lòng giới thiệu thêm quy cách và điểm khác nhau giữa các loại, cảm ơn!',
    },
    station: {
      title: 'Hỏi đường trong nhà ga / sân bay',
      zh: '您好，我们要去' + (destination || '乘车地点') + '，请问应该从哪个入口进去、在哪里检票或候车？麻烦您指一下方向，谢谢！',
      vi: 'Xin chào, chúng tôi cần đến ' + (destination || 'khu vực lên phương tiện') + '; xin hỏi nên vào từ cổng nào và kiểm vé hoặc chờ xe ở đâu? Phiền anh/chị chỉ giúp đường đi, cảm ơn!',
    },
  };
  return phrases[type];
}

function communicationIcon(kind) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  const paths = {
    volume: 'M11 5 6 9H3v6h3l5 4V5Zm4 4a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12',
    copy: 'M8 8V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3M5 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z',
    chat: 'M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.4a2.5 2.5 0 0 1-1-2.1v-7Z',
    close: 'M6 6l12 12M18 6 6 18',
  };
  path.setAttribute('d', paths[kind]);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.8');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function openCommunicationDialog(type, destination) {
  const phrase = communicationCopy(type, destination);
  if (!phrase) return;
  const dialog = element('dialog', null, 'food-menu-dialog communication-dialog');
  const title = element('h3', phrase.title);
  title.id = 'communication-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const close = element('button', null, 'communication-close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Đóng hộp thoại');
  close.append(communicationIcon('close'));
  close.addEventListener('click', () => dialog.close());
  const heading = element('div', null, 'communication-heading');
  const headingIcon = element('span', null, 'communication-heading-icon');
  headingIcon.append(communicationIcon('chat'));
  heading.append(headingIcon, title);
  const header = element('div', null, 'food-menu-header');
  header.append(heading, close);

  const body = element('div', null, 'communication-body');
  const chinese = element('section', null, 'communication-phrase');
  const chineseHeading = element('div', null, 'communication-phrase-heading');
  chineseHeading.append(element('span', 'TIẾNG TRUNG · 中文', 'communication-label'));
  const controls = element('div', null, 'communication-controls');
  const status = element('p', '', 'communication-status');
  status.setAttribute('role', 'status');
  const speak = element('button', null, 'action-button-compact communication-action');
  speak.type = 'button';
  speak.append(communicationIcon('volume'), element('span', 'Đọc'));
  speak.setAttribute('aria-label', 'Đọc tiếng Trung');
  speak.addEventListener('click', () => {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      status.textContent = 'Thiết bị hoặc trình duyệt chưa hỗ trợ đọc tiếng Trung; anh có thể dùng nút sao chép.';
      speak.classList.remove('is-speaking');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(phrase.zh);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const chineseVoice = voices.find((voice) => /^zh-CN/i.test(voice.lang)) || voices.find((voice) => /^zh/i.test(voice.lang));
    if (chineseVoice) utterance.voice = chineseVoice;
    speak.classList.add('is-speaking');
    status.textContent = 'Đang đọc…';
    utterance.onend = () => {
      speak.classList.remove('is-speaking');
      status.textContent = 'Đã đọc xong.';
    };
    utterance.onerror = () => {
      speak.classList.remove('is-speaking');
      status.textContent = 'Không phát được giọng đọc trên thiết bị này.';
    };
    window.speechSynthesis.speak(utterance);
  });

  const copy = element('button', null, 'action-button-compact communication-action');
  copy.type = 'button';
  copy.append(communicationIcon('copy'), element('span', 'Sao chép'));
  copy.setAttribute('aria-label', 'Sao chép tiếng Trung');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(phrase.zh);
      copy.classList.add('is-copied');
      status.textContent = 'Đã sao chép câu tiếng Trung.';
    } catch {
      const input = element('textarea', null, 'communication-fallback');
      input.value = phrase.zh;
      input.setAttribute('aria-label', 'Câu tiếng Trung để sao chép thủ công');
      body.append(input);
      input.focus();
      input.select();
      status.textContent = 'Hãy sao chép câu tiếng Trung đang được chọn.';
    }
  });
  controls.append(speak, copy);
  chineseHeading.append(controls);
  chinese.append(chineseHeading, element('p', phrase.zh, 'communication-chinese'));

  const vietnamese = element('section', null, 'communication-phrase');
  vietnamese.append(element('span', 'TIẾNG VIỆT · Ý NGHĨA', 'communication-label'));
  vietnamese.append(element('p', phrase.vi, 'communication-vietnamese'));
  body.append(chinese, vietnamese, status);
  dialog.append(header, body);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    window.speechSynthesis?.cancel();
    dialog.remove();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

function communicationButton(text, destination) {
  const type = communicationScenario(text);
  if (!type) return null;
  const button = element('button', null, 'event-communication-btn');
  button.type = 'button';
  button.append(communicationIcon('chat'));
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-label', 'Mở câu giao tiếp tiếng Trung');
  button.addEventListener('click', () => openCommunicationDialog(type, destination));
  return button;
}

function timelineState(dayIndex, timeRange = '') {
  const now = new Date();
  const day = new Date(2027, 0, 7 + dayIndex);
  const dayStart = new Date(day);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(day);
  dayEnd.setHours(23, 59, 59, 999);
  if (now < dayStart) return 'upcoming';
  if (now > dayEnd) return 'completed';

  const clocks = [...String(timeRange).matchAll(/(?:^|\\D)(\\d{1,2}):(\\d{2})(?!\\d)/g)]
    .map((match) => [Number(match[1]), Number(match[2])]);
  if (!clocks.length) return 'active';
  const start = new Date(day);
  start.setHours(...clocks[0], 0, 0);
  const end = new Date(day);
  end.setHours(...(clocks.at(-1) || clocks[0]), 59, 999);
  if (end < start) end.setDate(end.getDate() + 1);
  if (now < start) return 'upcoming';
  if (now <= end) return 'active';
  return 'completed';
}

function dailyActivities(plan, index, panel) {
  const { body } = plan.days[index];
  const lines = body.split('\n');
  const headerIndex = lines.findIndex((line) => /^\| Thời gian \|/.test(line));
  if (headerIndex < 0) {
    panel.append(markdown(body));
    return;
  }
  const dayKey = dayRouteKey(index);
  const route = data.routes?.[dayKey] || [];
  const pinsById = new Map(data.pins.map((pin) => [pin.id, pin]));
  const timeline = element('ol', null, 'timeline');
  let cursor = headerIndex + 2;
  const tableLines = [];
  while (lines[cursor]?.startsWith('|')) tableLines.push(lines[cursor++]);
  const rowLegs = assignDayRouteLegs(tableLines, route, pinsById);
  for (const [rowIndex, rawLine] of tableLines.entries()) {
    const [time, activity, place, description, price, unit, quantity, note, reference] = cells(rawLine);
    const item = element('li');
    item.dataset.state = timelineState(index, time);
    const info = element('details', null, 'event');
    const lead = /^\*\*([^*]+)\*\*(?:\s*[—–,.:;-]\s*|\s+)(.+)$/.exec(activity);
    const label = lead ? lead[1].replace(/[.,:;]$/, '') : activity;
    const summary = element('summary');
    const heading = element('span', null, 'event-heading');
    const meta = element('span', null, 'event-meta');
    const icon = activityIcon(label);
    icon.classList.add('event-icon-inline');
    meta.append(icon, inline(element('time'), time));
    heading.append(meta, inline(element('span', null, 'event-title'), label));
    summary.append(heading);
    const detail = element('div', null, 'event-body');
    if (place) detail.append(inline(element('p', null, 'event-place'), place));
    let leadText = lead?.[2] || '';
    let tip = '';
    const tipMatch = leadText.match(/\s*\*?Lưu ý:\s*(.+?)\*?\s*$/iu);
    if (tipMatch) {
      leadText = leadText.slice(0, tipMatch.index).trim();
      tip = tipMatch[1].trim();
    }
    const ideas = [leadText, description, note].filter(Boolean).flatMap((line) => splitIdeas(line, true));
    if (ideas.length > 1) detail.append(bulletList(ideas));
    else if (ideas.length) detail.append(inline(element('p'), ideas[0]));
    if (price && price !== '0' && /^[\d.]+$/.test(price)) detail.append(element('p', 'Dự kiến ' + price + ' ₫' + (unit ? ' / ' + unit : '') + (quantity && Number(quantity) > 1 ? ' × ' + quantity : ''), 'event-price'));
    if (reference) detail.append(inline(element('p', null, 'event-reference'), 'Tham khảo · ' + reference));
    if (tip) detail.append(inline(element('p', null, 'event-note'), 'Lưu ý: ' + tip));
    const destinationPin = rowLegs[rowIndex]?.at(-1)?.to;
    const destination = destinationPin?.zh || destinationPin?.name || '';
    const communication = communicationButton([activity, place, leadText, description, note].filter(Boolean).join(' '), destination);
    const routesBlock = renderCardRoutes(rowLegs[rowIndex], communication);
    if (routesBlock) detail.append(routesBlock);
    if (detail.childNodes.length) {
      info.append(summary, detail);
      item.append(info);
    } else {
      const plain = element('div', null, 'event-plain');
      plain.append(heading);
      item.append(plain);
    }
    timeline.append(item);
  }
  panel.append(timeline);
  const extra = lines.slice(cursor).join('\n').trim();
  if (extra) panel.append(markdown(extra));
}

const noiBai = ['HAN', 'Nội Bài · T2'];
const pudong = ['PVG', 'Phố Đông · T2'];
const stops = [
  { title: 'Hà Nội → Thượng Hải', days: [0], flight: ['VJ6010', '21:25', '01:15', '2 giờ 50 phút', noiBai, pudong, 'Đến 08/01'] },
  { title: 'Hàng Châu', days: [1, 2], pin: 'homeinn_hz', stay: ['Wuxingwan Hotel (West Lake Hangzhou Hubin Yongjin Plaza Branch)', "5th Floor, Yongjin Plaza, No. 135 Yan'an Road, quận Thượng Thành, Hàng Châu", '08/01', '10/01', '14:00', '2 đêm', 1370736, 'Smart Room (2 giường đơn), chưa gồm bữa sáng · +86-17366636580.'] },
  { title: 'Ô Trấn', days: [3], pin: 'wuzhen_visitor', stay: ['Wuzhen Guest House', 'Quầy lễ tân, Trung tâm đón khách Tây Sách, Đồng Hương', '10/01', '11/01', '15:00', '1 đêm', 1800485, 'Gồm bữa sáng và vé vào Tây Sách cho 2 người.'] },
  { title: 'Thượng Hải', days: [4, 5, 6], pin: 'sushi_sh', stay: ['Sushi Light Luxury Hotel (Shanghai Bund City God Temple)', 'Số 1 Lishui Road, giao Renmin Road, quận Hoàng Phố', '11/01', '13/01', '14:00', '2 đêm', 2716552] },
  { title: 'Thượng Hải → Hà Nội', days: [7], flight: ['VJ6011', '02:20', '05:15', '3 giờ 55 phút', pudong, noiBai] },
];

function bookingCard(stop) {
  const card = element('article', null, 'booking-card');
  if (stop.flight) {
    const [flight, departure, arrival, duration, from, to, nextDay] = stop.flight;
    card.append(element('p', 'Vietjet Air · ' + flight, 'booking-type'));
    const journey = element('div', null, 'booking-journey');
    for (const [clock, airport, note] of [[departure, from], [arrival, to, nextDay]]) {
      if (airport === to) journey.append(element('span', duration, 'booking-duration'));
      const endpoint = element('div', null, 'booking-endpoint');
      const time = element('time', clock);
      time.dateTime = clock;
      endpoint.append(time, element('strong', airport[0]), element('span', airport[1]));
      if (note) endpoint.append(element('small', note));
      journey.append(endpoint);
    }
    const footer = element('div', null, 'booking-footer');
    footer.append(element('span', 'Giờ địa phương'), externalLink('Làm thủ tục trực tuyến', 'https://www.vietjetair.com/vi/checkin'));
    card.append(journey, footer);
  } else {
    const [name, address, checkIn, checkOut, arrival, nights, price, benefit] = stop.stay;
    card.append(element('p', 'Khách sạn · ' + nights, 'booking-type'), element('h4', name), element('p', address, 'booking-address'));
    const dates = element('div', null, 'booking-dates');
    dates.append(element('span', 'Nhận ' + checkIn + ' · sau ' + arrival), element('span', 'Trả ' + checkOut + ' · trước 12:00'));
    card.append(dates);
    if (benefit) card.append(element('p', benefit, 'booking-benefit'));
    const footer = element('div', null, 'booking-footer');
    const pin = data.pins.find(({ id }) => id === stop.pin) ?? { name, zh: address };
    footer.append(element('span', 'Đã trả ' + money(price)), ...amapActions(pin));
    card.append(footer);
  }
  return card;
}

function schedule(plan) {
  const itinerary = element('div', null, 'itinerary');
  const dates = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
  for (const stop of stops) {
    const stage = element('section', null, 'itinerary-stage');
    const stageHeading = element('h3', stop.title);
    stageHeading.dataset.state = timelineState(stop.days[0]);
    stage.append(stageHeading);
    for (const [position, index] of stop.days.entries()) {
      const day = element('div', null, 'itinerary-day');
      const date = new Date(Date.UTC(2027, 0, 7 + index));
      const label = element('time', dates.format(date), 'itinerary-date');
      label.dateTime = date.toISOString().slice(0, 10);
      label.dataset.state = timelineState(index);
      day.append(label);
      if (position === 0) {
        const booking = bookingCard(stop);
        booking.dataset.state = timelineState(index);
        day.append(booking);
      }
      if (plan.days[index]) {
        const activities = element('details', null, 'itinerary-activities');
        const panel = element('div', null, 'itinerary-activity-list');
        activities.append(dayCardSummary(plan, index), panel);
        dailyActivities(plan, index, panel);
        day.append(activities);
      }
      stage.append(day);
    }
    itinerary.append(stage);
  }
  const overviewMap = element('details', null, 'disclosure overview-map');
  const overviewBody = element('div', null, 'overview-map-body');
  overviewMap.append(element('summary', 'Bản đồ tổng quan toàn chuyến'), overviewBody);
  let overviewMounted = false;
  overviewMap.addEventListener('toggle', () => {
    if (!overviewMap.open) return;
    if (!overviewMounted) {
      overviewMounted = true;
      const dispose = mapView(overviewBody, data.pins, { element, searchable, categories: placeCategories, routes: data.routes });
      mapDisposers.push(dispose);
    }
  });
  workspace.append(itinerary, overviewMap);
}

function searchable(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
}

function places(plan) {
  const label = element('label', 'Tìm tên hoặc địa chỉ', 'search');
  const input = element('input');
  input.type = 'search';
  input.placeholder = 'Ví dụ Hồ Tây hoặc 西湖';
  label.append(input);
  const cards = element('div', null, 'cards');
  const empty = element('p', 'Không tìm thấy địa điểm phù hợp.');
  const categories = placeCategories;
  const filters = element('div', null, 'filters');
  filters.setAttribute('aria-label', 'Loại địa điểm');
  const filterButtons = new Map();
  let group = '';
  const entries = data.pins.map((pin) => {
    const card = element('article', null, 'pin');
    if (pin.img) {
      const image = element('img');
      image.src = '../' + pin.img;
      image.alt = '';
      image.loading = 'lazy';
      card.append(image);
      if (pin.photoCaption) card.append(element('p', pin.photoCaption, 'photo-caption'));
    }
    const info = element('div', null, 'pin-info');
    const address = element('div', null, 'pin-address');
    const chinese = element('p', pin.zh || pin.name);
    chinese.lang = 'zh-CN';
    const actions = element('div', null, 'pin-actions');
    const copy = element('button', null, 'address-copy');
    copy.type = 'button';
    copy.setAttribute('aria-label', 'Sao chép địa chỉ');
    copy.title = 'Sao chép địa chỉ';
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(icon.namespaceURI, 'path');
    const copyIcon = 'M9 9h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V9Zm6-4V3H5a2 2 0 0 0-2 2v10h2';
    path.setAttribute('d', copyIcon);
    icon.append(path);
    copy.append(icon);
    const feedback = element('span', null, 'copy-feedback');
    feedback.setAttribute('role', 'status');
    let resetFeedback;
    copy.addEventListener('click', async () => {
      clearTimeout(resetFeedback);
      try {
        await navigator.clipboard.writeText(chinese.textContent);
        path.setAttribute('d', 'm5 12 4 4L19 6');
        feedback.textContent = 'Đã sao chép';
      } catch {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(chinese);
        selection.removeAllRanges();
        selection.addRange(range);
        feedback.textContent = 'Đã chọn địa chỉ';
      }
      resetFeedback = setTimeout(() => {
        feedback.textContent = '';
        path.setAttribute('d', copyIcon);
      }, 2200);
    });
    address.append(chinese, copy, feedback);
    if (pin.didi) {
      const didi = element('div', null, 'pin-didi');
      didi.append(element('p', 'Gọi Didi · điểm đến', 'pin-meta'));
      const copyDidi = (iconName, label, value) => {
        const button = element('button', null, 'address-copy didi-copy');
        button.type = 'button';
        const caption = element('span', label);
        const paint = (copied) => {
          button.replaceChildren(lineIcon(copied ? 'check' : iconName), copied ? element('span', 'Đã sao chép') : caption);
        };
        paint(false);
        button.setAttribute('aria-label', 'Sao chép ' + label);
        button.addEventListener('click', async () => {
          const copied = await copyText(value);
          if (!copied) return;
          paint(true);
          setTimeout(() => paint(false), 2200);
        });
        return button;
      };
      didi.append(
        copyDidi('bed', 'Ưu tiên · Khách sạn', pin.didi.hotel),
        copyDidi('pin', 'Dự phòng · Yongjin Plaza', pin.didi.building),
        copyDidi('chat', 'Gửi lời nhắn cho tài xế', pin.didi.instruction)
      );
      didi.append(element('p', 'Nếu tìm khách sạn không ra đúng điểm đón, chọn Yongjin Plaza và xuống tại lối vào tầng 1.', 'pin-didi-note'));
      info.append(didi);
    }
    actions.append(...amapActions(pin));
    info.append(element('p', categories[pin.group] || 'Địa điểm', 'pin-meta'), element('h3', pin.vi), address, actions);
    card.append(info);
    cards.append(card);
    return { card, group: pin.group, search: searchable([pin.vi, pin.name, pin.zh, pin.didi?.hotel, pin.didi?.building, categories[pin.group]].join(' ')) };
  });
  const count = element('p', null, 'result-count');
  count.setAttribute('role', 'status');
  function filter() {
    const query = searchable(input.value.trim());
    for (const entry of entries) entry.card.hidden = Boolean(group && group !== entry.group) || !entry.search.includes(query);
    const visible = entries.filter(({ card }) => !card.hidden).length;
    count.textContent = visible + ' địa điểm';
    empty.hidden = visible > 0;
    for (const [key, button] of filterButtons) button.setAttribute('aria-pressed', String(key === group));
  }
  for (const [key, name] of Object.entries({ '': 'Tất cả', ...categories })) {
    const button = element('button', name);
    button.addEventListener('click', () => { group = key; filter(); });
    filterButtons.set(key, button);
    filters.append(button);
  }
  input.addEventListener('input', filter);
  filter();
  workspace.append(disclosure('Lưu trú trong chuyến đi', plan.stay), label, filters, count, cards, empty);
}

function travelDocuments() {
  const panel = element('section', null, 'panel travel-documents');
  const status = element('p');
  status.setAttribute('role', 'status');
  const list = element('ul');
  const picker = element('input');
  picker.type = 'file';
  picker.accept = '.pdf,application/pdf';
  picker.multiple = true;
  const label = element('label', 'Thêm PDF từ thiết bị');
  label.append(picker);
  panel.append(element('h3', 'Hồ sơ xuất trình khi nhập cảnh'),
    element('p', 'Mở bản gốc vé bay, phiếu khách sạn và giấy tờ visa. Các PDF lưu trên thiết bị này dùng được ngoại tuyến.'),
    label, status, list);

  const localPreview = ['localhost', '127.0.0.1'].includes(location.hostname);
  const prefix = new URL('./private-pdfs/', location.href);
  const key = (name) => new URL(encodeURIComponent(name), prefix).href;
  const openCache = () => caches.open('giang-nam-private-pdfs:' + prefix.pathname);
  async function showFiles(cache) {
    const requests = await cache.keys();
    list.replaceChildren();
    for (const request of requests) {
      const name = decodeURIComponent(new URL(request.url).pathname.slice(prefix.pathname.length));
      const item = element('li');
      const link = externalLink(name, request.url);
      if (!navigator.serviceWorker?.controller) {
        const pdf = await cache.match(request);
        const url = URL.createObjectURL(await pdf.blob());
        link.href = url;
        window.addEventListener('pagehide', () => URL.revokeObjectURL(url), { once: true });
      }
      const remove = element('button', 'Gỡ');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Gỡ ' + name);
      remove.addEventListener('click', async () => {
        await cache.delete(request);
        await showFiles(cache);
      });
      item.append(link, remove);
      list.append(item);
    }
    status.textContent = requests.length ? requests.length + ' PDF đã lưu trên thiết bị.' : 'Chưa có PDF trên thiết bị này.';
  }
  picker.addEventListener('change', async () => {
    try {
      const cache = await openCache();
      for (const file of picker.files) {
        if (!file.name.toLowerCase().endsWith('.pdf')) continue;
        await cache.put(key(file.name), new Response(file, { headers: { 'Content-Type': 'application/pdf' } }));
      }
      await navigator.storage?.persist?.().catch(() => {});
      await showFiles(cache);
    } catch {
      status.textContent = 'Không lưu được PDF. Kiểm tra dung lượng rồi thử lại.';
    } finally {
      picker.value = '';
    }
  });
  const load = async () => {
    const cache = await openCache();
    const imported = key('.preview-imported');
    if (localPreview && navigator.onLine && !readStorage(imported, false)) {
      const response = await fetch('./private-pdfs').catch(() => null);
      if (response?.ok) {
        for (const name of await response.json()) {
          const pdf = await fetch(key(name)).catch(() => null);
          if (pdf?.ok && pdf.headers.get('Content-Type') === 'application/pdf') await cache.put(key(name), pdf);
        }
        saveStorage(imported, true);
      }
    }
    await showFiles(cache);
  };
  load().catch(() => { status.textContent = 'Trình duyệt chưa cho phép lưu PDF ngoại tuyến.'; });
  return panel;
}

function preparation(plan) {
  const key = 'giang-nam:checklist:0';
  const saved = new Set(readStorage(key, []));
  // The wording changed, but these nine tasks are the same as in the published checklist.
  const oldLabels = [
    'Vé bay VJ6010 07/01 / VJ6011 14/01 — 10.560k / 2 người',
    'Visa L và hộ chiếu gốc',
    'Alipay gắn thẻ và WeChat và Amap và 12306',
    'eSIM 2 cái, sạc dự phòng CCC',
    'Tàu 08/01 Hồng Kiều đến Hàng Châu Đông 06:20–06:45',
    'Xe khách 10/01 13:45 城站 đến Tây Sách và 11/01 12:50 Tây Sách đến bến Nam',
    '3 khách sạn trên Trip.com — Homeinn HC 2 đêm 08–10/01',
    'Vé Disney 12/01',
    'In / offline: visa, boarding, đặting khách sạn',
  ];
  let migrated = false;
  for (const [index, oldLabel] of oldLabels.entries()) {
    const currentLabel = plan.checklist[index];
    if (currentLabel && currentLabel !== oldLabel && saved.delete(oldLabel)) {
      saved.add(currentLabel);
      migrated = true;
    }
  }
  if (migrated) saveStorage(key, [...saved]);
  const panel = element('div', null, 'panel checklist-panel');
  const status = element('p');
  status.setAttribute('role', 'status');
  const progress = element('progress');
  progress.max = plan.checklist.length;
  progress.setAttribute('aria-label', 'Tiến độ chuẩn bị');
  const list = element('div', null, 'checklist');
  const update = () => {
    progress.value = plan.checklist.filter((item) => saved.has(item)).length;
    status.textContent = progress.value + '/' + plan.checklist.length + ' việc đã hoàn thành';
  };
  for (const item of plan.checklist) {
    const label = element('label');
    const box = element('input');
    box.type = 'checkbox';
    box.checked = saved.has(item);
    box.addEventListener('change', () => {
      if (box.checked) saved.add(item);
      else saved.delete(item);
      saveStorage(key, [...saved]);
      update();
    });
    label.append(box, inline(element('span'), item));
    list.append(label);
  }
  update();
  panel.append(element('h3', 'Việc cần làm'), status, progress, list);
  const guide = element('aside', null, 'guide');
  const review = disclosure('Điểm cần chốt trước chuyến đi', data.review);
  guide.append(element('h3', 'Cẩm nang chuyến đi'), review,
    disclosure('Ứng dụng nên cài trước khi bay', plan.apps),
    disclosure('Một số lưu ý thực tế', plan.practical));
  const layout = element('div', null, 'prep-grid');
  layout.append(panel, guide);
  workspace.append(travelDocuments(), layout);
}

function budgetCards(table) {
  const cards = element('div', null, 'budget-cards');
  const labels = Array.from(table.tHead.rows[0].cells, (cell) => cell.textContent);
  const daily = labels[0] === 'Ngày' && labels.includes('Khoản chi');
  const hasDate = labels[0] === 'Ngày';
  const titleColumn = hasDate ? 1 : 0;
  const lastColumn = labels.length - 1;
  let group = cards;

  for (const row of table.tBodies[0].rows) {
    const values = Array.from(row.cells);
    const title = values[titleColumn];
    const amount = values[lastColumn].textContent;
    if (daily && values[0].textContent) {
      group = element('details', null, 'budget-day');
      group.open = !cards.children.length;
      group.append(element('summary', values[0].textContent));
      cards.append(group);
    }
    if (daily && title.textContent.startsWith('Tổng ') && title.textContent !== 'Tổng chi tiêu theo ngày') {
      group.querySelector('summary').append(element('strong', amount));
      continue;
    }

    const card = element('div', null, 'budget-card');
    const heading = element('p', null, 'budget-card-title');
    heading.append(...Array.from(title.childNodes, (node) => node.cloneNode(true)));
    card.append(heading, element('p', amount, 'budget-card-amount'));
    if (hasDate && !daily) card.append(element('p', values[0].textContent, 'budget-card-note'));
    const specs = element('dl', null, 'budget-card-specs');
    for (let column = titleColumn + 1; column < lastColumn; column++) {
      const value = values[column].textContent;
      if (!value || value === '—') continue;
      const spec = element('div');
      spec.append(element('dt', labels[column]), element('dd', value));
      specs.append(spec);
    }
    if (specs.children.length) card.append(specs);
    (daily && title.textContent === 'Tổng chi tiêu theo ngày' ? cards : group).append(card);
  }
  return cards;
}

function budgetDayDialog(day) {
  const dialog = element('dialog', null, 'food-menu-dialog budget-detail-dialog');
  const title = element('h3', day.title);
  title.id = 'budget-day-title-' + Math.random().toString(36).slice(2, 8);
  dialog.setAttribute('aria-labelledby', title.id);
  const close = element('button', 'Đóng');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  const heading = element('div', null, 'food-menu-header');
  heading.append(title, close);
  dialog.addEventListener('click', ({ target }) => {
    if (target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });

  const list = element('div', null, 'food-menu-list budget-detail-list');
  for (const item of day.items) {
    const card = element('div', null, 'budget-card');
    card.append(
      element('p', item.title, 'budget-card-title'),
      element('p', item.amount, 'budget-card-amount'),
    );
    if (item.specs.length) {
      const specs = element('dl', null, 'budget-card-specs');
      for (const [label, value] of item.specs) {
        const spec = element('div');
        spec.append(element('dt', label), element('dd', value));
        specs.append(spec);
      }
      card.append(specs);
    }
    list.append(card);
  }

  const footer = element('div', null, 'food-menu-footer budget-detail-footer');
  footer.append(element('span', `Tổng cộng (${day.items.length} khoản)`), element('strong', day.total));
  dialog.append(heading, list, footer);
  return dialog;
}

function budgetDayList(table) {
  const labels = Array.from(table.tHead.rows[0].cells, (cell) => cell.textContent);
  const lastColumn = labels.length - 1;
  const days = [];
  let current = null;
  let grandTotal = null;

  for (const row of table.tBodies[0].rows) {
    const values = Array.from(row.cells);
    const dayLabel = values[0].textContent.trim();
    const title = values[1].textContent.trim();
    const amount = values[lastColumn].textContent.trim();

    if (dayLabel) {
      current = { title: dayLabel, total: '', items: [] };
      days.push(current);
    }
    if (title === 'Tổng chi tiêu theo ngày') {
      grandTotal = { title, amount };
      continue;
    }
    if (title.startsWith('Tổng ')) {
      if (current) current.total = amount;
      continue;
    }
    if (!current) continue;
    const specs = [];
    for (let column = 2; column < lastColumn; column++) {
      const value = values[column].textContent.trim();
      if (!value || value === '—') continue;
      specs.push([labels[column], value]);
    }
    current.items.push({ title, amount, specs });
  }

  const list = element('div', null, 'budget-day-list');
  for (const day of days) {
    const button = element('button', null, 'budget-day-row');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    const info = element('span', null, 'budget-day-info');
    info.append(
      element('span', day.title, 'budget-day-title'),
      element('small', `${day.items.length} khoản · Nhấn xem chi tiết`),
    );
    button.append(info, element('strong', day.total, 'budget-day-amount'));
    button.addEventListener('click', () => {
      const dialog = budgetDayDialog(day);
      workspace.append(dialog);
      dialog.showModal();
    });
    list.append(button);
  }
  if (grandTotal) {
    const totalRow = element('div', null, 'budget-day-total');
    totalRow.append(element('span', grandTotal.title), element('strong', grandTotal.amount));
    list.append(totalRow);
  }
  return list;
}

function budget(plan) {
  const estimate = personEstimate(plan.budget) ?? budgetCap;
  const remaining = budgetCap - estimate;
  const summary = element('div', null, 'panel budget-summary');
  if (estimate > budgetCap) summary.classList.add('is-over');
  const figures = element('dl', null, 'budget-figures');
  for (const [label, amount] of [['Tạm tính mỗi người', estimate], ['Trần mỗi người', budgetCap], ['Còn lại', remaining]]) {
    const figure = element('div');
    const value = element('dd', money(amount));
    if (label !== 'Trần mỗi người' && estimate > budgetCap) value.classList.add('is-over');
    figure.append(element('dt', label), value);
    figures.append(figure);
  }
  const meter = element('progress');
  meter.max = budgetCap;
  meter.value = Math.min(estimate, budgetCap);
  meter.setAttribute('aria-label', 'Chi phí dự kiến so với trần ngân sách');
  if (estimate > budgetCap) meter.classList.add('is-over');
  summary.append(figures, meter);
  const breakdown = markdown(plan.budget);
  breakdown.classList.add('budget-breakdown');
  breakdown.querySelectorAll('.table-wrap').forEach((wrapper) => {
    const table = wrapper.querySelector('table');
    const labels = Array.from(table.tHead.rows[0].cells, (cell) => cell.textContent);
    if (labels[0] === 'Ngày' && labels.includes('Khoản chi')) {
      wrapper.replaceWith(budgetDayList(table));
    } else {
      wrapper.after(budgetCards(table));
    }
  });
  workspace.append(summary, breakdown);
}

function syncTicket(plan) {
  const estimate = personEstimate(plan.budget);
  if (estimate == null) return;
  const costs = document.querySelector('.ticket-costs');
  const strong = costs?.querySelector('strong');
  if (!strong) return;
  strong.textContent = money(estimate);
  costs.classList.toggle('is-over', estimate > budgetCap);
}

const menuExchangeRate = 3873;
const menuCurrency = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const yuan = (amount) => '¥' + menuCurrency.format(amount);
const foodOrders = new WeakMap();

function currentFoodOrder(menu) {
  return foodOrders.get(menu) ?? menu.items.map(({ selected, quantity }) => ({ selected, quantity }));
}

function foodOrderTotal(menu, order) {
  return menu.items.reduce((sum, item, index) => {
    const { selected, quantity } = order[index];
    return sum + (selected ? item.price * quantity : 0);
  }, 0);
}

function foodMenuDialog(menu, onOrderChange) {
  const dialog = element('dialog', null, 'food-menu-dialog');
  const heading = element('header', null, 'food-menu-header');
  const title = element('h3', menu.venue);
  title.id = 'food-menu-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const close = element('button', 'Đóng');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  heading.append(title, close);
  dialog.addEventListener('click', ({ target }) => {
    if (target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  if (menu.items.every((item) => item.included)) {
    dialog.append(heading, element('p', menu.day + ' · Bữa sáng cho 2 người đã gồm trong tiền phòng.', 'food-menu-note'));
    return dialog;
  }

  const list = element('div', null, 'food-menu-list');
  const footer = element('footer', null, 'food-menu-footer');
  const totals = element('div', null, 'food-menu-totals');
  const total = element('strong');
  const totalVnd = element('small');
  const perPerson = element('strong');
  const perPersonVnd = element('small');
  const status = element('p', null, 'food-menu-status');
  status.setAttribute('role', 'status');
  totals.setAttribute('aria-live', 'polite');
  for (const [name, amount, equivalent] of [
    ['Tổng hóa đơn', total, totalVnd], ['Chi phí/người · 2 người', perPerson, perPersonVnd],
  ]) {
    const figure = element('div');
    figure.append(element('span', name), amount, equivalent);
    totals.append(figure);
  }
  const order = currentFoodOrder(menu);
  const rows = menu.items.map((item, index) => {
    const row = element('div', null, 'food-menu-row');
    const select = element('input');
    select.type = 'checkbox';
    select.checked = Boolean(order[index].selected);
    const body = element('span', null, 'food-item-name');
    const chinese = element('span', item.zh);
    chinese.lang = 'zh-CN';
    body.append(element('strong', item.name), chinese);
    if (item.note) body.append(element('small', item.note));
    const label = element('label');
    label.append(select, body);
    const quantity = element('input');
    quantity.type = 'number';
    quantity.min = '1';
    quantity.max = '99';
    quantity.value = String(order[index].quantity);
    quantity.setAttribute('aria-label', 'Số lượng ' + item.name);
    const amount = element('span', item.price === null ? 'Chưa có giá' : yuan(item.price) + ' / suất', 'food-item-price');
    row.append(label, quantity, amount);
    list.append(row);
    return { item, select, quantity };
  });
  const count = ({ quantity }) => Math.max(1, Math.min(99, Math.trunc(Number(quantity.value)) || 1));
  const copy = element('button', 'Sao chép món ăn tiếng Trung');
  copy.type = 'button';
  function updateTotal() {
    const selection = rows.map((row) => ({ selected: row.select.checked, quantity: count(row) }));
    const sum = foodOrderTotal(menu, selection);
    foodOrders.set(menu, selection);
    onOrderChange(sum);
    total.textContent = yuan(sum) + (rows.some(({ item, select }) => select.checked && item.price === null) ? ' + món chưa có giá' : '');
    totalVnd.textContent = money(Math.round(sum * menuExchangeRate));
    perPerson.textContent = yuan(sum / 2);
    perPersonVnd.textContent = money(Math.round(sum * menuExchangeRate / 2));
    copy.disabled = !rows.some(({ select }) => select.checked);
  }
  list.addEventListener('input', () => { status.textContent = ''; updateTotal(); });
  list.addEventListener('change', ({ target }) => {
    if (target.type === 'number') target.value = String(count({ quantity: target }));
    updateTotal();
  });
  copy.addEventListener('click', async () => {
    const text = rows.filter(({ select }) => select.checked)
      .map((row) => row.item.zh + ' × ' + count(row)).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Đã sao chép món đã chọn.';
    } catch {
      const order = element('textarea');
      order.value = text;
      order.readOnly = true;
      order.setAttribute('aria-label', 'Món đã chọn bằng tiếng Trung');
      status.replaceChildren(element('span', 'Chọn và sao chép danh sách bên dưới.'), order);
      order.select();
    }
  });
  const priceNote = element('p', menu.day + ' · ' + menu.meals.join(' / ') +
    (menu.source ? ' · Giá theo thực đơn công bố' : ' · Giá dự trù, kiểm tra lại tại quán'), 'food-menu-note');
  if (menu.source) priceNote.append(' · ', externalLink('Xem thực đơn', menu.source));
  footer.append(totals, element('small', 'Quy đổi theo kế hoạch · 1 CNY ≈ ' + money(menuExchangeRate)), copy, status);
  dialog.append(heading, priceNote, list, footer);
  updateTotal();
  return dialog;
}

const diningDays = {
  '08/01': { city: 'Hàng Châu', stops: ['Wumingshi Noodle · 无名氏面馆', '外婆家', 'Thanh Hà Phường', 'Xin Bai Lu · 新白鹿餐厅'] },
  '09/01': { city: 'Hàng Châu', stops: ['新丰小吃', '齐心老弄堂面馆', '蟹叁寳 / Cua Tam Bảo'] },
  '10/01': { city: 'Hàng Châu → Ô Trấn', stops: ['新丰小吃', 'Tây Sách', 'Kiều Lý Kiều', 'Lẩu Lâm Gia Gia · Tây Sách'] },
  '11/01': { city: 'Ô Trấn → Thượng Hải', stops: ['Wuzhen Guest House', 'Trong trấn', '蟹叁寳 / Cua Tam Bảo', 'Trà sữa · Nam Kinh Đông / Lục Gia Chủy'] },
  '12/01': { city: 'Disneyland', stops: ['Đại Hồ Xuân · 大壶春（豫园店）', 'LUCKIN', 'Zootopia'] },
  '13/01': { city: 'Thượng Hải', stops: ['Đức Hưng · 德兴面馆', '瀚祥 · Vũ Khang', '南翔馒头店', 'CHAGEE PVG T2'] },
};
let selectedDiningDay;

function foodMenuCards() {
  const section = element('div', null, 'food-menu-days');
  const menus = data.foodMenus ?? [];
  const days = [...new Set(menus.map(({ day }) => day))];
  const label = element('label', null, 'trip-select food-day-filter');
  const select = element('select');
  label.append(element('span', 'Chọn ngày'), select);
  for (const day of days) {
    const option = element('option', day + (diningDays[day] ? ' · ' + diningDays[day].city : ''));
    option.value = day;
    select.append(option);
  }
  const content = element('div', null, 'food-day-content');

  function menuButton(menu) {
    const button = element('button', null, 'food-menu-card');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    const details = element('span', null, 'food-menu-card-label');
    details.append(element('span', menu.meals.join(' / ')), element('strong', menu.venue));
    const price = element('span', null, 'food-menu-card-price');
    const included = menu.items.every((item) => item.included);
    const estimate = element('strong');
    const unit = element('small');
    const minPrice = Math.min(...menu.items.map(({ price }) => price ?? Infinity));
    function showEstimate(sum) {
      estimate.textContent = included ? 'Đã gồm' : sum ? yuan(sum) : Number.isFinite(minPrice) ? 'Từ ' + yuan(minPrice) : 'Chưa có giá';
      unit.textContent = included ? 'trong phòng' : sum ? 'cho 2 người' : 'theo món';
    }
    showEstimate(foodOrderTotal(menu, currentFoodOrder(menu)));
    price.append(estimate, unit);
    button.append(details, price);
    button.addEventListener('click', () => {
      const dialog = foodMenuDialog(menu, showEstimate);
      workspace.append(dialog);
      dialog.showModal();
    });
    return button;
  }

  function showDay() {
    selectedDiningDay = select.value;
    const daily = menus.filter(({ day }) => day === selectedDiningDay);
    const plannedNames = diningDays[selectedDiningDay]?.stops ?? daily.map(({ venue }) => venue);
    const byName = new Map(daily.map((menu) => [menu.venue, menu]));
    const planned = plannedNames.map((name) => byName.get(name)).filter(Boolean);
    const extras = daily.filter((menu) => !planned.includes(menu));
    const cards = element('div', null, 'food-menu-cards');
    cards.append(...planned.map(menuButton));
    content.replaceChildren(cards);
    if (extras.length) {
      const more = element('details', null, 'food-menu-extras');
      const options = element('div', null, 'food-menu-cards');
      options.append(...extras.map(menuButton));
      more.append(element('summary', 'Xem thêm lựa chọn (' + extras.length + ')'), options);
      content.append(more);
    }
  }

  if (!days.length) return element('p', 'Chưa có thực đơn cho chuyến đi.');
  select.value = days.includes(selectedDiningDay) ? selectedDiningDay : days[0];
  select.addEventListener('change', showDay);
  section.append(label, content);
  showDay();
  return section;
}

function render() {
  if (!data) return;
  const hash = location.hash.slice(1);
  const tab = Object.hasOwn(tabs, hash) ? hash : 'lich-trinh';
  document.body.dataset.tab = tab;
  const { plan } = data;
  syncTicket(plan);
  for (const link of document.querySelectorAll('.nav a')) {
    if (link.hash === '#' + tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  clearMaps();
  workspace.replaceChildren(element('h2', tabs[tab]));
  if (tab === 'lich-trinh') schedule(plan);
  if (tab === 'dia-diem') places(plan);
  if (tab === 'an-uong') workspace.append(foodMenuCards());
  if (tab === 'chi-phi') budget(plan);
  if (tab === 'chuan-bi') preparation(plan);
}

function scrollToWorkspace() {
  workspace.scrollIntoView({ block: 'start', behavior: 'instant' });
}

window.addEventListener('hashchange', () => {
  if (location.hash === '#workspace') {
    workspace.focus({ preventScroll: true });
    scrollToWorkspace();
    return;
  }
  render();
  if (data) scrollToWorkspace();
});


const exportButton = document.querySelector('#export-excel');
exportButton.addEventListener('click', () => {
  if (!data) return;
  const dialog = element('dialog', null, 'food-menu-dialog excel-dialog');
  const title = element('h3', 'Xuất Excel theo mẫu');
  title.id = 'excel-export-title';
  dialog.setAttribute('aria-labelledby', title.id);
  const close = element('button', 'Đóng');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  const header = element('div', null, 'food-menu-header');
  header.append(title, close);
  const body = element('div', null, 'excel-dialog-body');
  const instructions = element('p', 'Chọn bản .xlsx tải từ Google Sheets của bạn. Website cập nhật dữ liệu chuyến đi vào các sheet đang hiển thị, bỏ sheet ẩn và không tải file lên máy chủ.');
  const templateLink = element('p', 'Trong Google Sheets: Tệp → Tải xuống → Microsoft Excel (.xlsx).');
  const label = element('label', 'File Excel mẫu (.xlsx)');
  const input = element('input');
  input.type = 'file';
  input.accept = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  label.append(input);
  const status = element('p', null, 'excel-status');
  status.setAttribute('role', 'status');
  const download = element('button', 'Xuất file Excel');
  download.type = 'button';
  download.disabled = true;
  input.addEventListener('change', () => {
    download.disabled = !input.files?.length;
    status.textContent = '';
  });
  download.addEventListener('click', async () => {
    const file = input.files?.[0];
    if (!file) return;
    input.disabled = download.disabled = close.disabled = true;
    status.textContent = 'Đang điền dữ liệu và giữ định dạng mẫu…';
    try {
      const blob = await buildExcel(await file.arrayBuffer(), data, currentFoodOrder);
      const url = URL.createObjectURL(blob);
      const link = element('a');
      link.href = url;
      link.download = 'Giang-Nam-07-14-01-2027.xlsx';
      body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      status.textContent = 'File Excel đã sẵn sàng. Kiểm tra thư mục tải xuống.';
    } catch (error) {
      status.textContent = 'Không thể xuất Excel: ' + error.message;
    } finally {
      input.disabled = download.disabled = close.disabled = false;
    }
  });
  dialog.addEventListener('cancel', event => { if (download.disabled && input.disabled) event.preventDefault(); });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  body.append(instructions, templateLink, label, download, status);
  dialog.append(header, body);
  document.body.append(dialog);
  dialog.showModal();
});

const install = document.querySelector('#install');
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  install.hidden = false;
  install.onclick = () => {
    install.hidden = true;
    event.prompt();
  };
});
window.addEventListener('appinstalled', () => { install.hidden = true; });

if ('serviceWorker' in navigator && window.isSecureContext) {
  let currentWorker = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const previousWorker = currentWorker;
    currentWorker = navigator.serviceWorker.controller;
    if (previousWorker?.scriptURL === currentWorker?.scriptURL && currentWorker) location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((registration) => {
    const worker = registration.installing || registration.waiting || registration.active;
    const status = document.querySelector('#offline');
    const update = () => {
      if (worker.state === 'activated') status.textContent = 'Dùng được ngoại tuyến';
      if (worker.state === 'redundant') status.textContent = 'Chưa lưu ngoại tuyến';
    };
    worker.addEventListener('statechange', update);
    update();
  }).catch(() => { document.querySelector('#offline').textContent = 'Chưa lưu ngoại tuyến'; });
}

try {
  const response = await fetch('./data.json');
  if (!response.ok) throw new Error('Không tải được dữ liệu');
  data = await response.json();
  exportButton.disabled = false;
  render();
  if (location.hash.length > 1) scrollToWorkspace();
} catch {
  const retry = element('button', 'Tải lại');
  retry.addEventListener('click', () => location.reload());
  workspace.replaceChildren(element('p', 'Chưa tải được sổ tay. Kiểm tra kết nối rồi thử lại.'), retry);
}


