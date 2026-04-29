import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { PlayerTurn } from './App';

// Confetti Component
const Confetti = () => {
  return (
    <div className="absolute inset-0 pointer-events-none z-50 overflow-hidden">
      {Array.from({ length: 40 }).map((_, i) => (
        <motion.div
          key={i}
          initial={{
            top: '-10vh',
            left: `${Math.random() * 100}%`,
          }}
          animate={{
            top: '120vh',
            rotate: Math.random() * 720 - 360,
          }}
          transition={{
            duration: 3 + Math.random() * 2,
            ease: 'linear',
            delay: Math.random() * 0.5,
          }}
          className="absolute text-[60px] md:text-[100px]"
        >
          {['🎈', '🎉', '🌟', '✨', '🏆'][Math.floor(Math.random() * 5)]}
        </motion.div>
      ))}
    </div>
  );
};

type GameState = 'PROMPT' | 'READY' | 'AIMING' | 'CHARGING' | 'SLIDING' | 'ROUND_OVER';

type Stone = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  teamId: string;
  colorPrimary: string;
  colorSecondary: string;
};

// Virtual Physics Constants
const WIDTH = 1500;
const HEIGHT = 500;
const STONE_R = 30; 
const TARGET_X = 1200;
const TARGET_Y = 250;
const START_X = 100;
const START_Y = 250;
const FRICTION = 400;

export default function CurlingGame({ 
  turns,
  onFinish,
  onQuit,
  onExport,
  isMenuOpen, 
  setIsMenuOpen, 
  soundEnabled, 
  setSoundEnabled
}: { 
  turns: PlayerTurn[],
  key?: string,
  onFinish: (scores: Record<string, number>) => void,
  onQuit: () => void,
  onExport: () => void,
  isMenuOpen: boolean,
  setIsMenuOpen: React.Dispatch<React.SetStateAction<boolean>>,
  soundEnabled: boolean,
  setSoundEnabled: React.Dispatch<React.SetStateAction<boolean>>
}) {
  const [gameState, setGameState] = useState<GameState>('PROMPT');
  const [power, setPower] = useState(0);
  const [angle, setAngle] = useState(0); // -100 to 100
  const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
  const [stones, setStones] = useState<Stone[]>([]);
  const [roundScores, setRoundScores] = useState<Record<string, number> | null>(null);

  const currentTurn = turns[currentTurnIndex];

  const requestRef = useRef<number>(undefined);
  const angleRequestRef = useRef<number>(undefined);
  const physicsRef = useRef<number>(undefined);

  const powerDirection = useRef<number>(1);
  const angleDirection = useRef<number>(1);
  const powerRef = useRef<number>(0);
  const angleRef = useRef<number>(0);
  const lastSwitchTime = useRef(0);
  const stonesRef = useRef<Stone[]>([]);
  const isMenuOpenRef = useRef(isMenuOpen);

  useEffect(() => {
    isMenuOpenRef.current = isMenuOpen;
  }, [isMenuOpen]);

  const resetRound = () => {
    // Only resetting locally if we're not using onFinish, but here we invoke onFinish
    onFinish(roundScores || {});
  };

  const handleSwitch = () => {
    if (isMenuOpenRef.current) return;
    
    const now = Date.now();
    if (now - lastSwitchTime.current < 500) {
      return; // 500ms debounce
    }
    lastSwitchTime.current = now;

    if (gameState === 'PROMPT') {
      setGameState('READY');
    } else if (gameState === 'READY') {
      setGameState('AIMING');
    } else if (gameState === 'AIMING') {
      setGameState('CHARGING');
    } else if (gameState === 'CHARGING') {
      // Fire!
      const v0 = powerRef.current * 15.63; // Power 60 -> hits 1200
      const angleRad = (angleRef.current * 0.45) * (Math.PI / 180);
      
      const newStone: Stone = {
        id: Date.now(),
        x: START_X,
        y: START_Y,
        vx: v0 * Math.cos(angleRad),
        vy: v0 * Math.sin(angleRad),
        teamId: currentTurn.teamId,
        colorPrimary: currentTurn.colorPrimary,
        colorSecondary: currentTurn.colorSecondary
      };

      stonesRef.current.push(newStone);
      setStones([...stonesRef.current]);
      setGameState('SLIDING');
    } else if (gameState === 'ROUND_OVER') {
      resetRound();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setIsMenuOpen(prev => !prev);
      }
      if (!isMenuOpenRef.current && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        handleSwitch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // AI Logic for prompt/ready
  useEffect(() => {
    if (!currentTurn || !currentTurn.teamId.startsWith('computer_ai')) return;
    if (gameState !== 'PROMPT' && gameState !== 'READY') return;

    const delay = gameState === 'PROMPT' ? 1500 : 1000;
    const startTime = Date.now();

    const timer = setInterval(() => {
      if (!isMenuOpenRef.current) {
        if (Date.now() - startTime >= delay && Date.now() - lastSwitchTime.current >= 500) {
          clearInterval(timer);
          handleSwitch();
        }
      }
    }, 100);

    return () => clearInterval(timer);
  }, [gameState, currentTurn]);

  // AI Logic for aiming/charging
  useEffect(() => {
    if (!currentTurn || !currentTurn.teamId.startsWith('computer_ai')) return;
    if (gameState !== 'AIMING' && gameState !== 'CHARGING') return;

    let interval: ReturnType<typeof setInterval>;
    
    if (gameState === 'AIMING') {
      const targetAngle = (Math.random() - 0.5) * 8; // aim relatively straight, small random error
      interval = setInterval(() => {
        if (!isMenuOpenRef.current && Math.abs(angleRef.current - targetAngle) < 3) {
          if (Date.now() - lastSwitchTime.current >= 500) {
            clearInterval(interval);
            handleSwitch();
          }
        }
      }, 16);
    } else if (gameState === 'CHARGING') {
      // Power needed to reach the center of the house (~700 distance) is ~62.3
      const targetPower = 58 + Math.random() * 8; // Random power between 58 and 66
      interval = setInterval(() => {
        if (!isMenuOpenRef.current && powerRef.current >= targetPower) {
          if (Date.now() - lastSwitchTime.current >= 500) {
            clearInterval(interval);
            handleSwitch();
          }
        }
      }, 16);
    }

    return () => clearInterval(interval);
  }, [gameState, currentTurn]);

  useEffect(() => {
    let lastTime = performance.now();

    if (gameState === 'AIMING') {
      const animate = (time: number) => {
        if (!isMenuOpenRef.current) {
          const delta = time - lastTime;
          const speed = 0.08; 
          angleRef.current += angleDirection.current * (speed * delta);

          if (angleRef.current >= 100) {
            angleRef.current = 100;
            angleDirection.current = -1;
          } else if (angleRef.current <= -100) {
            angleRef.current = -100;
            angleDirection.current = 1;
          }
          setAngle(angleRef.current);
        }
        lastTime = time;
        angleRequestRef.current = requestAnimationFrame(animate);
      };
      angleRequestRef.current = requestAnimationFrame(animate);
    }

    return () => {
      if (angleRequestRef.current) cancelAnimationFrame(angleRequestRef.current);
    };
  }, [gameState]);

  useEffect(() => {
    let lastTime = performance.now();

    if (gameState === 'CHARGING') {
      const animate = (time: number) => {
        if (!isMenuOpenRef.current) {
          const delta = time - lastTime;
          const speed = 0.05; 
          powerRef.current += powerDirection.current * (speed * delta);

          if (powerRef.current >= 100) {
            powerRef.current = 100;
            powerDirection.current = -1;
          } else if (powerRef.current <= 0) {
            powerRef.current = 0;
            powerDirection.current = 1;
          }
          setPower(powerRef.current);
        }
        lastTime = time;
        requestRef.current = requestAnimationFrame(animate);
      };
      requestRef.current = requestAnimationFrame(animate);
    }

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [gameState]);

  useEffect(() => {
    if (gameState !== 'SLIDING') return;
    let lastTime = performance.now();

    const checkCollision = (s1: Stone, s2: Stone) => {
      const dx = s2.x - s1.x;
      const dy = s2.y - s1.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const min_dist = STONE_R * 2;

      if (dist < min_dist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;

        const dvx = s2.vx - s1.vx;
        const dvy = s2.vy - s1.vy;
        const velAlongNormal = dvx * nx + dvy * ny;

        if (velAlongNormal > 0) return;

        const restitution = 0.8;
        const j = -(1 + restitution) * velAlongNormal / 2;

        const impulseX = j * nx;
        const impulseY = j * ny;

        s1.vx -= impulseX;
        s1.vy -= impulseY;
        s2.vx += impulseX;
        s2.vy += impulseY;

        const penetration = min_dist - dist;
        const percent = 0.5;
        s1.x -= nx * penetration * percent;
        s1.y -= ny * penetration * percent;
        s2.x += nx * penetration * percent;
        s2.y += ny * penetration * percent;
      }
    };

    const updatePhysics = (time: number) => {
      if (isMenuOpenRef.current) {
        lastTime = time;
        physicsRef.current = requestAnimationFrame(updatePhysics);
        return;
      }

      const dt = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      
      let anyMoving = false;
      const currentStones = stonesRef.current;

      for (let i = 0; i < currentStones.length; i++) {
        const s = currentStones[i];
        if (s.vx === 0 && s.vy === 0) continue;

        s.x += s.vx * dt;
        s.y += s.vy * dt;

        const speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
        if (speed > 0) {
          anyMoving = true;
          const drop = FRICTION * dt;
          let newSpeed = speed - drop;
          if (newSpeed < 0) newSpeed = 0;
          
          const ratio = newSpeed / speed;
          s.vx *= ratio;
          s.vy *= ratio;
        }
      }

      for (let iter = 0; iter < 3; iter++) {
        for (let i = 0; i < currentStones.length; i++) {
          for (let j = i + 1; j < currentStones.length; j++) {
            checkCollision(currentStones[i], currentStones[j]);
          }
        }
      }

      for (let i = 0; i < currentStones.length; i++) {
        const s = currentStones[i];
        if (s.y < STONE_R) { s.y = STONE_R; s.vy *= -0.8; }
        if (s.y > HEIGHT - STONE_R) { s.y = HEIGHT - STONE_R; s.vy *= -0.8; }
        if (s.x > WIDTH + 100) { s.vx = 0; s.vy = 0; } 
      }

      setStones([...currentStones]);

      if (anyMoving) {
        physicsRef.current = requestAnimationFrame(updatePhysics);
      } else {
        // Round transition
        powerRef.current = 0;
        angleRef.current = 0;
        setPower(0);
        setAngle(0);

        setCurrentTurnIndex(idx => {
          const nextIndex = idx + 1;
          if (nextIndex < turns.length) {
            setGameState('PROMPT');
          } else {
            // Check win condition & calculate score
            const scores: Record<string, number> = {};
            let closestStone: Stone | null = null;
            let minDistance = Infinity;

            for (const s of currentStones) {
              const dist = Math.sqrt(Math.pow(s.x - TARGET_X, 2) + Math.pow(s.y - TARGET_Y, 2));
              if (dist <= 150 + STONE_R && dist < minDistance) {
                minDistance = dist;
                closestStone = s;
              }
            }

            if (closestStone) {
              const winningTeamId = closestStone.teamId;
              for (const s of currentStones) {
                if (s.teamId === winningTeamId) {
                  const dist = Math.sqrt(Math.pow(s.x - TARGET_X, 2) + Math.pow(s.y - TARGET_Y, 2));
                  let pts = 0;
                  if (dist <= 12.5 + STONE_R) pts = 5;
                  else if (dist <= 50 + STONE_R) pts = 3;
                  else if (dist <= 100 + STONE_R) pts = 2;
                  else if (dist <= 150 + STONE_R) pts = 1;
                  if (pts > 0) {
                    scores[s.teamId] = (scores[s.teamId] || 0) + pts;
                  }
                }
              }
            }
            setRoundScores(scores);
            setGameState('ROUND_OVER');
          }
          return nextIndex;
        });
      }
    };

    physicsRef.current = requestAnimationFrame(updatePhysics);

    return () => {
      if (physicsRef.current) cancelAnimationFrame(physicsRef.current);
    }
  }, [gameState, turns]);

  useEffect(() => {
    if (gameState === 'ROUND_OVER') {
      let startTime = Date.now();
      let remaining = 5000;
      let timer: ReturnType<typeof setTimeout>;

      const tick = () => {
        if (isMenuOpenRef.current) {
          // Pause timer by shifting start time
          startTime = Date.now() - (5000 - remaining); 
          timer = setTimeout(tick, 100);
          return;
        }
        remaining = 5000 - (Date.now() - startTime);
        if (remaining <= 0) {
          resetRound();
        } else {
          timer = setTimeout(tick, 100);
        }
      };
      timer = setTimeout(tick, 100);

      return () => clearTimeout(timer);
    }
  }, [gameState]);

  return (
    <div
      className="w-full h-[100dvh] bg-white font-sans flex flex-col overflow-hidden touch-none select-none cursor-pointer relative"
      onPointerDown={handleSwitch}
    >
      {/* Header Section: High Contrast Status */}
      <div className="flex justify-between items-center px-6 py-4 md:px-12 md:py-8 border-b-8 border-black bg-yellow-400 shrink-0 z-40">
        <motion.div
           animate={gameState === 'READY' ? { scale: [1, 1.05, 1] } : { scale: 1 }}
           transition={{ repeat: gameState === 'READY' ? Infinity : 0, duration: 1.5 }}
           className="flex flex-col"
        >
           <span className="text-xl md:text-2xl font-black uppercase tracking-widest text-black mb-1">Status</span>
           <h1 className="text-3xl md:text-5xl font-black text-black leading-none whitespace-nowrap">
            {gameState === 'PROMPT' && 'Waiting... ⏳'}
            {gameState === 'READY' && 'HIT TO PLAY! 🚦'}
            {gameState === 'CHARGING' && 'WAIT FOR YELLOW! ⚡'}
            {gameState === 'SLIDING' && 'SLIDING... 🥌'}
            {gameState === 'ROUND_OVER' && roundScores && Object.keys(roundScores).length > 0 && 'MATCH OVER! 🎉'}
            {gameState === 'ROUND_OVER' && roundScores && Object.keys(roundScores).length === 0 && 'NICE TRY! 👍'}
            {gameState === 'AIMING' && 'SET ANGLE! 🎯'}
          </h1>
        </motion.div>
        <div className="flex-col items-end hidden md:flex">
          <div className="flex items-center gap-4">
            <span className="text-xl font-black uppercase tracking-widest text-gray-700 mb-1 border-black">Turn {Math.min(currentTurnIndex + 1, turns.length)} / {turns.length}</span>
          </div>
          <span className="text-3xl font-black text-black leading-none text-right">
            {currentTurn ? `${currentTurn.teamName}` : 'Finished'}
          </span>
        </div>
      </div>

      {/* Game Arena: The Rink */}
      <div className="flex-1 bg-blue-50 relative border-y-0 md:border-y-[24px] border-blue-200 w-full overflow-hidden flex items-center justify-center">
        {/* Aspect Ratio Container */}
        <div className="w-full max-w-[1500px] relative shadow-inner" style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
          
          {/* Lane Lines for Tracking */}
          <div className="absolute top-1/2 left-0 right-0 h-1 md:h-2 bg-blue-200 -translate-y-1/2 opacity-50" />

          {/* The House (Target) Olympic Standard Colors */}
          <div 
            className="absolute rounded-full bg-blue-700 flex items-center justify-center -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{ 
              left: `${(TARGET_X / WIDTH) * 100}%`, 
              top: `${(TARGET_Y / HEIGHT) * 100}%`,
              width: `${(300 / WIDTH) * 100}%`, 
              height: `${(300 / HEIGHT) * 100}%`,
            }}
          >
            <div className="w-[66.6%] h-[66.6%] rounded-full bg-white flex items-center justify-center">
              <div className="w-[50%] h-[50%] rounded-full bg-red-600 flex items-center justify-center">
                 <div className="w-[25%] h-[25%] rounded-full bg-white shadow-inner flex items-center justify-center">
                     <div className="w-[10%] h-[10%] bg-black rounded-full" />
                 </div>
              </div>
            </div>
          </div>

          {/* Aiming Reference inside the rink */}
          {(gameState === 'AIMING' || gameState === 'CHARGING') && (
            <div 
              className="absolute pointer-events-none z-10 origin-left -translate-y-1/2"
              style={{
                left: `${(START_X / WIDTH) * 100}%`,
                top: `${(START_Y / HEIGHT) * 100}%`,
                width: '30%',
                transform: `translateY(-50%) rotate(${angle * 0.45}deg)`,
              }}
            >
              <div className="ml-[10%] h-1 md:h-2 lg:h-3 w-full bg-red-500/50 rounded-r-full border border-white/50 border-r-2" />
            </div>
          )}

          {/* Render All Stones */}
          {stones.map(s => (
            <div
              key={s.id}
              className="absolute z-30 pointer-events-none flex items-center justify-center -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${(s.x / WIDTH) * 100}%`,
                top: `${(s.y / HEIGHT) * 100}%`,
                width: `${(STONE_R * 2 / WIDTH) * 100}%`,
                height: `${(STONE_R * 2 / HEIGHT) * 100}%`,
              }}
            >
              <div className="w-full h-full flex items-center justify-center select-none shadow-[2px_10px_20px_rgba(0,0,0,0.5)] rounded-full">
                <svg viewBox="0 0 100 100" className="w-[110%] h-[110%] drop-shadow-xl overflow-visible">
                  <circle cx="50" cy="50" r="48" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="2" />
                  <circle cx="50" cy="50" r="40" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1" />
                  <circle cx="50" cy="50" r="22" fill={s.colorPrimary} stroke={s.colorSecondary} strokeWidth="3" />
                  <circle cx="40" cy="50" r="6" fill="#475569" />
                  <circle cx="60" cy="50" r="6" fill="#475569" />
                  <rect x="38" y="44" width="24" height="12" rx="4" fill={s.colorSecondary} />
                </svg>
              </div>
            </div>
          ))}

          {/* Current Player Stone waiting to be fired */}
          {currentTurn && (gameState === 'PROMPT' || gameState === 'READY' || gameState === 'AIMING' || gameState === 'CHARGING') && (
            <div
              className="absolute z-40 pointer-events-none flex flex-col items-center justify-center -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${(START_X / WIDTH) * 100}%`,
                top: `${(START_Y / HEIGHT) * 100}%`,
                width: `${(STONE_R * 2 / WIDTH) * 100}%`,
                height: `${(STONE_R * 2 / HEIGHT) * 100}%`,
              }}
            >
              <div className="absolute bottom-full mb-1 lg:mb-4 text-sm md:text-xl font-black text-blue-900 bg-white px-2 md:px-4 py-1 rounded-full border-2 md:border-4 border-blue-900 uppercase shadow-md whitespace-nowrap z-20">
                {gameState === 'PROMPT' ? 'Waiting...' : gameState === 'READY' ? 'Ready!' : gameState === 'AIMING' ? 'Angle!' : 'Power!'}
              </div>
              <div className="w-full h-full flex items-center justify-center select-none shadow-[2px_10px_20px_rgba(0,0,0,0.5)] rounded-full">
                <svg viewBox="0 0 100 100" className="w-[110%] h-[110%] drop-shadow-xl overflow-visible">
                  <circle cx="50" cy="50" r="48" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="2" />
                  <circle cx="50" cy="50" r="40" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="1" />
                  <circle cx="50" cy="50" r="22" fill={currentTurn.colorPrimary} stroke={currentTurn.colorSecondary} strokeWidth="3" />
                  <circle cx="40" cy="50" r="6" fill="#475569" />
                  <circle cx="60" cy="50" r="6" fill="#475569" />
                  <rect x="38" y="44" width="24" height="12" rx="4" fill={currentTurn.colorSecondary} />
                </svg>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Interaction Control: Power Meter */}
      <div className="h-[150px] md:h-[220px] bg-black p-4 md:p-6 flex flex-col gap-2 md:gap-4 shrink-0 z-40">
        <div className="flex justify-between items-end px-2 md:px-4">
          <span className="text-white text-xl md:text-3xl font-black uppercase tracking-tight">
             {gameState === 'AIMING' ? 'Angle' : 'Power Level'}
          </span>
          <span className="text-yellow-400 text-lg md:text-5xl font-black">
             {gameState === 'READY' ? 'HIT SWITCH!' : gameState === 'AIMING' ? 'SET ANGLE!' : 'SET POWER!'}
          </span>
        </div>
        
        {/* Visual Power Meter */}
        <div className="w-full h-12 md:h-24 bg-gray-800 rounded-full border-[4px] md:border-8 border-white overflow-hidden flex relative shadow-inner">
          <div className="h-full bg-gray-900 border-r-[2px] md:border-r-4 border-black w-[56%]" />
          <div className="h-full bg-yellow-400 border-r-[2px] md:border-r-4 border-black flex items-center justify-center relative overflow-hidden w-[8%]">
             <div className="absolute inset-0 bg-yellow-300 opacity-50 animate-pulse mix-blend-overlay"></div>
          </div>
          <div className="h-full bg-red-600 w-[36%]" />

          {/* Current Marker */}
          <div
            className="absolute top-0 bottom-0 w-4 md:w-8 bg-white shadow-[0_0_20px_white] z-20 border-x-[3px] md:border-x-[4px] border-black"
            style={{ left: `calc(${power}% - 8px)`, transform: 'translateX(-50%)' }}
          ></div>
        </div>

        {/* Large Instruction Text for Aides */}
        <div className="text-center mt-1 hidden md:block">
          <p className="text-white text-xs md:text-lg font-bold uppercase tracking-[0.2em] opacity-80">
            Press switch to start • Press to set angle • Press to set power
          </p>
        </div>
      </div>

      {/* Teacher Prompt Modal */}
      {gameState === 'PROMPT' && currentTurn && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50 pointer-events-none">
          <motion.div
            initial={{ scale: 0, y: 50 }}
            animate={{ scale: 1, y: 0 }}
            className="bg-white border-[8px] md:border-[12px] border-black p-6 md:p-16 shadow-[16px_16px_0px_rgba(0,0,0,1)] flex flex-col items-center pointer-events-auto"
          >
            <div className="text-[40px] md:text-[80px] leading-none mb-4 uppercase text-center font-black drop-shadow-md" style={{ color: currentTurn.colorPrimary }}>
              {currentTurn.teamName}
            </div>
            <h2 className="text-3xl md:text-5xl font-black tracking-widest text-black text-center whitespace-nowrap mb-8 border-b-8 border-black pb-4">
               {currentTurn.playerName}
            </h2>
            <button 
              className="bg-yellow-400 text-black py-4 px-8 text-2xl font-black uppercase text-center border-4 border-black hover:bg-yellow-300 shadow-[8px_8px_0px_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all active:translate-y-1 active:shadow-none"
              onClick={(e) => { e.stopPropagation(); handleSwitch(); }}
            >
              Start Turn 🚀
            </button>
          </motion.div>
        </div>
      )}

      {/* Result Modals */}
      {gameState === 'ROUND_OVER' && roundScores && Object.keys(roundScores).length > 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50 pointer-events-none">
          <Confetti />
          <motion.div
            initial={{ scale: 0, rotate: -10 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', bounce: 0.6 }}
            className="bg-yellow-400 border-[8px] md:border-[12px] border-black p-6 md:p-16 shadow-[16px_16px_0px_rgba(0,0,0,1)] flex flex-col items-center pointer-events-auto"
          >
            <div className="text-[80px] md:text-[140px] leading-none mb-4">🏆</div>
            <h2 className="text-4xl md:text-7xl font-black uppercase tracking-widest text-black text-center whitespace-nowrap px-4 pb-4">
              MATCH OVER!
            </h2>
            <div className="w-full flex justify-center mt-4 border-t-8 border-black pt-4">
              <button 
                className="bg-white text-black py-4 px-8 text-2xl font-black uppercase text-center border-4 border-black hover:bg-gray-100 shadow-[8px_8px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none"
                onClick={(e) => { e.stopPropagation(); handleSwitch(); /* -> resetRound */ }}
              >
                View Standings
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {gameState === 'ROUND_OVER' && roundScores && Object.keys(roundScores).length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50 pointer-events-none">
          <motion.div
            initial={{ scale: 0, rotate: 10 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', bounce: 0.4 }}
            className="bg-white border-[8px] md:border-[12px] border-black p-6 md:p-16 shadow-[16px_16px_0px_rgba(0,0,0,1)] flex flex-col items-center pointer-events-auto"
          >
            <div className="text-[80px] md:text-[140px] leading-none mb-4">👎</div>
            <h2 className="text-4xl md:text-7xl font-black uppercase tracking-widest text-black text-center whitespace-nowrap">
              NO POINTS!
            </h2>
            <div className="w-full flex justify-center mt-8 border-t-8 border-black pt-4">
              <button 
                className="bg-yellow-400 text-black py-4 px-8 text-2xl font-black uppercase text-center border-4 border-black hover:bg-yellow-300 shadow-[8px_8px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none"
                onClick={(e) => { e.stopPropagation(); handleSwitch(); /* -> resetRound */ }}
              >
                View Standings
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Pause Menu Overlay */}
      {isMenuOpen && (
        <div className="absolute inset-0 bg-black/80 z-[100] flex items-center justify-center">
          <div 
            className="bg-white border-[8px] border-black p-8 md:p-12 w-11/12 max-w-md shadow-[16px_16px_0px_rgba(0,0,0,1)] flex flex-col gap-4 md:gap-6"
            onPointerDown={(e) => e.stopPropagation()} // Prevent trigger underneath
          >
            <h2 className="text-3xl md:text-5xl font-black uppercase tracking-widest text-center border-b-8 border-black pb-4 mb-2 md:mb-4">Paused</h2>
            <button 
              className="text-lg md:text-2xl font-bold border-4 border-black py-4 px-6 hover:bg-black hover:text-white transition-colors uppercase tracking-wider shadow-[4px_4px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none"
              onClick={(e) => { e.stopPropagation(); setSoundEnabled(!soundEnabled); }}
            >
              Sound: {soundEnabled ? 'ON 🔊' : 'OFF 🔇'}
            </button>
            <button 
              className="text-lg md:text-2xl font-bold border-4 border-black py-4 px-6 hover:bg-blue-600 hover:text-white transition-colors uppercase tracking-wider bg-blue-100 shadow-[4px_4px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none"
              onClick={(e) => {
                 e.stopPropagation();
                 onExport();
              }}
            >
              Export Scores 📋
            </button>
            <button 
              className="text-lg md:text-2xl font-bold border-4 border-black py-4 px-6 hover:bg-red-600 hover:text-white transition-colors uppercase tracking-wider bg-red-100 shadow-[4px_4px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(false);
                onQuit();
              }}
            >
              Quit to Main Menu 🚪
            </button>
            <button 
              className="text-lg md:text-2xl font-bold border-4 border-black py-4 px-6 hover:bg-green-500 hover:text-white transition-colors uppercase tracking-wider mt-4 shadow-[4px_4px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none bg-green-100"
              onClick={(e) => { e.stopPropagation(); setIsMenuOpen(false); }}
            >
              Resume Game ▶️
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
