import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  StickyNote,
  Save,
  Tag,
  Folder,
  Pin,
  ExternalLink,
  Loader2,
  Check,
  Sparkles,
  AlertTriangle,
  Bookmark,
  ArrowUpRight,
} from 'lucide-react';
import { notesService, NoteCategory } from '../../services/notes.service';
import { useNavigate } from 'react-router-dom';

export interface NoteDraftInitialData {
  title?: string;
  content?: string;
  selectedText?: string;
  sourceType?: string;
  sourceId?: string;
  sourceTitle?: string;
  sourceUrl?: string;
  questionId?: string;
  context?: string;
}

interface QuickNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDraft?: NoteDraftInitialData | null;
}

export const QuickNoteModal: React.FC<QuickNoteModalProps> = ({
  isOpen,
  onClose,
  initialDraft,
}) => {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [categories, setCategories] = useState<NoteCategory[]>([]);
  const [isPinned, setIsPinned] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<{
    code: string;
    message: string;
    limit?: number;
    used?: number;
    noteId?: string;
  } | null>(null);

  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      notesService.getCategories().then(setCategories).catch(() => {});
      setTitle(initialDraft?.title || '');
      setContent(initialDraft?.content || initialDraft?.selectedText || '');
      setCategoryId('');
      setTags(initialDraft?.sourceType ? [initialDraft.sourceType] : []);
      setIsPinned(false);
      setSavedSuccess(false);
      setErrorMessage(null);

      setTimeout(() => {
        titleInputRef.current?.focus();
      }, 100);
    }
  }, [isOpen, initialDraft]);

  if (!isOpen) return null;

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const clean = tagInput.trim().toLowerCase().replace(/[^a-z0-9\-_]/g, '');
      if (clean && !tags.includes(clean)) {
        setTags([...tags, clean]);
      }
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSaving) return;

    setIsSaving(true);
    setErrorMessage(null);

    try {
      await notesService.createNote({
        title: title.trim(),
        content: content.trim(),
        categoryId: categoryId || undefined,
        tags,
        isPinned,
        sourceType: initialDraft?.sourceType,
        sourceId: initialDraft?.sourceId,
        sourceTitle: initialDraft?.sourceTitle,
        sourceUrl: initialDraft?.sourceUrl,
        questionId: initialDraft?.questionId,
        selectedText: initialDraft?.selectedText,
        context: initialDraft?.context,
      });

      setSavedSuccess(true);
      window.dispatchEvent(
        new CustomEvent('VOCABFLOW_TOAST', {
          detail: {
            type: 'success',
            title: 'Đã lưu vào ghi chú',
            message: 'Đoạn trích và nội dung đã được lưu vào không gian ghi chép cá nhân.',
          },
        }),
      );

      setTimeout(() => {
        onClose();
      }, 450);
    } catch (err: any) {
      console.error('Note create error:', err);
      const errorData = err?.response?.data || err?.data;
      if (errorData?.code === 'NOTE_LIMIT_REACHED') {
        setErrorMessage({
          code: 'NOTE_LIMIT_REACHED',
          message: errorData.message || 'Bạn đã đạt giới hạn ghi chú tối đa.',
          limit: errorData.limit,
          used: errorData.used,
        });
      } else if (errorData?.code === 'NOTE_ALREADY_EXISTS') {
        setErrorMessage({
          code: 'NOTE_ALREADY_EXISTS',
          message: 'Đoạn trích này đã có trong ghi chú của bạn.',
          noteId: errorData.noteId,
        });
      } else {
        setErrorMessage({
          code: 'GENERIC_ERROR',
          message: errorData?.message || 'Có lỗi xảy ra khi lưu ghi chú. Vui lòng thử lại.',
        });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenFullWorkspace = (noteId?: string) => {
    onClose();
    if (noteId) {
      navigate(`/notes?noteId=${noteId}`);
    } else {
      navigate('/notes');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/35 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="flex h-[min(92vh,56rem)] w-[min(96vw,80rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 animate-in fade-in zoom-in-95 duration-200" role="dialog" aria-modal="true" aria-labelledby="quick-note-title">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-transparent">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <StickyNote className="w-4 h-4" />
            </div>
            <div>
              <h3 id="quick-note-title" className="font-bold text-base text-slate-900 dark:text-white">
                Thêm vào ghi chú
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {initialDraft?.sourceTitle ? `Từ: ${initialDraft.sourceTitle}` : 'Lưu kiến thức nhanh vào không gian học tập'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleOpenFullWorkspace()}
              className="p-1.5 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Mở toàn bộ trang ghi chép (/notes)"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Source Badge if originated from Test/Community */}
        {initialDraft?.sourceTitle && (
          <div className="px-5 py-2.5 bg-indigo-50/70 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 overflow-hidden text-indigo-700 dark:text-indigo-300">
              <Bookmark className="w-3.5 h-3.5 shrink-0" />
              <span className="font-bold truncate">Nguồn: {initialDraft.sourceTitle}</span>
              {initialDraft.questionId && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-indigo-200/50 dark:bg-indigo-800/50 font-mono">
                  Câu hỏi #{initialDraft.questionId.slice(-4)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Error / Quota Alert Banner */}
        {errorMessage && (
          <div className="mx-5 mt-4 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1">
              <p className="font-bold">{errorMessage.message}</p>
              {errorMessage.code === 'NOTE_LIMIT_REACHED' && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/upgrade');
                  }}
                  className="mt-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] inline-flex items-center gap-1 shadow-xs transition"
                >
                  <span>Nâng cấp gói tài khoản</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
              {errorMessage.code === 'NOTE_ALREADY_EXISTS' && (
                <button
                  type="button"
                  onClick={() => handleOpenFullWorkspace(errorMessage.noteId)}
                  className="mt-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] inline-flex items-center gap-1 shadow-xs transition"
                >
                  <span>Mở ghi chú đã lưu</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6">
          {/* Title & Pin Toggle */}
          <div className="flex items-center gap-2">
            <input
              ref={titleInputRef}
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tiêu đề ghi chép..."
              className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-hidden focus:border-indigo-500 transition"
            />
            <button
              type="button"
              onClick={() => setIsPinned(!isPinned)}
              className={`p-2.5 rounded-2xl border transition ${
                isPinned
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
                  : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={isPinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
            >
              <Pin className={`w-4 h-4 ${isPinned ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Category Dropdown */}
          <div className="flex items-center gap-2">
            <Folder className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="select-glass flex-1 !text-xs font-semibold"
            >
              <option value="">Chưa phân loại</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Content Area */}
          <textarea
            rows={12}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nội dung ghi chú, câu ví dụ hoặc phân tích ngữ pháp..."
            className="min-h-[35vh] w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900 focus:outline-hidden focus:border-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />

          {/* Context Snippet Preview if from Test/Question */}
          {initialDraft?.context && initialDraft.context !== initialDraft.selectedText && (
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400 italic">
              <span className="font-semibold not-italic text-slate-700 dark:text-slate-300 block mb-0.5">Ngữ cảnh đoạn văn:</span>
              "{initialDraft.context}"
            </div>
          )}

          {/* Tags */}
          <div className="flex items-center gap-1.5 flex-wrap p-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
            <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {tags.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-semibold border border-indigo-200/50 dark:border-indigo-800/50"
              >
                #{t}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(t)}
                  className="hover:text-rose-500 font-bold ml-0.5"
                >
                  ×
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleAddTag}
              placeholder="Tag + Enter..."
              className="flex-1 text-xs bg-transparent text-slate-700 dark:text-slate-200 focus:outline-hidden min-w-[120px]"
            />
          </div>

          {/* Action Bar */}
          <div className="pt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleOpenFullWorkspace()}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <span>Xem trang Ghi chép</span>
              <ExternalLink className="w-3 h-3" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="btn-glass-secondary btn-glass-sm !px-4"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSaving || !title.trim()}
                className="btn-glass-primary btn-glass-sm !px-5 font-bold"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : savedSuccess ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{savedSuccess ? 'Đã lưu' : 'Lưu ghi chép'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
