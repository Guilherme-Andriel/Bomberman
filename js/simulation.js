import {g,allMonsters} from "./state.js";
import {MON} from "./config.js";
import {botUpdate} from "./agent.js";
import {updatePlayer} from "./player.js";
import {updateActive} from "./world.js";
import {updateBombs} from "./bombs.js";
import {applyFlames,touches} from "./interactions.js";
import {moveWalker,monsterBrain} from "./movement.js";
import {npcBrain} from "./npcs.js";
export function update(dt){if(g.state!=="playing")return;g.frame++;g.gameTime+=dt;if(g.bot.on)botUpdate(dt);updatePlayer(dt);updateActive();updateBombs(dt);applyFlames();g.areas.forEach(a=>{if(!a.active)return;[...a.monsters].forEach(m=>{if(m.stamp!==g.frame){m.stamp=g.frame;moveWalker(m,dt,MON[m.type].speed,monsterBrain);}});[...a.npcs].forEach(n=>{if(n.stamp!==g.frame){n.stamp=g.frame;moveWalker(n,dt,50,npcBrain);}});});touches();if(!allMonsters().length){g.state="won";g.score+=Math.max(0,Math.round(3000-g.gameTime*5));}}
