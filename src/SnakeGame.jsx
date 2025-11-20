import React, { useEffect, useMemo, useRef, useState } from "react";

// Single-file React Snake game with Tailwind styling
// - Arrow keys / WASD / HJKL to move
// - Space to start/pause, R to restart
// - Click the board to focus on desktop; swipe on mobile

const ROWS = 20;
const COLS = 20;
const INITIAL_SPEED_MS = 150; // lower = faster
const MIN_SPEED_MS = 60;
const SPEED_STEP = 5;

const DIRS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
  h: { x: -1, y: 0 },
  j: { x: 0, y: 1 },
  k: { x: 0, y: -1 },
  l: { x: 1, y: 0 },
};

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

function inBounds(c) {
  return c.x >= 0 && c.x < COLS && c.y >= 0 && c.y < ROWS;
}

function randInt(n) {
  return Math.floor(Math.random() * n);
}

function randomFreeCell(snake) {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  let x, y;
  let tries = 0;
  do {
    x = randInt(COLS);
    y = randInt(ROWS);
    tries++;
    if (tries > 10_000) break; // fallback guard
  } while (occupied.has(`${x},${y}`));
  return { x, y };
}

function nextHead(head, dir) {
  return { x: head.x + dir.x, y: head.y + dir.y };
}

function isReverse(curr, next) {
  return curr.x + next.x === 0 && curr.y + next.y === 0;
}

export default function SnakeGame() {
  // snake is an array of segments: [head, ...tail]
  const [snake, setSnake] = useState(() => [
    { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) },
    { x: Math.floor(COLS / 2) - 1, y: Math.floor(ROWS / 2) },
    { x: Math.floor(COLS / 2) - 2, y: Math.floor(ROWS / 2) },
  ]);
  const [dir, setDir] = useState({ x: 1, y: 0 });
  const [food, setFood] = useState(() => randomFreeCell([
    { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) },
    { x: Math.floor(COLS / 2) - 1, y: Math.floor(ROWS / 2) },
    { x: Math.floor(COLS / 2) - 2, y: Math.floor(ROWS / 2) },
  ]));
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [speed, setSpeed] = useState(INITIAL_SPEED_MS);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);

  const boardRef = useRef(null);
  const dirRef = useRef(dir);
  const runningRef = useRef(running);
  const foodRef = useRef(food);

  useEffect(() => {
    dirRef.current = dir;
  }, [dir]);
  useEffect(() => {
    runningRef.current = running;
  }, [running]);
  useEffect(() => {
    foodRef.current = food;
  }, [food]);

  // Load high score
  useEffect(() => {
    const hs = Number(localStorage.getItem("snake_highscore") || 0);
    setHighScore(hs);
  }, []);

  // Save high score
  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem("snake_highscore", String(score));
    }
  }, [score, highScore]);

  const snakeSet = useMemo(() => new Set(snake.map((p) => `${p.x},${p.y}`)), [
    snake,
  ]);

  const step = () => {
    setSnake((prev) => {
      const head = prev[0];
      const currentDir = dirRef.current;
      const nh = nextHead(head, currentDir);

      // collisions with wall or self
      if (!inBounds(nh) || prev.some((p) => sameCell(p, nh))) {
        setRunning(false);
        setGameOver(true);
        return prev; // freeze on collision
      }

      // eat?
      if (sameCell(nh, foodRef.current)) {
        const grown = [nh, ...prev];
        setScore((s) => s + 1);
        setFood(randomFreeCell(grown));
        setSpeed((ms) => Math.max(MIN_SPEED_MS, ms - SPEED_STEP));
        return grown;
      }

      // normal move
      return [nh, ...prev.slice(0, -1)];
    });
  };

  // main loop
  useEffect(() => {
    if (!running) return;
    const id = setInterval(step, speed);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, speed, food]);

  // keyboard controls
  useEffect(() => {
    const onKey = (e) => {
      const key = e.key;
      if (key === " ") {
        e.preventDefault();
        toggleRun();
        return;
      }
      if (key === "r" || key === "R") {
        e.preventDefault();
        restart();
        return;
      }
      const nd = DIRS[key];
      if (!nd) return;
      e.preventDefault();
      setDir((curr) => (isReverse(curr, nd) ? curr : nd));
      if (!runningRef.current && !gameOver) setRunning(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gameOver]);

  // touch/swipe controls for mobile
  const touchStart = useRef(null);
  const onTouchStart = (e) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e) => {
    if (!touchStart.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    let nd;
    if (ax > ay) {
      nd = dx > 0 ? DIRS.ArrowRight : DIRS.ArrowLeft;
    } else {
      nd = dy > 0 ? DIRS.ArrowDown : DIRS.ArrowUp;
    }
    setDir((curr) => (isReverse(curr, nd) ? curr : nd));
    if (!runningRef.current && !gameOver) setRunning(true);
    touchStart.current = null;
  };

  function toggleRun() {
    if (gameOver) return;
    setRunning((r) => !r);
    if (boardRef.current) boardRef.current.focus();
  }

  function restart() {
    setSnake([
      { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) },
      { x: Math.floor(COLS / 2) - 1, y: Math.floor(ROWS / 2) },
      { x: Math.floor(COLS / 2) - 2, y: Math.floor(ROWS / 2) },
    ]);
    setDir({ x: 1, y: 0 });
    const base = [
      { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) },
      { x: Math.floor(COLS / 2) - 1, y: Math.floor(ROWS / 2) },
      { x: Math.floor(COLS / 2) - 2, y: Math.floor(ROWS / 2) },
    ];
    setFood(randomFreeCell(base));
    setSpeed(INITIAL_SPEED_MS);
    setScore(0);
    setGameOver(false);
    setRunning(false);
    if (boardRef.current) boardRef.current.focus();
  }

  // render grid cells
  const cells = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const key = `${x},${y}`;
      const isHead = sameCell({ x, y }, snake[0]);
      const isBody = !isHead && snakeSet.has(key);
      const isFood = sameCell({ x, y }, food);
      let classes = "rounded-sm border border-slate-800";
      if (isHead) {
        classes += " bg-emerald-500 shadow-inner";
      } else if (isBody) {
        classes += " bg-emerald-300/90";
      } else if (isFood) {
        classes += " bg-rose-500";
      } else {
        classes += " bg-slate-900";
      }
      cells.push(
        <div
          key={key}
          className={classes}
          style={{ aspectRatio: "1 / 1" }}
        />
      );
    }
  }

  return (
    <div className="w-full min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl">
        <header className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">🐍 React Snake</h1>
          <div className="flex items-center gap-3 text-sm">
            <span className="px-2 py-1 rounded-xl bg-slate-800/70 border border-slate-700">Score: <b>{score}</b></span>
            <span className="px-2 py-1 rounded-xl bg-slate-800/70 border border-slate-700">Best: <b>{highScore}</b></span>
            <span className="hidden md:inline px-2 py-1 rounded-xl bg-slate-800/70 border border-slate-700">Speed: {speed}ms</span>
          </div>
        </header>

        <div className="grid md:grid-cols-[1fr_auto] gap-4 items-start">
          <div className="flex flex-col gap-3">
            <div
              ref={boardRef}
              tabIndex={0}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              onClick={() => boardRef.current?.focus()}
              className="outline-none select-none relative mx-auto w-full max-w-md aspect-square rounded-2xl bg-slate-900 border border-slate-800 p-2 shadow-xl"
              style={{}}
            >
              {/* Grid */}
              <div
                className="grid gap-[2px] w-full h-full"
                style={{
                  gridTemplateColumns: `repeat(${COLS}, 1fr)`,
                  gridTemplateRows: `repeat(${ROWS}, 1fr)`,
                }}
              >
                {cells}
              </div>

              {/* Overlays */}
              {!running && !gameOver && (
                <Overlay>
                  <div className="text-center space-y-3">
                    <p className="text-lg opacity-80">Press <kbd className="px-2 py-1 rounded bg-slate-800 border border-slate-700">Space</kbd> or tap to start</p>
                    <p className="opacity-70 text-sm">Use Arrow keys / WASD / HJKL • Eat the 🍎, don’t hit walls or yourself</p>
                  </div>
                </Overlay>
              )}
              {gameOver && (
                <Overlay>
                  <div className="text-center space-y-2">
                    <p className="text-2xl font-semibold">Game Over</p>
                    <p className="opacity-80">Score: <b>{score}</b>{score > highScore ? " • New Best!" : ""}</p>
                    <div className="flex gap-2 justify-center mt-1">
                      <button onClick={restart} className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 transition border border-emerald-400/30 shadow">
                        Restart (R)
                      </button>
                    </div>
                  </div>
                </Overlay>
              )}
            </div>

            {/* Mobile controls */}
            <div className="md:hidden grid grid-cols-3 gap-2 mx-auto w-full max-w-md">
              <div />
              <ControlButton onClick={() => setDir((c) => (isReverse(c, DIRS.ArrowUp) ? c : DIRS.ArrowUp))} label="↑" />
              <div />
              <ControlButton onClick={() => setDir((c) => (isReverse(c, DIRS.ArrowLeft) ? c : DIRS.ArrowLeft))} label="←" />
              <button
                onClick={toggleRun}
                className="rounded-2xl bg-slate-800 border border-slate-700 py-3 text-sm font-medium"
              >
                {running ? "Pause" : "Start"}
              </button>
              <ControlButton onClick={() => setDir((c) => (isReverse(c, DIRS.ArrowRight) ? c : DIRS.ArrowRight))} label="→" />
              <div />
              <ControlButton onClick={() => setDir((c) => (isReverse(c, DIRS.ArrowDown) ? c : DIRS.ArrowDown))} label="↓" />
              <div />
            </div>
          </div>

          {/* Sidebar */}
          <aside className="flex flex-col gap-2">
            <button
              onClick={toggleRun}
              className="px-4 py-2 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 transition text-sm font-medium"
            >
              {running ? "Pause (Space)" : gameOver ? "Resume disabled" : "Start (Space)"}
            </button>
            <button
              onClick={restart}
              className="px-4 py-2 rounded-2xl bg-rose-600 hover:bg-rose-500 border border-rose-400/30 transition text-sm font-medium"
            >
              Restart (R)
            </button>
            <div className="mt-2 text-xs leading-relaxed opacity-80">
              <p>Controls:</p>
              <ul className="list-disc ml-5">
                <li>Move: Arrow keys / WASD / HJKL</li>
                <li>Start/Pause: Space</li>
                <li>Restart: R</li>
                <li>Mobile: swipe or use on-screen arrows</li>
              </ul>
            </div>
          </aside>
        </div>

        <footer className="mt-6 text-xs opacity-60 text-center md:text-left">
          <p>
            Tip: Click or tap the board to focus it for keyboard input. High score is saved locally.
          </p>
        </footer>
      </div>
    </div>
  );
}

function Overlay({ children }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-slate-950/70 backdrop-blur-sm">
      <div className="p-4 md:p-6 rounded-2xl bg-slate-900/80 border border-slate-700 shadow-xl">
        {children}
      </div>
    </div>
  );
}

function ControlButton({ onClick, label }) {
  return (
    <button
      onClick={onClick}
      className="rounded-2xl bg-slate-800 border border-slate-700 py-3 text-lg font-semibold"
    >
      {label}
    </button>
  );
}
