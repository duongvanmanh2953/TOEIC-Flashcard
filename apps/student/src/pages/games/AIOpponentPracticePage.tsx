import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bot, Check, Clock3, RotateCcw, X } from 'lucide-react';
import api from '../../lib/api';
import { useLearningContext } from '../../contexts/LearningContext';

type Opponent = { id: string; displayName: string; avatarUrl: string; description: string; cefrLevel: string; accuracy: number; responseTimeMs: number };
type Word = { id: string; word: string; definition?: string; meanings?: Array<{ meaning: string }>; cefrLevel?: string };
type Question = { word: Word; answer: string; options: string[] };
type RoundResult = { userCorrect: boolean; botCorrect: boolean };

const unwrapList = (response: any): any[] => {
  const data = response?.data?.data ?? response?.data ?? response;
  return Array.isArray(data) ? data : data?.items ?? [];
};
const meaningOf = (word: Word) => word.meanings?.[0]?.meaning || word.definition || '';
const normalized = (value: string) => value.trim().toLocaleLowerCase();

export const AIOpponentPracticePage: React.FC = () => {
  const { activeLanguage } = useLearningContext();
  const [opponents, setOpponents] = useState<Opponent[]>([]);
  const [opponentsLoading, setOpponentsLoading] = useState(true);
  const [opponentError, setOpponentError] = useState(false);
  const [selectedOpponentId, setSelectedOpponentId] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [phase, setPhase] = useState<'setup' | 'loading' | 'playing' | 'complete' | 'error'>('setup');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/games/ai-opponents')
      .then((response) => { if (active) setOpponents(unwrapList(response)); })
      .catch(() => { if (active) setOpponentError(true); })
      .finally(() => { if (active) setOpponentsLoading(false); });
    return () => { active = false; };
  }, []);

  const selectedOpponent = opponents.find((bot) => bot.id === selectedOpponentId) || null;
  const currentQuestion = questions[questionIndex];
  const botScore = results.filter((result) => result.botCorrect).length + (roundResult?.botCorrect ? 1 : 0);
  const playerScore = results.filter((result) => result.userCorrect).length + (roundResult?.userCorrect ? 1 : 0);
  const progress = questions.length ? Math.round(((questionIndex + (roundResult ? 1 : 0)) / questions.length) * 100) : 0;

  const startPractice = async () => {
    if (!selectedOpponent) return;
    setPhase('loading'); setErrorMessage('');
    try {
      const response = await api.get('/vocabulary', { params: { languageId: activeLanguage.id, cefrLevel: selectedOpponent.cefrLevel, limit: 40, page: 1 } });
      const words = unwrapList(response).filter((word: Word) => word.word && meaningOf(word));
      if (words.length < 4) throw new Error('Chưa có đủ từ vựng cho ngôn ngữ và cấp độ này. Hãy thử đối thủ có cấp độ khác.');
      const shuffled = [...words].sort(() => Math.random() - 0.5).slice(0, 10);
      const built = shuffled.map((word) => {
        const correct = meaningOf(word);
        const distractors = words.map(meaningOf).filter((meaning: string) => meaning && normalized(meaning) !== normalized(correct));
        const uniqueDistractors = Array.from(new Set(distractors)).sort(() => Math.random() - 0.5).slice(0, 3);
        const options = [correct, ...uniqueDistractors].sort(() => Math.random() - 0.5);
        return { word, answer: correct, options };
      }).filter((item) => item.options.length >= 2);
      if (!built.length) throw new Error('Chưa tạo được câu hỏi. Hãy thử lại.');
      setQuestions(built); setQuestionIndex(0); setResults([]); setRoundResult(null); setSelectedAnswer(null); setPhase('playing');
    } catch (error: any) {
      setErrorMessage(error?.message || error?.response?.data?.message || 'Không tải được câu hỏi. Hãy thử lại.');
      setPhase('error');
    }
  };

  const chooseAnswer = (answer: string) => {
    if (selectedAnswer || !currentQuestion || !selectedOpponent) return;
    setSelectedAnswer(answer);
    const userCorrect = normalized(answer) === normalized(currentQuestion.answer);
    const seed = [...selectedOpponent.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const botCorrect = (seed + questionIndex * 37) % 100 < selectedOpponent.accuracy;
    window.setTimeout(() => setRoundResult({ userCorrect, botCorrect }), Math.min(1800, Math.max(550, selectedOpponent.responseTimeMs / 3)));
  };

  const advance = () => {
    if (!roundResult) return;
    setResults((current) => [...current, roundResult]);
    if (questionIndex + 1 >= questions.length) setPhase('complete');
    else setQuestionIndex((index) => index + 1);
    setRoundResult(null); setSelectedAnswer(null);
  };

  const reset = () => { setPhase('setup'); setQuestions([]); setResults([]); setQuestionIndex(0); setSelectedAnswer(null); setRoundResult(null); };

  return <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-5 sm:px-6">
    <Link to="/games" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline dark:text-emerald-300"><ArrowLeft size={16} /> Quay lại Đấu trường</Link>
    <header className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
      <div className="flex items-start gap-3"><span className="rounded-xl bg-white p-2.5 text-emerald-800 dark:bg-slate-900 dark:text-emerald-300"><Bot size={22} /></span><div><div className="mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-800 px-2 py-0.5 text-[11px] font-bold text-white"><Bot size={12} /> ĐỐI THỦ AI</div><h1 className="text-xl font-bold text-slate-950 dark:text-white">Luyện tập cùng đối thủ AI</h1><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-700 dark:text-slate-300">Chọn độ khó phù hợp, ôn từ trong ngữ cảnh và nhận phản hồi ngay. Đây là phiên luyện tập riêng; kết quả không ảnh hưởng chuỗi học hay bảng xếp hạng người thật.</p></div></div>
    </header>

    {phase === 'setup' && <section className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-base font-bold text-slate-900 dark:text-white">Chọn đối thủ</h2><span className="text-xs text-slate-500">{opponents.length} hồ sơ AI</span></div>
      {opponentsLoading ? <p role="status" className="py-8 text-center text-sm text-slate-500">Đang tải đối thủ AI…</p>
        : opponentError ? <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Không tải được danh sách đối thủ. Hãy tải lại trang.</div>
        : opponents.length ? <div className="grid gap-3 sm:grid-cols-2">
          {opponents.map((bot) => <button type="button" key={bot.id} aria-pressed={selectedOpponentId === bot.id} onClick={() => setSelectedOpponentId(bot.id)} className={`flex min-h-24 items-center gap-3 rounded-2xl border p-3 text-left transition ${selectedOpponentId === bot.id ? 'border-emerald-700 bg-emerald-50 ring-2 ring-emerald-700/20 dark:bg-emerald-950/30' : 'border-slate-200 bg-white hover:border-emerald-400 dark:border-slate-800 dark:bg-slate-900'}`}>
            <img src={bot.avatarUrl} alt="" className="h-12 w-12 rounded-xl bg-slate-100" /><span className="min-w-0 flex-1"><span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">{bot.displayName}<span className="rounded bg-emerald-800 px-1.5 py-0.5 text-[9px] font-bold text-white">AI</span></span><span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">{bot.description}</span><span className="mt-1 block text-xs font-medium text-emerald-800 dark:text-emerald-300">{bot.cefrLevel} · Độ chính xác {bot.accuracy}%</span></span>
          </button>)}
        </div> : <p className="rounded-xl border border-slate-200 p-5 text-sm text-slate-500">Hiện chưa có đối thủ AI hoạt động.</p>}
      {errorMessage && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{errorMessage}</p>}
      <div className="flex justify-end"><button type="button" onClick={startPractice} disabled={!selectedOpponent || phase === 'loading'} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50">{phase === 'loading' ? 'Đang chuẩn bị…' : 'Bắt đầu luyện tập'} <ArrowRight size={16} /></button></div>
    </section>}

    {phase === 'loading' && <p role="status" className="py-12 text-center text-slate-600">Đang chuẩn bị bộ từ theo cấp độ…</p>}
    {phase === 'error' && <section className="space-y-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950"><p role="alert">{errorMessage}</p><button type="button" onClick={reset} className="min-h-10 rounded-lg border border-amber-700 px-4 font-semibold">Chọn đối thủ khác</button></section>}

    {phase === 'playing' && currentQuestion && selectedOpponent && <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-4"><div className="flex items-center gap-2"><img src={selectedOpponent.avatarUrl} alt="" className="h-9 w-9 rounded-lg" /><span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{selectedOpponent.displayName} <span className="text-emerald-700 dark:text-emerald-300">(AI)</span></span></div><span className="text-xs tabular-nums text-slate-500">Câu {questionIndex + 1} / {questions.length}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-emerald-700 transition-all" style={{ width: `${progress}%` }} /></div>
      <div className="py-3 text-center"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Chọn nghĩa phù hợp</p><h2 className="mt-2 text-3xl font-bold text-slate-950 dark:text-white">{currentQuestion.word.word}</h2></div>
      <div className="grid gap-2 sm:grid-cols-2">{currentQuestion.options.map((option) => <button type="button" key={option} disabled={Boolean(selectedAnswer)} onClick={() => chooseAnswer(option)} className={`min-h-12 rounded-xl border px-4 py-3 text-left text-sm leading-5 transition ${selectedAnswer === option ? normalized(option) === normalized(currentQuestion.answer) ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100' : 'border-rose-400 bg-rose-50 text-rose-950 dark:bg-rose-950/30 dark:text-rose-100' : 'border-slate-200 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200'} disabled:cursor-default`}><span className="flex items-center justify-between gap-2">{option}{selectedAnswer === option && (normalized(option) === normalized(currentQuestion.answer) ? <Check size={17} /> : <X size={17} />)}</span></button>)}</div>
      {selectedAnswer && !roundResult && <p role="status" className="flex items-center justify-center gap-2 text-sm text-slate-500"><Clock3 size={15} /> Đối thủ AI đang chọn đáp án…</p>}
      {roundResult && <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold text-slate-900 dark:text-white">{roundResult.userCorrect ? 'Chính xác!' : `Đáp án: ${currentQuestion.answer}`}</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{selectedOpponent.displayName} {roundResult.botCorrect ? 'đúng' : 'sai'} câu này.</p></div><button type="button" onClick={advance} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 font-semibold text-white">{questionIndex + 1 === questions.length ? 'Xem kết quả' : 'Tiếp tục'} <ArrowRight size={15} /></button></div>}
    </section>}

    {phase === 'complete' && selectedOpponent && <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900"><img src={selectedOpponent.avatarUrl} alt="" className="mx-auto h-14 w-14 rounded-2xl" /><span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">PHIÊN LUYỆN TẬP AI ĐÃ XONG</span><h2 className="text-2xl font-bold text-slate-950 dark:text-white">{playerScore > botScore ? 'Bạn thắng lượt luyện tập!' : playerScore === botScore ? 'Hai bên hoà điểm.' : 'Đối thủ nhỉnh hơn lượt này.'}</h2><p className="text-sm text-slate-600 dark:text-slate-300">Bạn đúng {playerScore}/{questions.length} câu · {selectedOpponent.displayName} đúng {botScore}/{questions.length} câu.</p><p className="text-xs text-slate-500">Kết quả chỉ dùng cho phiên luyện tập, không thay đổi chuỗi học, thành tích hay bảng xếp hạng.</p><button type="button" onClick={reset} className="mx-auto inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 font-semibold text-white"><RotateCcw size={15} /> Chơi lượt khác</button></section>}
  </main>;
};
