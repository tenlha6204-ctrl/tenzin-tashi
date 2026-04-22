/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { GameState, WeaponType } from './game/types';
import { MAP_SIZE, WEAPONS } from './game/constants';
import { motion, AnimatePresence } from 'motion/react';
import { Crosshair, Skull, Heart, Shield, Users, Map as MapIcon, Send, Trophy } from 'lucide-react';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [playerName, setPlayerName] = useState('Player');

  useEffect(() => {
    if (gameStarted && !engine) {
      const newEngine = new GameEngine(playerName, (state) => {
        setGameState(state);
      });
      setEngine(newEngine);

      const handleKeyDown = (e: KeyboardEvent) => newEngine.handleKeyDown(e.key);
      const handleKeyUp = (e: KeyboardEvent) => newEngine.handleKeyUp(e.key);
      const handleMouseMove = (e: MouseEvent) => newEngine.handleMouseMove({ x: e.clientX, y: e.clientY });
      const handleMouseDown = () => newEngine.handleShoot();

      window.addEventListener('keydown', handleKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mousedown', handleMouseDown);

      let frameId: number;
      const loop = (time: number) => {
        newEngine.update(time);
        render(newEngine.state);
        frameId = requestAnimationFrame(loop);
      };
      frameId = requestAnimationFrame(loop);

      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mousedown', handleMouseDown);
        cancelAnimationFrame(frameId);
      };
    }
  }, [gameStarted]);

  const render = (state: GameState) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    const cameraX = state.player.pos.x - width / 2;
    const cameraY = state.player.pos.y - height / 2;

    // Draw Background
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, width, height);

    // Grid System
    ctx.strokeStyle = '#262626';
    ctx.lineWidth = 1;
    const gridSize = 100;
    const startX = -(cameraX % gridSize);
    const startY = -(cameraY % gridSize);

    for (let x = startX; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = startY; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Zone
    ctx.beginPath();
    ctx.arc(state.zone.pos.x - cameraX, state.zone.pos.y - cameraY, state.zone.currentRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 4;
    ctx.stroke();
    
    // Draw "Blue Zone" overlay
    ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
    ctx.rect(0, 0, width, height);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(state.zone.pos.x - cameraX, state.zone.pos.y - cameraY, state.zone.currentRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    // Loot
    state.loot.forEach(loot => {
      const lx = loot.pos.x - cameraX;
      const ly = loot.pos.y - cameraY;
      if (lx < -50 || lx > width + 50 || ly < -50 || ly > height + 50) return;

      ctx.fillStyle = WEAPONS[loot.type].color;
      ctx.beginPath();
      ctx.roundRect(lx - 10, ly - 10, 20, 20, 4);
      ctx.fill();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // Bullets
    state.bullets.forEach(b => {
      ctx.fillStyle = 'yellow';
      ctx.beginPath();
      ctx.arc(b.pos.x - cameraX, b.pos.y - cameraY, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Players (Bots + Self)
    const allPlayers = [...state.bots.filter(b => !b.isDead), state.player];
    allPlayers.forEach(p => {
      if (p.isDead) return;
      const px = p.pos.x - cameraX;
      const py = p.pos.y - cameraY;

      if (px < -50 || px > width + 50 || py < -50 || py > height + 50) return;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(p.angle);

      // Character body
      ctx.fillStyle = p.type === 'PLAYER' ? '#4ade80' : '#f87171';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      
      // Weapon line
      ctx.strokeStyle = 'gray';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(30, 0);
      ctx.stroke();

      ctx.restore();

      // Health bar
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(px - 20, py - 30, 40, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(px - 20, py - 30, (p.health / p.maxHealth) * 40, 5);
      
      // Name
      ctx.fillStyle = 'white';
      ctx.font = '10px Inter';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, px, py - 35);
    });
  };

  if (!gameStarted) {
    return (
      <div className="h-screen w-screen ff-gradient-bg relative flex flex-col font-sans overflow-hidden">
        {/* HEADER */}
        <header className="h-16 flex items-center justify-between px-6 bg-black/40 border-b border-white/10 z-20 relative">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded bg-gray-700 border-2 border-yellow-500 flex items-center justify-center font-black italic text-xl text-white">
              {playerName[0].toUpperCase()}
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-black tracking-wider uppercase text-white">{playerName}</span>
              <div className="flex items-center space-x-1">
                <div className="w-24 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                  <div className="w-3/4 h-full bg-yellow-500"></div>
                </div>
                <span className="text-[10px] text-yellow-500 font-bold uppercase">LV. 56</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-6">
            <div className="hidden md:flex items-center space-x-2 bg-black/40 px-3 py-1 rounded-full border border-white/10">
              <div className="w-3 h-3 bg-blue-400 rotate-45"></div>
              <span className="text-sm font-bold text-white">2,450</span>
              <button className="bg-yellow-500 text-black text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-black hover:bg-yellow-400">+</button>
            </div>
            <div className="hidden md:flex items-center space-x-2 bg-black/40 px-3 py-1 rounded-full border border-white/10">
              <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
              <span className="text-sm font-bold text-white">12,800</span>
              <button className="bg-yellow-500 text-black text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-black hover:bg-yellow-400">+</button>
            </div>
            <div className="flex space-x-3 text-white/60">
              <div className="w-8 h-8 glass rounded flex items-center justify-center text-xs cursor-pointer hover:text-white transition-colors">⚙</div>
              <div className="w-8 h-8 glass rounded flex items-center justify-center text-xs cursor-pointer hover:text-white transition-colors">✉</div>
            </div>
          </div>
        </header>

        <main className="flex-1 flex relative overflow-hidden">
          {/* SIDEBAR */}
          <nav className="w-20 flex flex-col items-center py-6 space-y-6 z-20">
             {['🛒 Store', '🍀 Luck', '🎒 Vault', '👤 Char', '🔫 Gun'].map((item, i) => (
               <div key={item} className={`flex flex-col items-center space-y-1 cursor-pointer transition-all ${i === 2 ? 'text-yellow-500' : 'opacity-60 hover:opacity-100'}`}>
                 <div className={`w-10 h-10 glass rounded flex items-center justify-center text-lg ${i === 2 ? 'border-yellow-500' : ''}`}>
                   {item.split(' ')[0]}
                 </div>
                 <span className="text-[8px] uppercase font-black tracking-tighter whitespace-nowrap">{item.split(' ')[1]}</span>
               </div>
             ))}
          </nav>

          {/* CHARACTER PREVIEW */}
          <div className="absolute inset-0 flex items-center justify-center">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="relative w-96 h-[600px] flex items-end justify-center"
            >
              <div className="absolute bottom-0 w-80 h-32 bg-orange-500/10 blur-[60px] rounded-full"></div>
              <div className="w-80 h-full relative hero-glow" style={{ background: 'linear-gradient(to top, #1a1a1a, transparent)', clipPath: 'polygon(20% 0, 80% 0, 100% 100%, 0% 100%)' }}>
                <div className="absolute top-20 left-1/2 -translate-x-1/2 w-48 h-80 border-4 border-yellow-500/20 rounded-t-full flex flex-col items-center justify-center backdrop-blur-sm">
                  <div className="text-[120px] filter drop-shadow-lg">👤</div>
                  <div className="mt-4 px-8 py-2 bg-yellow-500 text-black font-black italic text-2xl slanted tracking-tighter uppercase">
                    {playerName}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* RIGHT PANEL - CONTROLS */}
          <div className="w-80 ml-auto p-8 flex flex-col justify-end space-y-4 z-20">
            <div className="glass p-4 rounded-xl flex items-center space-x-4 border-l-4 border-l-red-500">
              <div className="rank-badge w-10 h-10 bg-gradient-to-br from-red-500 to-red-900 rotate-45 flex items-center justify-center border border-white/20">
                <span className="-rotate-45 text-[10px] font-black text-white">H</span>
              </div>
              <div>
                <p className="text-[10px] text-white/50 uppercase font-black tracking-widest leading-none mb-1">Rank Season 34</p>
                <p className="text-xl font-black italic text-red-500 tracking-tighter">HEROIC III</p>
              </div>
            </div>

            <div className="glass p-4 rounded-xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-white/70 uppercase">MAP: BERMUDA</span>
                <span className="text-[9px] bg-yellow-500 text-black px-2 rounded font-black italic">NEW</span>
              </div>
              
              <div className="w-full h-24 bg-gray-800/80 rounded-lg relative overflow-hidden border border-white/5">
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"></div>
                <div className="absolute bottom-2 left-3 text-sm font-black italic uppercase tracking-tighter text-white">Ranked Match</div>
                <div className="absolute bottom-2 right-2 flex space-x-1">
                  {[1, 2, 3, 4].map(dot => (
                    <div key={dot} className={`w-2.5 h-2.5 rounded-full ${dot > 2 ? 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.5)]' : 'bg-white/20'}`} />
                  ))}
                </div>
              </div>

              <div className="flex space-x-2">
                <button className="flex-1 h-10 glass rounded flex items-center justify-center font-black text-[10px] tracking-widest hover:bg-white/10 transition-colors uppercase">SOLO</button>
                <button className="flex-1 h-10 glass rounded flex items-center justify-center font-black text-[10px] tracking-widest bg-white/10 border-white/20 uppercase">SQUAD</button>
              </div>
              
              <input 
                type="text" 
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="ENTER CODENAME"
                className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-yellow-500 transition-colors uppercase font-mono tracking-widest text-center text-xs"
              />
            </div>

            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setGameStarted(true)}
              className="start-btn w-full h-16 text-black font-black italic text-4xl tracking-tighter hover:brightness-110 transition-all shadow-[0_8px_24px_rgba(255,136,0,0.3)]"
            >
              START
            </motion.button>
          </div>
        </main>

        {/* FOOTER */}
        <footer className="h-10 bg-black/60 border-t border-white/5 flex items-center px-6 justify-between text-[9px] font-black text-white/40 tracking-widest uppercase">
          <div className="flex items-center gap-2">
            <span className="text-yellow-500/60">[Global]</span>
            <span className="truncate max-w-[400px]">King_77: Looking for a pro squad to push Grandmaster! ID: 092928...</span>
          </div>
          <div className="flex space-x-6">
            <span className="text-yellow-500">Friends (12/48 Online)</span>
            <span>Region: Singapore</span>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-[#0c0c0e] overflow-hidden">
      <canvas ref={canvasRef} className="cursor-crosshair" />

      {/* HUD OVERLAY - Immersive UI Themed */}
      <div className="absolute inset-0 pointer-events-none p-6 flex flex-col justify-between">
        {/* TOP BAR */}
        <div className="flex justify-between items-start">
          <div className="glass backdrop-blur-xl border-l-[6px] border-l-yellow-500 p-4 px-6 flex items-center gap-8 slanted shadow-2xl">
            <div className="flex items-center gap-3">
              <Users className="text-yellow-500" size={20} />
              <div className="flex flex-col">
                <span className="text-[9px] text-gray-500 font-black tracking-widest uppercase leading-none mb-1">Alive</span>
                <span className="text-2xl font-black text-white font-mono leading-none">{gameState?.aliveCount}</span>
              </div>
            </div>
            <div className="w-px h-10 bg-white/10" />
            <div className="flex items-center gap-3">
              <Skull className="text-red-500 fill-red-500/20" size={20} />
              <div className="flex flex-col">
                <span className="text-[9px] text-gray-500 font-black tracking-widest uppercase leading-none mb-1">Kills</span>
                <span className="text-2xl font-black text-white font-mono leading-none">{gameState?.player.kills}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2 flex flex-col items-end">
            <AnimatePresence>
              {gameState?.killFeed.map((msg, i) => (
                <motion.div 
                  key={msg + i}
                  initial={{ opacity: 0, x: 50, skewX: -10 }}
                  animate={{ opacity: 1, x: 0, skewX: -10 }}
                  exit={{ opacity: 0, x: -50 }}
                  className="bg-black/60 text-white border-r-4 border-r-orange-500 px-6 py-2 text-[10px] font-black uppercase italic backdrop-blur-md shadow-lg"
                >
                  {msg}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* BOTTOM UI */}
        <div className="flex justify-between items-end">
          {/* Health & Armor */}
          <div className="space-y-4 w-80">
             <div className="glass p-5 px-6 rounded-2xl border-l-[8px] border-l-red-600 shadow-2xl">
                <div className="flex justify-between items-center mb-3">
                  <div className="flex items-center gap-2">
                    <Heart className="text-red-500 fill-red-500" size={16} />
                    <span className="text-[10px] font-black text-white/60 tracking-widest uppercase">HP STATUS</span>
                  </div>
                  <span className="text-sm font-black text-white font-mono">{Math.ceil(gameState?.player.health || 0)} <span className="text-[10px] text-gray-500">/ 200</span></span>
                </div>
                <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden p-[2px]">
                   <motion.div 
                    animate={{ width: `${((gameState?.player.health || 0) / (gameState?.player.maxHealth || 1)) * 100}%` }}
                    className="h-full bg-gradient-to-r from-red-600 to-orange-500 rounded-full shadow-[0_0_10px_rgba(220,38,38,0.5)]"
                   />
                </div>
             </div>

             <div className="glass p-4 px-6 rounded-2xl border-l-[8px] border-l-blue-600 shadow-2xl">
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center gap-2">
                    <Shield className="text-blue-500 fill-blue-500" size={16} />
                    <span className="text-[10px] font-black text-white/60 tracking-widest uppercase">ARMOR</span>
                  </div>
                  <span className="text-sm font-black text-white font-mono">{Math.ceil(gameState?.player.armor || 0)} <span className="text-[10px] text-gray-500">/ 100</span></span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                   <motion.div 
                    animate={{ width: `${gameState?.player.armor}%` }}
                    className="h-full bg-blue-500"
                   />
                </div>
             </div>

             <div className="glass p-4 px-6 rounded-2xl flex items-center justify-between shadow-2xl border-l-[8px] border-l-yellow-500">
                <div className="flex items-center gap-4">
                  <div className="p-2.5 bg-yellow-500 rounded-lg shadow-[0_0_15px_rgba(234,179,8,0.3)]">
                    <Crosshair className="text-black" size={22} />
                  </div>
                  <div>
                    <p className="text-[9px] text-gray-500 font-black tracking-[0.2em] uppercase leading-none mb-1">Equipment</p>
                    <p className="text-xl font-black text-white uppercase italic tracking-tighter">{WEAPONS[gameState?.player.weapon || WeaponType.PISTOL].name}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end opacity-50">
                   <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map(i => <div key={i} className="w-1 h-3 bg-white" />)}
                   </div>
                </div>
             </div>
          </div>

          {/* Minimap - Immersive UI Themed */}
          <div className="relative w-52 h-52 glass rounded-3xl border-4 border-white/10 overflow-hidden shadow-2xl overflow-hidden p-1">
             <div className="w-full h-full bg-[#151518] rounded-[20px] relative overflow-hidden">
                <div className="absolute inset-0 opacity-10">
                  <div className="w-full h-full" style={{ backgroundImage: 'linear-gradient(#444 1px, transparent 1px), linear-gradient(90deg, #444 1px, transparent 1px)', backgroundSize: '15px 15px'}} />
                </div>
                
                {/* Zone Area Overlay */}
                {gameState && (
                  <div className="absolute inset-0 bg-blue-500/5 mix-blend-screen" />
                )}

                {/* Zone on minimap */}
                {gameState && (
                  <div 
                    className="absolute border-2 border-blue-400 shadow-[0_0_15px_rgba(96,165,250,0.5)] rounded-full pointer-events-none transition-all duration-1000"
                    style={{ 
                      left: `${(gameState.zone.pos.x / MAP_SIZE) * 100}%`,
                      top: `${(gameState.zone.pos.y / MAP_SIZE) * 100}%`,
                      width: `${(gameState.zone.currentRadius / MAP_SIZE) * 200}%`,
                      height: `${(gameState.zone.currentRadius / MAP_SIZE) * 200}%`,
                      transform: 'translate(-50%, -50%)'
                    }}
                  />
                )}

                {/* Player Dot on minimap */}
                {gameState && (
                  <motion.div 
                    animate={{ scale: [1, 1.5, 1], opacity: [0.7, 1, 0.7] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute w-3 h-3 bg-yellow-400 rounded-full shadow-[0_0_10px_rgba(234,179,8,0.8)] z-10"
                    style={{ 
                      left: `${(gameState.player.pos.x / MAP_SIZE) * 100}%`,
                      top: `${(gameState.player.pos.y / MAP_SIZE) * 100}%`,
                      transform: 'translate(-50%, -50%)'
                    }}
                  />
                )}
             </div>

             <div className="absolute top-4 left-4 flex items-center gap-2 bg-black/60 px-2 py-1 rounded border border-white/10 backdrop-blur-sm">
               <MapIcon size={10} className="text-yellow-500" />
               <span className="text-[8px] text-white font-black uppercase tracking-widest">BERMUDA V4</span>
             </div>
          </div>
        </div>
      </div>

      {/* GAME OVER MODAL */}
      {gameState?.player.isDead && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 backdrop-blur-xl">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center p-12 space-y-8"
          >
            {gameState.aliveCount === 1 ? (
              <div className="space-y-4">
                <Trophy size={80} className="text-yellow-500 mx-auto" />
                <h2 className="text-6xl font-black text-white italic tracking-tighter uppercase">BOOYAH!</h2>
              </div>
            ) : (
              <h2 className="text-7xl font-black text-red-500 italic tracking-tighter uppercase">ELIMINATED</h2>
            )}
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">Rank</p>
                <p className="text-3xl font-black text-white font-mono">#{gameState.aliveCount}</p>
              </div>
              <div className="bg-white/5 p-6 rounded-2xl border border-white/10">
                <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">Kills</p>
                <p className="text-3xl font-black text-white font-mono">{gameState.player.kills}</p>
              </div>
            </div>

            <button 
              onClick={() => window.location.reload()}
              className="bg-white text-black font-black px-12 py-4 rounded-full text-lg transition-transform active:scale-95 uppercase tracking-widest"
            >
              PLAY AGAIN
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
