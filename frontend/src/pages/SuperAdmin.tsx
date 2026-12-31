import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Load, PageTitle, Select, Sheet } from '../components/ui.jsx';
import { api } from '../lib/api.js';

interface InstitutionRow {
  id: string;
  slug: string;
  name: string;
  plan: string;
  subscriptionStatus: string;
  maxStudents: number;
  maxTeachers: number;
  isActive: boolean;
}

interface AuditRow {
  id: string;
  institutionId: string;
  action: string;
  resource: string;
  actorRole?: string;
  statusCode: number;
  createdAt: string;
}

export default function SuperAdmin() {
  const qc = useQueryClient();
  const [slug, setSlug] = useState('');
  const [name, setName] = useState('');
  const [plan, setPlan] = useState('standard');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [createdInfo, setCreatedInfo] = useState<{ email: string; oneTimePassword: string } | null>(null);

  const instQuery = useQuery<InstitutionRow[]>({
    queryKey: ['super-admin', 'institutions'],
    queryFn: () => api.get('/super-admin/institutions'),
  });

  const auditQuery = useQuery<AuditRow[]>({
    queryKey: ['super-admin', 'audit-logs'],
    queryFn: () => api.get('/super-admin/audit-logs?limit=30'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/super-admin/institutions', {
        slug,
        name,
        plan,
        ...(adminName && adminEmail ? { initialAdmin: { name: adminName, email: adminEmail } } : {}),
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['super-admin'] });
      setSlug('');
      setName('');
      setAdminName('');
      setAdminEmail('');
      if (data.initialAdmin) setCreatedInfo(data.initialAdmin);
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (inst: InstitutionRow) =>
      api.put(`/super-admin/institutions/${inst.id}`, { isActive: !inst.isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['super-admin', 'institutions'] }),
  });

  return (
    <div className="grid gap-6">
      <PageTitle
        title="Platform Control"
        sub="Onboard schools, manage subscriptions, and review platform-wide audit logs"
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <Sheet className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <Building2 className="size-5 text-pen" />
            <h2 className="font-display text-xl font-semibold">Onboard Institution</h2>
          </div>
          <form
            className="grid gap-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
          >
            <Field label="Slug (tenant ID)">
              <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="oakridge-high" required />
            </Field>
            <Field label="School Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Oakridge High School" required />
            </Field>
            <Field label="Subscription Plan">
              <Select value={plan} onChange={(e) => setPlan(e.target.value)}>
                <option value="free">Free</option>
                <option value="standard">Standard</option>
                <option value="enterprise">Enterprise</option>
              </Select>
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Initial Principal Name">
                <Input value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Optional" />
              </Field>
              <Field label="Initial Principal Email">
                <Input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="Optional" />
              </Field>
            </div>
            <Button type="submit" kind="primary" disabled={createMutation.isPending}>
              <Plus className="size-4" /> Onboard School
            </Button>
          </form>

          {createdInfo && (
            <div className="mt-4 rounded-2xl border border-pen/30 bg-pen/8 p-4 text-sm">
              <p className="font-semibold">Initial Admin Provisioned</p>
              <p className="mt-1">Email: <code>{createdInfo.email}</code></p>
              <p>One-time password: <code>{createdInfo.oneTimePassword}</code></p>
            </div>
          )}
        </Sheet>

        <Sheet className="p-6">
          <h2 className="mb-4 font-display text-xl font-semibold">Registered Institutions</h2>
          <Load query={instQuery}>
            {(list) => (
              <div className="grid gap-3">
                {list.map((inst) => (
                  <div key={inst.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 p-4">
                    <div>
                      <p className="font-semibold">{inst.name} <span className="text-sm font-normal text-mute">({inst.slug})</span></p>
                      <p className="text-sm text-mute">
                        Plan: {inst.plan} · {inst.subscriptionStatus} · Max {inst.maxStudents} students
                      </p>
                    </div>
                    <Button
                      kind={inst.isActive ? 'plain' : 'primary'}
                      onClick={() => toggleStatusMutation.mutate(inst)}
                    >
                      {inst.isActive ? 'Active (Suspend)' : 'Suspended (Activate)'}
                    </Button>
                  </div>
                ))}
                {!list.length && <p className="text-sm text-mute">No institutions onboarded yet.</p>}
              </div>
            )}
          </Load>
        </Sheet>
      </div>

      <Sheet className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="size-5 text-pen" />
          <h2 className="font-display text-xl font-semibold">Platform Audit Trail</h2>
        </div>
        <Load query={auditQuery}>
          {(logs) => (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-mute">
                    <th className="py-2 pr-4">Tenant</th>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Resource</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} className="border-b border-line/50">
                      <td className="py-2 pr-4 font-mono text-xs">{l.institutionId}</td>
                      <td className="py-2 pr-4 font-medium">{l.action}</td>
                      <td className="py-2 pr-4">{l.resource}</td>
                      <td className="py-2 pr-4">{l.actorRole || '–'}</td>
                      <td className="py-2 text-mute">{new Date(l.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Load>
      </Sheet>
    </div>
  );
}
