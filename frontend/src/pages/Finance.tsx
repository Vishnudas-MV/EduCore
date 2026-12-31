import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Plus, Receipt } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Load, PageTitle, Select, Sheet } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useMe } from '../lib/session.jsx';

export default function Finance() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const isStaff = ['super_admin', 'admin', 'accountant'].includes(me.role);

  const invoicesQuery = useQuery({ queryKey: ['finance', 'invoices'], queryFn: () => api.get('/finance/invoices') });
  const summaryQuery = useQuery({
    queryKey: ['finance', 'summary'],
    queryFn: () => api.get('/finance/reports/summary'),
    enabled: isStaff,
  });
  const studentsQuery = useQuery({
    queryKey: ['students'],
    queryFn: () => api.get('/students'),
    enabled: isStaff,
  });

  const [studentId, setStudentId] = useState('');
  const [title, setTitle] = useState('Term Tuition');
  const [amount, setAmount] = useState('500');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));

  const createInvoice = useMutation({
    mutationFn: () => api.post('/finance/invoices', { studentId, title, amount: Number(amount), dueDate }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  });

  const payMutation = useMutation({
    mutationFn: ({ id, payAmount }: { id: string; payAmount: number }) =>
      api.post(`/finance/invoices/${id}/payments`, { amount: payAmount, method: 'online' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['finance'] }),
  });

  return (
    <div className="grid gap-6">
      <PageTitle title="Fees & Finance" sub="Fee invoices, payments, concessions, and financial summary" />

      {isStaff && summaryQuery.data && (
        <div className="grid gap-4 sm:grid-cols-4">
          <Sheet className="p-4">
            <p className="text-xs text-mute">Total Billed</p>
            <p className="mt-1 font-display text-2xl font-semibold">${summaryQuery.data.totalBilled}</p>
          </Sheet>
          <Sheet className="p-4">
            <p className="text-xs text-mute">Concessions</p>
            <p className="mt-1 font-display text-2xl font-semibold">${summaryQuery.data.totalConcessions}</p>
          </Sheet>
          <Sheet className="p-4">
            <p className="text-xs text-mute">Collected</p>
            <p className="mt-1 font-display text-2xl font-semibold text-emerald-600">${summaryQuery.data.totalCollected}</p>
          </Sheet>
          <Sheet className="p-4">
            <p className="text-xs text-mute">Outstanding</p>
            <p className="mt-1 font-display text-2xl font-semibold text-amber-600">${summaryQuery.data.outstanding}</p>
          </Sheet>
        </div>
      )}

      <div className={isStaff ? 'grid gap-6 lg:grid-cols-[1fr_1.5fr]' : 'grid gap-6'}>
        {isStaff && (
          <Sheet className="p-6">
            <div className="mb-4 flex items-center gap-2">
              <Receipt className="size-5 text-pen" />
              <h2 className="font-display text-xl font-semibold">Create Invoice</h2>
            </div>
            <form
              className="grid gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                createInvoice.mutate();
              }}
            >
              <Field label="Student">
                <Select value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
                  <option value="">Select student</option>
                  {(studentsQuery.data || []).map((s: any) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Title">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
              </Field>
              <Field label="Amount ($)">
                <Input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </Field>
              <Field label="Due Date">
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
              </Field>
              <Button type="submit" kind="primary" disabled={createInvoice.isPending}>
                <Plus className="size-4" /> Issue Invoice
              </Button>
            </form>
          </Sheet>
        )}

        <Sheet className="p-6">
          <h2 className="mb-4 font-display text-xl font-semibold">Invoices</h2>
          <Load query={invoicesQuery}>
            {(list: any[]) => (
              <div className="grid gap-3">
                {list.map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 p-4">
                    <div>
                      <p className="font-semibold">
                        {inv.invoiceNo} · {inv.title}
                      </p>
                      <p className="text-sm text-mute">
                        {inv.student?.name ? `${inv.student.name} · ` : ''}
                        Due {inv.dueDate} · Status: <span className="font-medium capitalize">{inv.status}</span> · Balance: ${inv.balance}
                      </p>
                    </div>
                    {isStaff && inv.balance > 0 && (
                      <Button kind="primary" onClick={() => payMutation.mutate({ id: inv.id, payAmount: inv.balance })}>
                        <CreditCard className="size-4" /> Record Full Payment
                      </Button>
                    )}
                  </div>
                ))}
                {!list.length && <p className="text-sm text-mute">No invoices found.</p>}
              </div>
            )}
          </Load>
        </Sheet>
      </div>
    </div>
  );
}
