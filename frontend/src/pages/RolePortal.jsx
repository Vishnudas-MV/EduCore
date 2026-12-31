import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import Avatar from '../components/Avatar.jsx';
import SchoolSearchBar from '../components/SchoolSearchBar.tsx';
import { Empty, Load, PageTitle, Sheet } from '../components/ui.jsx';
import { ROLE_LABELS } from '../config/app.js';
import { api } from '../lib/api.js';
import { useMe } from '../lib/session.jsx';
import { NoticeList } from './Notices.jsx';

export default function RolePortal() {
  const { data: me } = useMe();
  const isParent = me.role === 'parent';
  const childrenQuery = useQuery({
    queryKey: ['students'],
    queryFn: () => api.get('/students'),
    enabled: isParent,
  });

  return (
    <div className="grid gap-6">
      <PageTitle
        title={`Welcome, ${me.name.split(' ')[0]}`}
        sub={`${ROLE_LABELS[me.role] || me.role} portal`}
      />
      <SchoolSearchBar />

      {isParent && (
        <section>
          <h2 className="mb-3 font-display text-xl font-semibold">Your children</h2>
          <Load query={childrenQuery}>
            {(list) =>
              list.length ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((child) => (
                    <Sheet key={child.id} className="flex items-center gap-4 p-5">
                      <Avatar id={child.portrait} size={48} />
                      <div className="min-w-0 flex-1">
                        <b className="block truncate font-semibold">{child.name}</b>
                        <p className="text-sm text-mute">
                          Class {child.class?.name || 'Unassigned'} · Avg {child.average ?? '–'}%
                        </p>
                      </div>
                    </Sheet>
                  ))}
                </div>
              ) : (
                <Sheet>
                  <Empty title="No linked students yet">
                    Contact the school office to link your child&apos;s account.
                  </Empty>
                </Sheet>
              )
            }
          </Load>
        </section>
      )}

      {!isParent && (
        <Sheet className="p-6">
          <h2 className="font-display text-xl font-semibold">Portal ready</h2>
          <p className="mt-1.5 text-mute">
            Your {ROLE_LABELS[me.role]?.toLowerCase() || me.role} account is active. You can view
            school announcements below while dedicated finance and library modules are rolled out.
          </p>
        </Sheet>
      )}

      <Sheet className="p-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold">School notices</h2>
          <Link to="/notices" className="text-sm font-medium text-pen hover:underline">
            View all
          </Link>
        </div>
        <NoticeList limit={5} />
      </Sheet>
    </div>
  );
}
