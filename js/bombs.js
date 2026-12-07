import {g,areaOf} from "./state.js";
import {N,CONFIG,idx} from "./config.js";
import {blast,computeDanger} from "./danger.js";
export function canBomb(){return g.bombs.length<CONFIG.MAX_BOMBS&&!g.bombMap[idx(g.player.tx,g.player.ty)]&&g.flame[idx(g.player.tx,g.player.ty)]<=0;}
export function placeBomb(){if(!canBomb())return;const b={x:g.player.tx,y:g.player.ty,timer:CONFIG.FUSE,power:g.player.power,pass:true};g.bombs.push(b);g.bombMap[idx(b.x,b.y)]=b;g.danger=computeDanger();}
function explode(b){g.bombs.splice(g.bombs.indexOf(b),1);g.bombMap[idx(b.x,b.y)]=null;blast(b.x,b.y,b.power).forEach(c=>{g.flame[c]=CONFIG.FLAME;if(g.bombMap[c])g.bombMap[c].timer=0;if(g.grid[c]===2){g.grid[c]=0;g.score+=10;g.stats.blocks++;g.miniDirty=true;if(g.hidden.has(c)){areaOf(c%60,(c/60)|0).items.push({type:g.hidden.get(c),x:c%60,y:(c/60)|0});g.hidden.delete(c);}}});}
export function updateBombs(dt){g.bombs.forEach(b=>b.timer-=dt);let b;while((b=g.bombs.find(q=>q.timer<=0)))explode(b);for(let i=0;i<N;i++)if(g.flame[i]>0)g.flame[i]=Math.max(0,g.flame[i]-dt);g.danger=computeDanger();}
