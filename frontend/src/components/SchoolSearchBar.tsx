import { useMutation } from '@tanstack/react-query';
import { ArrowRight, BookOpen, Loader2, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.js';
import { useMe } from '../lib/session.jsx';

interface Citation {
  docId: string;
  title: string;
  excerpt: string;
}

interface SearchResult {
  kind: 'answer' | 'insights';
  answer?: string;
  citations?: Citation[];
  rows?: Record<string, unknown>[];
  intent?: string;
}

const STAFF_SUGGESTIONS = [
  'What is the minimum attendance policy?',
  'Which students have attendance below 75%?',
  'Show unpaid or outstanding fee balances',
];

const GENERAL_SUGGESTIONS = [
  'What is the minimum attendance policy?',
  'When are term exams scheduled?',
  'Library borrowing rules and deadlines',
];

export default function SchoolSearchBar() {
  const { data: me } = useMe();
  const isStaff = ['super_admin', 'admin', 'teacher', 'accountant'].includes(me.role);
  const suggestions = isStaff ? STAFF_SUGGESTIONS : GENERAL_SUGGESTIONS;

  const [query, setQuery] = useState('');
  const [result, setResult] = useState<SearchResult | null>(null);

  const searchMutation = useMutation({
    mutationFn: async (q: string): Promise<SearchResult> => {
      const lower = q.toLowerCase();
      const looksLikeAnalytics =
        isStaff &&
        (lower.includes('which student') ||
          lower.includes('below') ||
          lower.includes('unpaid') ||
          lower.includes('outstanding') ||
          lower.includes('fee balance') ||
          lower.includes('how many'));

      if (looksLikeAnalytics) {
        const res = await api.post('/ai/nl-analytics', { question: q });
        return { kind: 'insights', rows: res.rows ?? [], intent: res.intent };
      }

      const res = await api.post('/ai/rag/query', { question: q });
      return { kind: 'answer', answer: res.answer, citations: res.citations ?? [] };
    },
    onSuccess: (data) => setResult(data),
  });

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    searchMutation.mutate(trimmed);
  };

  return (
    <div className="mb-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(query);
        }}
        className="group relative flex items-center gap-3 rounded-full border border-line/80 bg-sheet px-4 py-2 shadow-sheet transition focus-within:border-pen focus-within:ring-2 focus-within:ring-pen/15"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 via-purple-500 to-sky-500 text-white shadow-sm">
          {searchMutation.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
        </span>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            isStaff
              ? 'Ask EduCore about school policies, attendance, fees, or schedules...'
              : 'Ask EduCore about school policies, curriculum, or notices...'
          }
          className="h-9 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setResult(null);
            }}
            className="grid size-7 place-items-center rounded-full text-mute hover:bg-raised hover:text-ink"
          >
            <X className="size-4" />
          </button>
        )}
        <button
          type="submit"
          disabled={searchMutation.isPending || !query.trim()}
          aria-label="Ask"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-pen-solid px-4 text-sm font-medium text-white transition hover:bg-pen-hover disabled:opacity-40"
        >
          Ask <ArrowRight className="size-3.5" />
        </button>
      </form>

      {!result && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 px-2">
          <span className="text-xs text-mute">Try:</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => submit(s)}
              className="rounded-full border border-line/70 bg-sheet/80 px-3 py-1 text-xs text-mute transition hover:border-pen/40 hover:text-ink"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {result && (
        <div className="mt-3 rounded-3xl border border-line/70 bg-sheet p-5 shadow-sheet">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-pen">
              <Sparkles className="size-3.5" />
              <span>Answer</span>
            </div>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="text-xs text-mute hover:text-ink"
            >
              Dismiss
            </button>
          </div>

          {result.kind === 'answer' && (
            <>
              <p className="text-sm leading-relaxed text-ink">{result.answer}</p>
              {result.citations && result.citations.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line/60 pt-3">
                  <span className="flex items-center gap-1 text-xs text-mute">
                    <BookOpen className="size-3.5" /> Sources:
                  </span>
                  {result.citations.map((c) => (
                    <span
                      key={c.docId}
                      className="rounded-full bg-raised px-2.5 py-1 text-xs font-medium text-ink"
                    >
                      {c.title}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          {result.kind === 'insights' && (
            <div className="grid gap-2">
              {result.rows && result.rows.length > 0 ? (
                <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {result.rows.map((row: any, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-2xl border border-line/60 bg-raised/50 px-3.5 py-2 text-sm"
                    >
                      <span className="truncate font-medium">
                        {row.name || row.student || row.invoiceNo || 'Active students'}
                      </span>
                      <span className="ml-2 font-semibold text-pen">
                        {row.attendanceRate !== undefined
                          ? `${row.attendanceRate}%`
                          : row.balance !== undefined
                            ? `$${row.balance}`
                            : row.activeStudents}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-mute">No matching school records found for that question.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
