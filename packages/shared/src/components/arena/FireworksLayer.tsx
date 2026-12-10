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

export const FireworksLayer: React.FC<{ active?: boolean; durationSec?: number; onLargeBurst?: () => void }> = ({
  active = true,
  durationSec = Number.POSITIVE_INFINITY,
  onLargeBurst,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const handleResize = () => {
      width = canvas.width = canvas.clientWidth;
      height = canvas.height = canvas.clientHeight;
    };
    handleResize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(canvas);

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

    let lastSpawn = -3000;
    let burst = 0;
    let previousFrame = 0;
    const render = (time: number) => {
      const step = previousFrame ? Math.min(2, (time - previousFrame) / 16.67) : 1;
      previousFrame = time;
      ctx.clearRect(0, 0, width, height);

      if (isSpawning && !document.hidden && time - lastSpawn >= 2450) {
        lastSpawn = time;
        const large = burst % 3 === 0;
        const x = width * (burst % 2 === 0 ? .18 : .83);
        spawnFirework(x, height * (.18 + Math.random() * .22), large ? 60 : 31);
        if (large) {
          spawnFirework(width - x, height * .38, 27);
          onLargeBurst?.();
        }
        for (let i = 0; i < 13; i++) {
          particles.push({
            x: width * Math.random(), y: 0, vx: (Math.random() - .5) * 1.4, vy: 1 + Math.random() * 2,
            size: 1.7, color: CHAMPIONSHIP_COLORS[i % CHAMPIONSHIP_COLORS.length],
            alpha: .8, decay: .005, gravity: .011, spin: 5, rotation: 90,
          });
        }
        burst++;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vy += p.gravity * step;
        p.alpha -= p.decay * step;
        if (p.rotation !== undefined && p.spin !== undefined) {
          p.rotation += p.spin * step;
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
      observer.disconnect();
      ctx.clearRect(0, 0, width, height);
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [active, durationSec, onLargeBurst]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none w-full h-full"
      aria-hidden="true"
    />
  );
};
