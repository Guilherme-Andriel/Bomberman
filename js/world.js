import {g,areaOf} from "./state.js";
import {T,COLS,ROWS,AW,AH,N,CONFIG,EMPTY,WALL,BLOCK,DIRS,rnd} from "./config.js";
export function newGame(){
 g.grid=new Uint8Array(N);g.hidden=new Map();g.bombs=[];g.bombMap=new Array(N).fill(null);g.flame=new Float32Array(N);g.danger=new Float32Array(N).fill(Infinity);
 g.areas=[];g.state="playing";g.score=0;g.frame=0;g.gameTime=0;g.miniDirty=true;g.stats={kills:0,blocks:0,damage:0};
 for(let r=0;r<3;r++)for(let c=0;c<3;c++)g.areas.push({id:g.areas.length+1,x:c*AW*T,y:r*AH*T,width:AW*T,height:AH*T,active:false,items:[],monsters:[],npcs:[]});
 const sx=29,sy=23;
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const i=y*COLS+x;if(x===0||y===0||x===COLS-1||y===ROWS-1||(x%2===0&&y%2===0))g.grid[i]=WALL;else if(Math.max(Math.abs(x-sx),Math.abs(y-sy))>2&&Math.random()<CONFIG.BLOCK_DENSITY){g.grid[i]=BLOCK;if(Math.random()<CONFIG.ITEM_CHANCE)g.hidden.set(i,Math.random()<.5?"health":"power");}}
 g.player={x:(sx+.5)*T,y:(sy+.5)*T,tx:sx,ty:sy,hp:CONFIG.MAX_HP,power:CONFIG.START_POWER,invuln:0,input:{ix:0,iy:0,bomb:false}};
 g.areas.forEach(a=>{["slime","hunter","ghost"].forEach(t=>spawnWalker(a,"monster",t));for(let k=0;k<CONFIG.NPCS_PER_AREA;k++)spawnWalker(a,"npc","villager");});
 Object.assign(g.bot,{path:[],move:null,lastTile:-1,atk:{key:"",t:-99},lastKill:0,lastKills:0,pick:null,pickT:0,state:"-"});updateActive();
}
export function spawnWalker(a,kind,type){
 for(let tries=0;tries<500;tries++){const tx=Math.floor(a.x/T)+1+Math.floor(Math.random()*(AW-2)),ty=Math.floor(a.y/T)+1+Math.floor(Math.random()*(AH-2));
  if(g.grid[ty*COLS+tx]===WALL||Math.abs(tx-29)+Math.abs(ty-23)<9)continue;g.grid[ty*COLS+tx]=EMPTY;
  DIRS.forEach(([dx,dy])=>{const i=(ty+dy)*COLS+tx+dx;if(g.grid[i]===BLOCK)g.grid[i]=EMPTY;});
  const w={kind,type,x:(tx+.5)*T,y:(ty+.5)*T,tx,ty,nx:tx,ny:ty,moving:false,dir:rnd(DIRS),hp:kind==="monster"?({slime:1,hunter:2,ghost:2}[type]):1,hurt:0,path:[],repath:0,state:"PATRULHA",area:a,stamp:0,thanked:false,bubble:0};
  a[kind==="monster"?"monsters":"npcs"].push(w);return;
 }
}
export function updateActive(){const col=Math.floor(g.player.x/(AW*T)),row=Math.floor(g.player.y/(AH*T));g.areas.forEach(a=>a.active=false);const cur=g.areas[row*3+col];if(!cur)return;g.player.area=cur;cur.active=true;const rx=g.player.x-cur.x,ry=g.player.y-cur.y,th=CONFIG.ACTIVATION_THRESHOLD;
 if(ry<th&&row>0)g.areas[(row-1)*3+col].active=true;if(ry>cur.height-th&&row<2)g.areas[(row+1)*3+col].active=true;if(rx<th&&col>0)g.areas[row*3+col-1].active=true;if(rx>cur.width-th&&col<2)g.areas[row*3+col+1].active=true;
}
