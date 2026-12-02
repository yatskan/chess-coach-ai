import {AppearancePicker} from './AppearancePicker';
import {Piece,pieceStyles,type PieceStyle} from './Piece';
import {boardColors,type BoardTheme} from './boardThemes';

const options=(Object.keys(pieceStyles) as PieceStyle[]).map(id=>({id,name:pieceStyles[id]}));

export function PieceStylePicker({value,theme,onChange}:{value:PieceStyle;theme:BoardTheme;onChange:(value:PieceStyle)=>void}) {
  return <AppearancePicker label="Piece style" value={value} options={options} onChange={onChange}
    icon={<Piece type="n" color="w" style={value}/>}
    preview={style=><span className="piece-style-preview" style={boardColors(theme)} aria-hidden="true">
      <Piece type="n" color="w" style={style}/><Piece type="q" color="b" style={style}/>
    </span>}/>;
}
