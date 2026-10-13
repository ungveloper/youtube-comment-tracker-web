import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const dashboard=readFileSync(new URL('../components/dashboard.tsx',import.meta.url),'utf8');
const threadCard=readFileSync(new URL('../components/thread-card.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');

test('Dashboard is centered with a 1024px max width, not stretched full-width',()=>{
 assert.match(css,/\.page-area\s*\{\s*width:100%;\s*max-width:64rem;\s*margin-inline:auto;/);
});

test('Search is structurally separate from a grouped set of filters',()=>{
 assert.match(dashboard,/className="toolbar toolbar-grouped"/);
 assert.match(dashboard,/className="filter-group" role="group" aria-label="댓글 필터와 정렬"/);
 assert.match(css,/\.toolbar-grouped \.filter-group\s*\{[^}]*gap:8px/);
});

test('Bulk sequential AI action is visually primary but retains safeguards',()=>{
 assert.match(dashboard,/className="bulk-ai-primary"/);
 assert.match(dashboard,/disabled=\{Boolean\(bulkState\?\.running\)/);
 assert.match(dashboard,/ids=visibleBatch\(filteredThreads,visibleThreads\)/);
 assert.match(css,/\.bulk-ai-toolbar \.bulk-ai-primary\s*\{[^}]*background:#d72c41/);
});

test('Thread cards display video thumbnails and side panel hides duplicated video context',()=>{
 assert.match(threadCard,/hideVideoInfo\?:boolean/);
 assert.match(threadCard,/!hideVideoInfo&&<div className="thread-video"/);
 assert.match(threadCard,/className="thread-video-thumbnail"/);
 assert.match(threadCard,/video\?\.thumbnail\|\|`https:\/\/i\.ytimg\.com/);
 assert.match(dashboard,/video=\{selectedVideo\} hideVideoInfo onSubmitted/);
});

test('Reply composer has a distinct background and a readable header',()=>{
 assert.match(threadCard,/className="reply-composer-heading"/);
 assert.match(css,/\.reply-composer\s*\{[^}]*background:#f6f8fc;[^}]*border:1px solid #dce4ee/);
});
