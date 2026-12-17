import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const when = (v?: string | null) => v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const uniq = (a: string[]) => Array.from(new Set(a.filter(Boolean))).sort();
const has = (v: string | null | undefined, q: string) => (v || '').toLowerCase().includes(q.trim().toLowerCase());
const field = 'h-9 rounded-md border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 [color-scheme:dark]';
const none = { employee: '', department: '', project: '', task: '', status: '' };
const PAGE = 25;

type Option = { value: string; label: string };
const options = (a: string[]): Option[] => a.map(v => ({ value: v, label: v }));

function SearchSelect({ value, all, list, onChange }: { value: string; all: string; list: Option[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={`${field} flex min-w-[11rem] max-w-xs items-center justify-between gap-2`}>
        <span className="truncate">{list.find(o => o.value === value)?.label ?? all}</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 border-slate-700 bg-slate-900 p-0">
        <Command className="bg-slate-900 text-slate-100">
          <CommandInput placeholder="Search…" />
          <CommandList>
            <CommandEmpty>No matches.</CommandEmpty>
            <CommandGroup className="text-slate-100">
              {[{ value: '', label: all }, ...list].map(o => (
                <CommandItem key={o.value} value={o.label} onSelect={() => { onChange(o.value); setOpen(false); }}>{o.label}</CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export default function AllPlansPage() {
  const [date, setDate] = useState(iso(new Date()));
  const [f, setF] = useState(none);
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [date, f]);
  const set = (k: keyof typeof none) => (v: string) => setF({ ...f, [k]: v });
  const shift = (n: number) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); setDate(iso(d)); };

  const { data, error, isLoading } = useQuery<any, Error>({
    queryKey: ['all-plans', date], staleTime: 0, retry: false,
    queryFn: async () => {
      const r = await fetch(`/api/admin/all-plans?date=${date}`, { credentials: 'include' });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      return body;
    },
  });
  const all: any[] = data?.employees ?? [];
  const post: any[] = data?.postponed ?? [];
  const postponedIds = new Set(post.map(p => p.employeeId));
  const person = (r: any) => (!f.employee || r.id === f.employee) && (!f.department || r.department === f.department);
  const work = (t: any) => (!f.project || t.projectName === f.project) && (has(t.taskName, f.task) || has(t.subtasks, f.task));
  const byWork = !!(f.project || f.task.trim());

  const shown = all.filter(r => person(r)
    && (!f.status || (f.status === 'submitted' ? r.submittedAt : f.status === 'missing' ? !r.submittedAt : postponedIds.has(r.id)))
    && (!byWork || r.tasks.some(work) || post.some(p => p.employeeId === r.id && work(p))));
  const shownPost = post.filter(p => person({ ...p, id: p.employeeId }) && work(p) && f.status !== 'missing');
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const submitted = all.filter(r => r.submittedAt).length;
  const cards = [
    ['Total employees', all.length, '', 'text-slate-100'],
    ['Submitted plans', submitted, 'submitted', 'text-emerald-400'],
    ['Missing plans', all.length - submitted, 'missing', 'text-rose-400'],
    ['Postponed tasks', post.length, 'postponed', 'text-amber-400'],
  ] as const;

  return (
    <div className="space-y-5 p-4 md:p-6 text-slate-100">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">All Employees’ Plans</h1>
          <p className="text-sm text-slate-400">{new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', { dateStyle: 'full' })}</p>
        </div>
        <div className="flex items-center gap-2">
          <button className={field} onClick={() => shift(-1)} aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></button>
          <input type="date" className={field} value={date} onChange={e => e.target.value && setDate(e.target.value)} />
          <button className={field} onClick={() => shift(1)} aria-label="Next day"><ChevronRight className="h-4 w-4" /></button>
          <button className={field} onClick={() => setDate(iso(new Date()))}>Today</button>
        </div>
      </div>

      {error ? <p className="rounded-md border border-rose-800 p-4 text-rose-300">{error.message}</p> : isLoading ? <p className="text-slate-400">Loading…</p> : <>
        {data.warning && <p className="text-sm text-amber-300">{data.warning}</p>}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map(([label, n, status, color]) => (
            <button key={label} onClick={() => setF({ ...f, status })} className={`rounded-lg border bg-slate-900 p-4 text-left ${f.status === status ? 'border-slate-400' : 'border-slate-800'}`}>
              <div className="text-xs uppercase text-slate-400">{label}</div>
              <div className={`text-3xl font-bold ${color}`}>{n}</div>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <SearchSelect value={f.employee} all="All employees" onChange={set('employee')}
            list={all.map(r => ({ value: r.id, label: `${r.name} (${r.code})` }))} />
          <SearchSelect value={f.department} all="All departments" onChange={set('department')}
            list={options(uniq([...all, ...post].map(r => r.department).concat(f.department)))} />
          <SearchSelect value={f.project} all="All projects" onChange={set('project')}
            list={options(uniq([...all.flatMap(r => r.tasks), ...post].map((t: any) => t.projectName).concat(f.project)))} />
          <input className={field} placeholder="Search task or subtask" value={f.task} onChange={e => set('task')(e.target.value)} />
          <SearchSelect value={f.status} all="All plan statuses" onChange={set('status')}
            list={[{ value: 'submitted', label: 'Submitted' }, { value: 'missing', label: 'Not submitted' }, { value: 'postponed', label: 'Has postponed tasks' }]} />
          <button className={field} onClick={() => setF(none)}>Clear filters</button>
        </div>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Daily plans <span className="text-sm font-normal text-slate-400">({shown.length} employees)</span></h2>
          {!shown.length && <p className="text-sm text-slate-400">No employees match.</p>}
          {shown.slice(page * PAGE, (page + 1) * PAGE).map(r => {
            const mine = post.filter(p => p.employeeId === r.id && work(p));
            return (
              <details key={`${date}-${r.id}`} className="rounded-lg border border-slate-800 bg-slate-900">
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 p-3">
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-xs text-slate-400">{r.code} · {r.department}{!r.active && ' · Inactive'}</span>
                  {mine.length > 0 && <span className="rounded bg-amber-950 px-2 py-0.5 text-xs text-amber-300">{mine.length} postponed</span>}
                  <span className={`ml-auto text-xs ${r.submittedAt ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {r.submittedAt ? `Submitted ${when(r.submittedAt)} · ${r.tasks.length} tasks` : 'Not submitted'}
                  </span>
                </summary>
                {r.tasks.length > 0 && <div className="overflow-x-auto border-t border-slate-800">
                  <table className="w-full min-w-[800px] text-left text-sm">
                    <thead className="text-xs uppercase text-slate-400"><tr>{['Time', 'Project', 'Key step', 'Task', 'Subtasks'].map(h => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
                    <tbody>{r.tasks.filter(work).map((t: any) => (
                      <tr key={t.id} className="border-t border-slate-800 align-top [&>td]:px-3 [&>td]:py-2 [&>td]:break-words">
                        <td className="whitespace-nowrap">{t.start ? `${t.start}–${t.end}` : '—'}{t.minutes != null && <div className="text-xs text-slate-400">{t.minutes} min</div>}</td>
                        <td>{t.projectName || '—'}</td><td>{t.keyStep || '—'}</td><td>{t.taskName}</td><td>{t.subtasks || '—'}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>}
                {mine.length > 0 && <div className="border-t border-amber-700/60 bg-amber-950/20 p-3">
                  <h3 className="mb-2 text-sm font-semibold text-amber-300">Postponed tasks</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-left text-sm">
                      <thead className="text-xs uppercase text-slate-400"><tr>{['Project', 'Task', 'Postponed to', 'Reason', 'Postponed at'].map(h => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
                      <tbody>{mine.map(p => (
                        <tr key={p.id} className="border-t border-amber-900/50 align-top [&>td]:px-3 [&>td]:py-2">
                          <td>{p.projectName || 'Project not found'}</td>
                          <td>{p.taskName || '—'}</td>
                          <td className="whitespace-nowrap">{p.newDate}</td>
                          <td className="min-w-[16rem] whitespace-pre-wrap [overflow-wrap:anywhere]">{p.reason}</td>
                          <td className="whitespace-nowrap">{when(p.postponedAt)}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                </div>}
              </details>
            );
          })}
          {pages > 1 && <div className="flex items-center gap-3 text-sm">
            <button className={field} disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
            Page {page + 1} of {pages}
            <button className={field} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</button>
          </div>}
        </section>

        <section className="space-y-2 rounded-lg border border-amber-700/60 bg-amber-950/20 p-3">
          <h2 className="text-lg font-semibold text-amber-300">Postponed tasks <span className="text-sm font-normal">({shownPost.length})</span></h2>
          {!shownPost.length ? <p className="text-sm text-slate-400">No postponements match for this date.</p> : <div className="max-h-[32rem] overflow-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="text-xs uppercase text-slate-400"><tr>{['Employee', 'Project / task', 'Postponed to', 'Reason', 'Postponed at'].map(h => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
              <tbody>{shownPost.map(p => (
                <tr key={p.id} className="border-t border-amber-900/50 align-top [&>td]:px-3 [&>td]:py-2">
                  <td>{p.name}<div className="text-xs text-slate-400">{p.department}</div></td>
                  <td>{p.taskName || '—'}<div className="text-xs text-slate-400">{p.projectName || 'Project not found'}</div></td>
                  <td className="whitespace-nowrap">{p.newDate}</td>
                  <td className="min-w-[18rem] whitespace-pre-wrap [overflow-wrap:anywhere]">{p.reason}</td>
                  <td>{when(p.postponedAt)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>}
        </section>
      </>}
    </div>
  );
}
