/** A thread belongs in My Replies if this channel ever posted a response, even if reopened. */
export function hasChannelReply(thread, channelId) {
  return Boolean(channelId && thread?.replies?.some(reply => reply.authorChannelId === channelId));
}
/** My Replies sort by when this channel most recently answered, not the original upload. */
export function latestOwnReplyAt(thread, channelId) {
  const dates=(thread?.replies || []).filter(r=>r.authorChannelId===channelId).map(r=>r.publishedAt);
  return dates.length?dates.sort().at(-1):'';
}
/** Group thousands, including newly discovered comment counts. */
export function formatCount(value) {return Number(value||0).toLocaleString('ko-KR');}
