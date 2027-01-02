import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { foodMenus } from './food-menus.mjs';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const [first, food, places, review] = await Promise.all([
  read('plans/hangzhou-first.md'),
  read('notes/do-an-theo-diem-01-2027.md'),
  read('public/js/hangzhou-data.js'), read('notes/ra-soat-lich-trinh-01-2027.md'),
]);

function sections(markdown, level) {
  return markdown.replaceAll('\r', '').split(new RegExp(`^${level} `, 'm')).slice(1).map((section) => {
    const end = section.indexOf('\n');
    return { title: section.slice(0, end), body: section.slice(end).trim().replace(/\n---$/, '').trim() };
  });
}

function plan(markdown) {
  const main = sections(markdown, '##');
  const section = (pattern) => main.find(({ title }) => pattern.test(title)).body;
  return {
    days: main.filter(({ title }) => /^Ngày /i.test(title)),
    highlights: section(/^4 trải nghiệm/),
    sights: section(/^Những điểm đáng ghé/),
    stay: section(/^3 chỗ ở/),
    food: section(/^Ăn gì/),
    transport: section(/^Di chuyển/),
    apps: section(/^Ứng dụng nên cài/),
    practical: section(/^Một số lưu ý thực tế/),
    budget: section(/^Chi phí cho mỗi người/),
    checklist: section(/^Checklist/).split('\n').filter((line) => /^- \[ \]/.test(line)).map((line) => line.slice(6)),
  };
}

const context = { window: {} };
vm.runInNewContext(places, context, { timeout: 1000 });
const locationPhotos = new Set(['pvg', 'qinghefang', 'wuzhen_xizha', 'bund', 'lujiazui', 'disney', 'wukang', 'xintiandi']);
const verifiedPhotos = {
  hongqiao_station: 'img/trip-hongqiao.jpg',
  hz_east: 'img/trip-hangzhou-east.jpg',
  tongxiang: 'img/trip-tongxiang.jpg',
  duanqiao: 'img/trip-duanqiao.jpg',
  leifeng: 'img/trip-leifeng.jpg',
  tianzifang: 'img/trip-tianzifang.jpg',
  yuyuan: 'img/trip-yuyuan-night.jpg',
};
const westLakeArea = ['img/sight-westlake.jpg', 'Hồ Tây · ảnh minh họa khu vực Hàng Châu'];
const wuzhenArea = ['img/sight-wuzhen.jpg', 'Kênh Tây Sách · ảnh minh họa khu vực'];
const shanghaiArea = ['img/sight-bund.jpg', 'Bến Thượng Hải · ảnh minh họa khu vực'];
const chageeBrand = ['img/trip-chagee.jpg', 'CHAGEE · ảnh chi nhánh Trường Sa'];
const contextualPhotos = {
  homeinn_hz: westLakeArea,
  wuzhen_visitor: wuzhenArea,
  sushi_sh: shanghaiArea,
  hongqiao_hub: ['img/trip-hongqiao.jpg', 'Ga Hồng Kiều nhìn từ phía tây · ảnh khu đầu mối'],
  hz_chengzhan_bus: ['img/sight-qinghefang.jpg', 'Thanh Hà Phường · ảnh khu vực trung tâm Hàng Châu'],
  hz_east_bus: ['img/trip-hangzhou-east.jpg', 'Sảnh ga Hàng Châu Đông · ảnh khu vực'],
  wuzhen_p1: wuzhenArea,
  sh_south: ['img/sight-lujiazui.jpg', 'Toàn cảnh Thượng Hải · ảnh minh họa thành phố'],
  liulang: ['img/trip-liulang.jpg', 'Bờ Hồ Tây · ảnh khu vực Liễu Lãng Văn Oanh'],
  tea_street: ['img/trip-longjing.jpg', 'Trà Long Tỉnh · ảnh minh họa'],
  dujinsheng: westLakeArea,
  chagee_hubin: chageeBrand,
  shusheng: wuzhenArea,
  qiaoliqiao_tea: wuzhenArea,
  luckin_bund: ['img/trip-luckin.jpg', 'Luckin Coffee · ảnh chi nhánh Raffles City Trường Ninh'],
  chagee_nanjing: chageeBrand,
  hanxiang: ['img/sight-wukang.jpg', 'Tòa Vũ Khang · ảnh minh họa khu vực'],
  linlee_yuyuan: ['img/trip-linlee.jpg', 'Đồ uống LINLEE · ảnh minh họa sản phẩm'],
  chagee_pvg: chageeBrand,
};
const mealPhotos = {
  waipojia: ['img/food-waipojia.jpg', 'Thịt Đông Pha'],
  xinzhouji: ['img/food-xinzhouji.jpg', 'Mâm món Hàng Châu'],
  greentea: ['img/food-greentea.jpg', 'Gà quay'],
  yuxingji: ['img/food-yuxingji.jpg', 'Mì cua'],
  shengjian: ['img/trip-shengjian.jpg', 'Bánh sinh tiễn'],
  butterful: ['img/trip-coffee-croissant.jpg', 'Bánh sừng bò'],
  manner_dingan: ['img/trip-coffee-croissant.jpg', 'Cà phê và bánh'],
  sanbao: ['img/food-sanbao.jpg', 'Mì cua'],
  dachafan: ['img/trip-roast-duck.jpg', 'Vịt quay'],
  fuxiaoguan: ['img/food-fuxiaoguan.jpg', 'Xiên nướng'],
};
const dayPhotos = [
  'img/transit-pvg.jpg', 'img/sight-westlake.jpg', 'img/trip-longjing.jpg', 'img/sight-wuzhen.jpg',
  'img/sight-bund.jpg', 'img/sight-disney.jpg', 'img/trip-yuyuan-night.jpg',
];
const photos = {
  days: dayPhotos,
  food: {
    A: { path: 'img/food-waipojia.jpg', caption: 'Thịt Đông Pha · ảnh minh họa món ăn' },
    B: { path: 'img/sight-wuzhen.jpg', caption: 'Kênh và phố cổ Ô Trấn' },
    C: { path: 'img/trip-shengjian.jpg', caption: 'Bánh sinh tiễn · ảnh minh họa món ăn' },
  },
};
const pins = Object.entries(context.window.PINS).map(([id, { img, ...details }]) => {
  const pin = { id, ...details };
  if (locationPhotos.has(id)) return { ...pin, img };
  if (verifiedPhotos[id]) return { ...pin, img: verifiedPhotos[id] };
  if (contextualPhotos[id]) {
    const [path, photoCaption] = contextualPhotos[id];
    return { ...pin, img: path, photoCaption };
  }
  if (mealPhotos[id]) {
    const [path, dish] = mealPhotos[id];
    return { ...pin, img: path, photoCaption: dish + ' · ảnh minh họa món ăn' };
  }
  return pin;
});
const itinerary = plan(first);
// West Lake route uses named entrance and viewpoint pins to avoid generic POI routing.\nconst data = {
  plan: itinerary,
  pins,
  routes: {
    '07-01': [['pvg', '03:00 · Rạng sáng 08/01'], ['hongqiao_hub', '04:30 · Xe buýt đêm', 'bus'], ['hongqiao_station', '06:30–06:45 · Có mặt tại ga, kiểm tra an ninh và hộ chiếu', 'walk']],
    '08-01': [['hongqiao_station', '07:32 · Tàu G3059 · toa 05, ghế 09D/11D'], ['hz_east', '08:32 · Đến Hàng Châu Đông'], ['homeinn_hz', 'Gửi vali · ăn sáng / nghỉ ngắn', 'car'], ['liulang_south_gate', '10:00 · Cổng Nam 柳浪闻莺南门 · bắt đầu tuyến Tây Hồ', 'car'], ['changqiao_park', '10:25 · Trường Kiều · ngắm Tháp Lôi Phong miễn phí', 'walk'], ['huagang_guanyu', '10:45 · Hoa Cảng Quan Ngư', 'walk'], ['yanggong_causeway', '11:20 · Đê Dương Công · chọn đoạn đẹp, không đi hết', 'walk'], ['quyuan_fenghe', '12:00 · Khúc Viện Phong Hà', 'walk'], ['beishan_street', '12:30 · Đường Bắc Sơn · nghỉ chân', 'walk'], ['waipojia', '13:00 · Ăn trưa khu Bắc Sơn / Đoạn Kiều', 'walk'], ['homeinn_hz', '14:00 · Nhận phòng, nghỉ ngơi', 'car'], ['qinghefang', '17:00 · Thanh Hà Phường & đồ lưu niệm', 'car'], ['qingzhi', '17:30 · Tiệm kem tay Qingzhi', 'walk'], ['ahma_in77', '18:00 · Trà sữa Ah Ma (in77)', 'car'], ['butterful', '18:30 · Butterful & Creamorous IN77', 'walk'], ['xinbailu', '19:00 · Ăn tối Tân Bạch Lộc', 'walk']],
    '09-01': [['homeinn_hz', 'Buổi sáng'], ['xinfeng', '08:30 · Ăn sáng 新丰小吃', 'walk'], ['botanical_garden', '09:30 · Vườn thực vật', 'car'], ['qixin', '11:30 · Ăn trưa mì trộn Hồ Tân', 'car'], ['zhiweiguan', '13:00 · Bánh trà Zhiweiguan & quà lưu niệm', 'walk'], ['heytea_in77', '14:00 · Trà sữa HEYTEA (in77 B)', 'walk'], ['chagee_hubin', '15:15 · CHAGEE (in77 C3)', 'walk'], ['sanbao', '19:00 · Ăn tối Vũ Lâm', 'car'], ['homeinn_hz', '20:30 · Về khách sạn', 'car']],
    '10-01': [['homeinn_hz', '12:00 · Trả phòng'], ['hz_chengzhan_bus', '13:45 · Xe khách', 'car'], ['wuzhen_visitor', 'Đến Tây Sách'], ['wuzhen_xizha', '15:00 · Dạo phố cổ', 'walk'], ['qiaoliqiao_tea', 'Ăn vặt', 'walk']],
    '11-01': [['wuzhen_xizha', '06:00 · Chụp ảnh'], ['wuzhen_visitor', '08:00 · Ra trung tâm xe khách', 'walk'], ['sh_south', 'Giờ xe chờ xác nhận'], ['sushi_sh', 'Gửi vali / nhận phòng', 'bus'], ['nanjing_walk', 'Chiều · Dạo phố Nam Kinh Lộ', 'bus'], ['molly_daimaru', '15:30 · Trà sữa Molly Tea (大丸 B2)', 'walk'], ['chagee_nanjing', '16:15 · CHAGEE (第一百货)', 'walk'], ['bund', '17:00 · Dạo Bến Thượng Hải', 'walk'], ['xiesanbao_sh', '18:30 · Ăn tối Xiesanbao', 'walk'], ['lujiazui', '20:00 · Lục Gia Chủy', 'bus']],
    '12-01': [['sushi_sh', '07:00 · Xuất phát'], ['dahuchun', '07:15 · Ăn sáng Đại Hồ Xuân', 'walk'], ['luckin_bund', '07:45 · Mua cà phê Luckin', 'walk'], ['disney', 'Cả ngày ở Disneyland', 'bus'], ['zhuguangyu', '22:00 · Lẩu 朱光玉火锅馆 (人民广场店)', 'bus'], ['sushi_sh', 'Về khách sạn', 'car']],
    '13-01': [['sushi_sh', 'Trả phòng và gửi vali'], ['dexing', '07:30 · Ăn sáng Đức Hưng', 'walk'], ['wukang', '08:30 · Dạo Vũ Khang', 'bus'], ['cafe_13demarzo', '09:30 · Cà phê 13DE MARZO An Phúc', 'walk'], ['hanxiang', '11:30 · Trưa mì lươn Hãn Tường', 'walk'], ['xintiandi', '13:00 · Hoặc chọn Điền Tử Phường', 'bus'], ['yuyuan_gate1', '16:00 · Mua quà Dự Viên', 'bus'], ['nanxiang', '17:30 · Tiểu long bao Nam Tường', 'walk'], ['ahma_yuyuan', '18:15 · Trà sữa Ah Ma (Dự Viên)', 'walk'], ['yuyuan', 'Dạo phố chợ lên đèn', 'walk'], ['sushi_sh', '20:30 · Lấy vali', 'walk'], ['pvg', 'Ra sân bay · Bay lúc 02:20 ngày 14/01', 'bus']],
  },
  photos,
  food: sections(food, '##'),
  foodMenus: foodMenus(itinerary.food),
  review: sections(review, '##').map(({ title, body }) => '### ' + title + '\n\n' + body).join('\n\n'),
  tips: [],
};
const json = JSON.stringify(data, null, 2) + '\n';
const worker = await read('public/trip/sw.js');
const workerPattern = /const cacheName = prefix \+ '[^']+';/;
const shellFiles = ['index.html', 'trip.css', 'trip.js', 'excel-export.js', 'jszip.min.js', 'trip-map.js', 'leaflet.js', 'leaflet.css', 'manifest.webmanifest'].map((path) => 'public/trip/' + path);
const images = [...new Set([
  ...photos.days,
  ...Object.values(photos.food).map(({ path }) => path),
  ...pins.map(({ img }) => img).filter(Boolean),
])];
const assets = [...shellFiles, ...images.map((path) => 'public/' + path),
  'public/trip/fonts/InterVariable.woff2', 'public/trip/fonts/InterVariable-Italic.woff2',
  ...['giang-nam.svg', 'giang-nam-180.png', 'giang-nam-192.png', 'giang-nam-512.png'].map((path) => 'public/trip/icons/' + path)];
const hash = createHash('sha256').update(json).update(worker.replace(workerPattern, ''));
for (const asset of assets) hash.update(await readFile(new URL('../' + asset, import.meta.url)));
const revision = hash.digest('hex').slice(0, 16);
const redirect = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="0; url=./trip/">
  <link rel="canonical" href="./trip/">
  <title>Giang Nam · Sổ tay chuyến đi</title>
</head>
<body>
  <p><a href="./trip/">Mở sổ tay chuyến đi Giang Nam</a></p>
</body>
</html>
`;
await Promise.all([
  writeFile(new URL('../public/trip/data.json', import.meta.url), json),
  writeFile(new URL('../public/trip/sw.js', import.meta.url), worker.replace(workerPattern, "const cacheName = prefix + '" + revision + "';")),
  writeFile(new URL('../public/index.html', import.meta.url), redirect),
]);

