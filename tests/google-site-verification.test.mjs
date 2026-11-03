import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const layout = readFileSync(new URL('../app/layout.tsx', import.meta.url), 'utf8');
const expected = 'P0E1G7l2QmI9JwYHJoroaLCu18-RMdDf-AYEitdo-KQ';

test('Next.js Metadata emits the exact Search Console verification code', () => {
  assert.ok(layout.includes(`verification:{google:'${expected}'}`));
  assert.ok(layout.includes("import type {Metadata} from 'next'"));
});

test('Google verification does not depend on Vercel env or leak into client code', () => {
  assert.doesNotMatch(layout, /process\.env\.GOOGLE_SITE_VERIFICATION/);
  assert.doesNotMatch(layout, /'use client'/);
  assert.equal((layout.match(/verification:/g) ?? []).length, 1);
});
