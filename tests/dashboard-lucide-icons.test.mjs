import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const dashboard=readFileSync(new URL('../components/dashboard.tsx',import.meta.url),'utf8');

test('dashboard renders video ChevronRight only when imported from lucide-react',()=>{
  const imported=dashboard.match(/import\s*\{([^}]+)\}\s*from\s*['"]lucide-react['"]/);
  assert.ok(imported,'lucide-react named imports must exist');
  assert.match(dashboard,/<ChevronRight\b/,'video thumbnail uses ChevronRight');
  const importedNames=imported[1].split(',').map(item=>item.trim().split(/\s+as\s+/).pop());
  assert.ok(importedNames.includes('ChevronRight'),'ChevronRight must be imported, not only used');
});
