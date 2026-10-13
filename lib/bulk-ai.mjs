/**
 * Snapshot only the IDs actually rendered by the waiting list at click time.
 * Later newly synced threads or comments on another page cannot be added to it.
 */
export function visibleBatch(items, limit) {
  return items.slice(0, Math.max(0, Math.trunc(limit) || 0)).map(item => item.id);
}

/**
 * Run one AI request at a time in UI order; skip existing suggestions and stop
 * after a failure or explicit cancellation. Only suggestions, never YouTube posts.
 */
export async function runBatch(ids, generate, isCancelled, onProgress) {
  let progress = {total: ids.length, processed: 0, created: 0, skipped: 0, failed: 0, running: true, cancelled: false};
  onProgress(progress);
  for (const id of ids) {
    if (isCancelled()) break;
    let outcome;
    try { outcome = await generate(id); }
    catch { outcome = 'failed'; }
    progress = {
      ...progress,
      processed: progress.processed + 1,
      created: progress.created + (outcome === 'created' ? 1 : 0),
      skipped: progress.skipped + (outcome === 'skipped' ? 1 : 0),
      failed: progress.failed + (outcome === 'created' || outcome === 'skipped' ? 0 : 1),
    };
    onProgress(progress);
    if (progress.failed) break;
  }
  return {...progress, running: false, cancelled: isCancelled() || progress.failed > 0};
}
