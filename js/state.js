export const g={
 canvas:null,ctx:null,mini:null,grid:null,hidden:null,areas:[],bombs:[],bombMap:null,flame:null,danger:null,
 player:null,state:"playing",score:0,stats:{kills:0,blocks:0,damage:0},frame:0,gameTime:0,miniDirty:true,
 keys:{},pressed:{up:false,down:false,left:false,right:false},touch:{ix:0,iy:0},isTouch:false,
 bot:{on:false,state:"-",path:[],move:null,timer:0,lastTile:-1,stuck:0,atk:{key:"",t:-99},lastKill:0,lastKills:0,pick:null,pickT:0},
 ui:{debug:false,speed:1},camera:{x:0,y:0}
};
export const allMonsters=()=>g.areas.flatMap(a=>a.monsters);
export const allNpcs=()=>g.areas.flatMap(a=>a.npcs);
export const areaOf=(x,y)=>g.areas[Math.floor(y/15)*3+Math.floor(x/20)];
