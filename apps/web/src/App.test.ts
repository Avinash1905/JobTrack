import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App bootstrap', () => {
  it('exports root App component', () => {
    expect(typeof App).toBe('function');
  });
});
