import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Loader2, LogIn, UserPlus, CheckCircle2, Printer, Users,
  ShieldCheck, KeyRound, ArrowRight, ArrowLeft, QrCode, ExternalLink, Mail,
} from 'lucide-react';

/**
 * Password-Only Admin Login Form.
 */
export function LoginForm({ nextUrl = '' }: { nextUrl?: string; showDemoHint?: boolean }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid admin password.');
      } else {
        window.location.href = nextUrl && nextUrl.startsWith('/admin') ? nextUrl : '/admin';
      }
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <form onSubmit={submit} className="glass-card glow-border space-y-5 rounded-2xl p-7 sm:p-9">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[#0EA5E9]/45 bg-[#0EA5E9]/10 text-[#38BDF8]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="badge-mono text-[#38BDF8]">Restricted Access</p>
          <h1 className="text-gradient-brand mt-1 text-2xl font-bold">Admin Login</h1>
          <p className="mt-1 text-xs text-[#BAE6FD]">
            Enter the administrator password to access the Admin Dashboard.
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Admin Password</label>
          <input
            required
            type="password"
            autoComplete="current-password"
            className="input-cyber"
            placeholder="Enter admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <button type="submit" disabled={loading} className="btn-primary w-full cursor-pointer">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          Sign In to Admin Console
        </button>
      </form>
    </div>
  );
}

interface RegisterProblemOption {
  id: string;
  code: string;
  title: string;
}

interface RegisterFormProps {
  problems?: RegisterProblemOption[];
  eventTitle?: string;
}

interface ParticipantDraft {
  full_name: string;
  phone: string;
  email: string;
}

interface RegistrationSuccess {
  registration_code: string;
  team_code: string;
  team_name: string;
  college: string;
  department: string;
  year_of_study: string;
  leader_name: string;
  leader_email: string;
  members_count: number;
  upi_transaction_id: string;
  payment_amount: number;
  qr_token: string;
  qrDataUrl: string | null;
}

const YEAR_OPTIONS = ['1', '2', '3', '4'];
const UPI_PAYMENT_URI = 'upi://pay?pa=ppgit.gizverse@okaxis&pn=GIZVERSE%202027&am=300&cu=INR&tn=Team%20Registration';
const GROUP_JOIN_LINK = 'https://chat.whatsapp.com/GIZVERSE2027';

export function RegisterForm({ eventTitle = 'GIZVERSE 2027' }: RegisterFormProps) {
  const [step, setStep] = useState<'details' | 'payment'>('details');
  const [teamName, setTeamName] = useState('');
  const [college, setCollege] = useState('');
  const [department, setDepartment] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('1');

  const [leader, setLeader] = useState<ParticipantDraft>({ full_name: '', phone: '', email: '' });
  const [participant2, setParticipant2] = useState<ParticipantDraft>({ full_name: '', phone: '', email: '' });
  const [participant3, setParticipant3] = useState<ParticipantDraft>({ full_name: '', phone: '', email: '' });
  const [participant4, setParticipant4] = useState<ParticipantDraft>({ full_name: '', phone: '', email: '' });

  const [upiTransactionId, setUpiTransactionId] = useState('');
  const [paymentQrUrl, setPaymentQrUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<RegistrationSuccess | null>(null);

  useEffect(() => {
    QRCode.toDataURL(UPI_PAYMENT_URI, {
      width: 220,
      margin: 1,
      color: { dark: '#060B14', light: '#FFFFFF' },
    })
      .then((url) => setPaymentQrUrl(url))
      .catch(() => setPaymentQrUrl(''));
  }, []);

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!teamName.trim() || !college.trim() || !department.trim()) {
      setError('Please fill in Team Name, College Name, and Department.');
      return;
    }
    if (!leader.full_name.trim() || !leader.phone.trim() || !leader.email.trim()) {
      setError('Please complete Team Leader details.');
      return;
    }
    if (!participant2.full_name.trim() || !participant2.phone.trim() || !participant2.email.trim()) {
      setError('Participant 2 details are required.');
      return;
    }
    if (!participant3.full_name.trim() || !participant3.phone.trim() || !participant3.email.trim()) {
      setError('Participant 3 details are required.');
      return;
    }
    const p4HasAny =
      participant4.full_name.trim() || participant4.phone.trim() || participant4.email.trim();
    if (
      p4HasAny &&
      (!participant4.full_name.trim() || !participant4.phone.trim() || !participant4.email.trim())
    ) {
      setError('If adding Participant 4, please fill Name, Mobile Number, and Email ID.');
      return;
    }
    setStep('payment');
  };

  const submitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!upiTransactionId.trim() || upiTransactionId.trim().length < 6) {
      setError('Please enter a valid UPI Transaction ID.');
      return;
    }

    const members: ParticipantDraft[] = [participant2, participant3];
    if (participant4.full_name.trim() && participant4.phone.trim() && participant4.email.trim()) {
      members.push(participant4);
    }

    setLoading(true);
    try {
      const payload = {
        team_name: teamName.trim(),
        college: college.trim(),
        department: department.trim(),
        year_of_study: yearOfStudy,
        full_name: leader.full_name.trim(),
        phone: leader.phone.trim(),
        email: leader.email.trim(),
        upi_transaction_id: upiTransactionId.trim(),
        members,
      };
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed.');
      } else {
        setConfirmation(data as RegistrationSuccess);
      }
    } catch {
      setError('Network error. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  if (confirmation) {
    return (
      <div className="glass-card glow-border mx-auto max-w-2xl space-y-6 rounded-2xl p-6 text-center sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <div>
          <p className="badge-mono text-[#38BDF8]">{eventTitle} · Registration Submitted</p>
          <h1 className="text-gradient-brand mt-1 text-3xl font-bold">Registration Completed!</h1>
        </div>

        <div className="grid gap-3 rounded-2xl border border-[#1E3A5F] bg-[#060B14]/80 p-5 text-left sm:grid-cols-2">
          <div>
            <p className="badge-mono text-[#BAE6FD]">Registration ID</p>
            <p className="mt-1 font-mono text-lg font-bold text-[#38BDF8]">{confirmation.registration_code}</p>
          </div>
          <div>
            <p className="badge-mono text-[#BAE6FD]">Team Code</p>
            <p className="mt-1 font-mono text-lg font-bold text-white">{confirmation.team_code}</p>
          </div>
          <div>
            <p className="badge-mono text-[#BAE6FD]">Team Name</p>
            <p className="mt-1 text-sm font-semibold text-white">{confirmation.team_name}</p>
          </div>
          <div>
            <p className="badge-mono text-[#BAE6FD]">Members &amp; Year</p>
            <p className="mt-1 text-sm font-semibold text-white">
              {confirmation.members_count} Members · Year {confirmation.year_of_study}
            </p>
          </div>
          <div>
            <p className="badge-mono text-[#BAE6FD]">UPI Transaction ID</p>
            <p className="mt-1 font-mono text-xs text-[#7DD3FC]">{confirmation.upi_transaction_id}</p>
          </div>
          <div>
            <p className="badge-mono text-[#BAE6FD]">Amount Paid</p>
            <p className="mt-1 font-mono text-xs font-bold text-white">₹{confirmation.payment_amount} (Verification Pending)</p>
          </div>
        </div>

        {/* Join Group Link */}
        <div className="rounded-2xl border border-[#38BDF8]/40 bg-[#0B1322] p-5 space-y-3">
          <p className="text-sm font-semibold text-white">Join Official Hackathon Group</p>
          <a
            href={GROUP_JOIN_LINK}
            target="_blank"
            rel="noreferrer"
            className="btn-primary inline-flex items-center gap-2 !px-6 !py-2.5"
          >
            Join Group <ExternalLink className="h-4 w-4" />
          </a>
          <p className="flex items-center justify-center gap-2 pt-1 text-xs font-medium text-[#7DD3FC]">
            <Mail className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            After registration is complete, Team Leader please check your Email ID ({confirmation.leader_email}).
          </p>
        </div>

        {confirmation.qrDataUrl && (
          <div className="mx-auto flex w-fit flex-col items-center rounded-2xl border border-[#0EA5E9]/40 bg-[#060B14]/90 p-5">
            <img
              src={confirmation.qrDataUrl}
              alt="Event Check-in QR Pass"
              className="h-40 w-40 rounded-xl bg-white p-2"
            />
            <p className="badge-mono mt-3 text-[#7DD3FC]">{confirmation.qr_token}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2 no-print">
          <button type="button" onClick={() => window.print()} className="btn-secondary cursor-pointer">
            <Printer className="h-4 w-4" /> Print / Save Pass
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card glow-border mx-auto max-w-3xl space-y-6 rounded-2xl p-6 sm:p-8">
      <div className="text-center">
        <p className="badge-mono text-[#38BDF8]">{eventTitle}</p>
        <h1 className="text-gradient-brand mt-1 text-3xl font-bold">Register Now</h1>
      </div>

      {/* Step indicator */}
      <div className="grid grid-cols-2 gap-3 text-center font-mono text-xs">
        <div className={`rounded-xl border px-3 py-2 ${step === 'details' ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white' : 'border-[#1E3A5F] text-[#BAE6FD]'}`}>
          1. Team &amp; Member Details
        </div>
        <div className={`rounded-xl border px-3 py-2 ${step === 'payment' ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-white' : 'border-[#1E3A5F] text-[#BAE6FD]'}`}>
          2. Payment (₹300 / Team)
        </div>
      </div>

      {step === 'details' ? (
        <form onSubmit={handleProceedToPayment} className="space-y-6">
          {/* Team & College Info */}
          <div className="space-y-4 rounded-xl border border-[#1E3A5F] bg-[#060B14]/55 p-4 sm:p-5">
            <h2 className="badge-mono flex items-center gap-2 text-[#7DD3FC]">
              <Users className="h-4 w-4" /> Team &amp; Academic Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Team Name *</label>
                <input
                  required
                  type="text"
                  className="input-cyber"
                  placeholder="Enter team name"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">College Name *</label>
                <input
                  required
                  type="text"
                  className="input-cyber"
                  placeholder="Enter college name"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Department *</label>
                <input
                  required
                  type="text"
                  className="input-cyber"
                  placeholder="e.g. IT, CSE, AI & DS"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Select Year of Study *</label>
                <select
                  required
                  className="input-cyber"
                  value={yearOfStudy}
                  onChange={(e) => setYearOfStudy(e.target.value)}
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Team Leader */}
          <div className="space-y-4 rounded-xl border border-[#1E3A5F] bg-[#060B14]/55 p-4 sm:p-5">
            <h2 className="badge-mono text-[#38BDF8]">Team Leader Details *</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Team Leader Name *</label>
                <input
                  required
                  type="text"
                  className="input-cyber"
                  placeholder="Full name"
                  value={leader.full_name}
                  onChange={(e) => setLeader({ ...leader, full_name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Mobile Number *</label>
                <input
                  required
                  type="tel"
                  className="input-cyber"
                  placeholder="+91 98765 43210"
                  value={leader.phone}
                  onChange={(e) => setLeader({ ...leader, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Email ID *</label>
                <input
                  required
                  type="email"
                  className="input-cyber"
                  placeholder="leader@college.edu"
                  value={leader.email}
                  onChange={(e) => setLeader({ ...leader, email: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Team Members */}
          <div className="space-y-4 rounded-xl border border-[#1E3A5F] bg-[#060B14]/55 p-4 sm:p-5">
            <h2 className="badge-mono text-[#7DD3FC]">Team Member Details</h2>

            {/* Participant 2 (Required) */}
            <div className="space-y-2 rounded-xl border border-[#1E3A5F]/80 bg-[#0B1322]/60 p-3.5">
              <p className="text-xs font-semibold text-white">Participant 2 (Required) *</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  required
                  type="text"
                  className="input-cyber text-xs"
                  placeholder="Participant 2 Name *"
                  value={participant2.full_name}
                  onChange={(e) => setParticipant2({ ...participant2, full_name: e.target.value })}
                />
                <input
                  required
                  type="tel"
                  className="input-cyber text-xs"
                  placeholder="Mobile Number *"
                  value={participant2.phone}
                  onChange={(e) => setParticipant2({ ...participant2, phone: e.target.value })}
                />
                <input
                  required
                  type="email"
                  className="input-cyber text-xs"
                  placeholder="Email ID *"
                  value={participant2.email}
                  onChange={(e) => setParticipant2({ ...participant2, email: e.target.value })}
                />
              </div>
            </div>

            {/* Participant 3 (Required) */}
            <div className="space-y-2 rounded-xl border border-[#1E3A5F]/80 bg-[#0B1322]/60 p-3.5">
              <p className="text-xs font-semibold text-white">Participant 3 (Required) *</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  required
                  type="text"
                  className="input-cyber text-xs"
                  placeholder="Participant 3 Name *"
                  value={participant3.full_name}
                  onChange={(e) => setParticipant3({ ...participant3, full_name: e.target.value })}
                />
                <input
                  required
                  type="tel"
                  className="input-cyber text-xs"
                  placeholder="Mobile Number *"
                  value={participant3.phone}
                  onChange={(e) => setParticipant3({ ...participant3, phone: e.target.value })}
                />
                <input
                  required
                  type="email"
                  className="input-cyber text-xs"
                  placeholder="Email ID *"
                  value={participant3.email}
                  onChange={(e) => setParticipant3({ ...participant3, email: e.target.value })}
                />
              </div>
            </div>

            {/* Participant 4 (Optional) */}
            <div className="space-y-2 rounded-xl border border-[#1E3A5F]/60 bg-[#0B1322]/40 p-3.5">
              <p className="text-xs font-semibold text-[#BAE6FD]">Participant 4 (Optional)</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  className="input-cyber text-xs"
                  placeholder="Participant 4 Name (Optional)"
                  value={participant4.full_name}
                  onChange={(e) => setParticipant4({ ...participant4, full_name: e.target.value })}
                />
                <input
                  type="tel"
                  className="input-cyber text-xs"
                  placeholder="Mobile Number (Optional)"
                  value={participant4.phone}
                  onChange={(e) => setParticipant4({ ...participant4, phone: e.target.value })}
                />
                <input
                  type="email"
                  className="input-cyber text-xs"
                  placeholder="Email ID (Optional)"
                  value={participant4.email}
                  onChange={(e) => setParticipant4({ ...participant4, email: e.target.value })}
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button type="submit" className="btn-primary w-full cursor-pointer py-3.5 text-base">
            Proceed to Payment (₹300 / Team) <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      ) : (
        <form onSubmit={submitRegistration} className="space-y-6">
          <div className="flex flex-col items-center space-y-4 rounded-2xl border border-[#1E3A5F] bg-[#060B14]/75 p-6 text-center">
            <div className="flex items-center gap-2 text-[#38BDF8]">
              <QrCode className="h-5 w-5" />
              <span className="badge-mono">Scan QR &amp; Pay ₹300 per Team</span>
            </div>

            {paymentQrUrl && (
              <div className="rounded-2xl border-2 border-[#38BDF8]/60 bg-white p-3 shadow-[0_0_30px_rgba(56,189,248,0.35)]">
                <img src={paymentQrUrl} alt="UPI Payment QR Code ₹300" className="h-48 w-48" />
              </div>
            )}

            <div className="space-y-1">
              <p className="font-display text-lg font-bold text-white">Amount: ₹300 / Team</p>
              <p className="font-mono text-xs text-[#7DD3FC]">UPI ID: ppgit.gizverse@okaxis</p>
            </div>

            <div className="w-full max-w-md pt-2 text-left">
              <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">
                Enter Transaction / UPI ID *
              </label>
              <input
                required
                type="text"
                className="input-cyber font-mono"
                placeholder="e.g. 436128945123 / UTR Number"
                value={upiTransactionId}
                onChange={(e) => setUpiTransactionId(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep('details');
              }}
              className="btn-secondary cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button type="submit" disabled={loading} className="btn-primary flex-1 cursor-pointer py-3.5 text-base">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              {loading ? 'Submitting Registration...' : 'Submit Registration'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ForgotPasswordForm() {
  return (
    <div className="glass-card mx-auto max-w-md space-y-4 rounded-2xl p-6 text-center sm:p-8">
      <KeyRound className="mx-auto h-8 w-8 text-[#38BDF8]" />
      <h1 className="text-xl font-bold text-[#FFFFFF]">Admin-Managed Access</h1>
      <p className="text-xs text-[#E0F2FE]">
        Self-service password resets are disabled. Participants can register directly without an account.
      </p>
      <a href="/register" className="btn-primary w-full">
        Go to Direct Registration <ArrowRight className="h-4 w-4" />
      </a>
    </div>
  );
}

export function ResetPasswordForm(_props: { token: string }) {
  return <ForgotPasswordForm />;
}
