import {g,allMonsters} from "./state.js";
import {DIRS,idx} from "./config.js";
import {walkable} from "./danger.js";
import {fleeBomb,wander,go} from "./movement.js";
export function npcBrain(n){if(g.danger[idx(n.tx,n.ty)]<3&&fleeBomb(n,false)){n.state="FUGA";return;}let near=null,nd=4;allMonsters().forEach(m=>{const d=Math.abs(m.tx-n.tx)+Math.abs(m.ty-n.ty);if(d<nd){nd=d;near=m;}});if(near){let best=null,bd=nd;DIRS.forEach(([dx,dy])=>{const x=n.tx+dx,y=n.ty+dy,d=Math.abs(near.tx-x)+Math.abs(near.ty-y);if(walkable(x,y,false)&&d>bd){bd=d;best=[x,y];}});if(best){n.state="FUGA";go(n,...best);return;}}n.state="PASSEIO";wander(n,false);}
