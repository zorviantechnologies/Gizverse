import { useEffect, useState } from 'react';
import { Scale, CheckCircle2, Save, Lock, ExternalLink, Download, Loader2, LogOut, Clock } from 'lucide-react';
import type { Announcement, Evaluation, EvaluationCriterion, Judge, SubmissionFile } from '@/lib/types';
import type { EvaluationWindowInfo } from '@/lib/event-window';

interface AssignmentItem {
  id: string;
  team_name: string;
  team_code: string;
  college: string;
  problem_code: string;
  problem_title: string;
  category_name: string;
  project_title: string;
  abstract: string;
  proposed_solution: string;
  tech_stack: string;
  implementation_details: string;
  expected_impact: string;
  github_url: string;
  demo_video_url: string;
  files: SubmissionFile[];
  evaluation: Evaluation | null;
}

export default function JudgePortal() {
  const [loading, setLoading] = useState(true);
  const [judge, setJudge] = useState<Judge | null>(null);
  const [evalWindow, setEvalWindow] = useState<EvaluationWindowInfo | null>(null);
  const [remainingText, setRemainingText] = useState('');
  const [criteria, setCriteria] = useState<EvaluationCriterion[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/judge/assignments');
      if (res.status === 401) {
        window.location.href = '/login?next=/judge';
        return;
      }
      const d = await res.json();
      setJudge(d.judge);
      setEvalWindow(d.evaluationWindow || null);
      setCriteria(d.criteria || []);
      setAssignments(d.assignments || []);
      setAnnouncements(d.announcements || []);
      const first = activeId
        ? (d.assignments || []).find((a: AssignmentItem) => a.id === activeId)
        : (d.assignments || [])[0];
      if (first) selectItem(first, d.criteria || []);
    } finally {
      setLoading(false);
    }
  };

  const selectItem = (item: AssignmentItem, crits = criteria) => {
    setActiveId(item.id);
    const sc: Record<string, number> = {};
    const cm: Record<string, string> = {};
    for (const c of crits) {
      const found = item.evaluation?.scores.find((s) => s.criterion_id === c.id);
      sc[c.id] = found?.score ?? 7;
      cm[c.id] = found?.comment ?? '';
    }
    setScores(sc);
    setComments(cm);
    setFeedback(item.evaluation?.feedback ?? '');
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!evalWindow) return;
    const tick = () => {
      const target = evalWindow.state === 'not_started' ? evalWindow.startMs : evalWindow.endMs;
      const diff = target - Date.now();
      if (!Number.isFinite(target) || diff <= 0) {
        setRemainingText('00h 00m 00s');
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff / 3600000) % 24);
      const m = Math.floor((diff / 60000) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setRemainingText(`${d > 0 ? `${d}d ` : ''}${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [evalWindow]);

  const active = assignments.find((a) => a.id === activeId) ?? null;
  const previewTotal = criteria.reduce((acc, c) => {
    const val = Math.max(0, Math.min(c.max_score, Number(scores[c.id] ?? 0)));
    return acc + (val / c.max_score) * c.weight_percent;
  }, 0);

  const saveEval = async (status: 'draft' | 'finalized') => {
    if (!active) return;
    if (status === 'finalized' && !confirm('Finalize this evaluation? Judges cannot edit finalized scores.')) return;
    setBusy(true);
    try {
      const res = await fetch('/api/judge/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submission_id: active.id,
          scores: criteria.map((c) => ({
            criterion_id: c.id,
            score: scores[c.id] ?? 0,
            comment: comments[c.id] ?? '',
          })),
          feedback,
          status,
        }),
      });
      const j = await res.json();
      if (!res.ok) setToast({ type: 'err', text: j.error || 'Error saving evaluation.' });
      else {
        setToast({ type: 'ok', text: status === 'finalized' ? 'Evaluation finalized!' : 'Draft saved.' });
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#CBD5E1]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#CBD5E1]/20 text-[#FDE68A]">
            <Scale className="h-6 w-6" />
          </div>
          <div>
            <p className="badge-mono text-[#CBD5E1]">Judge Evaluation Portal</p>
            <h1 className="text-xl font-bold text-[#F1F5F9]">{judge?.full_name ?? 'Evaluation Console'}</h1>
            <p className="text-xs text-[#94A3B8]">
              {judge ? `${judge.designation} · ${judge.organization}` : 'Viewing assigned submissions only'}
            </p>
          </div>
        </div>
        <button onClick={logout} className="btn-secondary !py-2 cursor-pointer text-xs">
          <LogOut className="h-3.5 w-3.5" /> Logout
        </button>
      </div>

      {toast && (
        <div className={`rounded-xl border px-4 py-3 text-sm ${toast.type === 'ok' ? 'border-[#F5D061]/40 bg-[#F5D061]/10 text-[#F5D061]' : 'border-rose-500/40 bg-rose-500/10 text-rose-300'}`}>
          {toast.text}
        </div>
      )}

      {announcements.length > 0 && (
        <div className="glass-card rounded-2xl border-[#E5C158]/35 p-4 text-xs text-[#CBD5E1]">
          <strong className="badge-mono text-[#F5D061]">Notice:</strong> {announcements[0].title} — {announcements[0].body}
        </div>
      )}

      {evalWindow && (
        <div className={`glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 ${evalWindow.isOpen ? 'border-[#E5C158]/50' : 'border-[#3A4154]'}`}>
          <div className="flex items-start gap-3">
            {evalWindow.isOpen ? <Clock className="mt-0.5 h-5 w-5 text-[#F5D061]" /> : <Lock className="mt-0.5 h-5 w-5 text-[#CBD5E1]" />}
            <div>
              <p className="badge-mono text-[#F5D061]">
                {evalWindow.state === 'open'
                  ? `Evaluation Live (${evalWindow.durationHours}H Event Window)`
                  : evalWindow.state === 'not_started'
                    ? 'Evaluation Locked Until Event Start Date'
                    : 'Evaluation Window Ended'}
              </p>
              <p className="mt-0.5 text-xs text-[#CBD5E1]">{evalWindow.message}</p>
            </div>
          </div>
          {evalWindow.state !== 'ended' && (
            <span className="rounded-lg border border-[#E5C158]/40 bg-[#08090E]/80 px-3 py-1.5 font-mono text-sm font-bold text-[#FDE68A]">
              {evalWindow.state === 'not_started' ? 'Opens in: ' : 'Closes in: '}
              {remainingText || '—'}
            </span>
          )}
        </div>
      )}

      {evalWindow && !evalWindow.isOpen && assignments.length === 0 ? (
        <div className="glass-card flex flex-col items-center gap-3 rounded-2xl p-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E5C158]/40 bg-[#E5C158]/10 text-[#F5D061]">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-[#F1F5F9]">
            {evalWindow.state === 'not_started' ? 'Evaluation Portal Opens on Event Start Date' : 'Evaluation Portal Has Closed'}
          </h2>
          <p className="max-w-lg text-sm text-[#CBD5E1]">
            Assigned submissions and rubric scoring are strictly accessible during the live {evalWindow.durationHours}-hour hackathon event window ({new Date(evalWindow.startIso).toLocaleString('en-IN')} – {new Date(evalWindow.endIso).toLocaleString('en-IN')}).
          </p>
        </div>
      ) : (
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Assigned Submissions List */}
        <div className="space-y-3 lg:col-span-4">
          <h2 className="badge-mono text-[#94A3B8]">Assigned Submissions ({assignments.length})</h2>
          {assignments.length === 0 ? (
            <div className="glass-card rounded-2xl p-6 text-sm text-[#94A3B8]">
              No submissions are assigned to your judge account yet.
            </div>
          ) : (
            assignments.map((item) => (
              <button
                key={item.id}
                onClick={() => selectItem(item)}
                className={`glass-card w-full cursor-pointer rounded-xl p-4 text-left transition ${
                  activeId === item.id ? 'border-[#E5C158] ring-1 ring-[#E5C158]/50' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="badge-mono text-[#FDE68A]">{item.team_code}</span>
                  {item.evaluation?.status === 'finalized' ? (
                    <span className="badge-mono inline-flex items-center gap-1 text-[#F5D061]">
                      <CheckCircle2 className="h-3 w-3" /> {item.evaluation.weighted_total}%
                    </span>
                  ) : item.evaluation ? (
                    <span className="badge-mono text-[#F5D061]">Draft ({item.evaluation.weighted_total}%)</span>
                  ) : (
                    <span className="badge-mono text-[#94A3B8]">Pending</span>
                  )}
                </div>
                <p className="mt-1 font-bold text-[#F1F5F9]">{item.project_title}</p>
                <p className="text-xs text-[#94A3B8]">{item.team_name} · {item.category_name}</p>
              </button>
            ))
          )}
        </div>

        {/* Active Review & Scoring Panel */}
        <div className="lg:col-span-8">
          {active ? (
            <div className="glass-card space-y-6 rounded-2xl p-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="badge-mono text-[#E2E8F0]">{active.problem_code} · {active.category_name}</span>
                  {active.evaluation?.status === 'finalized' && (
                    <span className="badge-mono inline-flex items-center gap-1 rounded-full border border-[#F5D061]/40 bg-[#F5D061]/10 px-2.5 py-0.5 text-[#F5D061]">
                      <Lock className="h-3 w-3" /> Finalized
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-2xl font-bold text-[#F1F5F9]">{active.project_title}</h2>
                <p className="text-xs text-[#94A3B8]">{active.team_name} ({active.college})</p>
              </div>

              <div className="grid gap-3 rounded-xl border border-[#2F3545] bg-[#08090E]/70 p-4 text-sm text-[#CBD5E1]">
                <div><strong className="badge-mono text-[#94A3B8]">Abstract</strong><p className="mt-1">{active.abstract}</p></div>
                <div><strong className="badge-mono text-[#94A3B8]">Proposed Solution</strong><p className="mt-1">{active.proposed_solution}</p></div>
                <div><strong className="badge-mono text-[#94A3B8]">Tech Stack</strong><p className="mt-1 font-mono text-xs text-[#FDE68A]">{active.tech_stack}</p></div>
                <div className="flex flex-wrap gap-3 pt-1">
                  {active.github_url && (
                    <a href={active.github_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[#FDE68A] hover:underline">
                      GitHub Repo <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {active.demo_video_url && (
                    <a href={active.demo_video_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[#F5D061] hover:underline">
                      Demo Video <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {active.files.map((f) => (
                    <a key={f.id} href={`/api/files/${f.id}`} className="inline-flex items-center gap-1 text-xs text-[#E2E8F0] hover:underline">
                      <Download className="h-3 w-3" /> {f.original_name}
                    </a>
                  ))}
                </div>
              </div>

              {/* Rubric Scoring */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#F1F5F9]">Scoring Rubric</h3>
                  <div className="rounded-xl border border-[#E5C158]/50 bg-[#E5C158]/15 px-4 py-1.5 font-mono text-lg font-bold text-[#F5D061]">
                    {previewTotal.toFixed(2)} / 100
                  </div>
                </div>

                {criteria.map((c) => {
                  const locked = active.evaluation?.status === 'finalized';
                  return (
                    <div key={c.id} className="rounded-xl border border-[#2F3545] bg-[#08090E]/75 p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#F1F5F9]">{c.name}</p>
                          <p className="text-[11px] text-[#94A3B8]">{c.description}</p>
                        </div>
                        <span className="badge-mono text-[#FDE68A]">{c.weight_percent}%</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min={0}
                          max={c.max_score}
                          step={0.5}
                          disabled={locked}
                          value={scores[c.id] ?? 0}
                          onChange={(e) => setScores({ ...scores, [c.id]: Number(e.target.value) })}
                          className="flex-1 accent-[#E5C158]"
                        />
                        <span className="w-16 text-right font-mono text-sm font-bold text-[#F1F5F9]">
                          {scores[c.id] ?? 0} / {c.max_score}
                        </span>
                      </div>
                      <input
                        disabled={locked}
                        className="input-cyber !py-1.5 text-xs"
                        placeholder="Optional criterion note..."
                        value={comments[c.id] ?? ''}
                        onChange={(e) => setComments({ ...comments, [c.id]: e.target.value })}
                      />
                    </div>
                  );
                })}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">Overall Judge Feedback</label>
                  <textarea
                    rows={3}
                    disabled={active.evaluation?.status === 'finalized'}
                    className="input-cyber"
                    placeholder="Constructive strengths, technical gaps, and recommendations..."
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                  />
                </div>

                {active.evaluation?.status !== 'finalized' && (
                  <div className="flex flex-wrap gap-3">
                    <button disabled={busy} onClick={() => saveEval('draft')} className="btn-secondary cursor-pointer">
                      <Save className="h-4 w-4" /> Save Draft
                    </button>
                    <button disabled={busy} onClick={() => saveEval('finalized')} className="btn-primary cursor-pointer">
                      <CheckCircle2 className="h-4 w-4" /> Finalize Evaluation
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="glass-card rounded-2xl p-12 text-center text-sm text-[#94A3B8]">
              Select an assigned submission from the left to begin evaluation.
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
