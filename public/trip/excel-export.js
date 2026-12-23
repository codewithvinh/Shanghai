// Export into an existing .xlsx instead of rebuilding its formatting.
// Only the selected worksheet XML is changed; all other workbook parts are copied.
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const XML = 'http://www.w3.org/XML/1998/namespace';
const RATE = 3873; // Same rate used by the food menu on the website.
const CAP = 40000000;
const clean = value => String(value ?? '').replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
  .replace(/\*\*|\x60/g, '').trim();
const number = value => {
  const s = clean(value).replace(/[−–]/g, '-').replace(/[¥₫đ\s]/g, '');
  if (!s || s === '-' || s === '—') return null;
  if (!/^-?\d+(?:\.\d{3})*(?:,\d+)?$/.test(s)) return null;
  return Number(s.replaceAll('.', '').replace(',', '.'));
};
const money = value => new Intl.NumberFormat('vi-VN').format(value) + ' đ';
const dayNumber = value => Number(String(value).match(/(\d{1,2})(?:[–-]\d{1,2})?\/01/)?.[1]);
const serial = (day, clock = '00:00') => {
  const [hour, minute] = clock.split(':').map(Number);
  return (Date.UTC(2027, 0, day, hour, minute) - Date.UTC(1899, 11, 30)) / 86400000;
};
const sum = (list, key) => list.reduce((total, item) => total + (item[key] ?? 0), 0);
const col = i => String.fromCharCode(65 + i);

function table(markdown, headers, raw = false) {
  const lines = markdown.split('\n').map(line => line.trim());
  const fields = line => line.slice(1, -1).split('|').map(raw ? value => value.trim() : clean);
  const at = lines.findIndex(line => line.startsWith('|') &&
    headers.every((label, index) => clean(fields(line)[index]) === label));
  if (at < 0) throw new Error('Thiếu bảng dữ liệu website: ' + headers.join(' / '));
  const result = [];
  for (let i = at + 2; lines[i]?.startsWith('|'); i++) result.push(fields(lines[i]));
  return result;
}

export function exportData(data, orderFor) {
  const { plan } = data;
  const budgets = [];
  let group;
  for (const [date, title, cny, planned, actual, note] of table(plan.budget, ['Ngày', 'Khoản chi', '¥', 'Dự kiến', 'Đã trả'])) {
    if (date) { group = { title: date, items: [] }; budgets.push(group); }
    if (/^Tổng /.test(title)) continue;
    if (!group) throw new Error('Không xác định được ngày của khoản chi ' + title);
    group.items.push({ title, cny: number(cny), planned: number(planned), actual: number(actual), note });
  }
  const overview = new Map(table(plan.budget, ['Khoản', 'Thành tiền']));
  const giftRows = table(plan.budget, ['Quà', 'Đơn giá (tệ)', 'Đơn giá (VNĐ)', 'Số lượng', 'Thành tiền'])
    .filter(r => !/^Tạm tính/.test(r[0]));
  const gifts = number(overview.get('Giỏ quà lưu niệm'));
  const reserve = number(overview.get('Quỹ phát sinh'));
  if (gifts == null || reserve == null) throw new Error('Thiếu dự toán quà hoặc quỹ phát sinh.');

  const itinerary = plan.days.map(day => ({
    day: dayNumber(day.title),
    title: clean(day.body.match(/^\*\*([^*]+)\*\*$/m)?.[1] ?? day.title),
    items: table(day.body, ['Thời gian', 'Hoạt động'], true).map(([time, description]) => {
      const heading = description.match(/^\*\*([^*]+)\*\*/)?.[1] ?? clean(description);
      const addresses = [...new Set([...description.matchAll(/\x60([^\x60]+)\x60/g)].map(m => m[1]))];
      const places = addresses.filter(x => /[\p{Script=Han}]/u.test(x));
      const references = addresses.filter(x => !places.includes(x));
      // Put explicit addresses in the location column once, not also in notes/references.
      const detail = clean(description.replace(/^\*\*[^*]+\*\*/, ''))
        .replace(/\s*[·,;]\s*$/u, '');
      let note = detail;
      for (const address of addresses) note = note.replaceAll(address, '');
      note = note.replace(/\(\s*\)|（\s*）/gu, '').replace(/(?:\s*·\s*){2,}/gu, ' · ')
        .replace(/^[\s·,;]+|[\s·,;]+$/gu, '').replace(/\s+([,.;:])/g, '$1').replace(/ {2,}/g, ' ').trim();
      return [clean(time), places.join(' · '), clean(heading), null, null, null, note, references.join(' · ')];
    }),
  }));
  const last = itinerary.at(-1);
  const returnFlight = plan.days.at(-1).body.match(/Chuyến (VJ\d+) bay (\d{2}:\d{2}) ngày (\d{2}\/\d{2}), đến Nội Bài T2 lúc (\d{2}:\d{2})/u);
  if (returnFlight) last.items.push([returnFlight[3]+' · '+returnFlight[2]+'–'+returnFlight[4], 'Phố Đông T2 → Nội Bài T2', 'Vietjet '+returnFlight[1], null, null, null, 'Giờ địa phương', '']);
  const transport = [];
  for (const g of budgets) for (const item of g.items) {
    if (/^(?:Xe buýt|Tàu |Didi|Xe khách|Metro|Từ khách sạn ra bến xe)/i.test(item.title)) {
      const mode = item.title.match(/^(Xe buýt đêm|Tàu|Didi|Xe khách|Metro)/i)?.[0] ?? 'Di chuyển';
      transport.push([serial(dayNumber(g.title)), mode, item.title, item.note, item.cny, item.actual ?? item.planned, 'Đã có trong ngân sách']);
    }
  }
  const hotels = table(plan.stay, ['Đêm', 'Chỗ ở', 'Địa chỉ để sao chép', 'Ghi chú']).map(([nights, name, address, note], i) => {
    const period = nights.match(/(\d{1,2})[–-](\d{1,2})\/01/);
    if (!period) throw new Error('Không xác định được ngày khách sạn: ' + name);
    const start = Number(period[1]), end = Number(period[2]);
    const amount = number(note.match(/([\d.]+\s*[₫đ])/u)?.[1]);
    const checkIn = note.match(/nhận sau (\d{2}:\d{2})/i)?.[1] ?? '14:00';
    const checkOut = note.match(/trả trước (\d{2}:\d{2})/i)?.[1] ?? '12:00';
    const detail = note.split(' · ').filter(part=>!/^nhận sau \d{2}:\d{2}, trả trước \d{2}:\d{2}$/i.test(part)).join(' · ');
    return [name, ['Hàng Châu', 'Ô Trấn', 'Thượng Hải'][i], Array.from({length: end-start}, (_, j) => start+j + '/1').join(', '),
      serial(start, checkIn), serial(end, checkOut), amount, 'Trip.com', address + ' · ' + detail];
  });

  const cityOf = day => day <= 9 ? 'Hàng Châu' : day === 10 ? 'Ô Trấn' : 'Thượng Hải';
  const food = [];
  for (const menu of data.foodMenus ?? []) {
    const order = orderFor?.(menu) ?? menu.items.map(({selected, quantity}) => ({selected, quantity}));
    menu.items.forEach((item, i) => {
      const { selected, quantity } = order[i];
      if (!selected || quantity <= 0) return;
      const day = dayNumber(menu.day);
      const city = day === 11 && /Wuzhen|早茶客|Trong trấn/i.test(menu.venue) ? 'Ô Trấn' : cityOf(day);
      const price = item.included ? 0 : Number.isFinite(item.price) ? item.price : null;
      food.push({city, venue: menu.venue, day, meal: menu.meals.join(' / '), name: [item.name, item.zh].filter(Boolean).join(' / '),
        price, quantity, note: [item.note, item.included ? 'Đã bao gồm' : ''].filter(Boolean).join(' · ')});
    });
  }
  food.sort((a, b) => ['Hàng Châu','Ô Trấn','Thượng Hải'].indexOf(a.city) - ['Hàng Châu','Ô Trấn','Thượng Hải'].indexOf(b.city) || a.day-b.day);

  const sightInfo = new Map(table(plan.sights, ['Điểm đến', 'Thành phố', 'Thời điểm', 'Vì sao nên đi', 'Mức'])
    .map(r => [r[0], r]));
  const sights = data.pins.filter(pin => pin.group === 'sight').map(pin => {
    const route = Object.entries(data.routes ?? {}).find(([, links]) => links.some(([id]) => id === pin.id));
    const day = route ? Number(route[0].split('-')[0]) : dayNumber(pin.k);
    const routeLabel = route?.[1].find(([id]) => id === pin.id)?.[1] ?? pin.k;
    const [time,...routeDetail] = routeLabel.split(' · ');
    const city = pin.id === 'wuzhen_xizha' ? 'Ô Trấn' : cityOf(day);
    const info = [...sightInfo.values()].find(r => r[0].includes(pin.vi) || pin.vi.includes(r[0]));
    const paidTicket = pin.id === 'leifeng' ? /Vé Tháp Lôi Phong/ : pin.id === 'disney' ? /^Vé Disneyland/ : null;
    const bookedCost = paidTicket ? budgets.flatMap(g => g.items).find(x => paidTicket.test(x.title))?.cny : null;
    const ticket = Number.isFinite(bookedCost) ? bookedCost / 2 : null;
    return {city, day, time, name: [pin.vi, pin.name && !pin.vi.includes(pin.name) ? pin.name : ''].filter(Boolean).join(' / '), ticket: Number.isFinite(ticket) ? ticket : null,
      duration: info?.[2] ?? '', note: [...new Set([pin.zh, info?.[3], time!==pin.k?pin.k:'', routeDetail.join(' · ')].filter(Boolean))].join(' · ')};
  }).sort((a,b) => ['Hàng Châu','Ô Trấn','Thượng Hải'].indexOf(a.city)-['Hàng Châu','Ô Trấn','Thượng Hải'].indexOf(b.city) || a.day-b.day);
  return {budgets, gifts, reserve, giftRows, itinerary, transport, hotels, food, sights};
}

const parse = (source) => {
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('File mẫu có XML không hợp lệ.');
  return doc;
};
const nodes = (parent, name) => Array.from(parent.getElementsByTagNameNS(NS, name));
const first = (parent, name) => nodes(parent, name)[0];
const create = (doc, name) => doc.createElementNS(NS, name);
const formula = (f, v) => ({f, v});
function cellValue(cell, strings) {
  if (!cell) return '';
  if (cell.getAttribute('t') === 'inlineStr') return nodes(cell, 't').map(n => n.textContent).join('');
  const value = first(cell, 'v')?.textContent ?? '';
  return cell.getAttribute('t') === 's' ? strings[Number(value)] ?? '' : value;
}

// Approximate wrapped lines conservatively for Latin and wider CJK glyphs.
export function wrappedLines(value, capacity) {
  const width = text => [...text].reduce((n,c)=>n+(/\p{Script=Han}|[\u3000-\u30ff\uff00-\uffef]/u.test(c)?2:1),0);
  return String(value).split('\n').reduce((lines, paragraph)=>{
    let used=0, count=1;
    for(const token of paragraph.split(/(\s+)/u).filter(Boolean)){
      const w=width(token);
      if(/^\s+$/u.test(token) && !used)continue;
      if(used && used+w>capacity){count++;used=0;if(/^\s+$/u.test(token))continue;}
      if(w>capacity){count+=Math.ceil(w/capacity)-1;used=w%capacity||capacity;}
      else used+=w;
    }
    return lines+count;
  },0);
}
class Styles {
  constructor(doc) {
    this.doc=doc;
    this.xfs=first(doc,'cellXfs');
    this.fonts=nodes(first(doc,'fonts'),'font');
    this.cache=new Map();
  }
  xf(cell){return nodes(this.xfs,'xf')[Number(cell.getAttribute('s')||0)];}
  fontSize(cell){const font=this.fonts[Number(this.xf(cell)?.getAttribute('fontId')||0)];return Number((font && first(font,'sz')?.getAttribute('val'))||11);}
  variant(cell,key,change){
    const original=Number(cell.getAttribute('s')||0);
    const cacheKey=original+':'+key;
    if(!this.cache.has(cacheKey)){
      const xf=this.xf(cell).cloneNode(true);
      change(xf);
      const index=this.xfs.children.length;
      this.xfs.append(xf);this.xfs.setAttribute('count',index+1);
      this.cache.set(cacheKey,index);
    }
    cell.setAttribute('s',this.cache.get(cacheKey));
  }
  wrap(cell){
    if(first(this.xf(cell),'alignment')?.getAttribute('wrapText')==='1')return;
    this.variant(cell,'wrap',xf=>{
      let a=first(xf,'alignment');
      if(!a){a=create(this.doc,'alignment');xf.insertBefore(a,first(xf,'protection')??first(xf,'extLst')??null);}
      a.setAttribute('wrapText','1');a.removeAttribute('shrinkToFit');xf.setAttribute('applyAlignment','1');
    });
  }
  formatLike(cell,source){
    const format=this.xf(source).getAttribute('numFmtId');
    if(this.xf(cell).getAttribute('numFmtId')===format)return;
    this.variant(cell,'numFmt:'+format,xf=>{xf.setAttribute('numFmtId',format);xf.setAttribute('applyNumberFormat','1');});
  }
}

class Worksheet {
  constructor(doc, strings, styles) {
    this.doc = doc;
    this.data = first(doc, 'sheetData');
    this.rows = new Map(nodes(this.data, 'row').map(row => [Number(row.getAttribute('r')), row]));
    this.strings = strings;
    this.styles = styles;
    this.original = new Map([...this.rows].map(([n, row]) => [n, row.cloneNode(true)]));
  }
  text(ref) {
    const rn = Number(ref.match(/\d+$/)[0]);
    return cellValue(nodes(this.rows.get(rn) ?? this.doc.createElement('empty'), 'c').find(c => c.getAttribute('r') === ref), this.strings);
  }
  cell(ref) {
    const row=this.rows.get(Number(ref.match(/\d+$/)[0]));
    return row && nodes(row,'c').find(c=>c.getAttribute('r')===ref);
  }
  copyNumberFormat(to, from) {
    const cell=this.cell(to), source=this.cell(from);
    if(cell && source) this.styles.formatLike(cell,source);
  }
  // Preserve column widths and visual styles; size only populated data rows.
  fitRow(n, columns) {
    const row=this.rows.get(n);
    let height=15.75;
    for(const c of columns){
      const cell=this.cell(c+n);
      const value=cellValue(cell,this.strings);
      if(!cell || !value || !['inlineStr','s','str'].includes(cell.getAttribute('t'))) continue;
      const idx=this.columnIndex(cell);
      const column=nodes(this.doc,'col').find(x=>Number(x.getAttribute('min'))<=idx && Number(x.getAttribute('max'))>=idx);
      const width=Number(column?.getAttribute('width') || first(this.doc,'sheetFormatPr')?.getAttribute('defaultColWidth') || 12.57);
      const size=this.styles.fontSize(cell);
      const capacity=Math.max(4,(width-1)*10/size*0.94);
      const lines=wrappedLines(value,capacity);
      if(lines>1) this.styles.wrap(cell);
      height=Math.max(height,lines*(size*1.3+1)+4);
    }
    row.setAttribute('ht',Math.min(409,Math.ceil(height*2)/2));
    row.setAttribute('customHeight','1');
  }
  findFormulaRow(column, pattern, from=1) {
    return [...this.rows.keys()].sort((a,b)=>b-a).find(n=>n>=from && pattern.test(first(this.cell(column+n)??this.doc.createElement('empty'),'f')?.textContent??''));
  }
  assert(ref, expected) {
    if (this.text(ref).trim() !== expected) throw new Error('Mẫu Excel không đúng cấu trúc ở ô ' + ref + ' (cần ' + expected + ').');
  }
  ensureRow(n, template) {
    if (this.rows.has(n)) return this.rows.get(n);
    const source = this.original.get(template);
    const row = source ? source.cloneNode(true) : create(this.doc, 'row');
    row.setAttribute('r', n);
    for (const c of nodes(row, 'c')) {
      c.setAttribute('r', c.getAttribute('r').replace(/\d+$/, n));
      this.write(c, null);
    }
    const after = Array.from(this.data.children).find(e => Number(e.getAttribute('r')) > n);
    this.data.insertBefore(row, after ?? null);
    this.rows.set(n, row);
    return row;
  }
  // Reuse row/cell style, dimensions and border layout from the original template.
  styleRow(n, template) {
    const previous = this.rows.get(n);
    if (previous) { previous.remove(); this.rows.delete(n); }
    return this.ensureRow(n, template);
  }
  write(cell, value) {
    cell.removeAttribute('t');
    for (const child of Array.from(cell.children)) {
      if (['f','v','is'].includes(child.localName)) child.remove();
    }
    if (value == null || value === '') return;
    const put = (name, txt) => {const el = create(this.doc, name); el.textContent = txt; cell.append(el); return el;};
    if (typeof value === 'number' && Number.isFinite(value)) put('v', value);
    else if (typeof value === 'object' && typeof value.f === 'string') {
      if (typeof value.v === 'string') cell.setAttribute('t', 'str');
      put('f', value.f); put('v', value.v ?? '');
    } else {
      cell.setAttribute('t', 'inlineStr');
      const inline = put('is', '');
      const t = create(this.doc, 't'); t.setAttributeNS(XML, 'xml:space', 'preserve');
      t.textContent = String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
      inline.append(t);
    }
  }
  set(ref, value, template) {
    const n = Number(ref.match(/\d+$/)[0]);
    const row = this.ensureRow(n, template);
    let cell = nodes(row, 'c').find(c => c.getAttribute('r') === ref);
    if (!cell) {
      cell = create(this.doc, 'c'); cell.setAttribute('r', ref);
      const index = r => [...r.match(/^[A-Z]+/)[0]].reduce((a,c) => a*26+c.charCodeAt(0)-64, 0);
      const next = nodes(row, 'c').find(c => index(c.getAttribute('r')) > index(ref));
      row.insertBefore(cell, next ?? null);
    }
    this.write(cell, value);
  }
  row(n, values, start = 0) {
    values.forEach((v,i) => this.set(col(start+i) + n, v));
  }
  clear(start, end, from, to) {
    for (let n=start;n<=end;n++) for(let c=from;c<=to;c++) this.set(col(c)+n,null);
  }
  replaceMerges(predicate, refs) {
    let merge = first(this.doc, 'mergeCells');
    if (!merge) throw new Error('Mẫu Excel thiếu vùng gộp ô.');
    for (const m of nodes(merge,'mergeCell')) if(predicate(m.getAttribute('ref'))) m.remove();
    for(const ref of refs) {
      if(ref.split(':')[0] === ref.split(':')[1]) continue;
      const m = create(this.doc, 'mergeCell'); m.setAttribute('ref',ref); merge.append(m);
    }
    if (merge.children.length) merge.setAttribute('count', merge.children.length);
    else merge.remove();
  }
  mergeRefs() { return nodes(this.doc, 'mergeCell').map(m => m.getAttribute('ref')); }
  // For a compact table, retain any sidebar cells at their original coordinates.
  tableRow(n, template, lastCol) {
    const existing = this.rows.get(n);
    const right = existing ? nodes(existing, 'c').filter(c => this.columnIndex(c) > lastCol).map(c => c.cloneNode(true)) : [];
    const row = this.styleRow(n, template);
    for (const c of nodes(row, 'c')) if (this.columnIndex(c) > lastCol) c.remove();
    for (const c of right) row.append(c);
    return row;
  }
  columnIndex(cell) {
    return [...cell.getAttribute('r').match(/^[A-Z]+/)[0]].reduce((a,c) => a*26+c.charCodeAt(0)-64, 0);
  }
  removeTableCells(start, end, lastCol) {
    for(let n=start;n<=end;n++) {
      const row=this.rows.get(n);
      if(!row) continue;
      for(const c of nodes(row,'c')) if(this.columnIndex(c)<=lastCol) c.remove();
      if(!nodes(row,'c').length) { row.remove(); this.rows.delete(n); }
    }
  }
  findRow(column, pattern, from=1) {
    return [...this.rows.keys()].sort((a,b)=>a-b).find(n=>n>=from && pattern.test(this.text(column+n)));
  }
  // Existing source merges are used as style exemplars, rather than fixed row counts.
  groups(column, minRow, test) {
    const re=new RegExp('^'+column+'(\\d+):'+column+'(\\d+)$');
    return this.mergeRefs().map(ref=>ref.match(re)).filter(Boolean)
      .map(m=>[Number(m[1]),Number(m[2])]).filter(([start])=>start>=minRow && (!test || test(this.text(column+start),start)))
      .sort((a,b)=>a[0]-b[0]);
  }
  updateDimension() {
    const dim=first(this.doc,'dimension');
    if(!dim) return;
    let maxRow=1,maxCol=1;
    for(const [n,row] of this.rows) for(const c of nodes(row,'c')){
      maxRow=Math.max(maxRow,n);maxCol=Math.max(maxCol,this.columnIndex(c));
    }
    let name='';for(let i=maxCol;i>0;i=Math.floor((i-1)/26)) name=String.fromCharCode(65+(i-1)%26)+name;
    dim.setAttribute('ref','A1:'+name+maxRow);
  }
  dropLinks() {const links=first(this.doc,'hyperlinks'); if(links) links.remove();}
}

function scheduleSheet(s, result) {
  s.assert('B3','Hoạt động'); s.assert('D3','Nội dung');
  const refs=s.mergeRefs();
  const blocks=s.groups('A',4,(_,start)=>refs.includes('B'+start+':I'+start));
  const oldTotal=s.findRow('A',/^Tổng$/i,4);
  if(!blocks.length || !oldTotal) throw new Error('Không xác định được các nhóm ngày và dòng tổng của mẫu lịch trình.');
  s.set('A2','Thời gian: Ngày 07/01–14/01/2027 (5 đêm lưu trú)');
  // Rebuild only the itinerary region, one row per actual activity.
  const merges=[];
  let n=4;
  result.itinerary.forEach((day,i)=>{
    const [from,to]=blocks[Math.min(i,blocks.length-1)];
    const start=n;
    s.styleRow(n,from);
    s.set('A'+n,serial(day.day));s.set('B'+n,day.title);
    merges.push('B'+n+':I'+n);n++;
    day.items.forEach((row,j)=>{
      const exemplar=j===day.items.length-1?to:Math.min(from+1+j,to-1);
      s.styleRow(n,Math.max(from+1,exemplar));s.row(n,row,1);s.fitRow(n,'BCDHI');n++;
    });
    merges.push('A'+start+':A'+(n-1));
  });
  const total=n;
  s.styleRow(total,oldTotal);s.set('A'+total,'Tổng');
  s.set('E'+total,formula(total>5?'IF(COUNT(E5:E'+(total-1)+')=0,"",SUM(E5:E'+(total-1)+'))':'""',''));
  merges.push('A'+total+':D'+total);
  s.removeTableCells(total+1,oldTotal,19);
  s.replaceMerges(ref=>{const matched=ref.match(/^[A-Z]+(\d+)/);return matched && Number(matched[1])>=4 && Number(matched[1])<=oldTotal;},merges);
  s.dropLinks();s.updateDimension();
}

function budgetSheet(s, result) {
  s.assert('B1','Khoản chi'); s.assert('D1','¥'); s.assert('F1','Thực tế');
  const blocks=s.groups('A',2,value=>/\d{1,2}[–-]?\d{0,2}\/01/.test(value));
  const oldGift=s.findRow('B',/^Giỏ quà lưu niệm$/i,2);
  const oldReserve=s.findRow('B',/^Quỹ phát sinh$/i,2);
  const oldTotal=s.findRow('B',/^Tổng chi tiêu/i,2);
  const oldRemaining=s.findRow('B',/^Còn lại so với budget/i,2);
  if(!blocks.length || !oldGift || !oldReserve || !oldTotal || !oldRemaining)throw new Error('Không xác định được các nhóm và dòng tổng của mẫu chi phí.');
  const subtotals=[], itemRows=[], merges=[];
  let plannedAll=0, actualAll=0, cnyAll=0, effectiveAll=0,n=2;
  result.budgets.forEach((g,i)=>{
    const [from,to]=blocks[Math.min(i,blocks.length-1)];
    const start=n;
    g.items.forEach((item,j)=>{
      s.tableRow(n,Math.min(from+j,to-1),7);
      if(j===0)s.set('A'+n,g.title);
      itemRows.push(n);
      const value=item.cny!=null && item.planned===Math.round(item.cny*RATE)
        ? formula('ROUND(D'+n+'*$J$1,0)',item.planned):item.planned;
      const [description,...details]=item.note.split(' · ');
      // Use the wider Note column for detailed menus and price breakdowns.
      const short=description.length<=65 && !/\p{Script=Han}/u.test(description);
      s.row(n,[item.title,short?description:null,item.cny,value,item.actual,short?details.join(' · '):item.note],1);
      s.fitRow(n,'BCG');n++;
    });
    s.tableRow(n,to,7);
    if(n===start)s.set('A'+n,g.title);
    const cny=sum(g.items,'cny'),planned=sum(g.items,'planned'),actual=sum(g.items,'actual');
    const effective=g.items.reduce((a,x)=>a+(x.actual??x.planned??0),0);
    cnyAll+=cny;plannedAll+=planned;actualAll+=actual;effectiveAll+=effective;
    s.set('B'+n,'Tổng '+g.title.split(' · ')[0]);
    ['D','E','F'].forEach((c,i)=>s.set(c+n,formula(n>start?'SUM('+c+start+':'+c+(n-1)+')':'0',[cny,planned,actual][i])));
    merges.push('A'+start+':A'+n,'B'+n+':C'+n);subtotals.push(n);n++;
  });
  const gift=n++,reserve=n++,total=n++,remaining=n++;
  s.tableRow(gift,oldGift,7);s.row(gift,['Phát Sinh','Giỏ quà lưu niệm','Theo giỏ quà trên website',null,result.gifts,null,null]);
  s.tableRow(reserve,oldReserve,7);s.row(reserve,[null,'Quỹ phát sinh','Dự phòng 2 người',null,result.reserve,null,null]);
  plannedAll+=result.gifts+result.reserve;effectiveAll+=result.gifts+result.reserve;
  s.tableRow(total,oldTotal,7);s.set('B'+total,'Tổng chi tiêu');
  ['D','E','F'].forEach((c,i)=>s.set(c+total,formula('SUM('+[...subtotals,gift,reserve].map(n=>c+n).join(',')+')',[cnyAll,plannedAll,actualAll][i])));
  const effectiveFormula=itemRows.map(n=>'IF(ISNUMBER(F'+n+'),F'+n+',E'+n+')').concat('E'+gift,'E'+reserve).join('+');
  s.set('G'+total,formula('"Tạm tính (đã trả khi có): "&TEXT('+effectiveFormula+',"#,##0")&" đ"', 'Tạm tính (đã trả khi có): '+money(effectiveAll)));
  s.fitRow(total,'G');
  s.tableRow(remaining,oldRemaining,7);s.set('B'+remaining,'Còn lại so với budget');
  s.set('E'+remaining,formula('J2-E'+total,CAP-plannedAll));s.set('F'+remaining,formula('J2-F'+total,CAP-actualAll));
  s.set('G'+remaining,formula('E'+total+'-F'+total,plannedAll-actualAll));
  s.set('J1',RATE);s.set('J2',CAP);
  merges.push('A'+gift+':A'+reserve,'B'+total+':C'+total,'B'+remaining+':C'+remaining);
  s.removeTableCells(remaining+1,oldRemaining,7);
  s.replaceMerges(ref=>/^[A-G]\d+:/.test(ref)&&Number(ref.match(/\d+/)[0])>=2&&Number(ref.match(/\d+/)[0])<=oldRemaining,merges);
  s.updateDimension();
}

function transportSheet(s,result) {
  s.assert('B1','Phương tiện'); s.assert('F1','Thành tiền (đ)');
  const oldTotal=s.findRow('A',/^Tổng$/i,2);
  if(!oldTotal || result.transport.length>oldTotal-2)throw new Error('Danh sách di chuyển vượt số dòng trong mẫu.');
  s.clear(2,oldTotal,0,6);
  result.transport.forEach((r,i)=>{s.row(i+2,r);s.fitRow(i+2,'BCDG');});
  const total=result.transport.length+2;
  s.styleRow(total,oldTotal);s.set('A'+total,'Tổng');
  s.set('F'+total,formula(total>2?'SUM(F2:F'+(total-1)+')':'0',result.transport.reduce((a,r)=>a+(r[5]??0),0)));
  s.removeTableCells(total+1,oldTotal,7);
  s.replaceMerges(ref=>ref==='A'+oldTotal+':C'+oldTotal,['A'+total+':C'+total]);
}
function hotelSheet(s,result) {
  s.assert('A1','Khách sạn'); s.assert('F1','Thành tiền (phòng, 2 người)');
  if(result.hotels.length!==3) throw new Error('Số khách sạn khác mẫu.');
  result.hotels.forEach((r,i)=>{
    const n=i+2;s.row(n,r);
    s.copyNumberFormat('D'+n,'D2');s.copyNumberFormat('E'+n,'E2');
    s.fitRow(n,'ABCGH');
  });
  s.set('F5',formula('SUM(F2:F4)',result.hotels.reduce((a,r)=>a+(r[5]??0),0)));
}

function foodSheet(s,result) {
  s.assert('E1','Món'); s.assert('F1','Giá CNY'); s.assert('I1','Tổng');
  const cities=['Hàng Châu','Ô Trấn','Thượng Hải'];
  const starts=cities.map(city=>s.findRow('A',new RegExp('^'+city+'$'),2));
  const oldTotal=s.findFormulaRow('I',/^(SUM\(I2:I\d+\)|0)$/i,2)??s.findRow('E',/^Tổng$/i,2)??52;
  const styles=Object.fromEntries(cities.map((city,i)=>{const start=starts[i]??starts.find(Boolean)??2;return [city,[start,Math.min(start+1,(starts.slice(i+1).find(Boolean)??oldTotal)-1)]];}));
  const venueStyle=s.findRow('D',/\S/,2)??2;
  const merges=[]; let n=2,total=0;
  for(const city of Object.keys(styles)){
    const items=result.food.filter(x=>x.city===city); if(!items.length) continue;
    const start=n; let venueStart=n, previous=null;
    items.forEach((x,i)=>{
      const newVenue=previous!==x.venue+'|'+x.day;
      if(newVenue&&i){merges.push('D'+venueStart+':D'+(n-1));venueStart=n;}
      previous=x.venue+'|'+x.day;
      s.styleRow(n,styles[city][i===0?0:1]);
      // A merged source venue cell may have no style in its subordinate rows.
      const unit=x.price==null?null:Math.round(x.price*RATE);
      const line=unit==null?null:Math.round(x.price*RATE*x.quantity);
      s.row(n,[i===0?city:null,serial(x.day),x.meal,newVenue?x.venue:null,x.name,x.price,
        unit==null?null:formula('ROUND(F'+n+'*'+RATE+',0)',unit),x.quantity,
        line==null?null:formula('ROUND(F'+n+'*'+RATE+'*H'+n+',0)',line),x.note]);
      if(newVenue){const exemplar=nodes(s.original.get(venueStyle),'c').find(c=>c.getAttribute('r')==='D'+venueStyle);const cell=s.cell('D'+n);if(exemplar&&cell&&exemplar.hasAttribute('s'))cell.setAttribute('s',exemplar.getAttribute('s'));}
      s.fitRow(n,'CDEJ');total+=line??0;n++;
    });
    merges.push('A'+start+':A'+(n-1),'D'+venueStart+':D'+(n-1));
  }
  const end=n-1;
  s.styleRow(n,oldTotal); s.set('E'+n,'Tổng'); s.set('I'+n,formula(end >= 2 ? 'SUM(I2:I'+end+')' : '0',total));
  const totalCell=s.cell('I'+n); if(totalCell?.hasAttribute('s'))s.cell('E'+n).setAttribute('s',totalCell.getAttribute('s'));
  if(n<oldTotal)s.removeTableCells(n+1,oldTotal,10);
  s.updateDimension();
  s.replaceMerges(()=>true,merges);
}
function sightsSheet(s,result) {
  s.assert('D1','Địa điểm check-in'); s.assert('E1','Vé');
  const cities=['Hàng Châu','Ô Trấn','Thượng Hải'];
  const starts=cities.map(city=>s.findRow('A',new RegExp('^'+city+'$'),2));
  const styles=Object.fromEntries(cities.map((city,i)=>{const start=starts[i]??starts.find(Boolean)??2;return [city,[start,Math.min(start+1,(starts.slice(i+1).find(Boolean)??22)-1)]];}));
  const merges=[];let n=2;
  for(const city of Object.keys(styles)){
    const start=n;
    result.sights.filter(x=>x.city===city).forEach((x,i)=>{
      s.styleRow(n,styles[city][i===0?0:1]);
      s.row(n,[i===0?city:null,Number.isFinite(x.day)?serial(x.day):null,x.time,x.name,x.ticket,x.duration,x.note]);s.fitRow(n,'CDFG');n++;
    });
    if(n>start)merges.push('A'+start+':A'+(n-1));
  }
  if(n<=21)s.removeTableCells(n,21,7);
  s.updateDimension();
  s.replaceMerges(()=>true,merges);
}
function giftSheet(s,result) {
  s.assert('A2','Tên');s.assert('D2','Giá (VND)');
  if(result.giftRows.length>9)throw new Error('Danh sách quà vượt số dòng trong mẫu.');
  s.clear(3,11,0,4);
  s.set('C2','Đơn giá (CNY)');
  result.giftRows.forEach(([name,cny,vnd,qty,total],i)=>{
    const type = /kem|护手霜/i.test(name) ? 'Mỹ phẩm' : /bánh|kẹo|蝴蝶酥|奶糖/i.test(name) ? 'Đồ ăn' : /magnet|冰箱贴/i.test(name) ? 'Quà lưu niệm' : null;
    s.row(i+3,[name,type,number(cny),number(vnd),[qty,total].filter(Boolean).join(' · ')]);s.fitRow(i+3,'ABE');
  });
  s.removeTableCells(result.giftRows.length+3,11,5);
}

const serialize=doc=>new XMLSerializer().serializeToString(doc);
const relationshipPath=part=>{
  const slash=part.lastIndexOf('/');
  return part.slice(0,slash+1)+'_rels/'+part.slice(slash+1)+'.rels';
};
function resolvePart(source,target) {
  const path=target.startsWith('/')?target.slice(1):source.slice(0,source.lastIndexOf('/')+1)+target;
  const parts=[];
  for(const piece of path.split('/')){
    if(piece==='..') parts.pop();
    else if(piece && piece!=='.')parts.push(piece);
  }
  return parts.join('/');
}
async function relatedParts(zip,roots) {
  const found=new Set();
  const queue=[...roots];
  while(queue.length){
    const part=queue.pop();
    if(!part||found.has(part))continue;
    found.add(part);
    const rp=relationshipPath(part);
    const file=zip.file(rp);
    if(!file)continue;
    found.add(rp);
    const doc=parse(await file.async('string'));
    for(const rel of Array.from(doc.documentElement.children)){
      if(rel.getAttribute('TargetMode')==='External')continue;
      const child=resolvePart(part,rel.getAttribute('Target')??'');
      if(zip.file(child))queue.push(child);
    }
  }
  return found;
}
function mentionsRemovedSheet(value,names){
  return names.some(name=>value.includes("'"+name.replaceAll("'","''")+"'!")||value.includes(name+'!'));
}
async function omitHiddenSheets(zip,workbook,rels,entries,read) {
  const hidden=entries.filter(x=>!x.visible);
  const visible=entries.filter(x=>x.visible);
  if(!visible.length)throw new Error('File mẫu không có sheet hiển thị.');
  const hiddenNames=hidden.map(x=>x.name);
  // Remove workbook references, sheet XML and dependencies no remaining sheet uses.
  const removed=await relatedParts(zip,hidden.map(x=>x.path));
  const hiddenIds=new Set(hidden.map(x=>x.id));
  for(const entry of hidden)entry.node.remove();
  for(const r of Array.from(rels.documentElement.children)){
    if(hiddenIds.has(r.getAttribute('Id')) || /\/calcChain$/.test(r.getAttribute('Type')??'')){
      if(/\/calcChain$/.test(r.getAttribute('Type')??''))removed.add(resolvePart('xl/workbook.xml',r.getAttribute('Target')));
      r.remove();
    }
  }
  for(const name of nodes(workbook,'definedName')){
    const index=name.hasAttribute('localSheetId')?Number(name.getAttribute('localSheetId')):null;
    if((index!=null && !entries[index]?.visible)||mentionsRemovedSheet(name.textContent,hiddenNames)) name.remove();
    else if(index!=null)name.setAttribute('localSheetId',entries.slice(0,index).filter(x=>x.visible).length);
  }
  for(const view of nodes(workbook,'workbookView')){
    for(const key of ['activeTab','firstSheet']){
      const index=Number(view.getAttribute(key)??0);
      const retained=entries[index]?.visible?entries.slice(0,index).filter(x=>x.visible).length:0;
      view.setAttribute(key,retained);
    }
  }
  const calc=first(workbook,'calcPr');
  if(calc)calc.setAttribute('fullCalcOnLoad','1');
  zip.file('xl/workbook.xml',serialize(workbook));
  zip.file('xl/_rels/workbook.xml.rels',serialize(rels));
  const retained=await relatedParts(zip,['xl/workbook.xml']);
  for(const part of [...removed]){
    if(retained.has(part))removed.delete(part);
    else zip.remove(part);
  }
  const types=parse(await read('[Content_Types].xml'));
  for(const node of Array.from(types.documentElement.children)){
    if(removed.has((node.getAttribute('PartName')??'').replace(/^\//,'')))node.remove();
  }
  zip.file('[Content_Types].xml',serialize(types));
  // Office extended properties can also enumerate hidden sheet titles.
  if(hidden.length && zip.file('docProps/app.xml')){
    const app=parse(await read('docProps/app.xml'));
    for(const node of Array.from(app.documentElement.children)){
      if(['HeadingPairs','TitlesOfParts'].includes(node.localName))node.remove();
    }
    zip.file('docProps/app.xml',serialize(app));
  }

  // Shared strings are global: drop strings referenced only by hidden/deleted rows,
  // then remap the indices used by visible sheets, preserving any rich text.
  const stringPath='xl/sharedStrings.xml';
  const strings=zip.file(stringPath)?parse(await read(stringPath)):null;
  const used=new Set(),sheets=[];
  let count=0;
  for(const entry of visible){
    const doc=parse(await read(entry.path));
    for(const f of nodes(doc,'f')){
      if(mentionsRemovedSheet(f.textContent,hiddenNames))throw new Error('Sheet "'+entry.name+'" có công thức liên kết sheet ẩn. Vui lòng bỏ liên kết trước khi xuất.');
    }
    const cells=nodes(doc,'c').filter(c=>c.getAttribute('t')==='s').map(c=>first(c,'v')).filter(Boolean);
    for(const v of cells){used.add(Number(v.textContent));count++;}
    sheets.push({entry,doc,cells});
  }
  if(strings){
    const si=nodes(strings,'si'), map=new Map();
    let next=0;
    si.forEach((node,i)=>{if(used.has(i))map.set(i,next++);else node.remove();});
    strings.documentElement.setAttribute('count',count);
    strings.documentElement.setAttribute('uniqueCount',map.size);
    for(const {entry,doc,cells} of sheets){
      for(const v of cells){
        const index=map.get(Number(v.textContent));
        if(index==null)throw new Error('File mẫu có chuỗi dùng chung không hợp lệ.');
        v.textContent=String(index);
      }
      zip.file(entry.path,serialize(doc));
    }
    zip.file(stringPath,serialize(strings));
  }
}
export async function buildExcel(template, data, orderFor) {
  if (!globalThis.JSZip) throw new Error('Chưa tải được bộ xử lý Excel.');
  if (template.byteLength > 20*1024*1024) throw new Error('File mẫu quá lớn (tối đa 20 MB).');
  const zip = await globalThis.JSZip.loadAsync(template);
  const read = async path => {
    const f=zip.file(path);
    if(!f)throw new Error('File mẫu thiếu thành phần '+path);
    return f.async('string');
  };
  const workbook=parse(await read('xl/workbook.xml'));
  const rels=parse(await read('xl/_rels/workbook.xml.rels'));
  const paths=new Map([...rels.documentElement.children].map(x=>[x.getAttribute('Id'),x.getAttribute('Target')]));
  const entries=nodes(workbook,'sheet').map(node=>{
    const id=node.getAttributeNS(REL,'id');
    const target=paths.get(id)??'';
    return {node,id,name:node.getAttribute('name'),path:resolvePart('xl/workbook.xml',target),visible:!['hidden','veryHidden'].includes(node.getAttribute('state'))};
  });
  const sheets=new Map(entries.filter(x=>x.visible).map(x=>[x.name,x.path]));
  const strings=zip.file('xl/sharedStrings.xml')?nodes(parse(await read('xl/sharedStrings.xml')),'si').map(x=>nodes(x,'t').map(t=>t.textContent).join('')):[];
  const stylePath='xl/styles.xml';
  const styles=new Styles(parse(await read(stylePath)));
  const result=exportData(data,orderFor);
  const updates=[['Shanghai',scheduleSheet],['Chi phí dự kiến',budgetSheet],['Di chuyển',transportSheet],['Khách sạn',hotelSheet],['Ăn uống',foodSheet],['Địa điểm tham quan',sightsSheet],['Bản sao của Quà lưu niệm',giftSheet]];
  if(!updates.some(([name])=>sheets.has(name)))throw new Error('File mẫu không có sheet chuyến đi đang hiển thị.');
  for(const [name,update] of updates){
    const path=sheets.get(name);
    if(!path)continue; // A hidden or omitted sheet is intentionally not exported.
    const sheet=new Worksheet(parse(await read(path)),strings,styles);
    update(sheet,result);
    zip.file(path,serialize(sheet.doc));
  }
  zip.file(stylePath,serialize(styles.doc));
  await omitHiddenSheets(zip,workbook,rels,entries,read);
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
