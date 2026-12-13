import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, emptyLedger, LedgerError, summarizeDay } from './ledger.mjs';
import { dayReviewVersion } from './public/reports.mjs';

const day = '2026-12-13';
const nextDay = '2026-12-14';

function scenario() {
  const ledger = emptyLedger();
  const add = action => applyAction(ledger, { date: day, ...action }, 'الإدارة', nextDay);
  const product = add({ type: 'product', name: 'شعير', unit: 'كيس' });
  const supplier = add({ type: 'party', name: 'المورد الأول', role: 'supplier' });
  const customer = add({ type: 'party', name: 'العميل', role: 'customer' });
  const line = (quantity, rate) => ({ productId: product.id, quantity, rate });
  return { ledger, add, product, supplier, customer, line };
}

test('إقفال المثال المتفق عليه وتحصيل البيع الآجل في اليوم التالي', () => {
  const { ledger, add, supplier, customer, line } = scenario();
  add({ type: 'purchase', partyId: supplier.id, payment: '2000', method: 'transfer', items: [line('100', '40')] });
  const sale = add({ type: 'sale', partyId: customer.id, payment: '1000', method: 'cash', items: [line('75', '50')] });
  add({ type: 'expense', label: 'نقل', amount: '100', method: 'cash' });
  assert.throws(() => add({ type: 'close', confirmed: true, expectedVersion: 2 }), LedgerError);
  const { summary } = add({ type: 'close', confirmed: true, expectedVersion: 3 });
  assert.equal(summary.sales, 375000);
  assert.equal(summary.costSold, 300000);
  assert.equal(summary.waste, 100000);
  assert.equal(summary.leftovers[0].quantity, 25000);
  assert.equal(summary.net, -35000);
  assert.throws(() => add({ type: 'expense', label: 'نقل', amount: '1', method: 'cash' }), LedgerError);
  assert.throws(() => add({ type: 'sale', date: nextDay, partyId: customer.id, items: [line('1', '50')] }), LedgerError);
  add({ type: 'settlement', date: nextDay, partyId: customer.id, amount: '500', method: 'cash' });
  add({ type: 'settlement', date: nextDay, partyId: supplier.id, amount: '500', method: 'transfer' });
  assert.equal(sale.total - sale.paid, 225000);
  assert.equal(summarizeDay(ledger, nextDay).received, 50000);
  assert.equal(summarizeDay(ledger, nextDay).paid, 50000);
  assert.equal(summarizeDay(ledger, nextDay).net, 0);
  assert.equal(ledger.closures[day].summary.net, -35000);
});

test('دفعتان من موردين، والمرتجع والتالف يحافظان على تكلفة الأعلاف', () => {
  const { ledger, add, product, supplier, line } = scenario();
  const second = add({ type: 'party', name: 'المورد الثاني', role: 'supplier' });
  add({ type: 'purchase', partyId: supplier.id, items: [line('2', '40')] });
  const purchase = add({ type: 'purchase', partyId: second.id, items: [line('3', '50')] });
  const sale = add({ type: 'sale', payment: '195', method: 'cash', items: [line('3', '65')] });
  assert.deepEqual(sale.items[0].allocations.map(part => part.cost), [8000, 5000]);
  add({ type: 'return', invoiceId: sale.id, lineId: sale.items[0].id, quantity: '1', method: 'cash', note: 'مرتجع البيع' });
  add({ type: 'return', invoiceId: purchase.id, lineId: purchase.items[0].id, quantity: '1', method: 'cash', note: 'مرتجع المورد' });
  add({ type: 'stockLoss', productId: product.id, quantity: '1', note: 'كيس تالف' });
  const summary = summarizeDay(ledger, day);
  assert.equal(summary.costSold, 8000);
  assert.equal(summary.waste, 5000);
  assert.equal(summary.stockLoss, 5000);
  assert.equal(summary.net, -5000);
  assert.equal(summary.purchases, summary.costSold + summary.waste + summary.stockLoss);
  assert.equal(summary.paid, 6500);
});

test('تجميع الكاش والبيع الآجل واحتساب كامل الشراء، مع حفظ نتيجة الإقفال', () => {
  const { ledger, add, supplier, customer } = scenario();
  add({ type: 'dailyPurchase', partyId: supplier.id, quantity: '100', amount: '4000', method: 'cash' });
  const cash = add({ type: 'cashSale', amount: '2500' });
  const credit = add({ type: 'dailyCredit', partyId: customer.id, quantity: '20', rate: '50' });
  add({ type: 'expense', label: 'نقل', amount: '100', method: 'cash' });

  const before = summarizeDay(ledger, day);
  assert.equal(before.net, -60000);
  assert.equal(before.dayCost, 400000);
  const oldReview = dayReviewVersion(ledger);
  assert.equal(add({ type: 'cashSale', amount: '3500' }).id, cash.id);
  assert.equal(ledger.entries.filter(entry => entry.type === 'cashSale').length, 1);
  assert.throws(() => add({ type: 'close', confirmed: true, expectedVersion: oldReview }), LedgerError);

  const { summary } = add({ type: 'close', confirmed: true, expectedVersion: dayReviewVersion(ledger) });
  assert.equal(summary.cashSales, 350000);
  assert.equal(summary.creditSales, 100000);
  assert.equal(summary.net, 40000);
  assert.throws(() => add({ type: 'cashSale', amount: '0' }), LedgerError);
  add({ type: 'settlement', date: nextDay, partyId: customer.id, invoiceId: credit.id, amount: '250', method: 'cash' });
  assert.equal(credit.total - credit.paid, 75000);
  assert.equal(summarizeDay(ledger, nextDay).sales, 0);
  assert.equal(summarizeDay(ledger, nextDay).dayCost, 0);
  assert.equal(ledger.closures[day].summary.net, 40000);
});
