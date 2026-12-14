import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

const riyadh = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' });
export const today = () => riyadh.format(new Date());
export const dateKey = (date: Date) => date.toISOString().slice(0, 10);
export const dateOnly = (value: string) => new Date(value + 'T00:00:00Z');
const dateInput = z.iso.date({ error: 'اختر تاريخًا صالحًا.' }).refine(value => value >= '0001-01-01', 'اختر تاريخًا صالحًا.');
export const pastDate = dateInput.refine(value => value <= today(), 'اختر تاريخًا لا يتجاوز اليوم.').transform(dateOnly);

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException(result.error.issues[0]?.message ?? 'تحقق من بيانات العملية.');
  }
  return result.data;
}

const digits = (value: string) => value
  .replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) & 15))
  .replace('٫', '.');

function fixedPoint(label: string, places: number, minimum: bigint) {
  return z.string({ error: 'أدخل ' + label + '.' }).trim().transform(digits)
    .refine(value => new RegExp('^\\d{1,8}(\\.\\d{1,' + places + '})?$').test(value), 'أدخل ' + label + ' بصيغة رقمية صحيحة.')
    .transform(value => {
      const [whole, fraction = ''] = value.split('.');
      return BigInt(whole + fraction.padEnd(places, '0'));
    })
    .refine(value => value >= minimum && value <= 100_000_000n, 'تحقق من ' + label + '.');
}

const amount = (label: string, minimum = 1n) => fixedPoint(label, 2, minimum);
const quantity = fixedPoint('عدد حلق القضب', 3, 1n).transform(Number);
const requiredText = (label: string) => z.string({ error: 'أدخل ' + label + '.' }).trim().min(1, 'أدخل ' + label + '.').max(120, 'الحد الأقصى ١٢٠ حرفًا.');
const partyId = z.uuid({ error: 'اختر حسابًا صالحًا.' });
const method = z.enum(['cash', 'transfer', 'card'], { error: 'اختر طريقة الدفع.' }).default('cash');
const info = { date: pastDate, note: z.string().trim().max(240).optional() };
const invoice = { ...info, partyId, quantity, dueDate: dateInput.transform(dateOnly).optional() };

export const partyInput = z.strictObject({
  name: requiredText('اسم الحساب'),
  role: z.enum(['customer', 'supplier'], { error: 'اختر نوع الحساب.' }),
  phone: z.string().trim().max(40).optional(),
});

export const actionInput = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('purchase'), ...invoice, amount: amount('إجمالي الشراء'), payment: amount('المدفوع للمورد', 0n).optional(), method }),
  z.strictObject({ type: z.literal('cash'), ...info, amount: amount('إجمالي الكاش', 0n) }),
  z.strictObject({ type: z.literal('credit'), ...invoice, rate: amount('سعر الحلقة') }),
  z.strictObject({ type: z.literal('expense'), ...info, label: requiredText('وصف المصروف'), amount: amount('قيمة المصروف'), method }),
  z.strictObject({ type: z.literal('settlement'), ...info, partyId, amount: amount('قيمة الدفعة'), method, invoiceNumber: z.int().positive().optional() }),
  z.strictObject({
    type: z.literal('close'), date: pastDate,
    confirmed: z.literal(true, { error: 'أكّد مراجعة نتيجة اليوم قبل الإقفال.' }),
    expectedRevision: z.int().nonnegative(),
  }),
], { error: 'تحقق من بيانات العملية.' });

export const accountInput = partyId;
export const monthInput = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'اختر شهرًا صالحًا.')
  .refine(value => value >= '0001-01' && value <= today().slice(0, 7), 'اختر شهرًا صالحًا لا يتجاوز الشهر الحالي.');

export type Action = z.output<typeof actionInput>;
