'use client';

import type { ComponentProps } from 'react';

/** Keep native date selection and validation, with the whole field opening the picker. */
export default function DateInput({ onClick, onKeyDown, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  function open(input: HTMLInputElement) {
    try {
      if (typeof input.showPicker !== 'function') return false;
      input.showPicker();
      return true;
    } catch { return false; } // Retain the browser's own interaction when unsupported.
  }
  return <input {...props} type="date" onClick={event => {
    onClick?.(event);
    if (!event.defaultPrevented) open(event.currentTarget);
  }} onKeyDown={event => {
    onKeyDown?.(event);
    if (!event.defaultPrevented && (event.key === 'Enter' || event.key === 'ArrowDown')) {
      if (open(event.currentTarget)) event.preventDefault();
    }
  }} />;
}
