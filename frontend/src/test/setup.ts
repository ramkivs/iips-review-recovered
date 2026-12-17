import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom does not implement window.open — it logs "Not implemented" on every call, and the
// valuation panel opens a placeholder result window on each press. Default the stub to a
// blocked window (null) so tests exercise the documented fallback (in-window navigation);
// tests that need the new-window path override it with vi.spyOn(window, 'open').
// (Node-environment suites load this setup too — `window` does not exist there.)
if (typeof window !== 'undefined') {
  window.open = vi.fn(() => null) as unknown as Window['open'];
}

afterEach(() => {
  cleanup();
});
