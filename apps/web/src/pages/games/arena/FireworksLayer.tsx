import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  spin?: number;
  rotation?: number;
}

const CHAMPIONSHIP_COLORS = [
  '#F4C86A', // Gold
  '#7966F5', // Indigo
  '#A092FF', // Soft Violet
  '#35D6A0', // Mint
  '#C9D2E2', // Silver
  '#FF677B', // Coral
  '#FFFFFF', // Sparkle White
];

export const FireworksLayer: React.FC<{ active?: boolean; durationSec?: number }> = ({
  active = true,
  durationSec = Number.POSITIVE_INFINITY,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const particles: Particle[] = [];
    let isSpawning = true;
    const stopTimeout = Number.isFinite(durationSec) ? window.setTimeout(() => {
      isSpawning = false;
    }, durationSec * 1000) : null;

    const spawnFirework = (x: number, y: number, burstCount = 45) => {
      const baseColor = CHAMPIONSHIP_COLORS[Math.floor(Math.random() * CHAMPIONSHIP_COLORS.length)];
      for (let i = 0; i < burstCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 5.5;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.5 + Math.random() * 3.5,
          color: Math.random() > 0.4 ? baseColor : '#F4C86A',
          alpha: 1,
          decay: 0.012 + Math.random() * 0.015,
          gravity: 0.08,
          rotation: Math.random() * 360,
          spin: (Math.random() - 0.5) * 8,
        });
      }
    };

    // Confetti cannons from lower left and right edges
    let lastSpawn = 0;
    const render = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      if (isSpawning && time - lastSpawn > 550) {
        lastSpawn = time;
        // Fire bursts from Left and Right quadrants (preserving center podium)
        const leftX = width * (0.08 + Math.random() * 0.22);
        const rightX = width * (0.7 + Math.random() * 0.22);
        const burstY = height * (0.15 + Math.random() * 0.4);

        spawnFirework(leftX, burstY, 35);
        spawnFirework(rightX, burstY, 35);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.alpha -= p.decay;
        if (p.rotation !== undefined && p.spin !== undefined) {
          p.rotation += p.spin;
        }

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        if (p.rotation) ctx.rotate((p.rotation * Math.PI) / 180);

        // Rectangular confetti chip or glowing circle
        if (i % 2 === 0) {
          ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (particles.length > 0 || isSpawning) {
        animRef.current = requestAnimationFrame(render);
      }
    };

    animRef.current = requestAnimationFrame(render);

    return () => {
      if (stopTimeout !== null) window.clearTimeout(stopTimeout);
      window.removeEventListener('resize', handleResize);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [active, durationSec]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-20 w-full h-full"
      aria-hidden="true"
    />
  );
};
