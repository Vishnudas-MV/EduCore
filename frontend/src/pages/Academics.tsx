import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, CheckCircle2, Circle, ClipboardList, HelpCircle, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Load, PageTitle, Select, Sheet, Tabs } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { useMe } from '../lib/session.jsx';

export default function Academics() {
  const { data: me } = useMe();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'curriculum' | 'exams' | 'qbank'>('curriculum');
  const canEdit = ['super_admin', 'admin', 'teacher'].includes(me.role);

  const curriculaQuery = useQuery({ queryKey: ['curriculum'], queryFn: () => api.get('/curriculum') });
  const examsQuery = useQuery({ queryKey: ['exams'], queryFn: () => api.get('/exams') });
  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => api.get('/classes') });
  const qbQuery = useQuery({
    queryKey: ['question-bank'],
    queryFn: () => api.get('/question-bank'),
    enabled: canEdit,
  });

  // Curriculum form
  const [cSubject, setCSubject] = useState('Maths');
  const [cGrade, setCGrade] = useState('8');
  const [cUnitTitle, setCUnitTitle] = useState('');
  const createCurr = useMutation({
    mutationFn: () =>
      api.post('/curriculum', {
        subject: cSubject,
        gradeLevel: cGrade,
        units: [{ title: cUnitTitle, outcomes: ['Core mastery'], estimatedPeriods: 4 }],
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['curriculum'] });
      setCUnitTitle('');
    },
  });

  const toggleUnit = useMutation({
    mutationFn: ({ id, unitId }: { id: string; unitId: string }) =>
      api.put(`/curriculum/${id}/units/${unitId}/toggle`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['curriculum'] }),
  });

  // Exam form
  const [eTitle, setETitle] = useState('');
  const [eClassId, setEClassId] = useState('');
  const [eSubject, setESubject] = useState('Maths');
  const [eDate, setEDate] = useState(new Date().toISOString().slice(0, 10));
  const createExam = useMutation({
    mutationFn: () =>
      api.post('/exams', { title: eTitle, classId: eClassId, subject: eSubject, examDate: eDate, maxMarks: 100 }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['exams'] });
      setETitle('');
    },
  });

  const publishExam = useMutation({
    mutationFn: (id: string) => api.post(`/exams/${id}/publish`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exams'] }),
  });

  // Question bank form
  const [qSubject, setQSubject] = useState('Maths');
  const [qTopic, setQTopic] = useState('');
  const [qDifficulty, setQDifficulty] = useState('medium');
  const [qText, setQText] = useState('');
  const createQuestion = useMutation({
    mutationFn: () =>
      api.post('/question-bank', {
        subject: qSubject,
        gradeLevel: '8',
        topic: qTopic,
        difficulty: qDifficulty,
        type: 'short',
        question: qText,
        marks: 2,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['question-bank'] });
      setQTopic('');
      setQText('');
    },
  });

  return (
    <div className="grid gap-6">
      <PageTitle title="Academics & Exams" sub="Curriculum syllabus tracking, examinations, and question bank">
        <Tabs
          value={tab}
          onChange={setTab}
          label="Academic section"
          options={[
            { value: 'curriculum', label: 'Curriculum' },
            { value: 'exams', label: 'Examinations' },
            ...(canEdit ? [{ value: 'qbank', label: 'Question Bank' }] : []),
          ]}
        />
      </PageTitle>

      {tab === 'curriculum' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          {canEdit && (
            <Sheet className="p-6">
              <div className="mb-4 flex items-center gap-2">
                <BookOpen className="size-5 text-pen" />
                <h2 className="font-display text-xl font-semibold">Add Syllabus Unit</h2>
              </div>
              <form
                className="grid gap-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  createCurr.mutate();
                }}
              >
                <Field label="Subject">
                  <Input value={cSubject} onChange={(e) => setCSubject(e.target.value)} required />
                </Field>
                <Field label="Grade Level">
                  <Input value={cGrade} onChange={(e) => setCGrade(e.target.value)} required />
                </Field>
                <Field label="Unit Title">
                  <Input value={cUnitTitle} onChange={(e) => setCUnitTitle(e.target.value)} placeholder="e.g. Linear Equations" required />
                </Field>
                <Button type="submit" kind="primary" disabled={createCurr.isPending}>
                  <Plus className="size-4" /> Save Unit
                </Button>
              </form>
            </Sheet>
          )}
          <Sheet className="p-6">
            <h2 className="mb-4 font-display text-xl font-semibold">Syllabus Progress</h2>
            <Load query={curriculaQuery}>
              {(list: any[]) => (
                <div className="grid gap-4">
                  {list.map((c) => (
                    <div key={c.id} className="rounded-2xl border border-line/70 p-4">
                      <p className="font-semibold">{c.subject} · Grade {c.gradeLevel}</p>
                      <div className="mt-2 grid gap-2">
                        {c.units.map((u: any) => (
                          <button
                            key={u._id || u.id}
                            type="button"
                            disabled={!canEdit}
                            onClick={() => toggleUnit.mutate({ id: c.id, unitId: u._id || u.id })}
                            className="flex items-center gap-2 text-left text-sm hover:text-pen"
                          >
                            {u.completed ? (
                              <CheckCircle2 className="size-4 text-emerald-600" />
                            ) : (
                              <Circle className="size-4 text-mute" />
                            )}
                            <span className={u.completed ? 'line-through text-mute' : ''}>{u.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {!list.length && <p className="text-sm text-mute">No curriculum units added yet.</p>}
                </div>
              )}
            </Load>
          </Sheet>
        </div>
      )}

      {tab === 'exams' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          {canEdit && (
            <Sheet className="p-6">
              <div className="mb-4 flex items-center gap-2">
                <ClipboardList className="size-5 text-pen" />
                <h2 className="font-display text-xl font-semibold">Schedule Exam</h2>
              </div>
              <form
                className="grid gap-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  createExam.mutate();
                }}
              >
                <Field label="Exam Title">
                  <Input value={eTitle} onChange={(e) => setETitle(e.target.value)} placeholder="Midterm Exam" required />
                </Field>
                <Field label="Class">
                  <Select value={eClassId} onChange={(e) => setEClassId(e.target.value)} required>
                    <option value="">Select class</option>
                    {(classesQuery.data || []).map((cl: any) => (
                      <option key={cl.id} value={cl.id}>{cl.name}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Subject">
                  <Input value={eSubject} onChange={(e) => setESubject(e.target.value)} required />
                </Field>
                <Field label="Date">
                  <Input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} required />
                </Field>
                <Button type="submit" kind="primary" disabled={createExam.isPending}>
                  <Plus className="size-4" /> Create Exam
                </Button>
              </form>
            </Sheet>
          )}
          <Sheet className="p-6">
            <h2 className="mb-4 font-display text-xl font-semibold">Scheduled & Published Exams</h2>
            <Load query={examsQuery}>
              {(list: any[]) => (
                <div className="grid gap-3">
                  {list.map((ex) => (
                    <div key={ex.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 p-4">
                      <div>
                        <p className="font-semibold">{ex.title}</p>
                        <p className="text-sm text-mute">{ex.subject} · {ex.examDate} · Status: {ex.status}</p>
                      </div>
                      {canEdit && ex.status !== 'published' && (
                        <Button kind="primary" onClick={() => publishExam.mutate(ex.id)}>
                          Publish Results
                        </Button>
                      )}
                    </div>
                  ))}
                  {!list.length && <p className="text-sm text-mute">No exams found.</p>}
                </div>
              )}
            </Load>
          </Sheet>
        </div>
      )}

      {tab === 'qbank' && canEdit && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <Sheet className="p-6">
            <div className="mb-4 flex items-center gap-2">
              <HelpCircle className="size-5 text-pen" />
              <h2 className="font-display text-xl font-semibold">Add Question</h2>
            </div>
            <form
              className="grid gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                createQuestion.mutate();
              }}
            >
              <Field label="Subject">
                <Input value={qSubject} onChange={(e) => setQSubject(e.target.value)} required />
              </Field>
              <Field label="Topic">
                <Input value={qTopic} onChange={(e) => setQTopic(e.target.value)} placeholder="Algebra" required />
              </Field>
              <Field label="Difficulty">
                <Select value={qDifficulty} onChange={(e) => setQDifficulty(e.target.value)}>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </Field>
              <Field label="Question">
                <Input value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Enter question prompt..." required />
              </Field>
              <Button type="submit" kind="primary" disabled={createQuestion.isPending}>
                <Plus className="size-4" /> Add to Bank
              </Button>
            </form>
          </Sheet>
          <Sheet className="p-6">
            <h2 className="mb-4 font-display text-xl font-semibold">Question Bank</h2>
            <Load query={qbQuery}>
              {(list: any[]) => (
                <div className="grid gap-3">
                  {list.map((q) => (
                    <div key={q.id} className="rounded-2xl border border-line/70 p-4">
                      <p className="text-xs font-medium uppercase text-mute">{q.subject} · {q.topic} · {q.difficulty} · {q.marks}m</p>
                      <p className="mt-1 font-medium">{q.question}</p>
                    </div>
                  ))}
                  {!list.length && <p className="text-sm text-mute">No questions in the bank yet.</p>}
                </div>
              )}
            </Load>
          </Sheet>
        </div>
      )}
    </div>
  );
}
