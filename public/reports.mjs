const methods = ['cash', 'transfer', 'card'];

export function dayReviewVersion(state) {
  return state.entries.reduce((version, entry) => version + (entry.revision ?? 0), state.entries.length);
}

export function summarizeDay(state, date) {
  const entries = state.entries.filter(entry => entry.date === date);
  const totals = { sales: 0, cashSales: 0, creditSales: 0, purchases: 0, openingStock: 0, expenses: 0, costSold: 0, stockLoss: 0, received: 0, paid: 0 };
  const cashByMethod = Object.fromEntries(methods.map(key => [key, { received: 0, paid: 0 }]));
  const leftovers = [];
  for (const entry of entries) {
    if (entry.type === 'sale') {
      const sales = entry.total - entry.returned;
      const immediate = Math.min(entry.payment ?? 0, sales);
      totals.sales += sales;
      if (entry.method === 'cash') totals.cashSales += immediate;
      totals.creditSales += sales - immediate;
      totals.costSold += entry.items.reduce((sum, line) => sum + line.cost - line.returnedCost, 0);
    }
    if (entry.type === 'cashSale') {
      totals.sales += entry.total;
      totals.cashSales += entry.total;
    }
    if (entry.type === 'dailyCredit') {
      const sales = entry.total - entry.returned;
      totals.sales += sales;
      totals.creditSales += sales;
    }
    if (entry.type === 'dailyPurchase') totals.purchases += entry.total - entry.returned;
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
  const dayCost = totals.purchases + totals.openingStock;
  return { ...totals, gross, waste, dayCost, net: totals.sales - dayCost - totals.expenses, leftovers, cashByMethod };
}


