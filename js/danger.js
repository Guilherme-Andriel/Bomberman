import {g,allMonsters} from "./state.js";
import {T,COLS,ROWS,N,CONFIG,DIRS,EMPTY,WALL,idx,inB} from "./config.js";
import {bfs,firstStep} from "./pathfinding.js";
export function blast(x,y,p){const cells=[idx(x,y)];for(const [dx,dy] of DIRS)for(let k=1;k<=p;k++){const nx=x+dx*k,ny=y+dy*k;if(!inB(nx,ny)||g.grid[idx(nx,ny)]===WALL)break;cells.push(idx(nx,ny));if(g.grid[idx(nx,ny)]===2)break;}return cells;}
export function computeDanger(extra){const d=new Float32Array(N).fill(Infinity),bs=g.bombs.map(b=>({x:b.x,y:b.y,p:b.power,t:b.timer}));if(extra)bs.push({...extra});const cells=bs.map(b=>blast(b.x,b.y,b.p));
 let changed=true;while(changed){changed=false;bs.forEach((b,i)=>bs.forEach((o,j)=>{if(i!==j&&o.t>b.t&&cells[i].includes(idx(o.x,o.y))){o.t=b.t;changed=true;}}));}
 bs.forEach((b,i)=>cells[i].forEach(c=>{if(b.t<d[c])d[c]=b.t;}));for(let i=0;i<N;i++)if(g.flame[i]>0)d[i]=0;return d;
}
export function escapePath(x,y,extra,avoid){const d=computeDanger(extra),tt=T/CONFIG.PLAYER_SPEED*1.15,occ=new Set();if(avoid)allMonsters().forEach(m=>{if(Math.abs(m.tx-x)+Math.abs(m.ty-y)<14)occ.add(idx(m.tx,m.ty));});
 const r=bfs(x,y,(nx,ny,k)=>{const i=idx(nx,ny);return g.grid[i]===EMPTY&&!g.bombMap[i]&&!occ.has(i)&&!(extra&&nx===extra.x&&ny===extra.y)&&k*tt+.1<d[i];},12,(cx,cy)=>d[idx(cx,cy)]===Infinity&&!occ.has(idx(cx,cy)));return{r,d};}
export function walkable(x,y,ghost=false){if(!inB(x,y))return false;const i=idx(x,y);return g.grid[i]!==WALL&&(g.grid[i]!==2||ghost)&&!g.bombMap[i]&&g.flame[i]<=0;}
