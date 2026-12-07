import {g} from "./state.js";
import {newGame} from "./world.js";
import {initRenderer,render,resize} from "./renderer.js";
import {initInput} from "./input.js";
import {update} from "./simulation.js";
const canvas=document.getElementById("gameCanvas");
initRenderer(canvas);initInput();newGame();resize();
let last=performance.now();
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;for(let s=0;s<g.ui.speed;s++)update(dt);render();requestAnimationFrame(loop);}
requestAnimationFrame(loop);
