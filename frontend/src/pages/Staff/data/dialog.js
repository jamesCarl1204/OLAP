import { useSyncExternalStore } from 'react';

let current = null;
let seq = 0;
const queue = [];
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

function next() { current = queue.shift() || null; emit(); }
function show(d) {
  return new Promise((resolve) => {
    queue.push({ ...d, id: ++seq, resolve });
    if (!current) next();
  });
}

export function closeDialog(value) {
  if (!current) return;
  current.resolve(value);
  next();
}

export const notify = (message, title = 'Notice') => show({ kind: 'alert', title, message });
export const askText = (message, { title = 'Reason required', placeholder = '', required = true } = {}) =>
  show({ kind: 'prompt', title, message, placeholder, required });

export const useDialog = () =>
  useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => current);