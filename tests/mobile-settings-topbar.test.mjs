import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path=>readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('mobile nav has exactly four content links and excludes settings',()=>{
 const shell=read('components/shell.tsx');
 const sidebarStart=shell.indexOf('<nav className="sidebar-nav"');
 assert.ok(sidebarStart>=0,'sidebar navigation must exist');
 const sidebarEnd=shell.indexOf('</nav>',sidebarStart);
 assert.ok(sidebarEnd>sidebarStart,'sidebar navigation must close');
 const navigation=shell.slice(sidebarStart,sidebarEnd);
 const links=[...navigation.matchAll(/<Link href="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(links,['/','/unanswered','/videos','/answered']);
 assert.doesNotMatch(navigation,/mobile-settings-link|href="\/settings"/);
});

test('mobile settings icon is to the right of refresh and uses previous-page handler',()=>{
 const shell=read('components/shell.tsx');
 const topbar=shell.slice(shell.indexOf('<header className="topbar">'),shell.indexOf('</header>'));
 const refresh=topbar.indexOf('onClick={()=>void t.refresh()}');
 const settings=topbar.indexOf('<Link href="/settings"');
 assert.ok(refresh>-1&&settings>refresh,'settings must follow refresh in header');
 assert.match(topbar,/className=\{route==='\/settings'\?'mobile-topbar-settings active':'mobile-topbar-settings'\}/);
 assert.match(topbar,/onClick=\{onSettingsClick\}><Settings size=\{18\} aria-hidden="true"\/><\/Link>/);
 assert.match(topbar,/aria-label=\{route==='\/settings'\?'이전 화면으로 돌아가기':'설정'\}/);
 const links=[...shell.matchAll(/<Link href="\/settings"/g)];
 assert.equal(links.length,2,'desktop channel settings + mobile topbar settings');
});

test('mobile CSS shows topbar settings while preserving desktop gear and fitting four dock links',()=>{
 const css=read('app/globals.css');
 assert.match(css,/\.mobile-topbar-settings\{display:none\}/);
 assert.match(css,/@media\(max-width:720px\)\{\s*\.mobile-topbar-settings\{display:inline-flex/);
 assert.match(css,/\.topbar-actions\{gap:8px;flex-shrink:0\}/);
 assert.match(css,/\.sidebar-nav \.nav-link\{flex:1 1 0;min-width:0/);
 assert.match(css,/\.mobile-brand\{flex:1 1 auto;min-width:0/);
 assert.match(css,/\.channel-settings-pill\{/);
});

test('mobile patch retains the latest YouTube recheck regression assertion',()=>{
 const settings=read('tests/settings-return-and-quota.test.mjs');
 assert.match(settings,/quotaUnits:number/);
 assert.match(settings,/mobile-topbar-settings active/);
 assert.doesNotMatch(settings,/mobile-settings-link selected/);
});
