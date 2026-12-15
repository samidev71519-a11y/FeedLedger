export const pages = {
  dashboard: { path: '/', title: 'لوحة اليوم' },
  activity: { path: '/activity', title: 'سجل الحركة' },
  reports: { path: '/reports', title: 'الأرباح والتقارير' },
  sales: { path: '/sales', title: 'المبيعات' },
  purchases: { path: '/purchases', title: 'المشتريات' },
  accounts: { path: '/accounts', title: 'العملاء والموردون' },
};

export type Page = keyof typeof pages;
