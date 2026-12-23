import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportData } from '../public/trip/excel-export.js';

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
