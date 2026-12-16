import type { ChangeEvent, ComponentProps } from 'react';
import { ungroupDecimalInput } from './format';

function formatInput(event: ChangeEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const { value, selectionStart } = input;
  const ungrouped = ungroupDecimalInput(value);
  if (!/^\d*(?:\.\d*)?$/.test(ungrouped)) return ungrouped;

  const [whole, fraction] = ungrouped.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formatted = fraction === undefined ? grouped : grouped + '.' + fraction;
  if (formatted === value) return ungrouped;

  // Keep the cursor next to the same digit when grouping changes.
  const offset = ungroupDecimalInput(value.slice(0, selectionStart ?? value.length)).length;
  let cursor = 0;
  let characters = 0;
  while (cursor < formatted.length && characters < offset) {
    if (formatted[cursor] !== ',') characters++;
    cursor++;
  }
  if ((event.nativeEvent as InputEvent).inputType === 'deleteContentForward' && formatted[cursor] === ',') cursor++;

  input.value = formatted;
  input.setSelectionRange(cursor, cursor);
  return ungrouped;
}

export type GroupedDecimalInputProps = Pick<ComponentProps<'input'>, 'name' | 'required' | 'defaultValue' | 'placeholder' | 'aria-describedby'> & {
  onValueChange?: (value: string) => void;
};

export function GroupedDecimalInput({ onValueChange, ...props }: GroupedDecimalInputProps) {
  return <input {...props} className="form-control" inputMode="decimal" onChange={event => {
    const value = formatInput(event);
    onValueChange?.(value);
  }} />;
}
