import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Unmount what each test rendered (Testing Library only does this automatically with Vitest globals).
afterEach(cleanup);
