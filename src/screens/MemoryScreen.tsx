import { useState } from 'react';
import {
  Brain,
  Check,
  Download,
  Edit3,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { MemoryCategory, MemoryItem } from '../types/zoya';

interface MemoryScreenProps {
  memories: MemoryItem[];
  memoryEnabled: boolean;
  onToggleMemoryEnabled: (enabled: boolean) => void;
  onAddMemory: (title: string, content: string, category: MemoryCategory) => void;
  onUpdateMemory: (id: string, title: string, content: string, category: MemoryCategory) => void;
  onDeleteMemory: (id: string) => void;
  onClearAllMemories: () => void;
}

const CATEGORIES: Array<{ id: MemoryCategory; label: string; desc: string }> = [
  { id: 'preference', label: 'Preference', desc: 'Likes, favorite items, style' },
  { id: 'goal', label: 'Goal', desc: 'Projects, targets, aspirations' },
  { id: 'person', label: 'Person', desc: 'Family, friends, colleagues' },
  { id: 'fact', label: 'Fact', desc: 'Important personal information' },
  { id: 'note', label: 'Note', desc: 'General thoughts or reminders' },
];

export function MemoryScreen({
  memories,
  memoryEnabled,
  onToggleMemoryEnabled,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onClearAllMemories,
}: MemoryScreenProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('preference');
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<MemoryCategory | 'all'>('all');

  // Edit modal state
  const [editingItem, setEditingItem] = useState<MemoryItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('preference');

  // Clear confirmation state
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onAddMemory(title.trim(), content.trim(), category);
    setTitle('');
    setContent('');
  };

  const handleStartEdit = (item: MemoryItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditContent(item.content);
    setEditCategory(item.category);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editTitle.trim() || !editContent.trim()) return;
    onUpdateMemory(editingItem.id, editTitle.trim(), editContent.trim(), editCategory);
    setEditingItem(null);
  };

  const handleExportJson = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(
        JSON.stringify(
          {
            app: 'ZOYA AI Yaadein Memories',
            developer: 'THE HUNTER AI',
            exportedAt: new Date().toISOString(),
            totalMemories: memories.length,
            memories,
          },
          null,
          2
        )
      );
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute('href', dataStr);
    dlAnchor.setAttribute('download', `zoya_yaadein_memories_${Date.now()}.json`);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();
  };

  const filtered = memories.filter((m) => {
    const matchesCat = filterCat === 'all' || m.category === filterCat;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || m.title.toLowerCase().includes(q) || m.content.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-28 lg:pb-10">
      {/* Header & Master Toggle */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172033]">Yaadein · Memories</h1>
          <p className="mt-0.5 text-sm text-[#5A6782]">
            ZOYA&apos;s advanced long-term memory engine. Secure, private, and synced across devices.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            disabled={memories.length === 0}
            aria-label="Export memories JSON"
            className="neu-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#374151] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export
          </button>

          <div className="neu-inset flex items-center gap-2 rounded-xl px-3 py-1.5">
            <span className="text-xs font-semibold text-[#374151]">Memory Engine</span>
            <button
              type="button"
              role="switch"
              aria-checked={memoryEnabled}
              onClick={() => onToggleMemoryEnabled(!memoryEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
                memoryEnabled ? 'bg-[#FF4D8D]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out mt-0.5 ${
                  memoryEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Privacy Notice Banner */}
      <div className="flex items-center gap-3 rounded-2xl border border-[#DCE6F5] bg-[#F5F9FF] px-4 py-3 text-xs text-[#374151]">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#2563EB]" aria-hidden="true" />
        <p className="flex-1 leading-relaxed">
          <strong>Secure Isolation:</strong> ZOYA asks for your permission before saving sensitive details. You have full control to view, edit, search, export, or delete any memory at any time.
        </p>
      </div>

      {/* Add Memory Form */}
      <form onSubmit={handleSubmit} className="neu-card space-y-3.5 rounded-[28px] p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-[#172033]">Add New Memory</h2>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Memory title (e.g., Favorite coffee, Frontend goal, Python learning)"
          aria-label="Memory title"
          className="neu-inset min-h-[42px] w-full rounded-xl px-3.5 text-sm text-[#172033] outline-none focus:ring-2 focus:ring-[#FF4D8D]/40"
        />
        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="What should Zoya remember permanently about this?"
          aria-label="Memory content"
          className="neu-inset w-full resize-none rounded-xl px-3.5 py-2.5 text-sm text-[#172033] outline-none focus:ring-2 focus:ring-[#FF4D8D]/40"
        />
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
                className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold transition-all ${
                  category === c.id
                    ? 'bg-[#172033] text-white shadow-sm'
                    : 'bg-[#EDF3FB] text-[#5A6782] hover:bg-[#E2EEFC]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={!memoryEnabled}
            className="neu-pink-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Save to Yaadein
          </button>
        </div>
      </form>

      {/* Search, Filter & Clear All */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="neu-inset flex min-h-[42px] flex-1 items-center gap-2 rounded-xl px-3.5">
          <Search className="h-4 w-4 text-[#7E8AA3]" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Yaadein by title or content..."
            aria-label="Search memories"
            className="w-full bg-transparent text-sm text-[#172033] outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          {memories.length > 0 ? (
            confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllMemories();
                    setConfirmClear(false);
                  }}
                  className="rounded-xl bg-[#DC2626] px-3 py-2 text-xs font-semibold text-white"
                >
                  Confirm Delete All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="neu-btn px-3 py-2 text-xs font-semibold text-[#5A6782]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                aria-label="Clear all memories"
                className="neu-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#DC2626]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear All
              </button>
            )
          ) : null}
        </div>
      </div>

      {/* Category Pills */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterCat('all')}
          className={`min-h-[36px] shrink-0 rounded-xl px-3.5 text-xs font-semibold ${
            filterCat === 'all' ? 'bg-[#172033] text-white' : 'neu-btn text-[#5A6782]'
          }`}
        >
          All ({memories.length})
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCat(c.id)}
            className={`min-h-[36px] shrink-0 rounded-xl px-3.5 text-xs font-semibold ${
              filterCat === c.id ? 'bg-[#172033] text-white' : 'neu-btn text-[#5A6782]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Memories Grid */}
      {filtered.length === 0 ? (
        <div className="neu-card flex flex-col items-center justify-center rounded-[28px] px-6 py-14 text-center">
          <Brain className="h-9 w-9 text-[#9AA9C2]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#47536C]">
            {!memoryEnabled ? 'Memory engine is currently disabled.' : 'No memories found.'}
          </p>
          <p className="mt-1 text-xs text-[#6B7894]">
            {!memoryEnabled
              ? 'Enable the memory engine above to let Zoya store and recall your information.'
              : 'Add personal facts, preferences, or goals above to make Zoya smarter for you.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {filtered.map((m) => (
            <article
              key={m.id}
              className="neu-card flex flex-col justify-between rounded-[24px] p-4.5 transition-all hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#172033]">{m.title}</h2>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(m)}
                      aria-label={`Edit memory "${m.title}"`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7894] hover:bg-[#EDF3FB] hover:text-[#172033]"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMemory(m.id)}
                      aria-label={`Delete memory "${m.title}"`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#8996AD] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#47536C]">{m.content}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#E8F1FC] pt-2.5">
                <span className="rounded-lg bg-[#EDF3FB] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#47536C]">
                  {m.category}
                </span>
                <span className="text-[10px] text-[#8996AD]">
                  {new Date(m.createdAtMs).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editingItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveEdit}
            className="neu-card w-full max-w-lg space-y-4 rounded-[32px] p-6 bg-white shadow-2xl animate-fade-up"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#172033]">Edit Memory</h2>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7894] hover:bg-[#EDF3FB]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5A6782]">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="neu-inset min-h-[42px] w-full rounded-xl px-3.5 text-sm text-[#172033] outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#5A6782]">Content</label>
                <textarea
                  rows={3}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="neu-inset w-full resize-none rounded-xl px-3.5 py-2.5 text-sm text-[#172033] outline-none"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#5A6782]">Category</label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setEditCategory(c.id)}
                      className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold ${
                        editCategory === c.id
                          ? 'bg-[#172033] text-white'
                          : 'bg-[#EDF3FB] text-[#5A6782]'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="neu-btn px-4 py-2 text-xs font-semibold text-[#5A6782]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="neu-pink-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Changes
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
