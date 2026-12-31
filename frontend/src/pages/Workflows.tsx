import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, GitPullRequest, X } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Load, PageTitle, Select, Sheet } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useMe } from '../lib/session.jsx';

export default function Workflows() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const isApprover = ['super_admin', 'admin', 'teacher'].includes(me.role);
  const [type, setType] = useState('leave_request');
  const [reason, setReason] = useState('');

  const reqQuery = useQuery({
    queryKey: ['workflows', 'requests'],
    queryFn: () => api.get('/workflows/requests'),
  });

  const submitMutation = useMutation({
    mutationFn: () => api.post('/workflows/requests', { type, reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflows', 'requests'] });
      setReason('');
    },
  });

  const decideMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approved' | 'rejected' }) =>
      api.post(`/workflows/requests/${id}/decide`, { decision }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workflows', 'requests'] }),
  });

  return (
    <div className="grid gap-6">
      <PageTitle title="Approvals & Workflows" sub="Submit and review leave requests, promotions, transfers, and mark publications" />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        <Sheet className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <GitPullRequest className="size-5 text-pen" />
            <h2 className="font-display text-xl font-semibold">New Request</h2>
          </div>
          <form
            className="grid gap-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              submitMutation.mutate();
            }}
          >
            <Field label="Request Type">
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="leave_request">Leave Request</option>
                <option value="student_promotion">Student Promotion</option>
                <option value="class_transfer">Class Transfer</option>
                <option value="mark_publication">Mark Publication</option>
                <option value="withdrawal">Withdrawal</option>
              </Select>
            </Field>
            <Field label="Reason / Details">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Provide details..." required />
            </Field>
            <Button type="submit" kind="primary" disabled={submitMutation.isPending}>
              Submit Request
            </Button>
          </form>
        </Sheet>

        <Sheet className="p-6">
          <h2 className="mb-4 font-display text-xl font-semibold">Workflow Queue</h2>
          <Load query={reqQuery}>
            {(list: any[]) => (
              <div className="grid gap-3">
                {list.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 p-4">
                    <div>
                      <p className="font-semibold capitalize">{r.type.replace(/_/g, ' ')} · <span className="text-pen">{r.status}</span></p>
                      <p className="text-sm text-mute">
                        By {r.requestedBy?.name || 'User'} · {r.reason || 'No reason provided'}
                      </p>
                    </div>
                    {isApprover && r.status === 'pending' && (
                      <div className="flex gap-2">
                        <Button kind="primary" onClick={() => decideMutation.mutate({ id: r.id, decision: 'approved' })}>
                          <Check className="size-4" /> Approve
                        </Button>
                        <Button kind="danger" onClick={() => decideMutation.mutate({ id: r.id, decision: 'rejected' })}>
                          <X className="size-4" /> Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
                {!list.length && <p className="text-sm text-mute">No workflow requests yet.</p>}
              </div>
            )}
          </Load>
        </Sheet>
      </div>
    </div>
  );
}
