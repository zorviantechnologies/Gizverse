import React, { useState } from 'react';
import { CheckCircle2, Lock, Loader2 } from 'lucide-react';

interface Props {
  problemId: string;
  isAvailable: boolean;
  isLoggedIn: boolean;
  isSelectedByTeam: boolean;
}

export default function SelectProblemButton({
  problemId,
  isAvailable,
  isLoggedIn,
  isSelectedByTeam,
}: Props) {
  const [selected, setSelected] = useState(isSelectedByTeam);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!isAvailable) {
    return (
      <div className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-300">
        <Lock className="h-4 w-4" /> Closed for Selection
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <a href={`/login?next=/problems/${problemId}`} className="btn-primary">
        Login to Select for Your Team
      </a>
    );
  }

  const handleSelect = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch('/api/participant/select-problem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problem_statement_id: problemId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: 'err', text: data.error || 'Could not select problem statement.' });
      } else {
        setSelected(true);
        setMessage({ type: 'ok', text: 'Active problem statement updated for your team!' });
      }
    } catch {
      setMessage({ type: 'err', text: 'Network error. Please retry.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2.5">
      <button
        onClick={handleSelect}
        disabled={loading}
        className={`${selected ? 'btn-secondary border-[#F5D061]/60 text-[#F5D061]' : 'btn-primary'} cursor-pointer`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : selected ? (
          <CheckCircle2 className="h-4 w-4 text-[#F5D061]" />
        ) : null}
        {selected ? 'Selected as Active Track' : 'Select Problem for My Team'}
      </button>
      {message && (
        <p className={`text-xs ${message.type === 'ok' ? 'text-[#F5D061]' : 'text-rose-400'}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
