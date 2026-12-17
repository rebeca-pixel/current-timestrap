import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Target, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';

// Parse a plan task's scheduleData, which the API may return as a JSON string or an object
const parsePlanScheduleData = (t: any): any => {
  if (!t) return {};
  const raw = t.scheduleData;
  if (!raw) return {};
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch { return {}; }
  }
  return raw;
};

// Format a 24h "HH:mm" string as a friendly 12h time, e.g. "17:00" -> "5:00 PM"
const formatPlanTime12h = (time?: string | null): string | null => {
  if (!time) return null;
  const [hStr, mStr] = time.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
};

interface DailyPlansSubmittedPanelProps {
  deviationTaskId?: string | null;
  onDeviationMatched?: () => void;
}

export default function DailyPlansSubmittedPanel({
  deviationTaskId = null,
  onDeviationMatched,
}: DailyPlansSubmittedPanelProps) {
  const { toast } = useToast();
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);

  const { data: rawDailyPlans = [], isLoading: isPlansLoading } = useQuery<any[]>({
    queryKey: ['/api/daily-plans/all'],
  });

  useEffect(() => {
    if (!deviationTaskId || isPlansLoading) return;
    const matchingPlan = rawDailyPlans.find(plan =>
      plan.tasks?.some((task: any) => String(task.id) === deviationTaskId)
    );
    if (matchingPlan) {
      onDeviationMatched?.();
      setExpandedPlanId(matchingPlan.id);
    }
  }, [deviationTaskId, isPlansLoading, rawDailyPlans, onDeviationMatched]);

  useEffect(() => {
    if (!deviationTaskId || !expandedPlanId) return;
    document.getElementById(`deviation-task-${deviationTaskId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [deviationTaskId, expandedPlanId, rawDailyPlans]);

  const updatePlanTaskMutation = useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string; status: 'approved' | 'rejected' }) =>
      apiRequest('PATCH', `/api/daily-plans/tasks/${taskId}/status`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/daily-plans/all'] });
      toast({ title: 'Plan Task Updated' });
    },
  });

  if (isPlansLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-400 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
        <span className="text-sm">Loading daily plans...</span>
      </div>
    );
  }

  if (rawDailyPlans.length === 0) {
    return (
      <div className="text-center py-12 bg-slate-800/20 rounded-lg border border-dashed border-amber-500/20">
        <Target className="w-8 h-8 text-amber-500/40 mx-auto mb-2" />
        <p className="text-amber-200/40">No daily plans submitted yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {rawDailyPlans.map((plan: any) => {
        const isExpanded = expandedPlanId === plan.id;
        const deviations = (plan.tasks || []).filter((t: any) => t.isDeviation && t.status === 'pending');
        const postponed = plan.postponedTasks || [];

        return (
          <div key={plan.id} className="rounded-2xl border border-amber-500/10 bg-slate-900/60 overflow-hidden">
            {/* Summary row – click to expand */}
            <button
              type="button"
              onClick={() => setExpandedPlanId(isExpanded ? null : plan.id)}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-slate-800/40 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="w-9 h-9 rounded-full bg-amber-600/20 flex items-center justify-center text-sm text-amber-500 font-bold border border-amber-500/20 shrink-0">
                  {(plan.employeeName || 'U').charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{plan.employeeName}</p>
                  <p className="text-[10px] text-amber-400/50 uppercase font-bold tracking-wider">
                    {plan.employeeCode} · {plan.date}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  <span className="text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full font-bold">
                    {(plan.tasks || []).filter((t: any) => !t.isDeviation).length} Tasks
                  </span>
                  {deviations.length > 0 && (
                    <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full font-bold animate-pulse">
                      {deviations.length} Dev
                    </span>
                  )}
                  {postponed.length > 0 && (
                    <span className="text-[10px] bg-orange-500/10 text-orange-400 border border-orange-500/20 px-2 py-0.5 rounded-full font-bold">
                      {postponed.length} Postponed
                    </span>
                  )}
                </div>
                {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
              </div>
            </button>

            {/* Expanded area */}
            {isExpanded && (
              <div className="border-t border-slate-800 px-5 py-4">
                <div className={`grid grid-cols-1 gap-5 ${postponed.length > 0 ? 'lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)] items-start' : ''}`}>
                  {/* Planned Tasks */}
                  <div className="min-w-0">
                    <p className="text-[10px] text-blue-400 font-black uppercase tracking-widest mb-2">📋 Planned Tasks</p>
                    <div className="rounded-xl border border-slate-800/80 bg-slate-950/40 overflow-hidden">
                      {/* Column Headers */}
                      <div className="hidden md:grid md:grid-cols-[170px_minmax(0,1.3fr)_minmax(0,1fr)_auto] gap-3 px-4 py-2 bg-slate-900/80 border-b border-slate-800/80 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <span>Timing</span>
                        <span>Task Details</span>
                        <span>Not Completed / Reason</span>
                        <span className="text-right">Action</span>
                      </div>
                      <div className="divide-y divide-slate-800/70">
                        {(plan.tasks || []).map((task: any) => {
                          const schedule = parsePlanScheduleData(task);
                          const start = formatPlanTime12h(schedule.startTime || task.startTime);
                          const end = formatPlanTime12h(schedule.endTime || task.endTime);
                          const durationMins = Number(schedule.durationMinutes || task.durationMinutes || 0);
                          const durationLabel = durationMins > 0
                            ? (durationMins >= 60
                              ? `${Math.floor(durationMins / 60)}h${durationMins % 60 ? ` ${durationMins % 60}m` : ''}`
                              : `${durationMins}m`)
                            : null;
                          const subtaskName = schedule.subtaskName || task.subtaskName;
                          const notCompletedReason =
                            schedule.notCompletedReason ||
                            task.notCompletedReason ||
                            schedule.incompleteReason ||
                            task.incompleteReason ||
                            schedule.extensionReason ||
                            task.extensionReason ||
                            schedule.reason ||
                            task.reason ||
                            null;
                          const reasonText = notCompletedReason || (task.isDeviation ? task.deviationReason : null);
                          const reasonLabel = notCompletedReason
                            ? 'Reason (Not Completed / Extended)'
                            : task.isDeviation && task.deviationReason
                              ? 'Deviation Reason'
                              : null;

                          return (
                            <div
                              key={task.id}
                              id={String(task.id) === deviationTaskId ? `deviation-task-${task.id}` : undefined}
                              className={`grid grid-cols-1 md:grid-cols-[170px_minmax(0,1.3fr)_minmax(0,1fr)_auto] gap-3 items-start px-4 py-3 ${String(task.id) === deviationTaskId ? 'ring-2 ring-amber-400 ring-inset' : ''} ${task.isDeviation ? 'bg-amber-500/5' : 'bg-transparent'}`}
                            >
                              {/* Timing Column */}
                              <div className="flex flex-col gap-1 shrink-0">
                                {start && end ? (
                                  <span className="inline-flex items-center justify-center text-[11px] font-mono tabular-nums text-blue-300 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-lg whitespace-nowrap w-fit">
                                    {start} – {end}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-mono text-slate-500 px-2 py-1 rounded-lg bg-slate-800/40 border border-slate-700/40 w-fit">
                                    Unscheduled
                                  </span>
                                )}
                                {durationLabel && (
                                  <span className="text-[10px] font-mono tabular-nums text-slate-400 pl-0.5">
                                    Duration: {durationLabel}
                                  </span>
                                )}
                              </div>

                              {/* Task Details Column */}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-bold text-white break-words">{task.taskName}</span>
                                  {task.isDeviation && (
                                    <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-[9px] h-4 shrink-0">
                                      Deviation
                                    </Badge>
                                  )}
                                </div>
                                {task.projectName && (
                                  <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mt-0.5">
                                    {task.projectName}
                                  </p>
                                )}
                                {subtaskName && (
                                  <p className="text-[11px] text-blue-300/80 mt-0.5">↳ {subtaskName}</p>
                                )}
                              </div>

                              {/* Reason Column */}
                              <div className="min-w-0">
                                {reasonText ? (
                                  <div className={`rounded-lg px-2.5 py-1.5 border text-xs ${notCompletedReason ? 'bg-rose-500/10 border-rose-500/20 text-rose-200' : 'bg-amber-500/10 border-amber-500/20 text-amber-200'}`}>
                                    <span className="block text-[9px] font-bold uppercase tracking-wider opacity-75 mb-0.5">
                                      {reasonLabel}
                                    </span>
                                    <p className="italic break-words">"{reasonText}"</p>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-600">—</span>
                                )}
                              </div>

                              {/* Action Column (pending deviations only; Approved status UI removed) */}
                              <div className="flex items-center justify-end gap-1.5 shrink-0">
                                {task.isDeviation && task.status === 'pending' && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      className="h-7 text-[10px] px-2.5"
                                      disabled={updatePlanTaskMutation.isPending}
                                      onClick={() => updatePlanTaskMutation.mutate({ taskId: task.id, status: 'rejected' })}
                                    >
                                      Reject
                                    </Button>
                                    <Button
                                      size="sm"
                                      className="h-7 text-[10px] px-2.5 bg-green-600 hover:bg-green-500"
                                      disabled={updatePlanTaskMutation.isPending}
                                      onClick={() => updatePlanTaskMutation.mutate({ taskId: task.id, status: 'approved' })}
                                    >
                                      Approve
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Postponed Tasks alongside the Planned Tasks list */}
                  {postponed.length > 0 && (
                    <div className="min-w-0">
                      <p className="text-[10px] text-orange-400 font-black uppercase tracking-widest mb-2">
                        ⏭️ Postponed Tasks ({postponed.length})
                      </p>
                      <div className="space-y-2.5">
                        {postponed.map((pt: any, i: number) => (
                          <div key={i} className="p-3.5 rounded-xl border bg-orange-500/5 border-orange-500/20 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-bold text-white break-words">{pt.task_name}</span>
                              <span className="text-[10px] bg-orange-500/15 text-orange-300 border border-orange-500/30 px-2 py-0.5 rounded-full font-bold shrink-0">
                                Postponed
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-900/60 rounded-lg p-2 border border-orange-500/10">
                              <div>
                                <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-bold">New Due Date</span>
                                <span className="font-mono text-orange-300 font-semibold">{pt.new_due_date || '—'}</span>
                              </div>
                              <div>
                                <span className="block text-[9px] uppercase tracking-wider text-slate-400 font-bold">
                                  {pt.previous_due_date ? 'Previous Due' : 'Postponed On'}
                                </span>
                                <span className="font-mono text-slate-300">
                                  {pt.previous_due_date || pt.p_date || '—'}
                                </span>
                              </div>
                            </div>
                            <div className="rounded-lg bg-orange-500/10 border border-orange-500/20 px-2.5 py-1.5">
                              <span className="block text-[9px] uppercase tracking-wider text-orange-300/80 font-bold mb-0.5">
                                Postponement Reason
                              </span>
                              <p className="text-xs text-orange-100/90 italic break-words">
                                {pt.reason ? `"${pt.reason}"` : 'No reason provided'}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
