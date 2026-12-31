import { useQuery } from '@tanstack/react-query';
import { Check, Plus, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  cx,
  Drawer,
  Empty,
  Field,
  Input,
  Load,
  PageTitle,
  Sheet,
  Tabs,
} from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useSave } from '../lib/session.jsx';

export default function SchoolAdmin() {
  const [tab, setTab] = useState('years');
  const [adding, setAdding] = useState(false);

  return (
    <div className="mx-auto max-w-[1040px]">
      <PageTitle title="Administration" sub="Academic years and activity audit log">
        <Tabs
          label="Section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'years', label: 'Academic years' },
            { value: 'audit', label: 'Audit logs' },
          ]}
        />
        {tab === 'years' && (
          <Button kind="ink" onClick={() => setAdding(true)}>
            <Plus className="size-[18px]" />
            New academic year
          </Button>
        )}
      </PageTitle>

      {tab === 'years' ? <AcademicYearsTab /> : <AuditLogsTab />}
      {adding && <NewYearDrawer onClose={() => setAdding(false)} />}
    </div>
  );
}

function AcademicYearsTab() {
  const query = useQuery({ queryKey: ['academic-years'], queryFn: () => api.get('/academic-years') });
  const activate = useSave((id) => api.put(`/academic-years/${id}/activate`, {}), {
    done: 'Active academic year updated',
    refresh: ['academic-years', 'classes', 'today'],
  });

  return (
    <Load query={query}>
      {(years) =>
        years.length ? (
          <div className="grid gap-3">
            {years.map((y) => (
              <Sheet key={y.id} className="flex flex-wrap items-center gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-2xl font-semibold">{y.name}</h2>
                    <span className="rounded-full bg-raised px-2.5 py-0.5 text-xs font-medium text-mute">
                      {y.term}
                    </span>
                    {y.isCurrent && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-mint/40 px-2.5 py-0.5 text-xs font-semibold text-poster dark:text-ink">
                        <Check className="size-3.5" />
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-mute">
                    {y.startDate} to {y.endDate}
                  </p>
                </div>
                {!y.isCurrent && (
                  <Button onClick={() => activate.mutate(y.id)} disabled={activate.isPending}>
                    Set as current
                  </Button>
                )}
              </Sheet>
            ))}
          </div>
        ) : (
          <Sheet>
            <Empty title="No academic years yet">
              Create your first academic year to organize classes and report cards.
            </Empty>
          </Sheet>
        )
      }
    </Load>
  );
}

function NewYearDrawer({ onClose }) {
  const save = useSave(
    (form) => {
      const f = Object.fromEntries(new FormData(form));
      return api.post('/academic-years', { ...f, isCurrent: f.isCurrent === 'on' });
    },
    { done: 'Academic year created', refresh: ['academic-years'], onSuccess: onClose }
  );

  return (
    <Drawer title="New academic year" onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(e.currentTarget);
        }}
      >
        <Field label="Name">
          <Input name="name" required minLength={4} maxLength={30} placeholder="2027-2028" />
        </Field>
        <Field label="Term">
          <Input name="term" required minLength={2} maxLength={30} defaultValue="Autumn" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">
            <Input name="startDate" type="date" required defaultValue="2027-09-01" />
          </Field>
          <Field label="End date">
            <Input name="endDate" type="date" required defaultValue="2028-06-30" />
          </Field>
        </div>
        <label className="flex items-center gap-2.5 text-sm font-medium">
          <input type="checkbox" name="isCurrent" className="size-4 accent-ink" />
          Set as current academic year
        </label>
        <Button type="submit" kind="ink" className="mt-2 h-11" disabled={save.isPending}>
          Create year
        </Button>
      </form>
    </Drawer>
  );
}

function AuditLogsTab() {
  const query = useQuery({
    queryKey: ['audit-logs'],
    queryFn: () => api.get('/audit-logs?limit=100'),
  });

  return (
    <Load query={query}>
      {(logs) =>
        logs.length ? (
          <Sheet className="overflow-x-auto p-2">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="text-mute">
                <tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:font-medium">
                  <th>Action</th>
                  <th>Resource</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr
                    key={log._id}
                    className="border-t border-line/60 [&>td]:px-4 [&>td]:py-2.5"
                  >
                    <td>
                      <span
                        className={cx(
                          'rounded-md px-2 py-0.5 text-xs font-semibold',
                          log.action === 'DELETE'
                            ? 'bg-red/12 text-red'
                            : log.action === 'POST'
                              ? 'bg-mint/40 text-poster dark:text-ink'
                              : 'bg-raised text-ink'
                        )}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="font-medium">{log.resource}</td>
                    <td>{log.actorId?.name ?? 'System'}</td>
                    <td className="capitalize text-mute">{log.actorRole}</td>
                    <td className={cx(log.statusCode >= 400 ? 'text-red' : 'text-mute')}>
                      {log.statusCode}
                    </td>
                    <td className="text-mute">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Sheet>
        ) : (
          <Sheet>
            <Empty title="No audit events yet">
              <span className="inline-flex items-center gap-1.5">
                <ShieldAlert className="size-4" />
                Write operations (create, update, delete) are logged here automatically.
              </span>
            </Empty>
          </Sheet>
        )
      }
    </Load>
  );
}
