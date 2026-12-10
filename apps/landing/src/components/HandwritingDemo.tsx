import React, { useRef, useState } from 'react';
import { Eraser, PenLine, RotateCcw } from 'lucide-react';

type Script = 'ja' | 'zh';
const SCRIPT_DEMOS: Record<Script, { label: string; system: string; reading: string; meaning: string; href: string }> = {
  ja: { label: '日本語 · Kanji', system: 'Chữ Hán dùng trong tiếng Nhật', reading: 'もく · moku', meaning: 'cây', href: 'https://app.vocalflow.site/review?languageId=ja&mode=handwriting' },
  zh: { label: '中文 · Hanzi', system: 'Chữ Hán giản thể', reading: 'mù', meaning: 'cây', href: 'https://app.vocalflow.site/review?languageId=zh&mode=handwriting' },
};

export const HandwritingDemo: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [script, setScript] = useState<Script>('ja');
  const prompt = SCRIPT_DEMOS[script];

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * (canvas.width / rect.width), y: (event.clientY - rect.top) * (canvas.height / rect.height) };
  };
  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const p = point(event);
    if (!ctx || !p) return;
    canvas?.setPointerCapture(event.pointerId);
    drawing.current = true;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#3057d5';
  };
  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const p = point(event); const ctx = canvasRef.current?.getContext('2d');
    if (p && ctx) { ctx.lineTo(p.x, p.y); ctx.stroke(); setHasInk(true); }
  };
  const clear = () => { const canvas = canvasRef.current; canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height); setHasInk(false); };

  return (
    <section className="writing-demo" aria-labelledby="writing-demo-title">
      <div className="writing-demo-copy">
        <span className="writing-kicker"><PenLine size={15} /> HỌC BẰNG CÁCH TỰ VIẾT</span>
        <h2 id="writing-demo-title">Tự viết Kanji &amp; Hán tự.</h2>
        <p>Chọn chữ, luyện từng nét trên ô viết và vào phiên ôn để thực hành với từ vựng tiếng Nhật hoặc tiếng Trung.</p>
        <a href={prompt.href}>Mở phiên luyện viết <span aria-hidden="true">↗</span></a>
      </div>
      <div className="writing-board" aria-label="Bản minh họa bảng luyện viết">
        <div className="writing-script-tabs" role="group" aria-label="Chọn hệ chữ để luyện viết">
          {(Object.keys(SCRIPT_DEMOS) as Script[]).map((id) => <button key={id} type="button" aria-pressed={script === id} className={script === id ? 'active' : ''} onClick={() => { setScript(id); setHasInk(false); const canvas = canvasRef.current; canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height); }}>{SCRIPT_DEMOS[id].label}</button>)}
        </div>
        <div className="writing-board-head"><div><small>{prompt.system}</small><strong className="writing-glyph-title">木</strong><span>{prompt.reading} · {prompt.meaning}</span></div><span className="writing-step">4 NÉT</span></div>
        <div className="writing-stroke-order" aria-label="Thứ tự nét mẫu"><span><b>01</b><i>一</i></span><span><b>02</b><i>丨</i></span><span><b>03</b><i>丿</i></span><span><b>04</b><i>㇏</i></span></div>
        <div className="writing-canvas-wrap">
          <span className="writing-guide-word" aria-hidden="true">木</span>
          <canvas ref={canvasRef} width={760} height={196} aria-label="Bảng luyện viết thử chữ 木" onPointerDown={start} onPointerMove={move} onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }} />
          {!hasInk && <span className="writing-canvas-hint">Viết thử tại đây</span>}
        </div>
        <div className="writing-board-foot"><span><i /> {hasInk ? 'Đã nhận nét viết' : 'Chạm hoặc kéo để viết'}</span><button type="button" onClick={clear} aria-label="Xóa nét viết"><Eraser size={16} /> Xóa <RotateCcw size={14} /></button></div>
      </div>
    </section>
  );
};
