type HistoryKeyEvent=Pick<KeyboardEvent,'key'|'altKey'|'ctrlKey'|'metaKey'|'shiftKey'|'defaultPrevented'|'isComposing'>;

// Reviewed local-builder draft; ancestor guards also cover nested custom controls.
export function historyStep(event:HistoryKeyEvent,target:Element|null,allowReadonlyBoard=false):-1|1|null {
  if(event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)return null;
  if(target?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="slider"],[role="separator"],[role="tablist"],[role="radiogroup"],[data-history-keys="ignore"],[role="combobox"],dialog,[role="dialog"]'))return null;
  if(!allowReadonlyBoard && target?.closest('[data-square]'))return null;
  return event.key==='ArrowLeft' ? -1:event.key==='ArrowRight' ? 1:null;
}
