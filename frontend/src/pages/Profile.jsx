import { useQueryClient } from '@tanstack/react-query';
import { Lock, Save, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import Avatar from '../components/Avatar.jsx';
import { Button, cx, Field, Input, PageTitle, Select, Sheet, Textarea } from '../components/ui.jsx';
import { ROLE_LABELS } from '../config/app.js';
import { api } from '../lib/api.js';
import { useMe, useSave, useToast } from '../lib/session.jsx';

const PORTRAIT_CHOICES = [1, 3, 7, 10, 12, 14, 19, 22, 27, 31, 34, 41];

export default function Profile() {
  const { data: me } = useMe();
  const client = useQueryClient();
  const toast = useToast();
  const isTeacher = me.role === 'teacher';
  const isAdmin = ['super_admin', 'admin'].includes(me.role);
  const isStudent = me.role === 'student';

  const [portrait, setPortrait] = useState(me.portrait ?? 1);
  const [form, setForm] = useState({
    name: me.name ?? '',
    email: me.email ?? '',
    phone: me.phone ?? '',
    address: me.address ?? '',
    dateOfBirth: me.dateOfBirth ?? '',
    gender: me.gender ?? '',
    qualification: me.qualification ?? '',
    specialization: me.specialization ?? '',
    department: me.department ?? '',
    emergencyName: me.emergencyContact?.name ?? '',
    emergencyPhone: me.emergencyContact?.phone ?? '',
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const saveProfile = useSave(
    () =>
      api.put('/auth/profile', {
        name: form.name,
        email: form.email,
        phone: form.phone,
        address: form.address,
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        portrait,
        ...(isTeacher || isAdmin
          ? {
              qualification: form.qualification,
              specialization: form.specialization,
              department: form.department,
            }
          : {}),
        emergencyContact: {
          name: form.emergencyName,
          phone: form.emergencyPhone,
        },
      }),
    {
      done: 'Profile updated',
      onSuccess: (updated) => {
        client.setQueryData(['me'], updated);
      },
    }
  );

  const changePassword = useSave(
    () =>
      api.post('/auth/change-password', {
        currentPassword: pw.currentPassword,
        newPassword: pw.newPassword,
      }),
    {
      done: 'Password updated successfully',
      onSuccess: () => setPw({ currentPassword: '', newPassword: '', confirmPassword: '' }),
    }
  );

  const submitPassword = (e) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirmPassword) {
      toast('New passwords do not match', true);
      return;
    }
    changePassword.mutate();
  };

  return (
    <div className="mx-auto max-w-[980px]">
      <PageTitle
        title="My profile"
        sub={`${ROLE_LABELS[me.role] || me.role} account settings`}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[300px_1fr]">
        <Sheet className="p-6 text-center">
          <div className="mx-auto mb-3 inline-block rounded-full border-4 border-raised p-1">
            <Avatar id={portrait} size={96} />
          </div>
          <h2 className="font-display text-2xl font-semibold">{me.name}</h2>
          <p className="text-sm text-mute">{me.email}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-raised px-3 py-1 text-xs font-semibold">
            <ShieldCheck className="size-3.5 text-pen" />
            {ROLE_LABELS[me.role] || me.role}
          </p>

          <dl className="mt-5 grid gap-2 border-t border-line pt-4 text-left text-sm">
            {isStudent && (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-mute">Class</dt>
                  <dd className="font-medium">{me.class?.name ?? 'Unassigned'}</dd>
                </div>
                {me.admissionNo && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-mute">Admission No</dt>
                    <dd className="font-medium">{me.admissionNo}</dd>
                  </div>
                )}
                {me.guardian?.name && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-mute">Guardian</dt>
                    <dd className="font-medium">{me.guardian.name}</dd>
                  </div>
                )}
              </>
            )}
            {isTeacher && (
              <>
                <div className="flex justify-between gap-2">
                  <dt className="text-mute">Subject</dt>
                  <dd className="font-medium">{me.subject ?? '–'}</dd>
                </div>
                {me.employeeId && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-mute">Employee ID</dt>
                    <dd className="font-medium">{me.employeeId}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-mute">Classes</dt>
                  <dd className="text-right font-medium">
                    {me.assignedClasses?.map((c) => c.name).join(', ') || 'None'}
                  </dd>
                </div>
              </>
            )}
          </dl>

          <div className="mt-5 border-t border-line pt-4 text-left">
            <p className="mb-2 text-xs font-medium text-mute">Choose avatar</p>
            <div className="grid grid-cols-6 gap-1.5">
              {PORTRAIT_CHOICES.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPortrait(id)}
                  aria-label={`Select avatar ${id}`}
                  className={cx(
                    'grid place-items-center rounded-xl p-1 transition hover:bg-raised',
                    portrait === id && 'ring-2 ring-pen'
                  )}
                >
                  <Avatar id={id} size={32} />
                </button>
              ))}
            </div>
          </div>
        </Sheet>

        <div className="grid gap-5">
          <Sheet className="p-6">
            <h2 className="mb-4 font-display text-xl font-semibold">Personal information</h2>
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                saveProfile.mutate();
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name">
                  <Input required minLength={2} maxLength={80} value={form.name} onChange={set('name')} />
                </Field>
                <Field label="Email address">
                  <Input type="email" required value={form.email} onChange={set('email')} />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Phone number">
                  <Input type="tel" maxLength={30} value={form.phone} onChange={set('phone')} placeholder="+1 512 555 0100" />
                </Field>
                <Field label="Date of birth">
                  <Input type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} />
                </Field>
                <Field label="Gender">
                  <Select value={form.gender} onChange={set('gender')}>
                    <option value="">Prefer not to say</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                  </Select>
                </Field>
              </div>

              <Field label="Address">
                <Textarea rows={2} maxLength={240} value={form.address} onChange={set('address')} placeholder="Street address, city" />
              </Field>

              {(isTeacher || isAdmin) && (
                <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
                  <Field label="Qualification">
                    <Input maxLength={120} value={form.qualification} onChange={set('qualification')} placeholder="M.Ed / M.Sc" />
                  </Field>
                  <Field label="Specialization">
                    <Input maxLength={120} value={form.specialization} onChange={set('specialization')} placeholder="Applied Maths" />
                  </Field>
                  <Field label="Department">
                    <Input maxLength={80} value={form.department} onChange={set('department')} placeholder="Mathematics" />
                  </Field>
                </div>
              )}

              <div className="grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                <Field label="Emergency contact name">
                  <Input maxLength={80} value={form.emergencyName} onChange={set('emergencyName')} />
                </Field>
                <Field label="Emergency contact phone">
                  <Input type="tel" maxLength={30} value={form.emergencyPhone} onChange={set('emergencyPhone')} />
                </Field>
              </div>

              <div className="flex justify-end">
                <Button type="submit" kind="ink" className="h-11" disabled={saveProfile.isPending}>
                  <Save className="size-4" />
                  {saveProfile.isPending ? 'Saving…' : 'Save profile'}
                </Button>
              </div>
            </form>
          </Sheet>

          <Sheet className="p-6">
            <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-semibold">
              <Lock className="size-5 text-mute" />
              Change password
            </h2>
            <form className="grid gap-4" onSubmit={submitPassword}>
              <Field label="Current password">
                <Input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={pw.currentPassword}
                  onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password" hint="At least 8 characters.">
                  <Input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={pw.newPassword}
                    onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))}
                  />
                </Field>
                <Field label="Confirm new password">
                  <Input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={pw.confirmPassword}
                    onChange={(e) => setPw((p) => ({ ...p, confirmPassword: e.target.value }))}
                  />
                </Field>
              </div>
              <div className="flex justify-end">
                <Button type="submit" kind="ink" className="h-11" disabled={changePassword.isPending}>
                  {changePassword.isPending ? 'Updating…' : 'Update password'}
                </Button>
              </div>
            </form>
          </Sheet>
        </div>
      </div>
    </div>
  );
}
