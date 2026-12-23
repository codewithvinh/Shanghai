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
  if (!s || s === '-') return null;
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
      const addresses = [...description.matchAll(/\x60([^\x60]+)\x60/g)].map(m => m[1]);
      // Keep the complete details and distinguish the title from addresses, without
      // inventing per-stop prices that are not present in the site's daily table.
      return [clean(time), addresses.filter(x => /[\p{Script=Han}]/u.test(x)).join(' · '), clean(heading), null, null, null, clean(description.replace(/^\*\*[^*]+\*\*/, '')) || clean(heading), addresses.join(' · ')];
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
    return [name, ['Hàng Châu', 'Ô Trấn', 'Thượng Hải'][i], Array.from({length: end-start}, (_, j) => start+j + '/1').join(', '),
      serial(start, checkIn), serial(end, checkOut), amount, 'Trip.com', address + ' · ' + note];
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
    const time = route?.[1].find(([id]) => id === pin.id)?.[1] ?? pin.k;
    const city = pin.id === 'wuzhen_xizha' ? 'Ô Trấn' : cityOf(day);
    const info = [...sightInfo.values()].find(r => r[0].includes(pin.vi) || pin.vi.includes(r[0]));
    const paidTicket = pin.id === 'leifeng' ? /Vé Tháp Lôi Phong/ : pin.id === 'disney' ? /^Vé Disneyland/ : null;
    const ticket = paidTicket ? budgets.flatMap(g => g.items).find(x => paidTicket.test(x.title))?.cny / 2 : null;
    return {city, day, time, name: [pin.vi, pin.name].filter(Boolean).join(' / '), ticket: Number.isFinite(ticket) ? ticket : null,
      duration: info?.[2] ?? '', note: [pin.zh, info?.[3], pin.k].filter(Boolean).join(' · ')};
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

class Worksheet {
  constructor(doc, strings) {
    this.doc = doc;
    this.data = first(doc, 'sheetData');
    this.rows = new Map(nodes(this.data, 'row').map(row => [Number(row.getAttribute('r')), row]));
    this.strings = strings;
    this.original = new Map([...this.rows].map(([n, row]) => [n, row.cloneNode(true)]));
  }
  text(ref) {
    const rn = Number(ref.match(/\d+$/)[0]);
    return cellValue(nodes(this.rows.get(rn) ?? this.doc.createElement('empty'), 'c').find(c => c.getAttribute('r') === ref), this.strings);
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
  dropLinks() {const links=first(this.doc,'hyperlinks'); if(links) links.remove();}
}

function scheduleSheet(s, result) {
  s.assert('B3','Hoạt động'); s.assert('D3','Nội dung');
  const blocks = [[4,9],[10,20],[21,30],[31,42],[43,54],[55,64],[65,76]];
  if (result.itinerary.length !== blocks.length) throw new Error('Số ngày khác mẫu lịch trình.');
  s.set('A2','Thời gian: Ngày 07/01–14/01/2027 (5 đêm lưu trú)');
  s.clear(4,76,0,9); s.dropLinks();
  result.itinerary.forEach((day,i) => {
    const [start,end]=blocks[i];
    if(day.items.length > end-start) throw new Error('Lịch trình ngày '+day.day+' vượt số dòng của mẫu.');
    s.set('A'+start,serial(day.day)); s.set('B'+start,day.title);
    day.items.forEach((row,j) => s.row(start+j+1,row,1));
  });
  s.set('E77',formula('IF(COUNT(E5:E76)=0,"",SUM(E5:E76))',''));
}

function budgetSheet(s, result) {
  s.assert('B1','Khoản chi'); s.assert('D1','¥'); s.assert('F1','Thực tế');
  const blocks = [[2,6],[7,18],[19,27],[28,35],[36,45],[46,54],[55,63]];
  if(result.budgets.length!==blocks.length) throw new Error('Số ngày chi phí khác mẫu.');
  s.clear(2,67,0,6);
  s.set('J1',RATE); s.set('J2',CAP);
  const subtotals=[], itemRows=[];
  let plannedAll=0, actualAll=0, cnyAll=0, effectiveAll=0;
  result.budgets.forEach((g,i) => {
    const [start,end]=blocks[i];
    if(g.items.length>end-start) throw new Error('Ngày '+g.title+' có nhiều khoản chi hơn số dòng trong mẫu.');
    s.set('A'+start,g.title);
    g.items.forEach((item,j) => {
      const n=start+j; itemRows.push(n);
      const value = item.cny != null && item.planned === Math.round(item.cny*RATE)
        ? formula('ROUND(D'+n+'*$J$1,0)',item.planned) : item.planned;
      s.row(n,[item.title,item.note,item.cny,value,item.actual,null],1);
    });
    const cny=sum(g.items,'cny'), planned=sum(g.items,'planned'), actual=sum(g.items,'actual');
    const effective=g.items.reduce((a,x)=>a+(x.actual??x.planned??0),0);
    cnyAll+=cny; plannedAll+=planned; actualAll+=actual; effectiveAll+=effective;
    s.set('B'+end,'Tổng '+g.title.split(' · ')[0]);
    ['D','E','F'].forEach((c,i)=>s.set(c+end,formula('SUM('+c+start+':'+c+(end-1)+')',[cny,planned,actual][i])));
    subtotals.push(end);
  });
  s.row(64,['Phát Sinh','Giỏ quà lưu niệm','Theo giỏ quà trên website',null,result.gifts,null,null]);
  s.row(65,[null,'Quỹ phát sinh','Dự phòng 2 người',null,result.reserve,null,null]);
  plannedAll+=result.gifts+result.reserve; effectiveAll+=result.gifts+result.reserve;
  s.set('B66','Tổng chi tiêu');
  ['D','E','F'].forEach((c,i) => s.set(c+'66',formula('SUM('+[...subtotals,64,65].map(n=>c+n).join(',')+')',[cnyAll,plannedAll,actualAll][i])));
  // In the original Note column, display the site's effective total (actual if present).
  const effectiveFormula = itemRows.map(n=>'IF(ISNUMBER(F'+n+'),F'+n+',E'+n+')').join('+')+'+E64+E65';
  s.set('G66',formula('"Tạm tính (đã trả khi có): "&TEXT('+effectiveFormula+',"#,##0")&" đ"', 'Tạm tính (đã trả khi có): '+money(effectiveAll)));
  s.set('B67','Còn lại so với budget');
  s.set('E67',formula('J2-E66',CAP-plannedAll)); s.set('F67',formula('J2-F66',CAP-actualAll));
  s.set('G67',formula('E66-F66',plannedAll-actualAll));
}

function transportSheet(s,result) {
  s.assert('B1','Phương tiện'); s.assert('F1','Thành tiền (đ)');
  if(result.transport.length>12) throw new Error('Danh sách di chuyển vượt số dòng trong mẫu.');
  s.clear(2,13,0,6);
  result.transport.forEach((r,i)=>s.row(i+2,r));
  s.set('F14',formula('SUM(F2:F13)',result.transport.reduce((a,r)=>a+(r[5]??0),0)));
}
function hotelSheet(s,result) {
  s.assert('A1','Khách sạn'); s.assert('F1','Thành tiền (phòng, 2 người)');
  if(result.hotels.length!==3) throw new Error('Số khách sạn khác mẫu.');
  result.hotels.forEach((r,i)=>s.row(i+2,r));
  s.set('F5',formula('SUM(F2:F4)',result.hotels.reduce((a,r)=>a+(r[5]??0),0)));
}

function foodSheet(s,result) {
  s.assert('E1','Món'); s.assert('F1','Giá CNY'); s.assert('I1','Tổng');
  const styles={'Hàng Châu':[2,3],'Ô Trấn':[22,23],'Thượng Hải':[32,33]};
  const merges=[]; let n=2,total=0;
  for(const city of Object.keys(styles)){
    const items=result.food.filter(x=>x.city===city); if(!items.length) continue;
    const start=n; let venueStart=n, previous=null;
    items.forEach((x,i)=>{
      const newVenue=previous!==x.venue+'|'+x.day;
      if(newVenue&&i){merges.push('D'+venueStart+':D'+(n-1));venueStart=n;}
      previous=x.venue+'|'+x.day;
      s.styleRow(n,styles[city][i===0?0:1]);
      const unit=x.price==null?null:Math.round(x.price*RATE);
      const line=unit==null?null:Math.round(x.price*RATE*x.quantity);
      s.row(n,[i===0?city:null,serial(x.day),x.meal,newVenue?x.venue:null,x.name,x.price,
        unit==null?null:formula('ROUND(F'+n+'*'+RATE+',0)',unit),x.quantity,
        line==null?null:formula('ROUND(F'+n+'*'+RATE+'*H'+n+',0)',line),x.note]);
      total+=line??0;n++;
    });
    merges.push('A'+start+':A'+(n-1),'D'+venueStart+':D'+(n-1));
  }
  const end=n-1;
  s.styleRow(n,52); s.set('I'+n,formula(end >= 2 ? 'SUM(I2:I'+end+')' : '0',total));
  if(n<52)s.clear(n+1,52,0,9);
  s.replaceMerges(()=>true,merges);
}
function sightsSheet(s,result) {
  s.assert('D1','Địa điểm check-in'); s.assert('E1','Vé');
  const styles={'Hàng Châu':[2,3],'Ô Trấn':[7,8],'Thượng Hải':[13,14]};
  const merges=[];let n=2;
  for(const city of Object.keys(styles)){
    const start=n;
    result.sights.filter(x=>x.city===city).forEach((x,i)=>{
      s.styleRow(n,styles[city][i===0?0:1]);
      s.row(n,[i===0?city:null,Number.isFinite(x.day)?serial(x.day):null,x.time,x.name,x.ticket,x.duration,x.note]);n++;
    });
    if(n>start)merges.push('A'+start+':A'+(n-1));
  }
  if(n<=21)s.clear(n,21,0,6);
  s.replaceMerges(()=>true,merges);
}
function giftSheet(s,result) {
  s.assert('A2','Tên');s.assert('D2','Giá (VND)');
  if(result.giftRows.length>9)throw new Error('Danh sách quà vượt số dòng trong mẫu.');
  s.clear(3,11,0,4);
  s.set('C2','Đơn giá (CNY)');
  result.giftRows.forEach(([name,cny,vnd,qty,total],i)=>{
    const type = /kem|护手霜/i.test(name) ? 'Mỹ phẩm' : /bánh|kẹo|蝴蝶酥|奶糖/i.test(name) ? 'Đồ ăn' : /magnet|冰箱贴/i.test(name) ? 'Quà lưu niệm' : null;
    s.row(i+3,[name,type,number(cny),number(vnd),[qty,total].filter(Boolean).join(' · ')]);
  });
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
  const sheets = new Map(nodes(workbook,'sheet').map(x=>{
    const target=paths.get(x.getAttributeNS(REL,'id'))??'';
    return [x.getAttribute('name'), target.startsWith('/')?target.slice(1):'xl/'+target];
  }));
  const strings=zip.file('xl/sharedStrings.xml')?nodes(parse(await read('xl/sharedStrings.xml')),'si').map(x=>nodes(x,'t').map(t=>t.textContent).join('')):[];
  const result=exportData(data,orderFor);
  const updates=[['Shanghai',scheduleSheet],['Chi phí dự kiến',budgetSheet],['Di chuyển',transportSheet],['Khách sạn',hotelSheet],['Ăn uống',foodSheet],['Địa điểm tham quan',sightsSheet],['Bản sao của Quà lưu niệm',giftSheet]];
  for(const [name,update] of updates){
    const path=sheets.get(name);
    if(!path)throw new Error('File mẫu thiếu sheet "'+name+'".');
    const sheet=new Worksheet(parse(await read(path)),strings);
    update(sheet,result);
    zip.file(path,new XMLSerializer().serializeToString(sheet.doc));
  }
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
