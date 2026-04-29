import React, { useState, useEffect } from 'react';
import CurlingGame from './CurlingGame';

export type PlayerTurn = {
  teamId: string;
  teamName: string;
  playerName: string;
  colorPrimary: string;
  colorSecondary: string;
};

type AppView = 'LOADING' | 'MAIN_MENU' | 'SETUP' | 'GAME' | 'LEADERBOARD';

type Team = {
  id: string;
  name: string;
  players: string[];
  totalScore: number;
  colorPrimary: string;
  colorSecondary: string;
};

const TEAM_COLORS = [
  { primary: '#ef4444', secondary: '#991b1b' }, // Red
  { primary: '#3b82f6', secondary: '#1e3a8a' }, // Blue
  { primary: '#22c55e', secondary: '#166534' }, // Green
  { primary: '#f59e0b', secondary: '#92400e' }, // Yellow
  { primary: '#a855f7', secondary: '#581c87' }, // Purple
  { primary: '#ec4899', secondary: '#831843' }, // Pink
  { primary: '#06b6d4', secondary: '#164e63' }, // Cyan
  { primary: '#fd9a00', secondary: '#a16207' }, // Orange
];

// Local storage helper
const loadTeams = (): Team[] => {
  try {
    const data = localStorage.getItem('curling_teams');
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}
const saveTeams = (teams: Team[]) => localStorage.setItem('curling_teams', JSON.stringify(teams));

export default function App() {
  const [view, setView] = useState<AppView>('LOADING');
  const [teams, setTeams] = useState<Team[]>([]);

  // Setup state
  const [setupMode, setSetupMode] = useState<'SOLO' | 'TEAM'>('SOLO');
  const [tempTeams, setTempTeams] = useState<{name: string, players: string[]}[]>([{name: '', players: ['']}]);

  // Game state
  const [matchTurns, setMatchTurns] = useState<PlayerTurn[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    // Fake loading screen
    setTimeout(() => {
      setTeams(loadTeams());
      setView('MAIN_MENU');
    }, 1500);
  }, []);

  const startSetup = (mode: 'SOLO' | 'TEAM') => {
    setSetupMode(mode);
    setTempTeams(mode === 'SOLO' ? [{name: '', players: ['']}] : [{name: '', players: ['', '', '']}, {name: '', players: ['', '', '']}]);
    setView('SETUP');
  };

  const submitSetup = () => {
    let newTeams = tempTeams.map((t, idx) => {
      const color = TEAM_COLORS[idx % TEAM_COLORS.length];
      if (setupMode === 'SOLO') {
        const playerName = t.players[0] || `Player ${idx+1}`;
        return {
          id: Date.now().toString() + idx,
          name: playerName,
          players: [playerName],
          totalScore: 0,
          colorPrimary: color.primary,
          colorSecondary: color.secondary,
        };
      } else {
        return {
          id: Date.now().toString() + idx,
          name: t.name || `Team ${idx+1}`,
          players: t.players.map((p, i) => p || `Player ${i+1}`),
          totalScore: 0,
          colorPrimary: color.primary,
          colorSecondary: color.secondary,
        };
      }
    });

    if (newTeams.length === 1 && newTeams[0].players.length === 1) {
       const color = TEAM_COLORS[1 % TEAM_COLORS.length];
       newTeams.push({
          id: 'computer_ai_' + Date.now(),
          name: 'Computer',
          players: ['Computer AI'],
          totalScore: 0,
          colorPrimary: color.primary,
          colorSecondary: color.secondary,
       });
    }
    
    setTeams(prev => {
      const merged = [...prev, ...newTeams];
      saveTeams(merged);
      return merged;
    });

    const turns: PlayerTurn[] = [];
    const SHOTS_PER_TEAM = 4; // Each team gets 4 stones per match
    for (let shot = 0; shot < SHOTS_PER_TEAM; shot++) {
      for (const t of newTeams) {
        const playerIndex = shot % t.players.length;
        turns.push({
          teamId: t.id,
          teamName: t.name,
          playerName: t.players[playerIndex],
          colorPrimary: t.colorPrimary,
          colorSecondary: t.colorSecondary,
        });
      }
    }
    setMatchTurns(turns);
    setView('GAME');
  };

  const handleFinishGame = (scores: Record<string, number>) => {
    setTeams(prev => {
      const updated = prev.map(t => {
        if (scores[t.id]) {
          return { ...t, totalScore: t.totalScore + scores[t.id] };
        }
        return t;
      });
      saveTeams(updated);
      return updated;
    });

    setMatchTurns([]);
    setView('LEADERBOARD');
  };

  if (view === 'LOADING') {
    return (
      <div className="w-full h-screen bg-blue-900 flex items-center justify-center">
        <h1 className="text-white text-6xl font-black animate-pulse">LOADING... 🥌</h1>
      </div>
    );
  }

  if (view === 'MAIN_MENU') {
    return (
      <div className="w-full h-screen bg-blue-50 flex flex-col items-center justify-center gap-8 px-4">
        <h1 className="text-6xl md:text-8xl font-black text-blue-900 text-center uppercase tracking-tighter drop-shadow-md">
          Curling<br/>Champ
        </h1>
        <div className="flex flex-col gap-4 w-full max-w-sm">
          <button 
            onClick={() => startSetup('SOLO')}
            className="w-full bg-yellow-400 text-black py-4 text-2xl font-black uppercase text-center border-4 border-black hover:bg-yellow-300 shadow-[8px_8px_0px_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all"
          >
            Solo / Practice
          </button>
          <button 
            onClick={() => startSetup('TEAM')}
            className="w-full bg-red-500 text-white py-4 text-2xl font-black uppercase text-center border-4 border-black hover:bg-red-400 shadow-[8px_8px_0px_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all"
          >
            Team Playoff
          </button>
          <button 
            onClick={() => setView('LEADERBOARD')}
            className="w-full bg-blue-500 text-white py-4 text-2xl font-black uppercase text-center border-4 border-black hover:bg-blue-400 shadow-[8px_8px_0px_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all"
          >
            Leaderboard
          </button>
        </div>
      </div>
    );
  }

  if (view === 'SETUP') {
    return (
      <div className="w-full min-h-screen bg-blue-50 flex flex-col items-center py-12 px-4">
        <h2 className="text-4xl font-black text-blue-900 uppercase mb-8">
          Setup {setupMode === 'SOLO' ? 'Solo' : 'Teams'}
        </h2>
        
        <div className="flex flex-col w-full max-w-md gap-4">
          {setupMode === 'SOLO' && tempTeams.map((t, idx) => (
            <div key={idx} className="bg-white p-6 border-4 border-black shadow-[8px_8px_0px_rgba(0,0,0,1)] flex flex-col gap-4 relative">
              {tempTeams.length > 1 && (
                <button
                  onClick={() => {
                    const newT = [...tempTeams];
                    newT.splice(idx, 1);
                    setTempTeams(newT);
                  }}
                  className="absolute -top-3 -right-3 w-8 h-8 bg-red-500 text-white font-black border-2 border-black rounded-full shadow-[2px_2px_0px_rgba(0,0,0,1)] hover:bg-red-400"
                >
                  X
                </button>
              )}
              <div>
                <label className="block text-xl font-bold mb-2 uppercase">Player {idx+1} Name</label>
                <input 
                  type="text" 
                  placeholder={`Player ${idx+1}`}
                  value={t.players[0]} 
                  onChange={e => {
                    const newT = [...tempTeams];
                    newT[idx].players[0] = e.target.value;
                    setTempTeams(newT);
                  }}
                  className="w-full border-2 border-black p-2 text-xl font-bold bg-gray-50 uppercase" 
                />
              </div>
            </div>
          ))}

          {setupMode === 'SOLO' && (
            <button 
              onClick={() => setTempTeams([...tempTeams, {name: '', players: ['']}])}
              className="bg-gray-200 text-black py-4 font-black uppercase text-xl border-4 border-black hover:bg-gray-300 shadow-[8px_8px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all mt-4"
            >
              + Add Player
            </button>
          )}

          {setupMode === 'TEAM' && tempTeams.map((t, idx) => (
            <div key={idx} className="bg-white p-6 border-4 border-black shadow-[8px_8px_0px_rgba(0,0,0,1)] flex flex-col gap-4 relative">
              {tempTeams.length > 2 && (
                <button
                  onClick={() => {
                    const newT = [...tempTeams];
                    newT.splice(idx, 1);
                    setTempTeams(newT);
                  }}
                  className="absolute -top-3 -right-3 w-8 h-8 bg-red-500 text-white font-black border-2 border-black rounded-full shadow-[2px_2px_0px_rgba(0,0,0,1)] hover:bg-red-400 z-10"
                >
                  X
                </button>
              )}
              <div>
                <label className="block text-sm font-bold mb-1 uppercase">Team {idx+1} Name</label>
                <input 
                  type="text" 
                  placeholder={`Team ${idx+1}`}
                  value={t.name} 
                  onChange={e => {
                    const newT = [...tempTeams];
                    newT[idx].name = e.target.value;
                    setTempTeams(newT);
                  }}
                  className="w-full border-2 border-black p-2 text-xl font-bold bg-gray-50 uppercase" 
                />
              </div>
              
              <div>
                <label className="block text-sm font-bold mb-2 uppercase">Team Members</label>
                <div className="flex flex-col gap-2">
                  {t.players.map((p, pIdx) => (
                    <div key={pIdx} className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder={`Player ${pIdx+1}`}
                        value={p}
                        onChange={e => {
                          const newT = [...tempTeams];
                          newT[idx].players[pIdx] = e.target.value;
                          setTempTeams(newT);
                        }}
                        className="flex-1 border-2 border-black p-2 font-bold bg-gray-50"
                      />
                      {t.players.length > 1 && (
                        <button 
                          onClick={() => {
                            const newT = [...tempTeams];
                            newT[idx].players.splice(pIdx, 1);
                            setTempTeams(newT);
                          }}
                          className="w-10 border-2 border-black bg-red-500 text-white font-black hover:bg-red-400"
                        >
                          -
                        </button>
                      )}
                    </div>
                  ))}
                  <button 
                    onClick={() => {
                      const newT = [...tempTeams];
                      newT[idx].players.push('');
                      setTempTeams(newT);
                    }}
                    className="p-2 border-2 border-black bg-gray-200 text-black font-bold hover:bg-gray-300 mt-2 uppercase text-sm"
                  >
                    + Add Member
                  </button>
                </div>
              </div>
            </div>
          ))}

          {setupMode === 'TEAM' && (
            <button 
              onClick={() => setTempTeams([...tempTeams, {name: '', players: ['', '', '']}])}
              className="bg-gray-200 text-black py-4 font-black uppercase text-xl border-4 border-black hover:bg-gray-300 shadow-[8px_8px_0px_rgba(0,0,0,1)] active:translate-y-1 active:shadow-none transition-all mt-4"
            >
              + Add Team
            </button>
          )}

          <div className="flex gap-4 mt-8">
            <button 
              onClick={() => setView('MAIN_MENU')}
              className="flex-1 bg-white border-4 border-black py-4 font-black uppercase hover:bg-gray-100"
            >
              Back
            </button>
            <button 
              onClick={submitSetup}
              className="flex-1 bg-yellow-400 border-4 border-black py-4 font-black uppercase hover:bg-yellow-300"
            >
              Start Game
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'LEADERBOARD') {
    const sorted = [...teams].sort((a,b) => b.totalScore - a.totalScore);
    
    return (
      <div className="w-full min-h-screen bg-blue-50 flex flex-col items-center py-12 px-4">
        <h2 className="text-4xl md:text-6xl font-black text-blue-900 uppercase mb-8 text-center">
          School Leaderboard
        </h2>
        
        <div className="w-full max-w-2xl bg-white border-4 border-black shadow-[8px_8px_0px_rgba(0,0,0,1)]">
          <div className="flex border-b-4 border-black bg-yellow-400 p-4">
            <div className="flex-1 text-xl font-black uppercase">Rank & Team</div>
            <div className="w-24 text-right text-xl font-black uppercase">Score</div>
          </div>
          {sorted.length === 0 && (
            <div className="p-8 text-center text-gray-500 font-bold uppercase">No teams yet</div>
          )}
          {sorted.map((t, idx) => (
            <div key={t.id} className="flex border-b border-gray-300 p-4 last:border-0 hover:bg-gray-50">
              <div className="flex-1 text-xl font-bold flex items-center gap-4">
                <span className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-900 border border-blue-900">
                  {idx+1}
                </span>
                {t.name}
              </div>
              <div className="w-24 text-right text-2xl font-black text-blue-900">{t.totalScore}</div>
            </div>
          ))}
        </div>

        <div className="flex gap-4 mt-8 w-full max-w-2xl px-4 flex-wrap justify-center">
          <button 
            onClick={() => setView('MAIN_MENU')}
            className="flex-1 min-w-[200px] bg-white border-4 border-black py-4 font-black uppercase hover:bg-gray-100 shadow-[8px_8px_0px_rgba(0,0,0,1)] text-xl active:translate-y-1 active:shadow-none transition-all"
          >
            Back ↩️
          </button>
          <button 
            onClick={() => {
              if (window.confirm("Are you sure you want to clear all team scores?")) {
                setTeams([]);
                saveTeams([]);
              }
            }}
            className="flex-1 min-w-[200px] bg-red-500 text-white border-4 border-black py-4 font-black uppercase hover:bg-red-400 shadow-[8px_8px_0px_rgba(0,0,0,1)] text-xl active:translate-y-1 active:shadow-none transition-all"
          >
            Clear Data 🗑️
          </button>
          <button 
            onClick={() => {
              const data = sorted.map(t => `${t.name}: ${t.totalScore} Points`).join('\n');
              const fileData = `Curling - School Tracking Export\n\n${data}\n`;
              const blob = new Blob([fileData], { type: 'text/plain' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'curling-school-scores.txt';
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="flex-1 min-w-[200px] bg-blue-500 text-white border-4 border-black py-4 font-black uppercase hover:bg-blue-400 shadow-[8px_8px_0px_rgba(0,0,0,1)] text-xl active:translate-y-1 active:shadow-none transition-all"
          >
            Export 📋
          </button>
        </div>
      </div>
    );
  }

  if (view === 'GAME') {
    if (matchTurns.length === 0) {
      setView('MAIN_MENU');
      return null;
    }

    return (
      <div className="relative w-full h-screen">
        <CurlingGame 
          turns={matchTurns}
          onFinish={handleFinishGame}
          onQuit={() => {
            setMatchTurns([]);
            setView('MAIN_MENU');
          }}
          onExport={() => {
            const data = teams.map(t => `${t.name}: ${t.totalScore} Points`).join('\n');
            const fileData = `Curling - School Tracking Export\n\n${data}\n`;
            const blob = new Blob([fileData], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'curling-school-scores.txt';
            a.click();
            URL.revokeObjectURL(url);
          }}
          isMenuOpen={isMenuOpen}
          setIsMenuOpen={setIsMenuOpen}
          soundEnabled={soundEnabled}
          setSoundEnabled={setSoundEnabled}
        />
      </div>
    );
  }

  return null;
}

