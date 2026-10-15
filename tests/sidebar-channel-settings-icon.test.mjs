import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

test('Channel settings uses a single icon link in the former status icon position', () => {
  const shell = read('components/shell.tsx');
  const css = read('app/globals.css');
  const profile = shell.slice(shell.indexOf('className="sidebar-channel"'), shell.indexOf('<nav className="sidebar-nav"'));
  assert.match(profile, /<Link href="\/settings"[^>]*aria-label=\{route===.*?[^>]*onClick=\{onSettingsClick\}><Settings size=\{18\} aria-hidden="true"\/><\/Link>/);
  assert.doesNotMatch(profile, /<CheckCircle2/);
  assert.doesNotMatch(profile, /<Settings[^>]*\/> 설정/);
  assert.match(css, /\.channel-settings-pill\{[^}]*margin-left:auto;[^}]*width:36px;height:36px/);
  assert.match(css, /\.channel-settings-pill:focus-visible/);
});

test('Application icon SVGs are rendered through lucide-react, not inline SVG markup', () => {
  function sourceFiles(dir) {
    const out = [];
    for (const entry of readdirSync(new URL(dir, root), { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) out.push(...sourceFiles(path));
      else if (/\.(tsx|jsx)$/.test(entry.name)) out.push(path);
    }
    return out;
  }
  const sources = [...sourceFiles('app'), ...sourceFiles('components')];
  for (const path of sources) assert.doesNotMatch(read(path), /<svg\b/i, `Unexpected raw SVG in ${path}`);
  assert.match(read('components/shell.tsx'), /from 'lucide-react'/);
});
