import React, { useState } from 'react';
import { Download, ExternalLink, Plus, Trash2, Trophy, Scale, CheckCircle2, Lock } from 'lucide-react';
import type { EvaluationCriterion, Judge, PrizeCategory, SubmissionFile, Team, Winner } from '@/lib/types';

interface RankingRow {
  submission_id: string;
  team_id: string;
  team_code: string;
  team_name: string;
  college: string;
  project_title: string;
  category_name: string;
  evaluation_count: number;
  average_score: number;
  shortlist_status: string;
  winner: Winner | null;
}

export interface AdminJudgingProps {
  submissions: {
    id: string;
    project_title: string;
    status: string;
    submitted_at?: string | null;
    github_url: string;
    demo_video_url: string;
    internal_notes: string;
    team?: Team;
    problem?: { problem_code: string; title: string };
    category?: { name: string };
    files: SubmissionFile[];
    assignedJudgeIds: string[];
  }[];
  judges: (Judge & { assignedCount: number; completedCount: number })[];
  criteria: EvaluationCriterion[];
  rankings: RankingRow[];
  winners: Winner[];
  teams: Team[];
  shortlistPublished: boolean;
  winnersPublished: boolean;
  tieBreakerPolicy: string;
  onRefresh: () => Promise<void>;
  flash: (type: 'ok' | 'err', text: string) => void;
}

export function SubmissionsTab({ submissions, judges, onRefresh, flash }: Pick<AdminJudgingProps, 'submissions' | 'judges' | 'onRefresh' | 'flash'>) {
  const [filter, setFilter] = useState('all');
  const shown = submissions.filter((s) => filter === 'all' || s.status === filter);

  const act = async (payload: Record<string, unknown>, msg: string) => {
    const res = await fetch('/api/admin/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) flash('err', 'Operation failed.');
    else { flash('ok', msg); await onRefresh(); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#FFFFFF]">Submission Management</h2>
        <div className="flex flex-wrap gap-2">
          <select className="input-cyber !w-auto !py-1.5 text-xs" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="shortlisted">Shortlisted</option>
          </select>
          <a href="/api/admin/reports?type=submissions&format=csv" className="btn-secondary !py-1.5 !px-3 text-xs"><Download className="h-3.5 w-3.5" /> Export CSV</a>
        </div>
      </div>

      <div className="space-y-3">
        {shown.map((s) => (
          <div key={s.id} className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="badge-mono text-[#7DD3FC]">{s.team?.team_code} · {s.problem?.problem_code} · {s.category?.name}</span>
                <h3 className="text-lg font-bold text-[#FFFFFF]">{s.project_title} <span className="text-xs font-normal text-[#BAE6FD]">by {s.team?.name}</span></h3>
                <div className="mt-1 flex flex-wrap gap-3 text-xs">
                  {s.github_url && <a href={s.github_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#7DD3FC] hover:underline">GitHub <ExternalLink className="h-3 w-3" /></a>}
                  {s.demo_video_url && <a href={s.demo_video_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#38BDF8] hover:underline">Demo <ExternalLink className="h-3 w-3" /></a>}
                  {s.files.map((f) => <a key={f.id} href={`/api/files/${f.id}`} className="inline-flex items-center gap-1 text-[#F0F9FF] hover:underline"><Download className="h-3 w-3" /> {f.original_name}</a>)}
                </div>
              </div>
              <span className="badge-mono rounded-full border border-[#0EA5E9]/40 bg-[#0EA5E9]/15 px-2.5 py-0.5 text-[#F0F9FF]">{s.status.replace('_', ' ')}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E3A5F]/70 pt-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#BAE6FD]">Assigned Judges:</span>
                {s.assignedJudgeIds.map((jid) => {
                  const j = judges.find((x) => x.id === jid);
                  return (
                    <span key={jid} className="inline-flex items-center gap-1 rounded bg-[#060B14] px-2 py-0.5 text-[#E0F2FE]">
                      {j?.full_name ?? jid}
                      <button onClick={() => act({ action: 'unassign_judge', submission_id: s.id, judge_id: jid }, 'Judge unassigned.')} className="cursor-pointer text-rose-400">×</button>
                    </span>
                  );
                })}
                <select
                  className="input-cyber !w-auto !py-1 text-xs"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      act({ action: 'assign_judge', submission_id: s.id, judge_id: e.target.value }, 'Judge assigned!');
                      e.target.value = '';
                    }
                  }}
                >
                  <option value="">+ Assign Judge</option>
                  {judges.map((j) => <option key={j.id} value={j.id}>{j.full_name}</option>)}
                </select>
              </div>
              <button
                onClick={() => {
                  const n = prompt('Internal note:', s.internal_notes);
                  if (n !== null) act({ action: 'update_notes', submission_id: s.id, internal_notes: n }, 'Note saved.');
                }}
                className="cursor-pointer text-xs text-[#7DD3FC] hover:underline"
              >
                {s.internal_notes ? 'Edit Note' : 'Add Note'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function JudgesTab({ judges, onRefresh, flash }: Pick<AdminJudgingProps, 'judges' | 'onRefresh' | 'flash'>) {
  const [form, setForm] = useState({ full_name: '', email: '', organization: '', designation: '', expertise: '' });

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/judges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        ...form,
        expertise: form.expertise.split(',').map((x) => x.trim()).filter(Boolean),
      }),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Could not add judge.');
    else {
      flash('ok', 'Judge added (default login password: Password@2026).');
      setForm({ full_name: '', email: '', organization: '', designation: '', expertise: '' });
      await onRefresh();
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Remove this judge and their assignments?')) return;
    await fetch('/api/admin/judges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', judge_id: id }),
    });
    flash('ok', 'Judge removed.');
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-[#FFFFFF]">Judge Management</h2>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {judges.map((j) => (
          <div key={j.id} className="glass-card rounded-2xl p-5 space-y-2.5">
            <div className="flex items-start justify-between">
              <div>
                <span className="badge-mono text-[#7DD3FC]">{j.judge_code}</span>
                <h3 className="text-base font-bold text-[#FFFFFF]">{j.full_name}</h3>
                <p className="text-xs text-[#BAE6FD]">{j.designation} · {j.organization}</p>
                <p className="text-xs text-[#E0F2FE]">{j.email}</p>
              </div>
              <button onClick={() => remove(j.id)} className="cursor-pointer text-rose-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="flex flex-wrap gap-1">
              {j.expertise.map((ex) => <span key={ex} className="rounded bg-[#060B14] px-2 py-0.5 text-[10px] text-[#F0F9FF]">{ex}</span>)}
            </div>
            <div className="border-t border-[#1E3A5F]/70 pt-2.5 text-xs font-mono text-[#BAE6FD]">
              Evaluation Progress: <strong className="text-[#38BDF8]">{j.completedCount} / {j.assignedCount}</strong>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={create} className="glass-card space-y-3 rounded-2xl p-5">
        <h3 className="flex items-center gap-2 text-base font-bold text-[#FFFFFF]"><Plus className="h-4 w-4 text-[#38BDF8]" /> Add New Judge</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input required className="input-cyber" placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          <input required type="email" className="input-cyber" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="input-cyber" placeholder="Organization" value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} />
          <input className="input-cyber" placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
          <input className="input-cyber sm:col-span-2" placeholder="Expertise (comma separated)" value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} />
        </div>
        <button type="submit" className="btn-primary cursor-pointer !py-2">Add Judge Account</button>
      </form>
    </div>
  );
}

export function EvaluationTab({ criteria, rankings, tieBreakerPolicy, onRefresh, flash }: Pick<AdminJudgingProps, 'criteria' | 'rankings' | 'tieBreakerPolicy' | 'onRefresh' | 'flash'>) {
  const [rows, setRows] = useState<EvaluationCriterion[]>(criteria);
  const [policy, setPolicy] = useState(tieBreakerPolicy);
  const totalWeight = rows.reduce((acc, c) => acc + Number(c.weight_percent || 0), 0);

  const saveCriteria = async () => {
    const res = await fetch('/api/admin/criteria', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ criteria: rows, tie_breaker_policy: policy }),
    });
    const j = await res.json();
    if (!res.ok) flash('err', j.error || 'Could not save criteria.');
    else { flash('ok', 'Evaluation criteria & tie-breaker policy saved.'); await onRefresh(); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[#FFFFFF]"><Scale className="h-5 w-5 text-[#E0F2FE]" /> Evaluation Rubric & Rankings</h2>
        <span className={`badge-mono rounded-full border px-3 py-1 ${Math.abs(totalWeight - 100) < 0.01 ? 'border-[#38BDF8]/40 text-[#38BDF8]' : 'border-rose-500/40 text-rose-300'}`}>
          Weight Sum: {totalWeight}% (Must = 100%)
        </span>
      </div>

      <div className="glass-card space-y-3 rounded-2xl p-5">
        {rows.map((c, idx) => (
          <div key={c.id} className="grid gap-2 sm:grid-cols-12 items-center">
            <input className="input-cyber sm:col-span-4 !py-2 text-xs" value={c.name} onChange={(e) => {
              const next = [...rows]; next[idx] = { ...c, name: e.target.value }; setRows(next);
            }} />
            <input className="input-cyber sm:col-span-5 !py-2 text-xs" value={c.description} onChange={(e) => {
              const next = [...rows]; next[idx] = { ...c, description: e.target.value }; setRows(next);
            }} />
            <input type="number" className="input-cyber sm:col-span-3 !py-2 text-xs font-mono" value={c.weight_percent} onChange={(e) => {
              const next = [...rows]; next[idx] = { ...c, weight_percent: Number(e.target.value) }; setRows(next);
            }} />
          </div>
        ))}
        <div>
          <label className="mb-1 block text-xs text-[#BAE6FD]">Tie-Breaking Configuration</label>
          <input className="input-cyber text-xs" value={policy} onChange={(e) => setPolicy(e.target.value)} />
        </div>
        <button onClick={saveCriteria} className="btn-primary cursor-pointer !py-2">Save Criteria & Policy</button>
      </div>

      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="border-b border-[#1E3A5F] px-5 py-3 text-sm font-bold text-[#FFFFFF]">Computed Team Rankings (Draft — Never Auto-Published)</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1322]/80 uppercase text-[#BAE6FD]">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Judges</th>
                <th className="px-4 py-3">Weighted Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {rankings.map((r, i) => (
                <tr key={r.submission_id}>
                  <td className="px-4 py-3 font-mono font-bold text-[#7DD3FC]">#{i + 1}</td>
                  <td className="px-4 py-3 font-semibold text-[#FFFFFF]">{r.team_name}</td>
                  <td className="px-4 py-3 text-[#E0F2FE]">{r.project_title}</td>
                  <td className="px-4 py-3 text-[#BAE6FD]">{r.category_name}</td>
                  <td className="px-4 py-3 font-mono">{r.evaluation_count}</td>
                  <td className="px-4 py-3 font-mono text-sm font-bold text-[#38BDF8]">{r.average_score.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ResultsTab({ winners, teams, shortlistPublished, winnersPublished, onRefresh, flash }: Pick<AdminJudgingProps, 'winners' | 'teams' | 'shortlistPublished' | 'winnersPublished' | 'onRefresh' | 'flash'>) {
  const [form, setForm] = useState<{ team_id: string; prize_category: PrizeCategory; award_title: string; prize_amount: string; project_description: string }>({
    team_id: teams[0]?.id ?? '', prize_category: 'special_award', award_title: '', prize_amount: '₹25,000', project_description: '',
  });

  const publish = async (action: 'publish_shortlist' | 'publish_winners', nextVal: boolean) => {
    const label = action === 'publish_shortlist' ? 'Shortlisted Teams' : 'Final Winners';
    if (!confirm(`Are you sure you want to ${nextVal ? 'PUBLISH' : 'UNPUBLISH'} ${label} on the public website?`)) return;
    const res = await fetch('/api/admin/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, publish: nextVal }),
    });
    if (!res.ok) flash('err', 'Failed to change publish status.');
    else { flash('ok', `${label} ${nextVal ? 'published' : 'unpublished'}.`); await onRefresh(); }
  };

  const upsert = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upsert_winner', ...form }),
    });
    if (!res.ok) flash('err', 'Failed to save winner.');
    else { flash('ok', 'Winner record approved & saved.'); setForm({ ...form, award_title: '', project_description: '' }); await onRefresh(); }
  };

  return (
    <div className="space-y-6">
      <h2 className="flex items-center gap-2 text-xl font-bold text-[#FFFFFF]"><Trophy className="h-5 w-5 text-[#38BDF8]" /> Results & Publication Controls</h2>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-card flex items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <p className="badge-mono text-[#E0F2FE]">Shortlisted Teams</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#FFFFFF]">
              {shortlistPublished ? <><CheckCircle2 className="h-4 w-4 text-[#38BDF8]" /> Live Publicly</> : <><Lock className="h-4 w-4 text-[#38BDF8]" /> Hidden (Admin Only)</>}
            </p>
          </div>
          <button onClick={() => publish('publish_shortlist', !shortlistPublished)} className={`${shortlistPublished ? 'btn-secondary' : 'btn-primary'} cursor-pointer !py-2 text-xs`}>
            {shortlistPublished ? 'Unpublish' : 'Publish Shortlist'}
          </button>
        </div>

        <div className="glass-card flex items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <p className="badge-mono text-[#38BDF8]">Final Winners</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#FFFFFF]">
              {winnersPublished ? <><CheckCircle2 className="h-4 w-4 text-[#38BDF8]" /> Live Publicly</> : <><Lock className="h-4 w-4 text-[#38BDF8]" /> Hidden (Admin Only)</>}
            </p>
          </div>
          <button onClick={() => publish('publish_winners', !winnersPublished)} className={`${winnersPublished ? 'btn-secondary' : 'btn-primary'} cursor-pointer !py-2 text-xs`}>
            {winnersPublished ? 'Unpublish' : 'Publish Winners'}
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {winners.map((w) => {
          const team = teams.find((t) => t.id === w.team_id);
          return (
            <div key={w.id} className="glass-card rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="badge-mono text-[#38BDF8]">{w.award_title}</span>
                <span className="font-mono text-xs text-[#7DD3FC]">{w.prize_amount}</span>
              </div>
              <h3 className="text-lg font-bold text-[#FFFFFF]">{team?.name ?? w.team_id}</h3>
              <p className="text-xs text-[#BAE6FD]">{w.project_description}</p>
            </div>
          );
        })}
      </div>

      <form onSubmit={upsert} className="glass-card space-y-3 rounded-2xl p-5">
        <h3 className="text-base font-bold text-[#FFFFFF]">Assign / Update Winner Award</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <select className="input-cyber" value={form.team_id} onChange={(e) => setForm({ ...form, team_id: e.target.value })}>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select className="input-cyber" value={form.prize_category} onChange={(e) => setForm({ ...form, prize_category: e.target.value as PrizeCategory })}>
            <option value="first_prize">First Prize</option>
            <option value="second_prize">Second Prize</option>
            <option value="third_prize">Third Prize</option>
            <option value="special_award">Special Award</option>
          </select>
          <input required className="input-cyber" placeholder="Award Title" value={form.award_title} onChange={(e) => setForm({ ...form, award_title: e.target.value })} />
          <input className="input-cyber" placeholder="Prize Amount (e.g. ₹25,000)" value={form.prize_amount} onChange={(e) => setForm({ ...form, prize_amount: e.target.value })} />
        </div>
        <textarea rows={2} className="input-cyber" placeholder="Published description..." value={form.project_description} onChange={(e) => setForm({ ...form, project_description: e.target.value })} />
        <button type="submit" className="btn-primary cursor-pointer !py-2">Approve Winner Entry</button>
      </form>
    </div>
  );
}
