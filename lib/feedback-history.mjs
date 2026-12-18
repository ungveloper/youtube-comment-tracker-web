// The newest result owns the thread's log, even when an older draft is selected.
// A legacy report may be clipped, so never turn it into an instruction.
export function feedbackLog(history) {
  return history.at(-1)?.feedbackLog ?? [];
}

export function appendFeedback(log, feedback) {
  const entry=feedback.trim();
  return entry ? [...log,entry] : log;
}

export function validFeedback(log, feedback) {
  if(!Array.isArray(log) || typeof feedback!=='string' || feedback.length>1200) return false;
  let size=feedback.trim().length;
  let separate=size>0;
  for(const entry of log){
    if(typeof entry!=='string'||!entry.trim()||entry.length>1200) return false;
    size+=entry.length+(separate?1:0);
    separate=true;
    if(size>16000) return false;
  }
  return true;
}
