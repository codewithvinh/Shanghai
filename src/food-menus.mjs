const venueNames = {
  '外婆家 北山路10号': '外婆家',
  '绿茶 IN77 · 延安路258号': '绿茶 IN77',
  'Ô Trấn': 'Lẩu Lâm Gia Gia · Tây Sách',
  'Nhà dân': 'Wuzhen Guest House',
  '裕兴记 四川中路410': '裕兴记 · Tứ Xuyên Trung Lộ',
  'CHAGEE Nam Kinh Đông': 'Trà sữa · Nam Kinh Đông / Lục Gia Chủy',
  '小杨生煎 Ninh Ba Lộ': '小杨生煎 · Ninh Ba Lộ',
  '瀚祥 淮海中路1861': '瀚祥 · Vũ Khang',
};

const dishNames = {
  'Tiểu long bao': '小笼包',

  'Cơm và nước': '米饭、饮用水',
  'Bánh bơ': '黄油面包',
  'Tiểu long bao và sinh tiễn': '小笼包、生煎包',
  'SOE Latte': '单一产地拿铁',
  'Mì trộn bò thăn': '生炒牛里脊拌川',
  'Brown Sugar Bobo': '黑糖波波奶茶',
  'Cơm cua và tiểu long bao': '蟹粉饭、小笼包',
  'Định Thắng Ô Trấn': '定胜糕',
  'Lẩu bò tê cay hai ngăn': '牛肉鸳鸯火锅',
  'Đông Pha miếng nhỏ': '东坡肉',
  'Rượu gạo nếp': '糯米酒',
  'Long Tỉnh + Định Thắng': '龙井茶、定胜糕',
  'Trà cúc trắng': '杭白菊茶',
  'Mì bò / Lawson': '牛肉面',
  'Cá khô ngũ vị': '五香鱼干',
  'White Peach Oolong': '白桃乌龙茶',
  'Iced Latte': '冰拿铁',
  'Cơm trong công viên': '米饭套餐',
  'Bữa tối trong công viên': '简餐',
  'Kem': '冰淇淋',
  'Grape Pulp + kem cheese': '芝士葡萄',
  'Canh bò và xiên nướng': '牛肉汤、烤串',
  'Mì lươn': '鳝丝面',
  'Pistachio Coconut Jasmine': '开心果椰子茉莉茶',
  'Thịt xiên': '烤肉串',
  'Đậu phụ thối': '臭豆腐',
  'Lemon Tea': '柠檬茶',
};

const additions = {
  '新丰小吃': [['Hoành thánh tôm', '虾肉馄饨', 15]],
  '齐心老弄堂面馆 / Qixin Lao Nong Tang': [
    ['Mì măng cải muối', '片儿川', 22],
    ['Mì sườn heo', '大排面', 25],
    ['Trứng thêm', '荷包蛋', 4],
  ],
  'Tây Sách': [['Bánh nướng Kiều Lý Kiều', '桥里桥烧饼', 8], ['Bánh củ cải chiên', '萝卜丝饼', 8]],
  '裕兴记 · Tứ Xuyên Trung Lộ': [['Mì cua', '蟹黄面', 98]],
  '小杨生煎 · Ninh Ba Lộ': [['Canh tiết vịt', '鸭血汤', 12]],
  '瀚祥 · Vũ Khang': [['Mì thịt heo thái sợi', '肉丝面', 25]],
  '南翔馒头店': [['Tiểu long bao nhân cua', '蟹粉小笼包', 65]],
  'Đại Hồ Xuân · 大壶春（豫园店）': [
    ['Bánh bao chiên gạch cua (¥25–38)', '蟹粉生煎', 32],
    ['Hoành thánh tôm (¥12–18)', '虾肉小馄饨', 15],
  ],
  'Đức Hưng · 德兴面馆': [
    ['Mì trộn dầu hành (¥10–18)', '葱油拌面', 14],
    ['Mì sườn heo (¥22–32)', '大排面', 27],
    ['Mì thịt cay (¥18–28)', '辣肉面', 23],
  ],
};

const vietnameseNames = {
  定胜糕: 'Bánh Định Thắng',
  桂花糕: 'Bánh hoa quế',
  糖葫芦: 'Kẹo hồ lô',
  伯牙绝弦: 'Trà sữa ô long Bá Nha',
  生煎包: 'Bánh bao áp chảo',
};

export function foodMenus(markdown) {
  const table = markdown.split('\n').filter((row) => /^\| \d{2}\/\d{2} \|/.test(row));
  const venues = new Map();
  for (const row of table) {
    const [day, meal, place, dish, price, , quantity, , note] = row.split('|').slice(1, -1).map((value) => value.trim());
    // The area-wide bubble-tea estimate duplicates the named order at CHAGEE.
    if (dish === 'Heytea / Chagee') continue;
    const venue = place === 'Disney' ? meal + ' tại Disneyland' : venueNames[place] ?? place;
    const key = day + venue;
    if (!venues.has(key)) venues.set(key, { day, meals: [], venue, items: [] });
    const menu = venues.get(key);
    if (!menu.meals.includes(meal)) menu.meals.push(meal);
    const [label, translation] = dish.split(' / ');
    const included = place === 'Nhà dân' && day === '11/01';
    menu.items.push({
      name: included ? 'Bữa sáng tại nhà dân' : vietnameseNames[label] ?? label,
      zh: included ? '住宿含早餐' : dishNames[dish] ?? translation ?? label,
      price: included ? 0 : price === '—' ? null : Number(price),
      included,
      quantity: Number(quantity),
      note: included ? 'Đã gồm trong tiền phòng' : note,
      selected: venue === '外婆家' ? /Đông Pha|Gà trà|Tiểu long bao|Cơm và nước/.test(dish) : venue !== 'Trong trấn' || /Mì bò/.test(dish),
    });
  }
  for (const menu of venues.values()) {
    for (const [name, zh, price] of additions[menu.venue] ?? []) {
      menu.items.push({ name, zh, price, quantity: 1, note: 'Món gợi ý · hỏi quán trước khi gọi' });
    }
  }
  venues.set('12/01 Stargazer Grill', {
    day: '12/01', meals: ['Trong Disney'], venue: 'Stargazer Grill · 星露台餐厅',
    source: 'https://static.shanghaidisneyresort.com/web-img-gallery/stargazer_grill.pdf',
    items: [
      { name: 'Cơm cà ri sườn heo', zh: '咖喱猪排饭', price: 109, quantity: 2, selected: true },
      { name: 'Mì nước bò và tôm kèm nước uống', zh: '牛腱虾仁阳春面配红汤', price: 119, quantity: 1 },
      { name: 'Cơm trắng', zh: '米饭', price: 5, quantity: 1 },
    ],
  });
  return [...venues.values()].sort((a, b) => a.day.localeCompare(b.day));
}
