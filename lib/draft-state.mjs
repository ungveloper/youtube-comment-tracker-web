import {formatSuggestedReply} from './reply-format.mjs';

// The editor text may change on every keystroke. Only explicitly choosing
// an AI version can change the reference used for the next successful post.
export function aiVersion(result){
  const text=formatSuggestedReply(result.text);
  return {text,source:text};
}

export function manualVersion(text,source){
  return {text,source};
}

export function recordGeneration(history,result,before){
  // Preserve what the operator actually saw before replacing an edited draft.
  const entry=before.text.trim()&&before.text!==before.source
    ? {...result,before:{text:before.text,source:before.source}}
    : result;
  return [...history,entry].slice(-3);
}

export function canReplaceEditor(original,current){
  return original===current;
}
