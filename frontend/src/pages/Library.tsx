import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookMarked, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Load, PageTitle, Sheet } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useMe } from '../lib/session.jsx';

export default function Library() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const isLibrarian = ['super_admin', 'admin', 'librarian'].includes(me.role);
  const [search, setSearch] = useState('');

  const booksQuery = useQuery({
    queryKey: ['library', 'books', search],
    queryFn: () => api.get(`/library/books${search ? `?q=${encodeURIComponent(search)}` : ''}`),
  });
  const loansQuery = useQuery({
    queryKey: ['library', 'loans'],
    queryFn: () => api.get('/library/loans'),
  });

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [copies, setCopies] = useState('3');
  const createBook = useMutation({
    mutationFn: () => api.post('/library/books', { title, author, totalCopies: Number(copies) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['library', 'books'] });
      setTitle('');
      setAuthor('');
    },
  });

  const reserveMutation = useMutation({
    mutationFn: (bookId: string) => api.post(`/library/books/${bookId}/reserve`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['library'] }),
  });

  const returnMutation = useMutation({
    mutationFn: (loanId: string) => api.post(`/library/loans/${loanId}/return`, { fineAmount: 0 }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['library'] }),
  });

  return (
    <div className="grid gap-6">
      <PageTitle title="Library" sub="Book catalog, availability, reservations, and loans">
        <Input
          className="w-64"
          placeholder="Search books..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </PageTitle>

      <div className={isLibrarian ? 'grid gap-6 lg:grid-cols-[1fr_1.5fr]' : 'grid gap-6'}>
        {isLibrarian && (
          <Sheet className="p-6">
            <div className="mb-4 flex items-center gap-2">
              <BookMarked className="size-5 text-pen" />
              <h2 className="font-display text-xl font-semibold">Add Book</h2>
            </div>
            <form
              className="grid gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                createBook.mutate();
              }}
            >
              <Field label="Title">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </Field>
              <Field label="Author">
                <Input value={author} onChange={(e) => setAuthor(e.target.value)} required />
              </Field>
              <Field label="Copies">
                <Input type="number" min="1" value={copies} onChange={(e) => setCopies(e.target.value)} required />
              </Field>
              <Button type="submit" kind="primary" disabled={createBook.isPending}>
                <Plus className="size-4" /> Add to Catalog
              </Button>
            </form>
          </Sheet>
        )}

        <Sheet className="p-6">
          <h2 className="mb-4 font-display text-xl font-semibold">Catalog</h2>
          <Load query={booksQuery}>
            {(list: any[]) => (
              <div className="grid gap-3">
                {list.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 p-4">
                    <div>
                      <p className="font-semibold">{b.title}</p>
                      <p className="text-sm text-mute">{b.author} · {b.availableCopies}/{b.totalCopies} available</p>
                    </div>
                    <Button kind="plain" onClick={() => reserveMutation.mutate(b.id)}>
                      Reserve
                    </Button>
                  </div>
                ))}
                {!list.length && <p className="text-sm text-mute">No books in catalog.</p>}
              </div>
            )}
          </Load>
        </Sheet>
      </div>

      <Sheet className="p-6">
        <h2 className="mb-4 font-display text-xl font-semibold">Active Loans & Reservations</h2>
        <Load query={loansQuery}>
          {(list: any[]) => (
            <div className="grid gap-3">
              {list.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 p-4">
                  <div>
                    <p className="font-semibold">{l.book?.title || 'Book'}</p>
                    <p className="text-sm text-mute">
                      {l.borrower?.name} · Status: <span className="capitalize">{l.status}</span>
                      {l.dueDate ? ` · Due ${l.dueDate}` : ''}
                    </p>
                  </div>
                  {isLibrarian && l.status === 'issued' && (
                    <Button kind="primary" onClick={() => returnMutation.mutate(l.id)}>
                      Mark Returned
                    </Button>
                  )}
                </div>
              ))}
              {!list.length && <p className="text-sm text-mute">No loan records.</p>}
            </div>
          )}
        </Load>
      </Sheet>
    </div>
  );
}
