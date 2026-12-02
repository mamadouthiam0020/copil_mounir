import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowRight, ArrowUpRight, CalendarClock, CalendarDays, Check,
  CheckCircle2, CheckSquare, FilePlus2, FileText, LayoutDashboard, PackageCheck, Phone, Plus,
  Send, Sparkles, Truck, UserPlus, UsersRound,
} from 'lucide-react';
import { PageError, PageHeader, PageLoading } from '@/components/layout/AppShell';
import { StatCard } from '@/components/StatCard';
import { Avatar, Badge, Button, Progress, SectionHeading } from '@/components/ui';
import { ProjectModal } from '@/components/modals/ProjectModal';
import { TaskModal } from '@/components/modals/TaskModal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { api, errorMessage, getData } from '@/lib/api';
import { PROJECT_STATUS_META, PRIORITY_META } from '@/lib/constants';
import { firstName, formatDate, formatMoney, greeting, relativeDay, timeAgo } from '@/lib/format';
import type { DashboardData, Project, Task } from '@/types';
import { cn } from '@/lib/cn';

const ACTIVITY_ICONS: Record<string, { icon: typeof Activity; className: string }> = {
  'task.completed': { icon: CheckCircle2, className: 'bg-emerald-50 text-emerald-600' },
  'task.created': { icon: CheckSquare, className: 'bg-navy-50 text-navy-700' },
  'task.updated': { icon: CheckSquare, className: 'bg-slate-100 text-slate-500' },
  'client.created': { icon: UserPlus, className: 'bg-navy-50 text-navy-700' },
  'client.updated': { icon: UsersRound, className: 'bg-slate-100 text-slate-500' },
  'quote.created': { icon: FileText, className: 'bg-gold-50 text-gold-700' },
  'quote.sent': { icon: Send, className: 'bg-sky-50 text-sky-600' },
  'quote.accepted': { icon: CheckCircle2, className: 'bg-emerald-50 text-emerald-600' },
  'project.delivered': { icon: PackageCheck, className: 'bg-emerald-50 text-emerald-600' },
  'project.rescheduled': { icon: CalendarClock, className: 'bg-amber-50 text-amber-600' },
  'project.created': { icon: Sparkles, className: 'bg-violet-50 text-violet-600' },
};

type FocusKind = 'task' | 'deadline' | 'followup' | 'meeting';

interface FocusItem {
  id: string;
  kind: FocusKind;
  title: string;
  meta: string;
  date?: string | null;
  late: boolean;
  task?: Task;
  project?: Project;
  to?: string;
}

const FOCUS_META: Record<FocusKind, { icon: typeof Activity; className: string }> = {
  task: { icon: CheckSquare, className: 'bg-navy-50 text-navy-700' },
  deadline: { icon: CalendarClock, className: 'bg-amber-50 text-amber-600' },
  followup: { icon: Phone, className: 'bg-gold-50 text-gold-600' },
  meeting: { icon: CalendarDays, className: 'bg-sky-50 text-sky-600' },
};

export default function Dashboard() {
  const { user, canManage } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useAsync(() => getData<DashboardData>('/dashboard'), []);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [projectOpen, setProjectOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskOpen, setTaskOpen] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);

  if (loading) {
    return <PageLoading eyebrow="Pilotage quotidien" title="Chargement de votre cockpit…" cards={4} cardColumns="md:grid-cols-4" />;
  }

  if (error || !data) {
    return (
      <PageError
        title="Impossible de charger le dashboard"
        description={error}
        action={<Button onClick={refresh}>Réessayer</Button>}
      />
    );
  }

  const { kpis, today, activity } = data;
  const todayISO = new Date().toISOString().slice(0, 10);

  const focusItems: FocusItem[] = [
    ...today.tasks.map((task) => ({
      id: `task-${task.id}`,
      kind: 'task' as const,
      title: task.title,
      meta: `${PRIORITY_META[task.priority]?.label || 'Priorité'} · ${task.project_name || task.client_company || 'Général'}`,
      date: task.due_date,
      late: task.effective_status === 'late',
      task,
    })),
    ...today.deadlines.map((project) => ({
      id: `deadline-${project.id}`,
      kind: 'deadline' as const,
      title: project.name,
      meta: `Livraison · ${project.client_company || project.client_name || 'Sans client'}`,
      date: project.due_date,
      late: project.health === 'late',
      project,
    })),
    ...today.followUps.map((client) => ({
      id: `followup-${client.id}`,
      kind: 'followup' as const,
      title: client.next_action || 'Relance à définir',
      meta: `Relance · ${client.company || client.name}`,
      date: client.next_action_date,
      late: Boolean(client.next_action_date && client.next_action_date < todayISO),
      to: `/clients/${client.id}`,
    })),
    ...today.meetings.map((meeting) => ({
      id: `meeting-${meeting.id}`,
      kind: 'meeting' as const,
      title: meeting.title,
      meta: `${meeting.type === 'call' ? 'Appel' : 'Rendez-vous'} · ${meeting.client_company || meeting.client_name || 'Interne'}`,
      date: meeting.date,
      late: false,
      to: `/clients/${meeting.client_id}`,
    })),
  ]
    .sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')))
    .slice(0, 7);

  const lateFocus = focusItems.filter((item) => item.late).length;
  const projectsPreview = data.projects.slice(0, 5);

  const completeTask = async (task: Task) => {
    setCompletingId(task.id);
    try {
      await api.put(`/tasks/${task.id}`, { status: 'done', progress: 100 });
      toast.success('Tâche terminée', task.title);
      refresh();
    } catch (err) {
      toast.error('Mise à jour impossible', errorMessage(err));
    } finally {
      setCompletingId(null);
    }
  };

  const openTask = (task: Task) => {
    setSelectedTask(task);
    setTaskOpen(true);
  };

  const openProject = (project: Project) => {
    setSelectedProject(project);
    setProjectOpen(true);
  };

  const openFocus = (item: FocusItem) => {
    if (item.task) return openTask(item.task);
    if (item.project) return openProject(item.project);
    if (item.to) navigate(item.to);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Pilotage quotidien"
        title={`${greeting()}, ${firstName(user?.name)}.`}
        description="Vos priorités, vos échéances et les signaux à traiter. L’essentiel, sans le bruit."
        actions={(
          <>
            {canManage ? (
              <Link to="/devis/nouveau" className="btn-secondary">
                <FilePlus2 size={15} /> Nouveau devis
              </Link>
            ) : null}
            <Link to="/taches?new=1" className="btn-gold">
              <Plus size={15} /> Nouvelle tâche
            </Link>
          </>
        )}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="Clients au total"
          value={kpis.clients}
          icon={UsersRound}
          tone="navy"
          sub={`${kpis.prospects} prospect${kpis.prospects > 1 ? 's' : ''} à convertir`}
          to="/clients"
        />
        <StatCard
          label="Programmes actifs"
          value={kpis.activeProjects}
          icon={LayoutDashboard}
          tone="gold"
          sub={`${kpis.upcomingDeliveries} livraisons sous 7 j`}
          to="/planning"
        />
        <StatCard
          label="Tâches ouvertes"
          value={kpis.openTasks}
          icon={CheckSquare}
          tone="blue"
          sub={kpis.lateTasks ? `${kpis.lateTasks} en retard` : 'Aucune tâche en retard'}
          attention={kpis.lateTasks > 0}
          to="/taches"
        />
        <StatCard
          label="Devis en attente"
          value={kpis.pendingQuotes}
          icon={FileText}
          tone="amber"
          sub={`${formatMoney(kpis.pendingQuotesValue, true)} en jeu`}
          to={canManage ? '/devis' : undefined}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card card-pad min-w-0">
          <SectionHeading
            title="Priorités du jour"
            subtitle={formatDate(todayISO, 'full')}
            action={(
              <Badge tone={lateFocus ? 'red' : 'gold'} dot>
                {focusItems.length} à traiter
              </Badge>
            )}
          />

          {focusItems.length ? (
            <div className="mt-3 divide-y divide-line/70">
              {focusItems.map((item) => {
                const meta = FOCUS_META[item.kind];
                const Icon = meta.icon;
                const task = item.task;
                return (
                  <div key={item.id} className="group flex items-center gap-3 py-2.5 first:pt-1 last:pb-1">
                    <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', meta.className)}>
                      <Icon size={14} />
                    </span>
                    <button type="button" onClick={() => openFocus(item)} className="min-w-0 flex-1 text-left">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12px] font-semibold text-navy-950 transition group-hover:text-navy-600">{item.title}</span>
                        <span
                          className={cn(
                            'shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold',
                            item.late ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-500',
                          )}
                        >
                          {relativeDay(item.date)}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-muted">{item.meta}</span>
                    </button>
                    {task ? (
                      <button
                        type="button"
                        onClick={() => completeTask(task)}
                        disabled={completingId === task.id}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-transparent transition hover:border-emerald-400 hover:text-emerald-500 disabled:opacity-60"
                        title="Marquer comme terminée"
                        aria-label={`Terminer ${task.title}`}
                      >
                        {completingId === task.id
                          ? <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                          : <Check size={11} strokeWidth={3} />}
                      </button>
                    ) : (
                      <ArrowRight size={13} className="shrink-0 text-slate-300 transition group-hover:text-gold-500" />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center">
              <CheckCircle2 size={22} className="mx-auto text-emerald-500" />
              <p className="mt-2 text-xs font-semibold text-navy-900">Rien d’urgent aujourd’hui</p>
              <p className="mt-1 text-[11px] text-muted">Vos tâches et échéances sont sous contrôle.</p>
            </div>
          )}

          <Link
            to="/taches"
            className="mt-3 flex items-center justify-between rounded-xl border border-line bg-slate-50/60 px-3.5 py-2.5 text-[10.5px] font-semibold text-navy-700 transition hover:border-navy-200 hover:bg-white"
          >
            Ouvrir les tâches <ArrowRight size={13} className="text-gold-500" />
          </Link>
        </div>

        <div className="card card-pad">
          <SectionHeading
            title="Livraisons à venir"
            subtitle={`${kpis.upcomingDeliveries} sous 7 jours`}
            action={(
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-50 text-navy-700">
                <Truck size={15} />
              </span>
            )}
          />

          <div className="mt-4 space-y-2">
            {[
              { key: 'overdue', label: 'En retard', value: data.deliveries.overdue, tone: 'text-red-600' },
              { key: 'today', label: "Aujourd'hui", value: data.deliveries.today, tone: 'text-gold-600' },
              { key: 'tomorrow', label: 'Demain', value: data.deliveries.tomorrow, tone: 'text-navy-900' },
              { key: 'd3', label: 'Sous 3 jours', value: data.deliveries.d3, tone: 'text-navy-900' },
              { key: 'd7', label: 'Sous 7 jours', value: data.deliveries.d7, tone: 'text-navy-900' },
            ].map((bucket) => (
              <Link
                key={bucket.key}
                to={`/planning?bucket=${bucket.key}`}
                className="flex items-center justify-between rounded-lg border border-line px-3 py-2 transition hover:border-navy-200 hover:bg-slate-50"
              >
                <span className="text-[11.5px] font-medium text-slate-600">{bucket.label}</span>
                <span className={cn('text-[13px] font-bold', bucket.tone)}>{bucket.value}</span>
              </Link>
            ))}
          </div>

          {kpis.lateDeliveries > 0 ? (
            <Link
              to="/planning?bucket=overdue"
              className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[10.5px] font-semibold text-red-600 transition hover:bg-red-100"
            >
              <AlertTriangle size={13} />
              <span className="flex-1">{kpis.lateDeliveries} livraison{kpis.lateDeliveries > 1 ? 's' : ''} en retard</span>
              <ArrowRight size={12} />
            </Link>
          ) : (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10.5px] font-medium text-emerald-700">
              <CheckCircle2 size={13} /> Tous les engagements sont tenus.
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-6">
            <SectionHeading
              title="Programmes actifs"
              subtitle="Progression et prochaines livraisons"
              action={<Badge tone="navy">{kpis.activeProjects} actifs</Badge>}
            />
            <Link to="/planning" className="text-[11px] font-semibold text-navy-700 transition hover:text-gold-600">
              Tout voir →
            </Link>
          </div>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Programme</th>
                  <th>Responsable</th>
                  <th className="w-[150px]">Avancement</th>
                  <th>Livraison</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {projectsPreview.map((project) => (
                  <tr key={project.id} className="cursor-pointer" onClick={() => openProject(project)}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-50 text-[10px] font-bold text-navy-700">
                          {(project.client_company || project.client_name || 'IN').slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-semibold text-navy-950">{project.name}</p>
                          <p className="truncate text-[10px] text-muted">{project.client_company || project.client_name || 'Sans client'} · {project.code}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Avatar name={project.manager_name} color={project.manager_color} size="xs" />
                        <span className="text-[11.5px] text-slate-600">{project.manager_name?.split(' ')[0] || '—'}</span>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Progress value={project.progress} tone={project.progress >= 80 ? 'green' : 'navy'} />
                        <span className="w-8 text-right text-[10.5px] font-bold text-navy-800">{project.progress}%</span>
                      </div>
                    </td>
                    <td>
                      <p className="text-[11.5px] font-medium text-navy-900">{formatDate(project.due_date)}</p>
                      <p className={cn('text-[9.5px]', project.health === 'late' ? 'font-semibold text-red-500' : 'text-slate-400')}>{relativeDay(project.due_date)}</p>
                    </td>
                    <td>
                      <Badge tone={PROJECT_STATUS_META[project.status]?.tone || 'navy'}>{PROJECT_STATUS_META[project.status]?.label}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 space-y-3 px-4 pb-5 md:hidden">
            {projectsPreview.map((project) => (
              <button key={project.id} type="button" onClick={() => openProject(project)} className="w-full rounded-xl border border-line p-3.5 text-left">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-navy-950">{project.name}</p>
                    <p className="truncate text-[10px] text-muted">{project.client_company || project.client_name}</p>
                  </div>
                  <Badge tone={PROJECT_STATUS_META[project.status]?.tone || 'navy'}>{PROJECT_STATUS_META[project.status]?.label}</Badge>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Progress value={project.progress} />
                  <span className="text-[10px] font-bold text-navy-800">{project.progress}%</span>
                </div>
                <div className="mt-2 flex justify-between text-[9.5px] text-slate-400">
                  <span>{project.manager_name || 'Non affecté'}</span>
                  <span>{relativeDay(project.due_date)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="card min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-[14px] font-bold text-navy-950">Dernières activités</h2>
              <p className="text-[10.5px] text-muted">Journal des actions importantes</p>
            </div>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy-50 text-navy-700"><Activity size={14} /></span>
          </div>
          <div className="px-5 py-1">
            {activity.length ? activity.slice(0, 5).map((entry) => {
              const meta = ACTIVITY_ICONS[entry.action] || { icon: Activity, className: 'bg-slate-100 text-slate-500' };
              const Icon = meta.icon;
              return (
                <div key={entry.id} className="flex gap-3 border-b border-line/60 py-3 last:border-0">
                  <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full', meta.className)}>
                    <Icon size={13} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] leading-snug text-slate-600">
                      <strong className="font-semibold text-navy-950">{entry.entity_label || 'Activité'}</strong>
                    </p>
                    <p className="mt-0.5 truncate text-[9.5px] text-slate-400">
                      <span className="font-medium text-slate-500">{entry.actor_name || 'Système'}</span>
                      <span className="mx-1">·</span>
                      {timeAgo(entry.created_at)}
                    </p>
                  </div>
                </div>
              );
            }) : <p className="py-8 text-center text-xs text-muted">Aucune activité récente.</p>}
          </div>
          <Link to="/rapports" className="flex items-center justify-between border-t border-line px-5 py-3 text-[10.5px] font-semibold text-navy-700 transition hover:bg-navy-50/50">
            Consulter les rapports <ArrowUpRight size={13} />
          </Link>
        </div>
      </div>

      <TaskModal
        open={taskOpen}
        task={selectedTask}
        onClose={() => setTaskOpen(false)}
        onSaved={() => refresh()}
      />
      <ProjectModal
        open={projectOpen}
        project={selectedProject}
        onClose={() => setProjectOpen(false)}
        onSaved={() => { refresh(); }}
        readOnly={!canManage}
      />
    </div>
  );
}
