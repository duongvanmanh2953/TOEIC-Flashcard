import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Crown, Flame, Heart, MessageCircle, Radio, Sparkles, Swords, Trophy, Zap } from 'lucide-react';

const names = ['An Nhiên', 'Minh Khang', 'Gia Hân', 'Tuấn Minh', 'Bảo Ngọc'];
const comments = [
  { name: 'linh.study', text: '“meticulous” là tỉ mỉ nha mọi người ✨', color: 'rose' },
  { name: 'khangtoeic', text: 'Vừa streak 14 ngày, cố lên team!', color: 'cyan' },
  { name: 'han.nguyen', text: 'Từ này gặp trong đề ETS hôm qua luôn 🔥', color: 'violet' },
];
const initialScores = [2840, 2675, 2510, 2280, 1940];

export const LandingLiveDemo: React.FC = React.memo(() => {
  const [pulse, setPulse] = useState(0);
  const [points, setPoints] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [commentIndex, setCommentIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPulse((value) => value + 1);
      setCommentIndex((value) => (value + 1) % comments.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  const activeComment = comments[commentIndex];

  return (
    <section id="live-demo" className="landing-live section-wrap" aria-labelledby="live-demo-title">
      <div className="section-kicker"><span className="kicker-dot" /> HỌC CÙNG CỘNG ĐỒNG</div>
      <div className="live-heading">
        <div>
          <h2 id="live-demo-title">Mỗi lần mở app,<br /><em>là một cuộc chơi mới.</em></h2>
          <p>Ôn từ, nhận điểm, leo hạng và bắt nhịp cùng cộng đồng đang học mỗi ngày.</p>
        </div>
        <span className="demo-disclaimer"><Radio size={13} /> DEMO · DỮ LIỆU MÔ PHỎNG</span>
      </div>

      <div className="live-grid">
        <article className="live-card live-room-card">
          <div className="live-card-top"><div><span className="eyebrow">PHÒNG HỌC TRỰC TIẾP</span><h3>TOEIC Sprint Room</h3></div><span className="live-now"><i /> LIVE</span></div>
          <div className="room-stats"><span><span className="avatar-stack"><b>A</b><b>M</b><b>H</b></span><strong>{128 + (pulse % 9)} người</strong> đang học</span><span className="room-xp"><Zap size={14} /> +{40 + (pulse % 4) * 5} XP/phút</span></div>
          <div className="live-word"><span className="word-label">TỪ CỦA PHÒNG</span><strong>meticulous</strong><small>/məˈtɪkjələs/ · adjective</small><span className="word-meaning">cẩn thận, tỉ mỉ đến từng chi tiết</span></div>
          <div className="chat-feed" aria-live="polite"><div className="chat-feed-label"><MessageCircle size={13} /> CHAT CỘNG ĐỒNG <span>đang cập nhật</span></div><div className={`chat-message ${activeComment.color}`} key={commentIndex}><b>{activeComment.name}</b><span>{activeComment.text}</span><Heart size={13} /></div><div className="chat-message muted"><b>mai.anh</b><span>Đúng rồi, nhớ collocation nhé 👀</span></div></div>
          <button className="live-join" type="button" onClick={() => setPoints((value) => value + 25)}><Sparkles size={15} /> Tham gia học thử <span>+25 XP</span></button>
          {points > 0 && <div className="xp-toast" role="status">+{points} XP đã cộng vào bản demo <span>✦</span></div>}
        </article>

        <article className="live-card leaderboard-card">
          <div className="live-card-top"><div><span className="eyebrow">BẢNG XẾP HẠNG TUẦN</span><h3><Trophy size={19} /> Đường đua XP</h3></div><button type="button" className="period-chip">Tuần này <ArrowUpRight size={13} /></button></div>
          <div className="leaderboard-podium">
            {[1, 0, 2].map((index) => <div key={index} className={`podium-person place-${index + 1}`}><div className="podium-avatar">{names[index].slice(0, 1)}{index === 0 && <Crown size={13} />}</div><b>{names[index]}</b><span>{(initialScores[index] + ((pulse * (index + 1)) % 35)).toLocaleString()} XP</span><div className="podium-step">{index + 1}</div></div>)}
          </div>
          <div className="rank-list">{[3, 4].map((index) => <div className="rank-row" key={names[index]}><span className="rank-number">0{index + 1}</span><span className="rank-avatar">{names[index][0]}</span><b>{names[index]}</b><span className="rank-score">{(initialScores[index] + pulse * 2).toLocaleString()} XP</span><span className="rank-up">↗</span></div>)}</div>
          <div className="your-rank"><span><Flame size={15} /> YOUR NEXT MILESTONE</span><b>Học thêm 3 ngày để vào top 10</b><div className="rank-progress"><i /></div></div>
        </article>
      </div>

      <ArenaMiniDemo pulse={pulse} answer={answer} onAnswer={setAnswer} onReset={() => setAnswer(null)} />
    </section>
  );
});

LandingLiveDemo.displayName = 'LandingLiveDemo';

const ArenaMiniDemo: React.FC<{ pulse: number; answer: number | null; onAnswer: (index: number) => void; onReset: () => void }> = ({ pulse, answer, onAnswer, onReset }) => (
  <article className="arena-demo-card">
    <div className="arena-demo-copy"><span className="eyebrow">VOCABFLOW ARENA · 1V1</span><h3>30 giây. Một đối thủ.<br /><em>Một cú lội ngược dòng.</em></h3><p>Trả lời nhanh, tích điểm và xem thứ hạng đổi ngay trong trận.</p><div className="arena-match-meta"><span><i /> Đang tìm đối thủ</span><span>Vòng 03 / 10</span></div></div>
    <div className="arena-screen">
      <div className="arena-scoreline"><span><b className="player-avatar">Y</b><strong>Bạn</strong><small>{1240 + (answer === 0 ? 80 : pulse % 4 * 10)} XP</small></span><b className="versus">VS</b><span className="opponent"><b className="player-avatar opponent-avatar">K</b><strong>khang_21</strong><small>{1320 - (answer === 0 ? 40 : 0)} XP</small></span></div>
      <div className="arena-question"><small>CHỌN NGHĨA ĐÚNG</small><strong>“to allocate”</strong><span>verb · /ˈæləkeɪt/</span></div>
      <div className="arena-answers">{['phân bổ', 'thuyết phục', 'duy trì', 'ước lượng'].map((option, index) => <button key={option} type="button" onClick={() => onAnswer(index)} disabled={answer !== null} className={`${index === 0 && answer !== null ? 'correct' : ''} ${answer === index && index !== 0 ? 'incorrect' : ''}`}><span>{String.fromCharCode(65 + index)}</span>{option}{index === 0 && answer !== null && <Zap size={14} />}</button>)}</div>
      <div className="arena-result" aria-live="polite">{answer !== null ? <><span>{answer === 0 ? 'CHÍNH XÁC! +80 XP' : 'CHƯA CHÍNH XÁC · ĐÁP ÁN A'}</span><button type="button" onClick={onReset}>Chơi tiếp ↗</button></> : <><span><i /> Còn 00:{String(30 - pulse % 30).padStart(2, '0')}</span><span>Chọn đáp án để ghi điểm <Swords size={13} /></span></>}</div>
    </div>
  </article>
);
