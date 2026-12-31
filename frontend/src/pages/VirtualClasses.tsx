import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileScan, Plus, Video } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Load, PageTitle, Select, Sheet, Textarea } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useMe } from '../lib/session.jsx';

export default function VirtualClasses() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const canTeach = ['super_admin', 'admin', 'teacher'].includes(me.role);

  const sessionsQuery = useQuery({ queryKey: ['virtual-classes'], queryFn: () => api.get('/virtual-classes') });
  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => api.get('/classes') });
  const docsQuery = useQuery({ queryKey: ['documents'], queryFn: () => api.get('/documents') });

  const [classId, setClassId] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Maths');
  const [scheduledFor, setScheduledFor] = useState('2026-11-10T10:00');
  const [joinedInfo, setJoinedInfo] = useState<{ meetingId: string; token: string } | null>(null);

  const createSession = useMutation({
    mutationFn: () => api.post('/virtual-classes', { classId, title, subject, scheduledFor }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['virtual-classes'] });
      setTitle('');
    },
  });

  const joinSession = useMutation({
    mutationFn: (id: string) => api.post(`/virtual-classes/${id}/join`, {}),
    onSuccess: (data) => {
      setJoinedInfo({ meetingId: data.meetingId, token: data.token });
      qc.invalidateQueries({ queryKey: ['virtual-classes'] });
    },
  });

  // OCR Document Upload
  const [docType, setDocType] = useState('certificate');
  const [docTitle, setDocTitle] = useState('');
  const [rawText, setRawText] = useState('');

  const uploadDoc = useMutation({
    mutationFn: () => api.post('/documents', { documentType: docType, title: docTitle, rawText }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documents'] });
      setDocTitle('');
      setRawText('');
    },
  });

  const verifyDoc = useMutation({
    mutationFn: (id: string) => api.post(`/documents/${id}/verify`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] }),
  });

  return (
    <div className="grid gap-6">
      <PageTitle title="Live Classes & Documents" sub="VideoSDK virtual classrooms and OCR document intelligence" />

      <div className="grid gap-6 lg:grid-cols-2">
        <Sheet className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <Video className="size-5 text-pen" />
            <h2 className="font-display text-xl font-semibold">Virtual Classrooms</h2>
          </div>

          {canTeach && (
            <form
              className="mb-5 grid gap-3 rounded-2xl border border-line/70 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                createSession.mutate();
              }}
            >
              <Field label="Class">
                <Select value={classId} onChange={(e) => setClassId(e.target.value)} required>
                  <option value="">Select class</option>
                  {(classesQuery.data || []).map((c: any) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Session Title">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Live Algebra Session" required />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Subject">
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} required />
                </Field>
                <Field label="Scheduled For">
                  <Input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} required />
                </Field>
              </div>
              <Button type="submit" kind="primary" disabled={createSession.isPending}>
                <Plus className="size-4" /> Schedule Live Class
              </Button>
            </form>
          )}

          {joinedInfo && (
            <div className="mb-4 rounded-2xl border border-pen/30 bg-pen/8 p-4 text-sm">
              <p className="font-semibold">VideoSDK Session Active</p>
              <p className="mt-1">Room: <code>{joinedInfo.meetingId}</code></p>
            </div>
          )}

          <Load query={sessionsQuery}>
            {(list: any[]) => (
              <div className="grid gap-3">
                {list.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 p-4">
                    <div>
                      <p className="font-semibold">{s.title}</p>
                      <p className="text-sm text-mute">{s.subject} · {s.status} · {s.attendanceCount} joined</p>
                    </div>
                    {s.status !== 'ended' && (
                      <Button kind="primary" onClick={() => joinSession.mutate(s.id)}>
                        Join Room
                      </Button>
                    )}
                  </div>
                ))}
                {!list.length && <p className="text-sm text-mute">No virtual sessions scheduled.</p>}
              </div>
            )}
          </Load>
        </Sheet>

        <Sheet className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <FileScan className="size-5 text-pen" />
            <h2 className="font-display text-xl font-semibold">Documents & Policies</h2>
          </div>

          {canTeach && (
            <form
              className="mb-5 grid gap-3 rounded-2xl border border-line/70 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                uploadDoc.mutate();
              }}
            >
              <Field label="Document Type">
                <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
                  <option value="certificate">Certificate</option>
                  <option value="admission_form">Admission Form</option>
                  <option value="policy">School Policy (Searchable)</option>
                  <option value="curriculum">Curriculum Guide (Searchable)</option>
                  <option value="circular">School Circular (Searchable)</option>
                </Select>
              </Field>
              <Field label="Title">
                <Input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="Transfer Certificate / Attendance Policy" required />
              </Field>
              <Field label="Document Text">
                <Textarea rows={3} value={rawText} onChange={(e) => setRawText(e.target.value)} placeholder="Paste document text or policy details..." required />
              </Field>
              <Button type="submit" kind="primary" disabled={uploadDoc.isPending}>
                Save & Process
              </Button>
            </form>
          )}

          <Load query={docsQuery}>
            {(list: any[]) => (
              <div className="grid gap-3">
                {list.map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 p-4">
                    <div>
                      <p className="font-semibold">{d.title}</p>
                      <p className="text-xs text-mute">
                        {d.documentType} · {d.verified ? 'Verified' : 'Pending Review'}
                        {d.ragIndexed ? ' · Searchable' : ''}
                      </p>
                      {d.extractedFields?.admissionNo && (
                        <p className="mt-1 text-xs">Admission No: {d.extractedFields.admissionNo}</p>
                      )}
                    </div>
                    {canTeach && !d.verified && (
                      <Button kind="plain" onClick={() => verifyDoc.mutate(d.id)}>
                        <CheckCircle2 className="size-4" /> Verify
                      </Button>
                    )}
                  </div>
                ))}
                {!list.length && <p className="text-sm text-mute">No documents uploaded yet.</p>}
              </div>
            )}
          </Load>
        </Sheet>
      </div>
    </div>
  );
}
