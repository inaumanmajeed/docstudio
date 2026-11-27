import type { JsonValue } from '../json.js';

export const INVOICE: JsonValue = {
  invoice: { number: 'INV-1001', date: '2026-11-27', taxRate: 0.1, discount: 5, notes: '' },
  customer: { name: 'John Doe', address: 'New York' },
  items: [
    { name: 'Product A', quantity: 2, price: 100 },
    { name: 'Product B', quantity: 3, price: 100.333 },
    { name: 'Service C', quantity: 1, price: '49.99' },
    { name: 'Missing price', quantity: 4 },
  ],
  allergies: [],
};
