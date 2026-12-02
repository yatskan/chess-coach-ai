import type {KeyboardEvent} from 'react';
// A tab arrow changes its panel, never the chessboard history underneath it.
export function workspaceTabKeys(event:KeyboardEvent<HTMLElement>){
 if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 const buttons=[...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')],index=buttons.indexOf(document.activeElement as HTMLButtonElement);if(!buttons.length||index<0)return;
 const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
 event.preventDefault();event.stopPropagation();buttons[next].focus();buttons[next].click();
}
