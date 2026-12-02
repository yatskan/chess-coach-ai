import type { Square } from 'chess.js';

interface TacticOverlayProps {
  orientation: 'w' | 'b';
  arrows: readonly { from: Square; to: Square }[];
  squares: readonly Square[];
}

const squareCenter = (square: Square, orientation: 'w' | 'b'): { x: number; y: number } => {
  const file = square.charCodeAt(0) - 'a'.charCodeAt(0);
  const rank = parseInt(square[1], 10) - 1;

  let x, y;
  if (orientation === 'w') {
    x = 6.25 + file * 12.5;
    y = 93.75 - rank * 12.5;
  } else {
    x = 93.75 - file * 12.5;
    y = 6.25 + rank * 12.5;
  }

  return { x, y };
};

export function arrowShape(from:{x:number;y:number},to:{x:number;y:number},knight:boolean):{path:string;head:string} {
  const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
  if(!length)return {path:'',head:''};
  const elbow=knight ? Math.abs(dx)>Math.abs(dy) ? {x:to.x,y:from.y}:{x:from.x,y:to.y} : from;
  const lx=to.x-elbow.x,ly=to.y-elbow.y,lastLength=Math.hypot(lx,ly);
  if(!lastLength)return arrowShape(from,to,false);
  const ux=lx/lastLength,uy=ly/lastLength;
  const tip={x:to.x-ux*1.8,y:to.y-uy*1.8};
  const base={x:tip.x-ux*4,y:tip.y-uy*4};
  return {
    path:`M${from.x},${from.y}${knight ? ` L${elbow.x},${elbow.y}`:''} L${base.x},${base.y}`,
    head:`${tip.x},${tip.y} ${base.x-uy*2},${base.y+ux*2} ${base.x+uy*2},${base.y-ux*2}`
  };
}
export function arrowPath(from:{x:number;y:number},to:{x:number;y:number},knight:boolean):string {
  return arrowShape(from,to,knight).path;
}

function TacticOverlay({ orientation, arrows, squares }: TacticOverlayProps) {

  if (arrows.length === 0 && squares.length === 0) {
    return null;
  }

  return (
    <svg
      className="tactic-overlay"
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      {squares.map((square) => {
        const center = squareCenter(square, orientation);
        return (
          <rect
            key={square}
            x={center.x - 6.25}
            y={center.y - 6.25}
            width="12.5"
            height="12.5"
            fill="#e7b44e"
            opacity="0.2"
            stroke="#bd8429"
          />
        );
      })}

      {arrows.map((arrow) => {
        const fromCenter = squareCenter(arrow.from, orientation);
        const toCenter = squareCenter(arrow.to, orientation);

        const dx=Math.abs(fromCenter.x-toCenter.x),dy=Math.abs(fromCenter.y-toCenter.y);
        const shape=arrowShape(fromCenter,toCenter,dx===25 && dy===12.5 || dx===12.5 && dy===25);
        if(!shape.path)return null;
        return (
          <g key={`${arrow.from}-${arrow.to}`}>
          <path
            d={shape.path}
            fill="none"
            stroke="#19854b"
            strokeWidth="1.2"
            strokeLinecap="butt"
            strokeLinejoin="round"
          />
          <polygon data-arrow-head="true" points={shape.head} fill="#19854b"/>
          </g>
        );
      })}
    </svg>
  );
};

export { TacticOverlay, squareCenter };
