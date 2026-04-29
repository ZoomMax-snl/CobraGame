import { useState, useEffect, useCallback, useRef } from "react";

const GRID = 20;
const CELL = 22;
const TICK_START = 140;

const Dir = { UP: "UP", DOWN: "DOWN", LEFT: "LEFT", RIGHT: "RIGHT" };
const OPPOSITE = { UP: "DOWN", DOWN: "UP", LEFT: "RIGHT", RIGHT: "LEFT" };

const rand = () => ({ x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) });

const newFood = (snake) => {
  let f;
  do { f = rand(); } while (snake.some(s => s.x === f.x && s.y === f.y));
  return f;
};

const initState = () => {
  const snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  return { snake, food: newFood(snake), dir: Dir.RIGHT, nextDir: Dir.RIGHT, score: 0, alive: true };
};

const COLORS = {
  bg: "#0a0a0f",
  grid: "#0f0f1a",
  head: "#00ff88",
  body: "#00cc66",
  tail: "#008844",
  food: "#ff4466",
  foodGlow: "rgba(255,68,102,0.6)",
  headGlow: "rgba(0,255,136,0.8)",
  border: "#1a1a2e",
  text: "#e0e0ff",
  muted: "#4a4a6a",
  score: "#00ff88",
  ui: "#16213e",
};

export default function SnakeGame() {
  const [state, setState]     = useState(initState);
  const [started, setStarted] = useState(false);
  const [paused, setPaused]   = useState(false);
  const [highScore, setHighScore] = useState(() => {
    try { return parseInt(localStorage.getItem("snake_hs") || "0"); } catch { return 0; }
  });
  const [flash, setFlash]     = useState(false);
  const [particles, setParticles] = useState([]);

  const stateRef  = useRef(state);
  const pausedRef = useRef(paused);
  const startedRef = useRef(started);
  stateRef.current  = state;
  pausedRef.current = paused;
  startedRef.current = started;

  const tickSpeed = useCallback(() => {
    const s = stateRef.current.score;
    return Math.max(60, TICK_START - Math.floor(s / 3) * 8);
  }, []);

  // Game loop
  useEffect(() => {
    if (!started) return;
    const id = setInterval(() => {
      if (pausedRef.current) return;
      setState(prev => {
        if (!prev.alive) return prev;
        const dir = prev.nextDir;
        const head = prev.snake[0];
        const next = {
          x: (head.x + (dir === Dir.RIGHT ? 1 : dir === Dir.LEFT ? -1 : 0) + GRID) % GRID,
          y: (head.y + (dir === Dir.DOWN  ? 1 : dir === Dir.UP   ? -1 : 0) + GRID) % GRID,
        };
        const hitSelf = prev.snake.slice(1).some(s => s.x === next.x && s.y === next.y);
        if (hitSelf) return { ...prev, alive: false };

        const ate = next.x === prev.food.x && next.y === prev.food.y;
        const newSnake = [next, ...prev.snake.slice(0, ate ? undefined : -1)];
        const newScore = ate ? prev.score + 1 : prev.score;

        if (ate) {
          setFlash(true); setTimeout(() => setFlash(false), 120);
          setParticles(ps => [...ps, { id: Date.now(), x: next.x, y: next.y }]);
          setTimeout(() => setParticles(ps => ps.slice(1)), 600);
        }

        return { ...prev, snake: newSnake, food: ate ? newFood(newSnake) : prev.food, dir, nextDir: dir, score: newScore };
      });
    }, tickSpeed());
    return () => clearInterval(id);
  }, [started, state.score, tickSpeed]);

  // Update high score on death
  useEffect(() => {
    if (!state.alive && state.score > highScore) {
      setHighScore(state.score);
      try { localStorage.setItem("snake_hs", String(state.score)); } catch {}
    }
  }, [state.alive]);

  // Keyboard
  useEffect(() => {
    const map = { ArrowUp: Dir.UP, ArrowDown: Dir.DOWN, ArrowLeft: Dir.LEFT, ArrowRight: Dir.RIGHT, w: Dir.UP, s: Dir.DOWN, a: Dir.LEFT, d: Dir.RIGHT };
    const handler = (e) => {
      if (e.key === " " || e.key === "Enter") {
        if (!startedRef.current) { setStarted(true); return; }
        if (!stateRef.current.alive) { restart(); return; }
        setPaused(p => !p); return;
      }
      const d = map[e.key];
      if (d && d !== OPPOSITE[stateRef.current.dir]) {
        if (!startedRef.current) setStarted(true);
        setState(prev => ({ ...prev, nextDir: d }));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // Touch/swipe
  const touchStart = useRef(null);
  const handleTouchStart = (e) => { touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const handleTouchEnd = (e) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
    let d;
    if (Math.abs(dx) > Math.abs(dy)) d = dx > 0 ? Dir.RIGHT : Dir.LEFT;
    else d = dy > 0 ? Dir.DOWN : Dir.UP;
    if (d !== OPPOSITE[stateRef.current.dir]) setState(prev => ({ ...prev, nextDir: d }));
    if (!startedRef.current) setStarted(true);
    touchStart.current = null;
  };

  const restart = () => { setState(initState()); setStarted(true); setPaused(false); setParticles([]); };

  const dpad = (d) => {
    if (!state.alive) { restart(); return; }
    if (!started) setStarted(true);
    if (d !== OPPOSITE[stateRef.current.dir]) setState(prev => ({ ...prev, nextDir: d }));
  };

  const size = GRID * CELL;

  return (
    <div style={{ minHeight: "100vh", background: COLORS.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "16px 8px", userSelect: "none" }}
      onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=DM+Sans:wght@400&display=swap');
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
        @keyframes pop { 0%{transform:scale(1)} 50%{transform:scale(1.4)} 100%{transform:scale(1)} }
        @keyframes float { 0%{opacity:1;transform:translateY(0)} 100%{opacity:0;transform:translateY(-40px)} }
        @keyframes glow { 0%,100%{box-shadow:0 0 10px rgba(0,255,136,0.3)} 50%{box-shadow:0 0 24px rgba(0,255,136,0.7)} }
        @keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 75%{transform:translateX(6px)} }
        @keyframes scanline { 0%{transform:translateY(-100%)} 100%{transform:translateY(100%)} }
        .dpad-btn { background:#16213e; border:1.5px solid #1a3a5c; border-radius:10px; color:#00ff88; font-size:1.2rem; width:52px; height:52px; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:all 0.1s; active:scale(0.9); }
        .dpad-btn:active { background:#1a3a5c; transform:scale(0.92); }
      `}</style>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", maxWidth: size + 8, marginBottom: 12 }}>
        <div>
          <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "1.3rem", fontWeight: 900, color: COLORS.score, textShadow: "0 0 12px rgba(0,255,136,0.6)", letterSpacing: "0.05em" }}>
            SNAKE
          </div>
          <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: "0.65rem", color: COLORS.muted, letterSpacing: "0.1em", textTransform: "uppercase" }}>
            by Lingam 😄
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "0.6rem", color: COLORS.muted, letterSpacing: "0.12em" }}>SCORE</div>
          <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "1.6rem", fontWeight: 700, color: flash ? "#fff" : COLORS.score, textShadow: `0 0 16px ${flash ? "#fff" : "rgba(0,255,136,0.5)"}`, transition: "color 0.1s", animation: flash ? "pop 0.15s ease" : "none" }}>
            {String(state.score).padStart(3, "0")}
          </div>
        </div>
      </div>

      {/* Best score */}
      <div style={{ display: "flex", gap: 20, marginBottom: 10 }}>
        <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "0.62rem", color: COLORS.muted, letterSpacing: "0.1em" }}>
          BEST <span style={{ color: "#ffaa00" }}>{String(highScore).padStart(3, "0")}</span>
        </div>
        <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "0.62rem", color: COLORS.muted, letterSpacing: "0.1em" }}>
          SPEED <span style={{ color: "#aa88ff" }}>{Math.floor((TICK_START - tickSpeed()) / 8) + 1}</span>
        </div>
        <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "0.62rem", color: COLORS.muted, letterSpacing: "0.1em" }}>
          LEN <span style={{ color: "#00ccff" }}>{state.snake.length}</span>
        </div>
      </div>

      {/* Game canvas */}
      <div style={{ position: "relative", width: size, height: size, border: `2px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden", boxShadow: `0 0 30px rgba(0,255,136,0.1), inset 0 0 60px rgba(0,0,0,0.5)`, animation: !state.alive && started ? "shake 0.3s ease" : state.snake.length > 5 ? "glow 2s ease-in-out infinite" : "none" }}>

        {/* Grid background */}
        <svg width={size} height={size} style={{ position: "absolute", top: 0, left: 0 }}>
          <rect width={size} height={size} fill={COLORS.grid} />
          {Array.from({ length: GRID + 1 }).map((_, i) => (
            <g key={i}>
              <line x1={i * CELL} y1={0} x2={i * CELL} y2={size} stroke="#ffffff06" strokeWidth={1} />
              <line x1={0} y1={i * CELL} x2={size} y2={i * CELL} stroke="#ffffff06" strokeWidth={1} />
            </g>
          ))}

          {/* Food */}
          <circle cx={state.food.x * CELL + CELL / 2} cy={state.food.y * CELL + CELL / 2} r={CELL / 2 - 2} fill={COLORS.food} style={{ filter: `drop-shadow(0 0 8px ${COLORS.foodGlow})`, animation: "pulse 1s ease-in-out infinite" }} />
          <circle cx={state.food.x * CELL + CELL / 2} cy={state.food.y * CELL + CELL / 2} r={4} fill="#ffaaaa" />

          {/* Snake */}
          {state.snake.map((seg, i) => {
            const isHead = i === 0;
            const isTail = i === state.snake.length - 1;
            const ratio = i / state.snake.length;
            const g = Math.floor(255 - ratio * 120);
            const color = isHead ? COLORS.head : `rgb(0,${g},${Math.floor(g * 0.5)})`;
            const r = isHead ? 6 : isTail ? 3 : 4;
            return (
              <g key={i}>
                <rect x={seg.x * CELL + 1} y={seg.y * CELL + 1} width={CELL - 2} height={CELL - 2} rx={r} ry={r} fill={color} style={isHead ? { filter: `drop-shadow(0 0 6px ${COLORS.headGlow})` } : {}} />
                {isHead && (
                  <>
                    <circle cx={seg.x * CELL + (state.dir === Dir.LEFT ? CELL * 0.3 : CELL * 0.65)} cy={seg.y * CELL + CELL * 0.35} r={2.5} fill="#001a0a" />
                    <circle cx={seg.x * CELL + (state.dir === Dir.LEFT ? CELL * 0.3 : CELL * 0.65)} cy={seg.y * CELL + CELL * 0.65} r={2.5} fill="#001a0a" />
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {/* Particle effects */}
        {particles.map(p => (
          <div key={p.id} style={{ position: "absolute", left: p.x * CELL + CELL / 2, top: p.y * CELL, color: "#ff4466", fontFamily: "'Orbitron',monospace", fontSize: "0.75rem", fontWeight: 700, animation: "float 0.6s ease forwards", pointerEvents: "none", zIndex: 10 }}>+1</div>
        ))}

        {/* Scanline overlay */}
        <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)", pointerEvents: "none", borderRadius: 10 }} />

        {/* Start overlay */}
        {!started && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, borderRadius: 10 }}>
            <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "2rem", fontWeight: 900, color: COLORS.score, textShadow: "0 0 20px rgba(0,255,136,0.8)", animation: "pulse 1.5s ease-in-out infinite" }}>🐍</div>
            <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "1rem", fontWeight: 700, color: "#fff", letterSpacing: "0.1em" }}>READY?</div>
            <div style={{ fontFamily: "'DM Sans',sans-serif", fontSize: "0.78rem", color: COLORS.muted, textAlign: "center", lineHeight: 1.6 }}>
              Swipe to move<br />or use D-Pad below
            </div>
            <button onClick={() => setStarted(true)} style={{ marginTop: 4, padding: "10px 28px", background: COLORS.score, color: "#000", border: "none", borderRadius: 8, fontFamily: "'Orbitron',monospace", fontSize: "0.82rem", fontWeight: 700, cursor: "pointer", letterSpacing: "0.1em", boxShadow: "0 0 16px rgba(0,255,136,0.5)" }}>
              START
            </button>
          </div>
        )}

        {/* Paused overlay */}
        {paused && started && state.alive && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.8)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 10 }}>
            <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "1.4rem", fontWeight: 900, color: "#ffaa00", textShadow: "0 0 16px rgba(255,170,0,0.6)", animation: "pulse 1s ease-in-out infinite" }}>PAUSED</div>
            <button onClick={() => setPaused(false)} style={{ padding: "10px 28px", background: "#ffaa00", color: "#000", border: "none", borderRadius: 8, fontFamily: "'Orbitron',monospace", fontSize: "0.82rem", fontWeight: 700, cursor: "pointer" }}>RESUME</button>
          </div>
        )}

        {/* Game over overlay */}
        {!state.alive && started && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.88)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, borderRadius: 10 }}>
            <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "1.2rem", fontWeight: 900, color: "#ff4466", textShadow: "0 0 20px rgba(255,68,102,0.8)" }}>GAME OVER</div>
            <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "0.7rem", color: COLORS.muted, letterSpacing: "0.1em" }}>SCORE</div>
            <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "2.4rem", fontWeight: 900, color: COLORS.score, textShadow: "0 0 16px rgba(0,255,136,0.6)" }}>{String(state.score).padStart(3, "0")}</div>
            {state.score === highScore && state.score > 0 && (
              <div style={{ fontFamily: "'Orbitron',monospace", fontSize: "0.7rem", color: "#ffaa00", animation: "pulse 1s ease-in-out infinite" }}>🏆 NEW BEST!</div>
            )}
            <button onClick={restart} style={{ marginTop: 6, padding: "10px 28px", background: COLORS.score, color: "#000", border: "none", borderRadius: 8, fontFamily: "'Orbitron',monospace", fontSize: "0.82rem", fontWeight: 700, cursor: "pointer", letterSpacing: "0.1em", boxShadow: "0 0 16px rgba(0,255,136,0.5)" }}>
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      {/* D-Pad — mobile controls */}
      <div style={{ marginTop: 20, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <div className="dpad-btn" onClick={() => dpad(Dir.UP)}>▲</div>
        <div style={{ display: "flex", gap: 6 }}>
          <div className="dpad-btn" onClick={() => dpad(Dir.LEFT)}>◀</div>
          <div style={{ width: 52, height: 52, background: "#0f0f1a", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#1a3a5c" }} />
          </div>
          <div className="dpad-btn" onClick={() => dpad(Dir.RIGHT)}>▶</div>
        </div>
        <div className="dpad-btn" onClick={() => dpad(Dir.DOWN)}>▼</div>
      </div>

      {/* Pause button */}
      {started && state.alive && (
        <button onClick={() => setPaused(p => !p)} style={{ marginTop: 14, padding: "8px 24px", background: "transparent", border: "1.5px solid #1a3a5c", borderRadius: 8, color: COLORS.muted, fontFamily: "'Orbitron',monospace", fontSize: "0.7rem", cursor: "pointer", letterSpacing: "0.1em", transition: "all 0.18s" }}>
          {paused ? "▶ RESUME" : "⏸ PAUSE"}
        </button>
      )}

      <div style={{ marginTop: 14, fontFamily: "'DM Sans',sans-serif", fontSize: "0.68rem", color: COLORS.muted, textAlign: "center", lineHeight: 1.8 }}>
        Swipe on screen · D-Pad · Arrow keys / WASD<br />
        Speed increases every 3 points 🔥
      </div>
    </div>
  );
}
