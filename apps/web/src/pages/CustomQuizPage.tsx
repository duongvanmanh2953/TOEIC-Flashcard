import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { GlassCard } from '../components/common/GlassCard';
import { SpeechButton } from '../components/common/SpeechButton';
import { CustomDropdown } from '../components/common/CustomDropdown';
import { idbGetDecks } from '../lib/idb';
import { playCorrectSound, playWrongSound } from '@vocabflow/shared';
import { useLearning } from '../contexts/LearningContext';
import '@vocabflow/shared/src/components/arena/custom-quiz-layout.css';
import { CountryFlag } from '../components/language/CountryFlag';
import {
  FileCheck2,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  Award,
  RotateCcw,
  BookOpen,
} from 'lucide-react';

export const CustomQuizPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isGuest, promptLogin } = useAuth();
  const { activeLanguage } = useLearning();

  // Generator Setup State
  const [sourceFilter, setSourceFilter] = useState<'FAVORITES' | 'WEAK_WORDS' | 'CEFR' | 'DECK'>('WEAK_WORDS');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [cefrLevel, setCefrLevel] = useState('B2');
  const [userDecks, setUserDecks] = useState<any[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState<string>('');
  const [generating, setGenerating] = useState(false);

  // Load user decks for DECK option
  useEffect(() => {
    idbGetDecks().then((decks) => {
      if (decks && decks.length > 0) {
        setUserDecks(decks);
        setSelectedDeckId(decks[0].id);
      }
    });

    if (user && !isGuest) {
      api.get('/community/my-decks').then((res: any) => {
        if (Array.isArray(res)) {
          setUserDecks(res);
          if (!selectedDeckId && res.length > 0) {
            setSelectedDeckId(res[0].id);
          }
        }
      }).catch(() => {});
    }
  }, [user, isGuest]);

  // Active Quiz State
  const [activeQuiz, setActiveQuiz] = useState<any | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [result, setResult] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleStartQuiz = async () => {
    if ((sourceFilter === 'FAVORITES' || sourceFilter === 'WEAK_WORDS' || sourceFilter === 'DECK') && (isGuest || !user)) {
      promptLogin('Đăng nhập để tạo đề trắc nghiệm từ Kho từ vựng cá nhân và Từ yếu');
      return;
    }
    if (sourceFilter === 'DECK' && !selectedDeckId) {
      alert('Vui lòng chọn một kho từ vựng để tạo bài thi.');
      return;
    }
    setGenerating(true);
    try {
      const res: any = await api.post('/quizzes/generate', {
        sourceFilter,
        questionCount,
        cefrLevel: sourceFilter === 'CEFR' ? cefrLevel : undefined,
        deckId: sourceFilter === 'DECK' ? selectedDeckId : undefined,
        languageId: activeLanguage?.id || 'en',
      });

      if (res?.success) {
        const questions = res.data?.questions || [];
        if (questions.length === 0) {
          alert('Không tìm thấy từ vựng phù hợp trong kho đã chọn để tạo câu hỏi. Vui lòng chọn kho hoặc nguồn khác!');
          return;
        }
        setActiveQuiz(res.data);
        setCurrentIndex(0);
        setAnswers({});
        setResult(null);
        setStartTime(Date.now());
      } else {
        alert(res?.message || 'Không thể tạo bài kiểm tra.');
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || 'Không thể tạo bài kiểm tra.');
    } finally {
      setGenerating(false);
    }
  };

  const [submittedAnswers, setSubmittedAnswers] = useState<Record<string, string>>({});

  const handleSelectOption = (questionId: string, option: string) => {
    if (result) return;
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
  };

  const handleSubmitQuiz = async () => {
    setSubmitting(true);
    const responseTimeMs = Date.now() - startTime;
    try {
      const res: any = await api.post(`/quizzes/${activeQuiz.quizId}/submit`, {
        answers,
        responseTimeMs,
      });

      if (res?.success) {
        setResult(res.data);
        setSubmittedAnswers(answers);
        if ((res.data?.accuracy || 0) >= 50) {
          playCorrectSound();
        } else {
          playWrongSound();
        }
      }
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi nộp bài.');
    } finally {
      setSubmitting(false);
    }
  };

  const getOptionStyle = (opt: string, isCorrect?: boolean, isSelected?: boolean) => {
    if (result) {
      if (isCorrect) return 'border-2 border-emerald-500 bg-emerald-500/[0.1] text-emerald-700 dark:text-emerald-300';
      if (isSelected && !isCorrect) return 'border-2 border-rose-500 bg-rose-500/[0.1] text-rose-700 dark:text-rose-300';
      return 'border-slate-200 dark:border-slate-800 opacity-50';
    }
    return isSelected
      ? 'border-2 border-brand-500 bg-brand-500/[0.08] dark:bg-brand-500/[0.16] text-brand-700 dark:text-brand-200'
      : 'border-slate-200/60 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 bg-transparent';
  };

  // Result Summary View
  if (result) {
    const questions = activeQuiz?.questions || [];
    return (
      <div className="max-w-2xl mx-auto py-10 px-4 text-center space-y-6 animate-fade-in">
        <GlassCard className="p-8 space-y-6 shadow-2xl">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-brand-600 to-indigo-500 text-white mx-auto flex items-center justify-center shadow-lg shadow-brand-500/30">
            <Award className="w-8 h-8" />
          </div>

          <div>
            <h2 className="text-2xl font-black">Kết Quả Bài Kiểm Tra</h2>
            <p className="text-xs text-slate-500 mt-1">{activeQuiz.title}</p>
          </div>

          <div className="grid grid-cols-3 gap-3 py-4 border-y border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-xs text-slate-400 font-bold uppercase">Điểm số</span>
              <p className="text-2xl font-black text-brand-600 dark:text-brand-400">{result.accuracy}%</p>
            </div>
            <div>
              <span className="text-xs text-slate-400 font-bold uppercase">Đúng</span>
              <p className="text-2xl font-black text-emerald-600">
                {result.correctCount} / {result.totalCount}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-400 font-bold uppercase">XP Nhận</span>
              <p className="text-2xl font-black text-indigo-600">+{result.xpEarned}</p>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setActiveQuiz(null)}
              className="flex-1 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 font-bold text-xs transition cursor-pointer"
            >
              Tạo đề khác
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="btn-glass-primary flex-1 !py-3 !rounded-2xl text-white font-extrabold text-xs shadow-md transition cursor-pointer"
            >
              Về Dashboard
            </button>
          </div>
        </GlassCard>

        {/* Detailed Question Review Breakdown */}
        {questions.length > 0 && (
          <div className="space-y-4 text-left">
            <h3 className="font-extrabold text-sm text-slate-900 dark:text-white px-1">
              Chi tiết câu hỏi & Đáp án:
            </h3>
            {questions.map((q: any, idx: number) => {
              const userAns = (answers[q.id] || '').trim().toLowerCase();
              const correctAns = (q.correctAnswer || '').trim().toLowerCase();
              const isCorrect = userAns === correctAns || (correctAns.includes(userAns) && userAns.length > 2);

              return (
                <div
                  key={q.id || idx}
                  className={`p-5 rounded-2xl border-2 space-y-3 bg-white dark:bg-slate-900 shadow-md ${
                    isCorrect
                      ? 'border-emerald-500/50'
                      : 'border-rose-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-black bg-indigo-600 text-white">
                      Câu {idx + 1}
                    </span>
                    {isCorrect ? (
                      <span className="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Chính xác (+10 XP)</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full text-xs font-black bg-rose-500/20 text-rose-500 border border-rose-500/30 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Chưa chính xác</span>
                      </span>
                    )}
                  </div>

                  <div className="text-base font-extrabold text-slate-900 dark:text-white">
                    {q.word || q.prompt}
                  </div>

                  <div className="text-xs text-slate-500 font-medium">
                    Bạn chọn:{' '}
                    <span className={`font-bold ${isCorrect ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {answers[q.id] || '(Chưa chọn)'}
                    </span>
                  </div>

                  {/* Deep Navy High-Contrast Explanation Box */}
                  <div className="p-4 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-border)] text-[var(--color-text)] space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[var(--primary-hover)] font-bold text-xs">
                      <span>💡 Đáp án chính xác & Giải thích:</span>
                    </div>
                    <div className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                      {q.correctAnswer}
                    </div>
                    {q.explanation && (
                      <p className="text-xs text-[var(--color-text-secondary)] font-medium leading-relaxed pt-1">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Taking Quiz View
  if (activeQuiz) {
    const questions = activeQuiz.questions || [];
    const totalQ = questions.length;
    const currentQ = questions[currentIndex];

    if (totalQ === 0 || !currentQ) {
      return (
        <div className="max-w-lg mx-auto py-12 px-4 text-center">
          <GlassCard className="p-8 space-y-4">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              Đề thi chưa có câu hỏi
            </h3>
            <p className="text-xs text-slate-500">
              Không tìm thấy câu hỏi hợp lệ trong bài thi này. Vui lòng thử tạo đề thi khác.
            </p>
            <button
              onClick={() => setActiveQuiz(null)}
              className="btn-glass-primary px-6 py-2.5 rounded-xl text-xs font-bold text-white"
            >
              Quay lại tạo đề
            </button>
          </GlassCard>
        </div>
      );
    }

    const progress = Math.round(((currentIndex + 1) / totalQ) * 100);

    return (
      <div className="max-w-2xl mx-auto py-5 px-4 space-y-4">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-1)] p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <button onClick={() => setActiveQuiz(null)} className="min-h-11 rounded-sm hover:underline focus-visible:outline focus-visible:outline-2">
              ✕ Hủy bài thi
            </button>
            <span>
              Câu {currentIndex + 1} / {totalQ}
            </span>
          </div>

          <div role="progressbar" aria-label="Tiến độ câu hỏi" aria-valuemin={0} aria-valuemax={totalQ} aria-valuenow={currentIndex + 1} className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div className="h-full rounded-full bg-brand-500" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <section aria-labelledby="quiz-prompt" className="space-y-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-1)] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 break-words text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-md bg-brand-500/[0.08] dark:bg-brand-500/[0.14] text-brand-600 dark:text-brand-300 border border-brand-400/30">
                {activeQuiz.title}
              </span>
              {currentQ.word && (
                <div className="shrink-0 [&_button]:min-h-11 [&_button]:min-w-11">
                  <SpeechButton text={currentQ.word} />
                </div>
              )}
            </div>

            <div className="text-center py-2 space-y-1">
              <h2 id="quiz-prompt" className="break-words text-2xl font-bold sm:text-3xl">{currentQ.word || 'Từ vựng'}</h2>
              {currentQ.phonetic && <p className="text-xs tabular-nums text-slate-400">{currentQ.phonetic}</p>}
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300 pt-2">{currentQ.prompt}</p>
            </div>
          </div>

          <div role="group" aria-label="Chọn đáp án" className="space-y-2 rounded-xl border border-[var(--color-border)] bg-[var(--surface-1)] p-3 sm:p-4">
            {currentQ.options?.map((opt: string, idx: number) => {
              const selected = answers[currentQ.id] === opt;
              const isCorrect = result && opt === currentQ.correctAnswer;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectOption(currentQ.id, opt)}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-lg border p-3 text-left text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${getOptionStyle(opt, isCorrect, selected)}`}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded border border-slate-300 dark:border-slate-600" aria-hidden="true">{String.fromCharCode(65 + idx)}</span>
                  <span className="min-w-0 break-words">{opt}</span>
                  {result && (
                    <span className="text-xs font-bold">
                      {isCorrect ? '✓ Đúng' : selected ? '✗ Sai' : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--surface-1)] p-3">
            <button
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              className="min-h-11 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-30 text-xs font-bold"
            >
              Câu trước
            </button>

            {currentIndex < totalQ - 1 ? (
              <button
                onClick={() => setCurrentIndex((prev) => Math.min(totalQ - 1, prev + 1))}
                className="btn-glass-primary min-h-11 px-6 py-2.5 rounded-xl text-white font-bold text-xs"
              >
                Câu tiếp theo
              </button>
            ) : (
              <button
                onClick={handleSubmitQuiz}
                disabled={submitting}
                className="btn-glass-primary min-h-11 px-6 py-2.5 rounded-xl text-white font-bold text-xs shadow-md"
              >
                {submitting ? 'Đang chấm điểm...' : 'Nộp bài thi'}
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  // Generator Setup View
  return (
    <div className="custom-quiz-generator animate-fade-in">
      <header className="learning-feature learning-feature--study custom-quiz-heading">
        <div>
          <h1>Trắc nghiệm từ vựng</h1>
          <p>Chọn nguồn từ vựng để tạo bài kiểm tra.</p>
          <span><CountryFlag languageId={activeLanguage?.id || 'en'} size="xs" /> {activeLanguage?.name || 'Tiếng Anh'}</span>
          <Link to="/games" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold text-brand-700 hover:underline focus-visible:ring-2 dark:text-brand-300">
            Quiz trực tuyến <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <div className="custom-quiz-setup">
        <section className="custom-quiz-sources" aria-labelledby="quiz-sources">
          <div>
            <h2 id="quiz-sources">Nguồn câu hỏi</h2>
            <div className="custom-quiz-source-grid">
              {[
                { key: 'WEAK_WORDS', label: 'Từ hay quên', desc: 'Ôn các từ có độ thành thạo dưới 50%' },
                { key: 'FAVORITES', label: 'Từ yêu thích', desc: 'Kiểm tra các từ bạn đã lưu' },
                { key: 'DECK', label: 'Kho từ của tôi', desc: 'Luyện tập theo bộ thẻ cá nhân' },
                { key: 'CEFR', label: 'Theo chuẩn CEFR', desc: 'Đánh giá vốn từ phân tầng A2–C1' },
              ].map((src) => (
                <button
                  key={src.key}
                  type="button"
                  onClick={() => setSourceFilter(src.key as any)}
                  aria-pressed={sourceFilter === src.key}
                  className="custom-quiz-source"
                >
                  <div>
                    <strong>
                      {src.label}
                    </strong>
                    <p>{src.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {sourceFilter === 'DECK' && (
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-2">
                Chọn bộ thẻ từ vựng
              </label>
              {userDecks.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                  Bạn chưa có bộ thẻ cá nhân nào. Hãy vào "Kho từ của tôi" để tạo hoặc lưu bộ thẻ từ cộng đồng!
                </div>
              ) : (
                <CustomDropdown
                  value={selectedDeckId}
                  onChange={(val) => setSelectedDeckId(val)}
                  options={userDecks.map((d) => ({
                    value: d.id,
                    label: `${d.title} (${d.wordCount || d.words?.length || 0} từ)`,
                    badge: d.cefrLevel || 'B1',
                  }))}
                  className="w-full"
                />
              )}
            </div>
          )}

          {sourceFilter === 'CEFR' && (
            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-2">
                Chọn cấp độ CEFR
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { level: 'A2', desc: 'Pre-intermediate', title: 'Sơ cấp A2' },
                  { level: 'B1', desc: 'Intermediate', title: 'Trung cấp B1' },
                  { level: 'B2', desc: 'Upper Intermediate', title: 'Trung cao B2' },
                  { level: 'C1', desc: 'Advanced', title: 'Cao cấp C1' },
                ].map((item) => (
                  <button
                    key={item.level}
                    type="button"
                    onClick={() => setCefrLevel(item.level)}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      cefrLevel === item.level
                        ? 'border-brand-600 bg-brand-500/[0.08] dark:bg-brand-500/[0.16] text-brand-700 dark:text-brand-300 border-2 font-bold shadow-xs'
                        : 'border-slate-200/60 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-extrabold text-sm">{item.level}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-semibold">
                        {item.desc}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{item.title}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

        </section>
        <section className="custom-quiz-settings" aria-labelledby="quiz-settings">
          <h2 id="quiz-settings">Thiết lập bài kiểm tra</h2>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-400 mb-2">
              Số lượng câu hỏi
            </label>
            <div className="grid grid-cols-3 gap-3">
              {[5, 10, 20].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setQuestionCount(num)}
                  className={`py-3 rounded-2xl border font-bold text-sm transition ${
                    questionCount === num
                      ? 'border-brand-600 bg-brand-600 text-white shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {num} câu
                </button>
              ))}
            </div>
          </div>
        <button
          onClick={handleStartQuiz}
          disabled={generating}
          className="custom-quiz-start"
        >
          {generating ? (
            <span>Đang tổng hợp đề thi thích ứng...</span>
          ) : (
            <>
              <span>Bắt đầu làm bài</span>
              <ArrowRight className="w-5 h-5" />
            </>
          )}
        </button>
        </section>
      </div>
    </div>
  );
};
