import React, { useLayoutEffect, useRef, useState } from 'react';

interface VirtualizedFeedProps<T> {
  items: T[];
  itemHeight: number;
  className?: string;
  getKey: (item: T, index: number) => React.Key;
  renderItem: (item: T, index: number) => React.ReactNode;
}

/** Fixed-height windowed feed that keeps the newest item visible at the bottom. */
export function VirtualizedFeed<T>({ items, itemHeight, className, getKey, renderItem }: VirtualizedFeedProps<T>) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const overscan = 6;
  const firstVisible = Math.floor(scrollTop / itemHeight);
  const visibleCount = Math.ceil(viewportHeight / itemHeight) + overscan * 2;
  const start = Math.max(0, firstVisible - overscan);
  const end = Math.min(items.length, start + visibleCount);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measure = () => setViewportHeight(viewport.clientHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight;
      setScrollTop(viewport.scrollTop);
    }
  }, [items.length, itemHeight]);

  return (
    <div ref={viewportRef} className={className} onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}>
      <div style={{ height: items.length * itemHeight, position: 'relative', flex: '0 0 auto' }}>
        {items.slice(start, end).map((item, offset) => {
          const index = start + offset;
          return (
            <div key={getKey(item, index)} style={{ position: 'absolute', top: index * itemHeight, height: itemHeight, left: 0, right: 0 }}>
              {renderItem(item, index)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
