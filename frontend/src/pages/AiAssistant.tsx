import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, BarChart3, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button, Input, Load, PageTitle, Sheet } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useMe } from '../lib/session.jsx';

export default function AiAssistant() {
  const { data: me } = useMe();
  const isStaff = ['super_admin', 'admin', 'teacher', 'accountant'].includes(me.role);
  const canSeeWarning = ['super_admin', 'admin', 'teacher'].includes(me.role);

  const [question, setQuestion] = useState('Which students have attendance below 75%?');

  const earlyWarningQuery = useQuery({
    queryKey: ['analytics', 'early-warning'],
    queryFn: () => api.get('/analytics/early-warning'),
    enabled: canSeeWarning,
  });

  const insightsMutation = useMutation({
    mutationFn: () => api.post('/ai/nl-analytics', { question }),
  });

  return (
    <div className="grid gap-6">
      <PageTitle
        title="School Insights"
        sub="Attendance trends, student support indicators, and quick answers from school records"
      />

      {isStaff && (
        <Sheet className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="size-5 text-pen" />
            <h2 className="font-display text-xl font-semibold">Ask About School Records</h2>
          </div>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              insightsMutation.mutate();
            }}
          >
            <Input
              className="min-w-64 flex-1"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. Which students have attendance below 75%?"
              required
            />
            <Button type="submit" kind="primary" disabled={insightsMutation.isPending}>
              <Sparkles className="size-4" /> Check Records
            </Button>
          </form>

          {insightsMutation.data && (
            <div className="mt-4 grid gap-2 rounded-2xl border border-line/70 p-4 text-sm">
              {(insightsMutation.data.rows || []).map((row: any, idx: number) => (
                <div key={idx} className="flex justify-between border-b border-line/40 py-1.5 text-sm last:border-b-0">
                  <span className="font-medium">{row.name || row.student || row.invoiceNo || 'Active students'}</span>
                  <span className="font-semibold text-pen">
                    {row.attendanceRate !== undefined
                      ? `${row.attendanceRate}%`
                      : row.balance !== undefined
                        ? `$${row.balance}`
                        : row.activeStudents}
                  </span>
                </div>
              ))}
              {!insightsMutation.data.rows?.length && (
                <p className="text-sm text-mute">No matching records found.</p>
              )}
            </div>
          )}
        </Sheet>
      )}

      {canSeeWarning && (
        <Sheet className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-600" />
            <h2 className="font-display text-xl font-semibold">Student Support Indicators</h2>
          </div>
          <Load query={earlyWarningQuery}>
            {(data: any) => (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(data.indicators || []).map((st: any) => (
                  <div key={st.studentId} className="rounded-2xl border border-line/70 p-4">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{st.name}</p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          st.riskLevel === 'high'
                            ? 'bg-red/15 text-red'
                            : st.riskLevel === 'medium'
                              ? 'bg-amber-500/15 text-amber-600'
                              : 'bg-emerald-500/15 text-emerald-600'
                        }`}
                      >
                        {st.riskLevel === 'high' ? 'Needs attention' : st.riskLevel === 'medium' ? 'Watch' : 'On track'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-mute">
                      Attendance: {st.attendanceRate}% · Avg: {st.averageScore ?? '–'}% · Missing: {st.missing}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Load>
        </Sheet>
      )}
    </div>
  );
}
