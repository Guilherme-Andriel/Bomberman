import {g} from "./state.js";
import {newGame} from "./world.js";
export function initInput(){const canvas=g.canvas,by=id=>document.getElementById(id);
 const sync=()=>{by("btnBot").classList.toggle("on",g.bot.on);by("btnDebug").classList.toggle("on",g.ui.debug);by("btnSpeed").textContent=`Velocidade: ${g.ui.speed}x`;};
 const toggleBot=()=>{g.bot.on=!g.bot.on;g.player.input.ix=g.player.input.iy=0;sync();},toggleDebug=()=>{g.ui.debug=!g.ui.debug;sync();},cycle=()=>{g.ui.speed=g.ui.speed===1?2:g.ui.speed===2?4:1;sync();},restart=()=>newGame();
 window.addEventListener("keydown",e=>{const k=e.key.toLowerCase();g.keys[k]=true;if(k===" "||k.startsWith("arrow"))e.preventDefault();if(k===" "&&!g.bot.on&&g.state==="playing")g.player.input.bomb=true;if(k==="i")toggleBot();if(k==="g")toggleDebug();if(k==="r")restart();});
 window.addEventListener("keyup",e=>g.keys[e.key.toLowerCase()]=false);canvas.addEventListener("click",()=>{if(g.state!=="playing")restart();});
 by("btnBot").onclick=toggleBot;by("btnDebug").onclick=toggleDebug;by("btnSpeed").onclick=cycle;by("btnRestart").onclick=restart;
 g.isTouch=!!(window.matchMedia&&window.matchMedia("(pointer: coarse)").matches);
 const pressed=g.pressed,syncTouch=()=>{g.touch.ix=(pressed.right?1:0)-(pressed.left?1:0);g.touch.iy=(pressed.down?1:0)-(pressed.up?1:0);};
 document.querySelectorAll("#dpad .dir").forEach(btn=>{const d=btn.dataset.dir,set=v=>{pressed[d]=v;btn.classList.toggle("active",v);syncTouch();};btn.addEventListener("pointerdown",e=>{e.preventDefault();set(true);});["pointerup","pointercancel","pointerleave"].forEach(ev=>btn.addEventListener(ev,()=>set(false)));btn.addEventListener("contextmenu",e=>e.preventDefault());});
 by("btnBomb").addEventListener("pointerdown",e=>{e.preventDefault();if(!g.bot.on&&g.state==="playing")g.player.input.bomb=true;});by("btnBomb").addEventListener("contextmenu",e=>e.preventDefault());
 const show=()=>by("touch-controls").classList.toggle("show",g.isTouch||window.innerWidth<700);window.addEventListener("resize",show);show();window.addEventListener("resize",()=>import("./renderer.js").then(m=>m.resize()));window.addEventListener("orientationchange",()=>setTimeout(()=>import("./renderer.js").then(m=>m.resize()),200));
 document.addEventListener("touchmove",e=>{if(e.target.closest("#touch-controls, #gameCanvas"))e.preventDefault();},{passive:false});sync();
}
