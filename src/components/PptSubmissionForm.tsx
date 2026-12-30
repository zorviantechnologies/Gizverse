import React, { useEffect, useState } from 'react';
import { FileUp, CheckCircle2, Loader2, Presentation } from 'lucide-react';

interface ProblemOption {
  id: string;
  code: string;
  title: string;
}

export default function PptSubmissionForm({ problems }: { problems: ProblemOption[] }) {
  const [teamCode, setTeamCode] = useState('');
  const [leaderEmail, setLeaderEmail] = useState('');
  const [problemId, setProblemId] = useState(problems[0]?.id ?? '');
  const [projectTitle, setProjectTitle] = useState('');
  const [abstract, setAbstract] = useState('');
  const [pptLink, setPptLink] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('team');
      if (t) setTeamCode(t);
    } catch {
      // ignore
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('team_code', teamCode.trim());
      formData.append('leader_email', leaderEmail.trim());
      formData.append('problem_statement_id', problemId);
      formData.append('project_title', projectTitle.trim());
      formData.append('abstract', abstract.trim());
      formData.append('ppt_link', pptLink.trim());
      if (file) {
        formData.append('presentation_file', file);
      }

      const res = await fetch('/api/public/ppt-submission', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to submit PPT.');
      } else {
        setSuccess(data.message || 'PPT submitted successfully!');
        setTeamCode('');
        setLeaderEmail('');
        setProjectTitle('');
        setAbstract('');
        setPptLink('');
        setFile(null);
      }
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="glass-card glow-border mx-auto max-w-2xl rounded-3xl p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-[#38BDF8]" />
        <h2 className="mt-3 font-display text-2xl font-bold text-white">PPT Submitted</h2>
        <p className="mt-2 text-sm text-[#BAE6FD]">{success}</p>
        <button
          type="button"
          onClick={() => setSuccess(null)}
          className="btn-primary mt-6 cursor-pointer"
        >
          Submit Another PPT
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card glow-border mx-auto max-w-2xl space-y-5 rounded-3xl p-6 sm:p-9">
      <div className="flex items-center gap-3 border-b border-[#1E3A5F] pb-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]">
          <Presentation className="h-5 w-5" />
        </div>
        <div>
          <span className="badge-mono text-[#38BDF8]">Round 1 Screening</span>
          <h2 className="font-display text-xl font-bold text-white">Submit Your Presentation</h2>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Team Code / Team Name</label>
          <input
            required
            type="text"
            className="input-cyber"
            placeholder="e.g. GZV-101 or Team Nova"
            value={teamCode}
            onChange={(e) => setTeamCode(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Team Leader Email</label>
          <input
            required
            type="email"
            className="input-cyber"
            placeholder="leader@college.edu"
            value={leaderEmail}
            onChange={(e) => setLeaderEmail(e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Problem Statement</label>
        <select
          className="input-cyber"
          value={problemId}
          onChange={(e) => setProblemId(e.target.value)}
        >
          {problems.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Project / Presentation Title</label>
        <input
          required
          type="text"
          className="input-cyber"
          placeholder="Enter your solution title"
          value={projectTitle}
          onChange={(e) => setProjectTitle(e.target.value)}
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Abstract / Summary</label>
        <textarea
          required
          rows={3}
          className="input-cyber"
          placeholder="Briefly describe your idea, architecture, and impact..."
          value={abstract}
          onChange={(e) => setAbstract(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Upload PPT / PDF File</label>
          <input
            type="file"
            accept=".pdf,.ppt,.pptx"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="input-cyber text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#38BDF8] file:px-3 file:py-1 file:text-xs file:font-bold file:text-[#060B14]"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Or PPT / Drive Link (Optional)</label>
          <input
            type="url"
            className="input-cyber"
            placeholder="https://drive.google.com/..."
            value={pptLink}
            onChange={(e) => setPptLink(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <button type="submit" disabled={loading} className="btn-primary w-full cursor-pointer">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
        Submit PPT
      </button>
    </form>
  );
}
