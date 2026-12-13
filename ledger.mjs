import { dayReviewVersion, summarizeDay } from './public/reports.mjs';
export { summarizeDay };

export class LedgerError extends Error {}
const requireValue = (condition, message) => { if (!condition) throw new LedgerError(message); };
const name = (value, message) => {
  requireValue(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 120, message);
  return value.trim();
};
const amount = (input, label, scale = 100, minimum = 0) => {
  const value = String(input ?? '').trim();
  const digits = scale === 100 ? 2 : 3;
  requireValue(new RegExp(`^\\d{1,8}(\\.\\d{1,${digits}})?$`).test(value), `أدخل ${label} بصيغة رقمية صحيحة.`);
  const result = Math.round(Number(value) * scale);
  requireValue(result >= minimum && result <= 100_000_000, `تحقق من ${label}.`);
  return result;
};
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const validDate = value => typeof value === 'string' && datePattern.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date());
export const emptyLedger = () => ({ version: 1, products: [], parties: [], entries: [], closures: {} });
const methods = ['cash', 'transfer', 'card'];
const portion = (total, quantity, original) => Number((BigInt(total) * BigInt(quantity) * 2n + BigInt(original)) / (BigInt(original) * 2n));
function method(value) {
  requireValue(methods.includes(value), 'اختر طريقة الدفع.');
  return value;
}

function allocateStock(state, date, productId, quantity) {
  const batches = state.entries.filter(entry => entry.date === date && ['purchase', 'openingStock'].includes(entry.type))
    .flatMap(entry => entry.items.filter(line => line.productId === productId));
  const product = state.products.find(item => item.id === productId);
  requireValue(batches.reduce((sum, batch) => sum + batch.remaining, 0) >= quantity, `الكمية المتاحة اليوم غير كافية لصنف ${product.name}.`);
  const allocations = [];
  for (const batch of batches) {
    if (!quantity) break;
    const taken = Math.min(batch.remaining, quantity);
    if (!taken) continue;
    const cost = portion(batch.remainingCost, taken, batch.remaining);
    batch.remaining -= taken;
    batch.remainingCost -= cost;
    allocations.push({ batchId: batch.id, quantity: taken, cost });
    quantity -= taken;
  }
  return allocations;
}

const outstanding = invoice => invoice.total - invoice.returned - invoice.paid;

export function applyAction(state, action, actor, limit = today()) {
  requireValue(action && typeof action === 'object', 'العملية غير صالحة.');
  const record = { id: crypto.randomUUID(), type: action.type, createdAt: new Date().toISOString(), actor };
  if (action.type === 'product') {
    record.name = name(action.name, 'أدخل اسم الصنف.');
    record.unit = name(action.unit, 'أدخل وحدة القياس.');
    requireValue(!state.products.some(item => item.name === record.name), 'اسم الصنف مستخدم بالفعل.');
    state.products.push(record);
    return record;
  }
  if (action.type === 'party') {
    requireValue(['customer', 'supplier'].includes(action.role), 'اختر نوع الحساب.');
    record.name = name(action.name, 'أدخل اسم العميل أو المورد.');
    record.role = action.role;
    record.phone = String(action.phone ?? '').trim().slice(0, 40);
    requireValue(!state.parties.some(item => item.role === record.role && item.name === record.name), 'الاسم مستخدم بالفعل لنوع الحساب نفسه.');
    state.parties.push(record);
    return record;
  }

  const date = action.date;
  requireValue(validDate(date) && date <= limit, 'اختر تاريخًا صالحًا لا يتجاوز اليوم.');
  requireValue(!state.closures[date], 'هذا اليوم مقفل. اختر يومًا مفتوحًا.');
  record.date = date;
  record.number = state.entries.length + 1;
  record.note = String(action.note ?? '').trim().slice(0, 240);
  if (action.type === 'close') {
    requireValue(action.confirmed === true, 'أكّد مراجعة الكميات المتبقية قبل الإقفال.');
    requireValue(action.expectedVersion === dayReviewVersion(state), 'تغيّرت حركة الدفتر. راجع الأرقام المحدثة قبل الإقفال.');
    const summary = summarizeDay(state, date);
    const closure = { ...record, summary };
    state.closures[date] = closure;
    return closure;
  }

  if (action.type === 'cashSale') {
    const total = amount(action.amount, 'إجمالي البيع الكاش');
    const previous = state.entries.find(entry => entry.type === 'cashSale' && entry.date === date);
    if (previous) {
      if (previous.total !== total) {
        previous.total = total;
        previous.payment = total;
        previous.revision = (previous.revision ?? 0) + 1;
      }
      return previous;
    }
    Object.assign(record, { total, payment: total, method: 'cash', flow: 'received' });
  } else if (action.type === 'dailyPurchase' || action.type === 'dailyCredit') {
    const credit = action.type === 'dailyCredit';
    const party = state.parties.find(item => item.id === action.partyId && item.role === (credit ? 'customer' : 'supplier'));
    requireValue(party, credit ? 'اختر العميل.' : 'اختر المورد.');
    record.partyId = party.id;
    record.quantity = amount(action.quantity, 'عدد حلق القضب', 1000, 1);
    if (credit) {
      record.rate = amount(action.rate, 'سعر الحلقة', 100, 1);
      record.total = portion(record.rate, record.quantity, 1000);
      requireValue(record.total > 0 && record.total <= 100_000_000, 'تحقق من إجمالي البيع الآجل.');
      record.payment = 0;
    } else {
      record.total = amount(action.amount, 'إجمالي الشراء', 100, 1);
      record.payment = action.payment === '' || action.payment == null ? record.total : amount(action.payment, 'المدفوع للمورد');
      requireValue(record.payment <= record.total, 'المبلغ المدفوع يتجاوز إجمالي الشراء.');
      if (record.payment) {
        record.method = method(action.method);
        record.flow = 'paid';
      }
    }
    if (action.dueDate) {
      requireValue(validDate(action.dueDate) && action.dueDate >= date, 'اختر تاريخ استحقاق يوافق تاريخ الحركة أو يأتي بعده.');
      record.dueDate = action.dueDate;
    }
    record.paid = record.payment;
    record.returned = 0;
  } else if (['sale', 'purchase', 'openingStock'].includes(action.type)) {
    const isSale = action.type === 'sale';
    const opening = action.type === 'openingStock';
    const party = state.parties.find(item => item.id === action.partyId && item.role === (isSale ? 'customer' : 'supplier'));
    requireValue(opening || isSale || party, 'اختر المورد.');
    requireValue(!action.partyId || party, 'الحساب المحدد غير صالح.');
    record.partyId = party?.id;
    requireValue(Array.isArray(action.items) && action.items.length > 0 && action.items.length <= 50, 'أضف من بند واحد إلى 50 بندًا.');
    record.items = action.items.map(item => {
      requireValue(item && state.products.some(product => product.id === item.productId), 'اختر صنفًا صالحًا لكل بند.');
      const quantity = amount(item.quantity, 'الكمية', 1000, 1);
      const rate = amount(item.rate, 'سعر الوحدة');
      const subtotal = portion(rate, quantity, 1000);
      const discount = isSale ? amount(item.discount || '0', 'الخصم') : 0;
      requireValue(discount <= subtotal && subtotal <= 100_000_000, 'تحقق من قيمة البند والخصم.');
      const total = subtotal - discount;
      const line = { id: crypto.randomUUID(), productId: item.productId, quantity, rate, discount, total, returnedQuantity: 0, returnedValue: 0, returnedCost: 0 };
      if (isSale) {
        line.allocations = allocateStock(state, date, item.productId, quantity);
        line.cost = line.allocations.reduce((sum, part) => sum + part.cost, 0);
      } else {
        line.remaining = quantity;
        line.remainingCost = total;
      }
      return line;
    });
    record.total = record.items.reduce((sum, line) => sum + line.total, 0);
    record.returned = 0;
    record.payment = opening ? 0 : amount(action.payment || '0', 'الدفعة');
    requireValue(record.payment <= record.total, 'الدفعة تتجاوز قيمة الفاتورة.');
    requireValue(opening || record.payment === record.total || party, 'البيع الآجل يتطلب اختيار عميل.');
    record.paid = record.payment;
    if (record.payment) {
      record.method = method(action.method);
      record.flow = isSale ? 'received' : 'paid';
    }
    if (!opening && action.dueDate) {
      requireValue(validDate(action.dueDate) && action.dueDate >= date, 'تاريخ الاستحقاق يجب أن يوافق تاريخ الفاتورة أو يأتي بعده.');
      record.dueDate = action.dueDate;
    }
  } else if (action.type === 'openingDebt') {
    const party = state.parties.find(item => item.id === action.partyId);
    requireValue(party, 'اختر حسابًا صالحًا.');
    if (action.dueDate) requireValue(validDate(action.dueDate), 'أدخل تاريخ استحقاق صالحًا.');
    record.partyId = party.id;
    record.dueDate = action.dueDate || undefined;
    record.total = amount(action.amount, 'الرصيد الافتتاحي', 100, 1);
    record.paid = 0;
    record.returned = 0;
  } else if (action.type === 'openingCash') {
    requireValue(!state.entries.some(entry => entry.type === 'openingCash'), 'رُصد رصيد الصندوق الافتتاحي بالفعل.');
    record.total = amount(action.amount, 'رصيد الصندوق');
  } else if (action.type === 'expense') {
    record.label = name(action.label, 'أدخل وصف المصروف.');
    record.total = amount(action.amount, 'قيمة المصروف', 100, 1);
    record.payment = record.total;
    record.method = method(action.method);
    record.flow = 'paid';
  } else if (action.type === 'stockLoss') {
    requireValue(state.products.some(item => item.id === action.productId), 'اختر صنفًا صالحًا.');
    record.productId = action.productId;
    record.quantity = amount(action.quantity, 'كمية التالف', 1000, 1);
    record.note = name(action.note, 'أدخل سبب تسجيل التالف.');
    record.allocations = allocateStock(state, date, record.productId, record.quantity);
    record.total = record.allocations.reduce((sum, part) => sum + part.cost, 0);
  } else if (action.type === 'settlement') {
    const party = state.parties.find(item => item.id === action.partyId);
    requireValue(party, 'اختر حسابًا صالحًا.');
    record.partyId = party.id;
    record.payment = amount(action.amount, 'قيمة الدفعة', 100, 1);
    record.total = record.payment;
    record.method = method(action.method);
    record.flow = party.role === 'customer' ? 'received' : 'paid';
    const invoices = state.entries.filter(entry => entry.partyId === party.id && entry.date <= date
      && ['sale', 'purchase', 'openingDebt', 'dailyCredit', 'dailyPurchase'].includes(entry.type) && outstanding(entry) > 0
      && (!action.invoiceId || action.invoiceId === entry.id))
      .sort((a, b) => a.date.localeCompare(b.date) || a.number - b.number);
    requireValue(invoices.reduce((sum, entry) => sum + outstanding(entry), 0) >= record.payment, 'قيمة الدفعة تتجاوز الرصيد المتاح لتسديده.');
    let remaining = record.payment;
    record.applied = [];
    for (const invoice of invoices) {
      if (!remaining) break;
      const paid = Math.min(outstanding(invoice), remaining);
      invoice.paid += paid;
      remaining -= paid;
      record.applied.push({ invoiceId: invoice.id, amount: paid });
    }
  } else if (action.type === 'return') {
    const invoice = state.entries.find(entry => entry.id === action.invoiceId && entry.date === date
      && ['sale', 'purchase'].includes(entry.type));
    requireValue(invoice, 'اختر فاتورة بيع أو شراء من اليوم المفتوح نفسه.');
    const line = invoice.items.find(item => item.id === action.lineId);
    requireValue(line, 'اختر بندًا من الفاتورة.');
    const quantity = amount(action.quantity, 'كمية المرتجع', 1000, 1);
    const isSale = invoice.type === 'sale';
    const unreturned = line.quantity - line.returnedQuantity;
    requireValue(quantity <= (isSale ? unreturned : line.remaining), 'كمية المرتجع تتجاوز الكمية المتاحة للإرجاع.');
    const value = isSale ? portion(line.total - line.returnedValue, quantity, unreturned)
      : portion(line.remainingCost, quantity, line.remaining);
    record.note = name(action.note, 'أدخل سبب المرتجع.');
    record.partyId = invoice.partyId;
    record.invoiceId = invoice.id;
    record.productId = line.productId;
    record.quantity = quantity;
    record.total = value;
    record.payment = Math.max(0, value - outstanding(invoice));
    if (record.payment) {
      record.method = method(action.method);
      record.flow = isSale ? 'paid' : 'received';
    }
    if (isSale) {
      let remaining = quantity;
      for (const part of [...line.allocations].reverse()) {
        if (!remaining) break;
        const restored = Math.min(remaining, part.quantity);
        if (!restored) continue;
        const batch = state.entries.flatMap(entry => entry.items ?? []).find(item => item.id === part.batchId);
        const cost = portion(part.cost, restored, part.quantity);
        batch.remaining += restored;
        batch.remainingCost += cost;
        part.quantity -= restored;
        part.cost -= cost;
        line.returnedCost += cost;
        remaining -= restored;
      }
    } else {
      line.remaining -= quantity;
      line.remainingCost -= value;
    }
    invoice.paid -= record.payment;
    invoice.returned += value;
    line.returnedValue += value;
    line.returnedQuantity += quantity;
  } else {
    throw new LedgerError('نوع العملية غير معروف.');
  }
  state.entries.push(record);
  return record;
}

