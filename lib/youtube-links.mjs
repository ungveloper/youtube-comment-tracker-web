export function channelUrl(author, channelId) {
  const name = author?.trim() || '';
  if (/^@[\p{L}\p{N}\p{M}_.·-]+$/u.test(name)) {
    return 'https://www.youtube.com/@' + encodeURIComponent(name.slice(1));
  }
  return channelId && /^[\w-]+$/.test(channelId)
    ? 'https://www.youtube.com/channel/' + channelId
    : null;
}
