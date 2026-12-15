const riyadh = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' });
export const today = () => riyadh.format(new Date());
export const dateKey = (date: Date) => date.toISOString().slice(0, 10);
export const dateOnly = (value: string) => new Date(value + 'T00:00:00Z');
