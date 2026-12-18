import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// The Next.js CLI must not interrupt automated local builds with agent upgrade prompts.
test('Next.js upgrade reminder is explicitly disabled in project configuration',()=>{
  const source=readFileSync(new URL('../next.config.ts',import.meta.url),'utf8');
  assert.match(source,/experimental\s*:\s*\{\s*agentUpgrade\s*:\s*false\s*\}/);
});

test('Next.js and eslint-config-next use the same patched 16.5.2 release',()=>{
  const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
  assert.equal(pkg.dependencies.next,'16.5.2');
  assert.equal(pkg.devDependencies['eslint-config-next'],'16.5.2');
});
