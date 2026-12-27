import { expect, test } from 'vitest';
import { newer } from '../src/version';

test('versions are compared as numbers', () => {
  expect(newer('1.8.1', '1.8.0')).toBe(true);
  expect(newer('1.10.0', '1.9.0')).toBe(true);
  expect(newer('1.8.0', '1.8.0')).toBe(false);
  expect(newer('1.7.9', '1.8.0')).toBe(false);
});
