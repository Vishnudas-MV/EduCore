import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Mail, Send } from 'lucide-react';
import { useState } from 'react';
import { Button, Field, Input, Load, PageTitle, Sheet, Textarea } from '../components/ui.jsx';
import { api } from '../lib/api.js';

export default function Messages() {
  const qc = useQueryClient();
  const messagesQuery = useQuery({ queryKey: ['messages'], queryFn: () => api.get('/messages') });
  const notificationsQuery = useQuery({ queryKey: ['notifications'], queryFn: () => api.get('/notifications') });

  const [recipientId, setRecipientId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const sendMutation = useMutation({
    mutationFn: () => api.post('/messages', { recipientId, subject, body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages'] });
      setSubject('');
      setBody('');
    },
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.put(`/notifications/${id}/read`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <div className="grid gap-6">
      <PageTitle title="Messages & Alerts" sub="Parent-teacher communication and notification center" />

      <div className="grid gap-6 lg:grid-cols-2">
        <Sheet className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <Mail className="size-5 text-pen" />
            <h2 className="font-display text-xl font-semibold">Inbox & Sent</h2>
          </div>
          <form
            className="mb-5 grid gap-3 rounded-2xl border border-line/70 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              sendMutation.mutate();
            }}
          >
            <Field label="Recipient User ID">
              <Input value={recipientId} onChange={(e) => setRecipientId(e.target.value)} placeholder="24-char user ID" required />
            </Field>
            <Field label="Subject">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </Field>
            <Field label="Message">
              <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} required />
            </Field>
            <Button type="submit" kind="primary" disabled={sendMutation.isPending}>
              <Send className="size-4" /> Send Message
            </Button>
          </form>

          <Load query={messagesQuery}>
            {(list: any[]) => (
              <div className="grid gap-3">
                {list.map((m) => (
                  <div key={m.id} className="rounded-2xl border border-line/70 p-4">
                    <p className="font-semibold">{m.subject}</p>
                    <p className="text-xs text-mute">
                      From {m.sender?.name || 'User'} to {m.recipient?.name || 'User'} · {new Date(m.createdAt).toLocaleString()}
                    </p>
                    <p className="mt-2 text-sm">{m.body}</p>
                  </div>
                ))}
                {!list.length && <p className="text-sm text-mute">No messages yet.</p>}
              </div>
            )}
          </Load>
        </Sheet>

        <Sheet className="p-6">
          <div className="mb-4 flex items-center gap-2">
            <Bell className="size-5 text-pen" />
            <h2 className="font-display text-xl font-semibold">Notifications</h2>
          </div>
          <Load query={notificationsQuery}>
            {(list: any[]) => (
              <div className="grid gap-3">
                {list.map((n) => (
                  <div key={n.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line/70 p-4">
                    <div>
                      <p className="font-semibold">{n.title}</p>
                      <p className="text-sm text-mute">{n.body}</p>
                      <p className="mt-1 text-xs text-mute">{n.channel} · {n.category}</p>
                    </div>
                    {!n.read && (
                      <Button kind="plain" onClick={() => markReadMutation.mutate(n.id)}>
                        Mark Read
                      </Button>
                    )}
                  </div>
                ))}
                {!list.length && <p className="text-sm text-mute">You are all caught up.</p>}
              </div>
            )}
          </Load>
        </Sheet>
      </div>
    </div>
  );
}
