import {g,allMonsters,allNpcs} from "./state.js";
import {CONFIG,idx} from "./config.js";
import {blast,escapePath} from "./danger.js";
export function bombValue(x,y){let v=0;const cells=blast(x,y,g.player.power),set=new Set(cells);cells.forEach(c=>{if(g.grid[c]===2)v+=3;});allMonsters().forEach(m=>{if(set.has(idx(m.tx,m.ty)))v+=40;});allNpcs().forEach(n=>{if(set.has(idx(n.tx,n.ty)))v-=100;});return v;}
export function safeToBomb(x,y){return escapePath(x,y,{x,y,p:g.player.power,t:CONFIG.FUSE},true).r.found>=0;}
