import {g,areaOf,allMonsters} from "./state.js";
import {T,COLS,DIRS,MON,idx,rnd} from "./config.js";
import {walkable} from "./danger.js";
import {bfs,firstStep,astar} from "./pathfinding.js";
export function go(w,x,y){w.nx=x;w.ny=y;w.moving=true;w.dir=[x-w.tx,y-w.ty];}
export function moveWalker(w,dt,speed,brain){w.hurt=Math.max(0,w.hurt-dt);w.repath-=dt;w.bubble=Math.max(0,w.bubble-dt);let budget=speed*dt;
 for(let k=0;k<4&&budget>0;k++){if(!w.moving){brain(w);if(!w.moving)return;}const cx=(w.nx+.5)*T,cy=(w.ny+.5)*T,dx=cx-w.x,dy=cy-w.y,d=Math.hypot(dx,dy);if(d<=budget){w.x=cx;w.y=cy;budget-=d;w.tx=w.nx;w.ty=w.ny;w.moving=false;const a=areaOf(w.tx,w.ty),list=w.kind==="npc"?"npcs":"monsters";if(a!==w.area){w.area[list].splice(w.area[list].indexOf(w),1);a[list].push(w);w.area=a;}}else{w.x+=dx/d*budget;w.y+=dy/d*budget;budget=0;}}
}
export function wander(w,ghost){const opts=DIRS.filter(([dx,dy])=>walkable(w.tx+dx,w.ty+dy,ghost)&&g.danger[idx(w.tx+dx,w.ty+dy)]>1.2);if(!opts.length)return;const fwd=opts.find(d=>d[0]===w.dir[0]&&d[1]===w.dir[1]),noBack=opts.filter(d=>!(d[0]===-w.dir[0]&&d[1]===-w.dir[1])),p=fwd&&Math.random()<.75?fwd:rnd(noBack.length?noBack:opts);go(w,w.tx+p[0],w.ty+p[1]);}
export function fleeBomb(w,ghost){const i=idx(w.tx,w.ty),r=bfs(w.tx,w.ty,(x,y)=>walkable(x,y,ghost)&&g.danger[idx(x,y)]>.4,8,(x,y)=>g.danger[idx(x,y)]===Infinity),s=r.found>=0?firstStep(r.par,i,r.found):null;if(s)go(w,...s);return!!s;}
export function monsterBrain(m){const d=MON[m.type];if(d.flee&&g.danger[idx(m.tx,m.ty)]<3&&fleeBomb(m,d.ghost)){m.state="FUGA";return;}
 if(d.detect&&g.state==="playing"){const dist=Math.abs(g.player.tx-m.tx)+Math.abs(g.player.ty-m.ty);if(dist<=d.detect){if(m.repath<=0||!m.path.length){m.path=astar(m.tx,m.ty,g.player.tx,g.player.ty,(x,y)=>{if(x===g.player.tx&&y===g.player.ty)return 1;if(!walkable(x,y,d.ghost)||g.danger[idx(x,y)]<1.5)return Infinity;return g.grid[idx(x,y)]===2?3:1;},900)||[];m.repath=.5;}if(m.path.length){const [x,y]=m.path.shift();if((x===g.player.tx&&y===g.player.ty)||walkable(x,y,d.ghost)){m.state="PERSEGUIR";go(m,x,y);return;}m.path=[];}}}m.state="PATRULHA";wander(m,d.ghost);}
