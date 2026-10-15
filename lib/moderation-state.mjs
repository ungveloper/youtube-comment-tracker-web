/** Keep a successfully moderated comment out of saved snapshots and in-flight fetches. */
export function withoutModerated(threads, ignoredIds) {
  return threads.filter(thread => !ignoredIds.has(thread.id) && !ignoredIds.has(thread.top.id)).map(thread => {
    const replies = thread.replies.filter(reply => !ignoredIds.has(reply.id));
    return replies.length === thread.replies.length ? thread : {
      ...thread, replies, totalReplyCount: Math.max(0, thread.totalReplyCount - (thread.replies.length - replies.length)), checkedAt: Date.now(),
    };
  });
}

/** Hide a single viewer reply or the entire original-comment thread. */
export function removeModerated(threads, commentId, parentId) {
  if (!parentId) return threads.filter(thread => thread.id !== commentId && thread.top.id !== commentId);
  return threads.map(thread => {
    if (thread.id !== parentId && thread.top.id !== parentId) return thread;
    const replies = thread.replies.filter(reply => reply.id !== commentId);
    return {...thread, replies, totalReplyCount: Math.max(0, thread.totalReplyCount - (thread.replies.length - replies.length)), checkedAt: Date.now()};
  });
}
