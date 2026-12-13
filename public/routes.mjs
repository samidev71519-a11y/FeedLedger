export const pagePaths = Object.freeze({
  dashboard: '/',
  sales: '/sales',
  purchases: '/purchases',
  inventory: '/inventory',
  accounts: '/accounts',
  activity: '/activity',
  reports: '/reports',
  settings: '/settings'
});

const pagesByPath = new Map(Object.entries(pagePaths).map(([page, path]) => [path, page]));
export const pageForPath = path => pagesByPath.get(path);
