import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hasChannelReply,latestOwnReplyAt,formatCount} from '../lib/comment-views.mjs';
const channel='owner';
const thread={replies:[{authorChannelId:'owner',publishedAt:'2026-09-10T00:00:00Z',text:'감사합니다.'},{authorChannelId:'viewer',publishedAt:'2026-09-12T00:00:00Z',text:'추가 질문입니다.'}]};
test('My Replies keeps threads that reopened after a new viewer follow-up',()=>{assert.equal(hasChannelReply(thread,channel),true);});
test('Only actual channel answers qualify for My Replies',()=>{assert.equal(hasChannelReply({replies:[{authorChannelId:'viewer'}]},channel),false);assert.equal(hasChannelReply(thread,'other'),false);});
test('Most recent own reply timestamp is used for My Replies ordering',()=>{assert.equal(latestOwnReplyAt({...thread,replies:[...thread.replies,{authorChannelId:'owner',publishedAt:'2026-10-11T00:00:00Z'}]},channel),'2026-10-11T00:00:00Z');});
test('All count badges and toasts use comma-grouped numbers',()=>{assert.equal(formatCount(2830),'2,830');assert.equal(formatCount(1250090),'1,250,090');});
