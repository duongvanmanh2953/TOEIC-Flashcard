import React, { useState } from 'react';
import { MousePointerClick, CheckCircle2, FileText, HelpCircle } from 'lucide-react';

interface LandingQuickNotesDemoProps {
  demoSelectedText: string;
  demoSavedToNotes: boolean;
  onSaveToNotes: () => void;
}

export const LandingQuickNotesDemo: React.FC<LandingQuickNotesDemoProps> = React.memo(({
  demoSelectedText,
  demoSavedToNotes,
  onSaveToNotes,
}) => {
  const [selectedSnippet, setSelectedSnippet] = useState(demoSelectedText);
  const captureSelection = (event: React.MouseEvent<HTMLDivElement>) => {
    const selection = window.getSelection()?.toString().trim();
    if (selection && event.currentTarget.contains(window.getSelection()?.anchorNode ?? null)) setSelectedSnippet(selection);
  };

  return (
    <section id="quick-notes" className="quick-note-feature py-14 px-4 sm:px-6 w-full mx-auto w-full border-t border-white/[0.06]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left */}
        <div className="quick-notes-copy lg:col-span-6 space-y-5 text-left" data-aos="fade-up">
          <span className="quick-notes-badge inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/25 text-amber-300 text-xs font-bold">
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>ĐỌC ĐẾN ĐÂU · LƯU ĐẾN ĐÓ</span>
          </span>

          <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight leading-tight">
            Bôi đen từ hay.
            <br />
            <span className="bg-gradient-to-r from-amber-300 via-rose-300 to-indigo-300 bg-clip-text text-transparent">
              Lưu vào ghi chú tức thì.
            </span>
          </h2>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Đang làm bài hoặc đọc bài cộng đồng? Chọn một từ hay ngay trong nội dung, lưu thành ghi chú và giữ lại nguồn để ôn sau.
          </p>

          <div className="space-y-2.5 pt-1">
            <div className="note-benefit">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-bold text-white block">Tự động giữ nguồn tài liệu</span>
                <span className="text-[11px] text-slate-400">
                  Ghi nhớ đề thi, câu hỏi hoặc bài viết nơi bạn bắt gặp từ đó.
                </span>
              </div>
            </div>

            <div className="note-benefit">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-bold text-white block">Chống trùng lặp thông minh</span>
                <span className="text-[11px] text-slate-400">
                  Cùng một từ ở cùng nguồn sẽ không tạo thêm ghi chú trùng.
                </span>
              </div>
            </div>

            <div className="note-benefit">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                  <span className="text-xs font-bold text-white block">Mở lại khi cần ôn</span>
                <span className="text-[11px] text-slate-400">
                  Mở sổ từ vựng để xem lại và tiếp tục học các ghi chú đã lưu.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Simulation */}
        <div className="lg:col-span-6" data-aos="fade-up" data-aos-delay="100">
          <div className="note-demo-window">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 text-xs">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white font-black text-[11px]">
                  Câu 24 • TOEIC Part 5
                </span>
                <span className="text-slate-400 font-semibold">Incomplete Sentences</span>
              </div>
              <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                  THỬ TƯƠNG TÁC
              </span>
            </div>

            <div className="note-reading-pane">
              <div className="note-floating-toolbar">
                <button
                  type="button"
                  onClick={onSaveToNotes}
                  className="note-save-button"
                  aria-label={`Thêm cụm từ ${selectedSnippet} vào ghi chú`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{demoSavedToNotes ? 'Đã lưu vào ghi chú' : `Lưu “${selectedSnippet}”`}</span>
                </button>
              </div>

              <p className="note-reading-text select-text" onMouseUp={captureSelection}>
                "The project director promised to{' '}
                <span className="note-highlight">
                  {demoSelectedText}
                </span>{' '}
                for resolving any unforeseen discrepancies in the quarterly budget."
              </p>
            </div>

            <div className="note-explanation">
              <div className="flex items-center gap-1.5 font-bold text-indigo-400">
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Giải thích:</span>
              </div>
              <p className="leading-relaxed">
                Cụm cố định: <strong className="text-white">take responsibility for something</strong> (chịu trách nhiệm về điều gì).
                Cần một trạng từ 'immediate' bổ nghĩa để tạo nghĩa 'chịu trách nhiệm ngay lập tức'.
              </p>
            </div>

            <div className="note-linked-card">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                <div>
                  <span className="font-bold text-white block">Sổ ghi chú</span>
                  <span className="text-[11px] text-slate-400">
                    {demoSavedToNotes ? `Đã lưu “${selectedSnippet}” · Nguồn: ETS #4, Part 5, Câu 24` : 'Nguồn: Đề thi TOEIC ETS #4 → Part 5 → Câu 24'}
                  </span>
                </div>
              </div>
              <a
                href="https://app.vocalflow.site/notes"
                className="px-2.5 py-1 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 font-bold text-[11px] border border-indigo-500/30 transition"
              >
                Xem ghi chú
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

LandingQuickNotesDemo.displayName = 'LandingQuickNotesDemo';
