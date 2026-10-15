/**
 * Light-touch paragraph formatting for AI drafts. Never rewrites medical claims.
 * Preserve manually authored line breaks; add whitespace only to single-line prose.
 */
export function formatSuggestedReply(value) {
  const text = String(value ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text || text.includes('\n')) return text;
  if (typeof Intl.Segmenter !== 'function') return text;
  const sentences = [...new Intl.Segmenter('ko', {granularity: 'sentence'}).segment(text)]
    .map(part => part.segment.trim()).filter(Boolean);
  if (sentences.length < 3 || sentences.length > 40) return text;
  const paragraphs = [];
  for (let i = 0; i < sentences.length; i += 2) {
    paragraphs.push(sentences.slice(i, i + 2).join(' '));
  }
  return paragraphs.join('\n\n');
}
