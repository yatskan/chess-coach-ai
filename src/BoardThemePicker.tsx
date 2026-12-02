import {AppearancePicker} from './AppearancePicker';
import {boardColors,boardThemes,type BoardTheme} from './boardThemes';

const options=(Object.keys(boardThemes) as BoardTheme[]).map(id=>({id,name:boardThemes[id].name}));

export function BoardThemePicker({value,onChange}:{value:BoardTheme;onChange:(value:BoardTheme)=>void}) {
  return <AppearancePicker label="Board colors" value={value} options={options} onChange={onChange}
    icon={<span className="board-theme-icon" aria-hidden="true" style={boardColors(value)}/>}
    preview={theme=><span className="board-theme-preview" aria-hidden="true" style={boardColors(theme)}/>}/>;
}
