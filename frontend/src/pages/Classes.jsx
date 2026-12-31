import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  CalendarDays,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import Avatar from '../components/Avatar.jsx';
import {
  Button,
  cx,
  Drawer,
  Empty,
  Field,
  Input,
  Load,
  PageTitle,
  Select,
  Sheet,
  Tabs,
  Textarea,
} from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { plural, SUBJECTS } from '../lib/school.js';
import { useSave } from '../lib/session.jsx';

const SUBJECT_KEYS = Object.keys(SUBJECTS);

export default function Classes() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [editing, setEditing] = useState(null); // null | {} (create) | classObj (edit)
  const [viewingId, setViewingId] = useState(null);

  const classes = useQuery({ queryKey: ['classes'], queryFn: () => api.get('/classes') });

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (classes.data ?? []).filter((c) => {
      if (status !== 'all' && (c.status ?? 'active') !== status) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.code ?? '').toLowerCase().includes(q) ||
        (c.section ?? '').toLowerCase().includes(q) ||
        (c.room ?? '').toLowerCase().includes(q) ||
        (c.homeroom?.name ?? '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'students') return (b.students ?? 0) - (a.students ?? 0);
      if (sortBy === 'capacity') return (b.capacity ?? 24) - (a.capacity ?? 24);
      return a.name.localeCompare(b.name);
    });
  }, [classes.data, status, search, sortBy]);

  return (
    <>
      <PageTitle
        title="Classes"
        sub={classes.data && plural(shown.length, 'class', 'classes')}
      >
        <Tabs
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All' },
            { value: 'active', label: 'Active' },
            { value: 'archived', label: 'Archived' },
          ]}
        />
        <span className="relative">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-faint" />
          <Input
            type="search"
            aria-label="Filter classes"
            placeholder="Search classes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10! w-44 pl-9"
          />
        </span>
        <Select
          aria-label="Sort classes"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="h-10! w-auto"
        >
          <option value="name">Sort: Name</option>
          <option value="students">Sort: Students</option>
          <option value="capacity">Sort: Capacity</option>
        </Select>
        <Button kind="ink" onClick={() => setEditing({})}>
          <Plus className="size-[18px]" />
          New class
        </Button>
      </PageTitle>

      <Load query={classes}>
        {() =>
          shown.length ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-4">
              {shown.map((c, i) => {
                const cap = c.capacity ?? 24;
                const fill = Math.min(100, Math.round(((c.students ?? 0) / cap) * 100));
                const archived = c.status === 'archived';
                return (
                  <Sheet
                    as="article"
                    key={c.id}
                    className={cx(
                      'rise flex flex-col p-6 transition hover:-translate-y-0.5',
                      archived && 'opacity-75'
                    )}
                    style={{ '--i': i }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setViewingId(c.id)}
                        className="text-left hover:underline"
                      >
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-[28px] leading-none font-semibold tracking-tight">
                            {c.name}
                          </h2>
                          {c.section && (
                            <span className="rounded-lg bg-raised px-2 py-0.5 text-xs font-medium text-mute">
                              Sec {c.section}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-sm text-mute">
                          {[c.code, c.room, c.academicYear?.name].filter(Boolean).join(' · ') ||
                            'No room assigned'}
                        </p>
                      </button>
                      <span
                        className={cx(
                          'rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize',
                          archived
                            ? 'bg-ink/8 text-mute'
                            : 'bg-mint/40 text-poster dark:text-ink'
                        )}
                      >
                        {c.status ?? 'active'}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-2xl bg-raised p-3">
                        <span className="flex items-center gap-1.5 text-mute">
                          <GraduationCap className="size-4" />
                          Students
                        </span>
                        <b className="mt-1 block font-display text-xl font-semibold">
                          {c.students ?? 0}
                          <span className="text-sm font-normal text-mute"> / {cap}</span>
                        </b>
                        <i className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ink/10">
                          <i
                            className="block h-full rounded-full bg-ink"
                            style={{ width: `${fill}%` }}
                          />
                        </i>
                      </div>
                      <div className="rounded-2xl bg-raised p-3">
                        <span className="flex items-center gap-1.5 text-mute">
                          <Users className="size-4" />
                          Teachers
                        </span>
                        <b className="mt-1 block font-display text-xl font-semibold">
                          {c.teachers ?? 0}
                        </b>
                        <span className="mt-1 block truncate text-xs text-mute">
                          {c.homeroom?.name ? `HR: ${c.homeroom.name}` : 'No homeroom'}
                        </span>
                      </div>
                    </div>

                    {c.subjects?.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {c.subjects.slice(0, 5).map((sub) => (
                          <span
                            key={sub}
                            className="rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-mute"
                          >
                            {sub}
                          </span>
                        ))}
                        {c.subjects.length > 5 && (
                          <span className="px-1 text-xs text-mute">
                            +{c.subjects.length - 5}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-4">
                      <Button onClick={() => setViewingId(c.id)} className="h-9! flex-1 text-sm">
                        Details
                      </Button>
                      <Button
                        aria-label={`Edit ${c.name}`}
                        onClick={() => setEditing(c)}
                        className="h-9! w-9! px-0!"
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Link
                        to={`/attendance/${c.id}`}
                        aria-label={`Attendance for ${c.name}`}
                        className="grid size-9 place-items-center rounded-xl border border-line bg-sheet transition hover:bg-raised"
                      >
                        <ClipboardCheck className="size-4" />
                      </Link>
                    </div>
                  </Sheet>
                );
              })}
            </div>
          ) : (
            <Sheet>
              <Empty title="No classes found">
                Try another filter or create a new class to get started.
              </Empty>
            </Sheet>
          )
        }
      </Load>

      {editing && (
        <ClassEditor
          cls={editing.id ? editing : null}
          onClose={() => setEditing(null)}
        />
      )}
      {viewingId && (
        <ClassDetailDrawer
          classId={viewingId}
          onClose={() => setViewingId(null)}
          onEdit={(c) => {
            setViewingId(null);
            setEditing(c);
          }}
        />
      )}
    </>
  );
}

function ClassEditor({ cls, onClose }) {
  const teachers = useQuery({ queryKey: ['teachers'], queryFn: () => api.get('/teachers') });
  const years = useQuery({ queryKey: ['academic-years'], queryFn: () => api.get('/academic-years') });
  const [selectedSubjects, setSelectedSubjects] = useState(cls?.subjects ?? []);

  const toggleSubject = (sub) => {
    setSelectedSubjects((prev) =>
      prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub]
    );
  };

  const save = useSave(
    (form) => {
      const f = Object.fromEntries(new FormData(form));
      const body = {
        name: f.name,
        code: f.code,
        section: f.section,
        room: f.room,
        capacity: Number(f.capacity) || 24,
        academicYear: f.academicYear || null,
        homeroom: f.homeroom || null,
        description: f.description,
        status: f.status || 'active',
        subjects: selectedSubjects,
      };
      return cls ? api.put(`/classes/${cls.id}`, body) : api.post('/classes', body);
    },
    {
      done: cls ? 'Class updated' : 'Class created',
      refresh: ['classes', 'class', 'today', 'teachers', 'lessons'],
      onSuccess: onClose,
    }
  );

  const remove = useSave(() => api.delete(`/classes/${cls.id}`), {
    done: 'Class deleted',
    refresh: ['classes', 'today', 'teachers'],
    onSuccess: onClose,
  });

  return (
    <Drawer title={cls ? `Edit class ${cls.name}` : 'Create a class'} onClose={onClose}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(e.currentTarget);
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Class name">
            <Input name="name" required maxLength={20} defaultValue={cls?.name} placeholder="9A" />
          </Field>
          <Field label="Section">
            <Input name="section" maxLength={12} defaultValue={cls?.section} placeholder="A" />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Class code">
            <Input name="code" maxLength={24} defaultValue={cls?.code} placeholder="GR9-A" />
          </Field>
          <Field label="Room">
            <Input name="room" maxLength={30} defaultValue={cls?.room} placeholder="Room 305" />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Capacity">
            <Input
              name="capacity"
              type="number"
              min={1}
              max={60}
              required
              defaultValue={cls?.capacity ?? 24}
            />
          </Field>
          <Field label="Status">
            <Select name="status" defaultValue={cls?.status ?? 'active'}>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </Select>
          </Field>
        </div>

        <Field label="Academic year">
          <Select
            name="academicYear"
            defaultValue={cls?.academicYear?._id ?? years.data?.find((y) => y.isCurrent)?.id ?? ''}
          >
            <option value="">None</option>
            {years.data?.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name} ({y.term})
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Homeroom / Class teacher">
          <Select name="homeroom" defaultValue={cls?.homeroom?._id ?? ''}>
            <option value="">Choose later</option>
            {teachers.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.subject})
              </option>
            ))}
          </Select>
        </Field>

        <div>
          <span className="mb-1.5 block font-medium">Subjects</span>
          <div className="flex flex-wrap gap-1.5">
            {SUBJECT_KEYS.map((sub) => {
              const active = selectedSubjects.includes(sub);
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => toggleSubject(sub)}
                  className={cx(
                    'rounded-full border px-3 py-1 text-sm font-medium transition',
                    active
                      ? 'border-ink bg-ink text-sheet'
                      : 'border-line bg-sheet text-mute hover:text-ink'
                  )}
                >
                  {sub}
                </button>
              );
            })}
          </div>
        </div>

        <Field label="Description">
          <Textarea
            name="description"
            rows={3}
            maxLength={400}
            defaultValue={cls?.description}
            placeholder="Optional notes about this class"
          />
        </Field>

        <Button type="submit" kind="ink" className="mt-1 h-11" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : cls ? 'Save changes' : 'Create class'}
        </Button>

        {cls && (
          <Button
            kind="danger"
            onClick={() =>
              window.confirm(
                `Delete class ${cls.name}? Classes with students, lessons, or records must be archived instead.`
              ) && remove.mutate()
            }
          >
            <Trash2 className="size-4" />
            Delete class
          </Button>
        )}
      </form>
    </Drawer>
  );
}

function ClassDetailDrawer({ classId, onClose, onEdit }) {
  const query = useQuery({
    queryKey: ['class', classId],
    queryFn: () => api.get(`/classes/${classId}`),
  });
  const archive = useSave(
    (nextStatus) => api.put(`/classes/${classId}`, { status: nextStatus }),
    {
      done: (nextStatus) => (nextStatus === 'archived' ? 'Class archived' : 'Class restored'),
      refresh: ['classes', 'class', 'today'],
    }
  );

  return (
    <Drawer title={query.data ? `Class ${query.data.name}` : 'Class details'} onClose={onClose}>
      <Load query={query}>
        {(c) => (
          <div className="grid gap-5">
            <div className="rounded-2xl bg-raised p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <b className="font-semibold">
                  {[c.code, c.room].filter(Boolean).join(' · ') || 'No code or room set'}
                </b>
                <span className="capitalize text-mute">{c.status}</span>
              </div>
              {c.academicYear && (
                <p className="mt-1 text-mute">
                  Academic year: {c.academicYear.name} ({c.academicYear.term})
                </p>
              )}
              {c.description && <p className="mt-2 leading-relaxed">{c.description}</p>}
              <p className="mt-2 text-mute">
                {plural(c.lessonsCount, 'weekly lesson')} ·{' '}
                {plural(c.assignmentsCount, 'assignment')} · capacity {c.capacity}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button kind="ink" className="h-9! text-sm" onClick={() => onEdit(c)}>
                <Pencil className="size-4" />
                Edit class
              </Button>
              <Button
                className="h-9! text-sm"
                onClick={() => archive.mutate(c.status === 'archived' ? 'active' : 'archived')}
              >
                <Archive className="size-4" />
                {c.status === 'archived' ? 'Restore' : 'Archive'}
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 border-y border-line py-3 text-sm">
              <Link
                to={`/attendance/${c.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-raised px-3 py-1.5 font-medium hover:bg-ink/8"
              >
                <ClipboardCheck className="size-4" />
                Attendance
              </Link>
              <Link
                to={`/reports/${c.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-raised px-3 py-1.5 font-medium hover:bg-ink/8"
              >
                <FileText className="size-4" />
                Reports
              </Link>
              <Link
                to="/timetable"
                className="inline-flex items-center gap-1.5 rounded-xl bg-raised px-3 py-1.5 font-medium hover:bg-ink/8"
              >
                <CalendarDays className="size-4" />
                Timetable
              </Link>
            </div>

            <section>
              <h3 className="mb-2 font-display text-lg font-semibold">
                Teachers ({c.teachers.length})
              </h3>
              {c.teachers.length ? (
                <ul className="grid gap-2">
                  {c.teachers.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center gap-3 rounded-2xl border border-line p-2.5"
                    >
                      <Avatar id={t.portrait} size={34} />
                      <div className="min-w-0 flex-1 leading-tight">
                        <b className="block truncate text-sm font-semibold">{t.name}</b>
                        <span className="text-xs text-mute">
                          {t.subject}
                          {c.homeroom?._id === t.id ? ' · Homeroom' : ''}
                        </span>
                      </div>
                      <span className="text-xs text-mute">{plural(t.lessons, 'lesson')}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-mute">No teachers assigned yet.</p>
              )}
            </section>

            <section>
              <h3 className="mb-2 font-display text-lg font-semibold">
                Students ({c.students.length} / {c.capacity})
              </h3>
              {c.students.length ? (
                <ul className="grid gap-1.5">
                  {c.students.map((s) => (
                    <li key={s.id}>
                      <Link
                        to={`/students/${s.id}`}
                        className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-raised"
                      >
                        <Avatar id={s.portrait} size={32} />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {s.name}
                        </span>
                        <span className="text-xs text-mute">Seat {s.seat + 1}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-mute">
                  No students enrolled. Add or move students from the Students page.
                </p>
              )}
            </section>
          </div>
        )}
      </Load>
    </Drawer>
  );
}
