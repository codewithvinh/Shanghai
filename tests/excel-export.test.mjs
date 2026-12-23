import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportData, wrappedLines } from '../public/trip/excel-export.js';

const data = JSON.parse(await readFile(new URL('../public/trip/data.json', import.meta.url), 'utf8'));

test('collects current website data without changing it', () => {
  const original = JSON.stringify(data);
  const result = exportData(data);
  assert.equal(result.itinerary.length, data.plan.days.length);
  assert.equal(result.budgets.length, data.plan.days.length);
  assert.equal(result.hotels.length, 3);
  assert.equal(result.sights.length, data.pins.filter(p => p.group === 'sight').length);
  assert.ok(result.transport.length);
  assert.ok(result.giftRows.length);
  assert.equal(JSON.stringify(data), original);
});

test('budget takes paid amount when present, including zero, and otherwise estimated amount', () => {
  const result = exportData(data);
  const items = result.budgets.flatMap(g => g.items);
  const total = items.reduce((a,i) => a + (i.actual ?? i.planned ?? 0), 0) + result.gifts + result.reserve;
  const expected = Number(data.plan.budget.match(/\*\*Tạm tính cho hai người\*\*\s*\|\s*\*\*([\d.]+)đ/)[1].replaceAll('.', ''));
  assert.equal(total, expected);
  assert.ok(items.some(i => i.actual === null));
  assert.ok(items.some(i => i.actual !== null));
});

test('uses live menu selection and quantities, including an empty selection', () => {
  const selected = exportData(data, menu => menu.items.map((_, i) => ({selected: i === 0, quantity: 3})));
  assert.equal(selected.food.length, data.foodMenus.filter(m => m.items.length).length);
  assert.ok(selected.food.every(item => item.quantity === 3));
  const empty = exportData(data, menu => menu.items.map(() => ({selected: false, quantity: 1})));
  assert.equal(empty.food.length, 0);
});

test('fails clearly when a required data table is missing', () => {
  assert.throws(() => exportData({...data, plan: {...data.plan, budget: ''}}), /Thiếu bảng dữ liệu/);
});


test('exports each explicit address only in the location column', () => {
  const result = exportData(data);
  let checked = 0;
  for (const day of result.itinerary) for (const row of day.items) {
    const [, locations, , , , , note, references] = row;
    for (const place of locations.split(' · ').filter(Boolean)) {
      if (!/\p{Script=Han}/u.test(place)) continue;
      assert.ok(!note.includes(place), 'Địa chỉ không được lặp trong ghi chú');
      assert.ok(!references.includes(place), 'Địa chỉ không được lặp trong tham khảo');
      checked++;
    }
  }
  assert.ok(checked > 0);
});

test('hotel notes do not repeat check-in/out and booked dates remain numeric', () => {
  for (const hotel of exportData(data).hotels) {
    assert.ok(Number.isFinite(hotel[3]) && Number.isFinite(hotel[4]));
    assert.ok(hotel[4] > hotel[3]);
    assert.doesNotMatch(hotel[7], /nhận sau \d{2}:\d{2}, trả trước \d{2}:\d{2}/i);
  }
});

test('sight time and note retain route details without duplicating the place name', () => {
  const sights = exportData(data).sights;
  assert.ok(sights.some(x => x.time === '10:45' && x.ticket === 40));
  assert.ok(sights.some(x => x.note.includes('Didi khoảng 15 phút')));
  assert.ok(sights.every(x => !x.name.includes('雷峰塔 / 雷峰塔')));
});

test('row-height estimation handles long words, CJK characters and explicit line breaks', () => {
  assert.equal(wrappedLines('hello', 10), 1);
  assert.equal(wrappedLines('12345678901234567890', 10), 2);
  assert.equal(wrappedLines('上海市黄浦区', 5), 3);
  assert.equal(wrappedLines('A\nB', 5), 2);
  assert.ok(wrappedLines('Ghi chú dài để kiểm tra nội dung xuống dòng', 12) >= 3);
});
