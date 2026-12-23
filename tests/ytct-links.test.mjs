import test from 'node:test';
import assert from 'node:assert/strict';
import {channelUrl} from '../lib/youtube-links.mjs';

test('Korean and English YouTube handles open as one encoded path',()=>{
  assert.equal(channelUrl('@구독자1000명언제','UC123'),'https://www.youtube.com/@%EA%B5%AC%EB%8F%85%EC%9E%901000%EB%AA%85%EC%96%B8%EC%A0%9C');
  assert.equal(channelUrl('@user-2.x_3',''),'https://www.youtube.com/@user-2.x_3');
});
test('ordinary display names use channel IDs and missing channels remain plain text',()=>{
  assert.equal(channelUrl('이름','UC_123-x'),'https://www.youtube.com/channel/UC_123-x');
  assert.equal(channelUrl('이름 없음',''),null);
  assert.equal(channelUrl('@bad/handle','../'),null);
});
