import type {CSSProperties} from 'react';

export const boardThemes = {
  sand: {name:'Sand', light:'#e4dccb', dark:'#90816b', lastLight:'#ecda9e', lastDark:'#bea25d'},
  walnut: {name:'Walnut', light:'#eddbc3', dark:'#a0765f', lastLight:'#f3dca4', lastDark:'#c29259'},
  sage: {name:'Sage', light:'#e4e9d1', dark:'#859770', lastLight:'#e4e8a2', lastDark:'#b3bd75'},
  fjord: {name:'Fjord', light:'#deebee', dark:'#759cac', lastLight:'#f0e5b4', lastDark:'#b5b681'},
  mauve: {name:'Mauve', light:'#eadfe9', dark:'#a489a4', lastLight:'#f3debc', lastDark:'#c69b83'},
  slate: {name:'Slate', light:'#e7ebee', dark:'#909daa', lastLight:'#f0e1af', lastDark:'#bcac7f'},
} as const;

export type BoardTheme = keyof typeof boardThemes;

export function isBoardTheme(value:string|null):value is BoardTheme {
  return value!==null && Object.hasOwn(boardThemes,value);
}

export function boardColors(theme:BoardTheme):CSSProperties {
  const {light,dark,lastLight,lastDark}=boardThemes[theme];
  return {'--board-light':light,'--board-dark':dark,'--board-last-light':lastLight,'--board-last-dark':lastDark} as CSSProperties;
}
