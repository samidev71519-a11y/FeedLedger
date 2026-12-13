const methods = ['cash', 'transfer', 'card'];

export function summarizeDay(state, date) {
  const entries = state.entries.filter(entry => entry.date === date);
  const totals = { sales: 0, purchases: 0, openingStock: 0, expenses: 0, costSold: 0, stockLoss: 0, received: 0, paid: 0 };
  const cashByMethod = Object.fromEntries(methods.map(key => [key, { received: 0, paid: 0 }]));
  const leftovers = [];
  for (const entry of entries) {
    if (entry.type === 'sale') {
      totals.sales += entry.total - entry.returned;
      totals.costSold += entry.items.reduce((sum, line) => sum + line.cost - line.returnedCost, 0);
    }
    if (entry.type === 'purchase' || entry.type === 'openingStock') {
      totals[entry.type === 'purchase' ? 'purchases' : 'openingStock'] += entry.total - entry.returned;
      for (const line of entry.items) {
        if (line.remaining) leftovers.push({ invoice: entry.number, partyId: entry.partyId, productId: line.productId, quantity: line.remaining, cost: line.remainingCost });
      }
    }
    if (entry.type === 'expense') totals.expenses += entry.total;
    if (entry.type === 'stockLoss') totals.stockLoss += entry.total;
    if (entry.flow && entry.payment) {
      totals[entry.flow] += entry.payment;
      cashByMethod[entry.method][entry.flow] += entry.payment;
    }
  }
  const waste = leftovers.reduce((sum, line) => sum + line.cost, 0);
  const gross = totals.sales - totals.costSold;
  return { ...totals, gross, waste, net: gross - waste - totals.stockLoss - totals.expenses, leftovers, cashByMethod };
}


