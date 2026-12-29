import React, { useState } from 'react';
import {
  Loader2, LogIn, UserPlus, CheckCircle2, Users,
  ShieldCheck, KeyRound, ArrowRight, ArrowLeft, QrCode, ExternalLink, Mail, Download,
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
  paymentQrUrl?: string;
}

interface ParticipantDraft {
  full_name: string;
  phone: string;
  email: string;
  department: string;
  custom_department: string;
  year_of_study: string;
}

interface RegistrationSuccess {
  team_name: string;
  leader_email: string;
}

const YEAR_OPTIONS = ['1', '2', '3', '4'];
const DEPARTMENT_OPTIONS = [
  'IT',
  'CSE',
  'AIML',
  'AI & DS',
  'AGRI',
  'ECE',
  'EEE',
  'MECH',
  'CIVIL',
  'Biotechnology',
  'Cyber Security',
  'Other',
];
const GROUP_JOIN_LINK = 'https://chat.whatsapp.com/JxidNXbLUoKBlnCEpViZBI';

const sanitizePhone = (val: string) => val.replace(/\D/g, '').slice(0, 10);
const isValidPhone10 = (val: string) => /^\d{10}$/.test(val.trim());
const resolveDepartment = (p: ParticipantDraft) =>
  p.department === 'Other' ? p.custom_department.trim() : p.department.trim();

const makeEmptyParticipant = (): ParticipantDraft => ({
  full_name: '',
  phone: '',
  email: '',
  department: '',
  custom_department: '',
  year_of_study: '',
});

export function RegisterForm({
  eventTitle = 'GIZVERSE 2027',
  paymentQrUrl = '',
}: RegisterFormProps) {
  const [step, setStep] = useState<'details' | 'payment'>('details');
  const [teamName, setTeamName] = useState('');
  const [college, setCollege] = useState('');

  const [leader, setLeader] = useState<ParticipantDraft>(makeEmptyParticipant());
  const [participant2, setParticipant2] = useState<ParticipantDraft>(makeEmptyParticipant());
  const [participant3, setParticipant3] = useState<ParticipantDraft>(makeEmptyParticipant());
  const [participant4, setParticipant4] = useState<ParticipantDraft>(makeEmptyParticipant());

  const [upiTransactionId, setUpiTransactionId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<RegistrationSuccess | null>(null);

  const validateParticipant = (p: ParticipantDraft, label: string): string | null => {
    if (!p.full_name.trim()) return `${label} Name is required.`;
    if (!isValidPhone10(p.phone)) return `${label} Mobile Number must be 10 digits.`;
    if (!p.email.trim()) return `${label} Email ID is required.`;
    const dept = resolveDepartment(p);
    if (!dept) return `Please select or enter ${label} Department.`;
    if (!p.year_of_study) return `Please select ${label} Year.`;
    return null;
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!teamName.trim() || !college.trim()) {
      setError('Please fill in Team Name and College Name.');
      return;
    }
    const err1 = validateParticipant(leader, 'Team Leader');
    if (err1) { setError(err1); return; }
    const err2 = validateParticipant(participant2, 'Participant 2');
    if (err2) { setError(err2); return; }
    const err3 = validateParticipant(participant3, 'Participant 3');
    if (err3) { setError(err3); return; }

    const p4HasAny =
      participant4.full_name.trim() ||
      participant4.phone.trim() ||
      participant4.email.trim() ||
      participant4.department ||
      participant4.year_of_study;
    if (p4HasAny) {
      const err4 = validateParticipant(participant4, 'Participant 4');
      if (err4) { setError(err4); return; }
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

    const members = [
      {
        full_name: participant2.full_name.trim(),
        phone: participant2.phone.trim(),
        email: participant2.email.trim(),
        department: resolveDepartment(participant2),
        year_of_study: participant2.year_of_study,
      },
      {
        full_name: participant3.full_name.trim(),
        phone: participant3.phone.trim(),
        email: participant3.email.trim(),
        department: resolveDepartment(participant3),
        year_of_study: participant3.year_of_study,
      },
    ];
    if (participant4.full_name.trim() && isValidPhone10(participant4.phone) && participant4.email.trim()) {
      members.push({
        full_name: participant4.full_name.trim(),
        phone: participant4.phone.trim(),
        email: participant4.email.trim(),
        department: resolveDepartment(participant4) || 'Other',
        year_of_study: participant4.year_of_study || '1',
      });
    }

    setLoading(true);
    try {
      const payload = {
        team_name: teamName.trim(),
        college: college.trim(),
        full_name: leader.full_name.trim(),
        phone: leader.phone.trim(),
        email: leader.email.trim(),
        leader_department: resolveDepartment(leader),
        leader_year: leader.year_of_study,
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
        setConfirmation({
          team_name: data.team_name ?? teamName.trim(),
          leader_email: data.leader_email ?? leader.email.trim(),
        });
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
          <h1 className="text-gradient-brand text-3xl font-bold">Registration Completed!</h1>
        </div>

        {/* Join Group Link */}
        <div className="rounded-2xl border border-[#38BDF8]/40 bg-[#0B1322] p-6 space-y-4">
          <p className="text-sm font-semibold text-white">Join Official Hackathon Group</p>
          <a
            href={GROUP_JOIN_LINK}
            target="_blank"
            rel="noreferrer"
            className="btn-primary inline-flex items-center gap-2 !px-6 !py-2.5"
          >
            Join Group <ExternalLink className="h-4 w-4" />
          </a>
          <p className="flex items-center justify-center gap-2 pt-1 text-xs font-bold text-white">
            <Mail className="h-4 w-4 shrink-0 text-[#38BDF8]" />
            <strong>Team Leader please check your Email ID ({confirmation.leader_email}).</strong>
          </p>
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

      {/* Step indicator: only show Payment step once moved to next process */}
      <div className="text-center font-mono text-xs">
        {step === 'details' ? (
          <div className="rounded-xl border border-[#38BDF8] bg-[#38BDF8]/15 px-3 py-2 text-white">
            1. Team &amp; Member Details
          </div>
        ) : (
          <div className="rounded-xl border border-[#38BDF8] bg-[#38BDF8]/15 px-3 py-2 text-white">
            2. Payment (₹300 / Team)
          </div>
        )}
      </div>

      {step === 'details' ? (
        <form onSubmit={handleProceedToPayment} className="space-y-6">
          {/* Team & College Info */}
          <div className="space-y-4 rounded-xl border border-[#1E3A5F] bg-[#060B14]/55 p-4 sm:p-5">
            <h2 className="badge-mono flex items-center gap-2 text-[#7DD3FC]">
              <Users className="h-4 w-4" /> Team &amp; College Details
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
                <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Mobile Number (10 digits) *</label>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  pattern="\d{10}"
                  className="input-cyber"
                  placeholder="10-digit mobile number"
                  value={leader.phone}
                  onChange={(e) => setLeader({ ...leader, phone: sanitizePhone(e.target.value) })}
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
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Select Department *</label>
                <select
                  required
                  className="input-cyber"
                  value={leader.department}
                  onChange={(e) => setLeader({ ...leader, department: e.target.value })}
                >
                  <option value="">Select Department</option>
                  {DEPARTMENT_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Select Year *</label>
                <select
                  required
                  className="input-cyber"
                  value={leader.year_of_study}
                  onChange={(e) => setLeader({ ...leader, year_of_study: e.target.value })}
                >
                  <option value="">Select Year</option>
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
              </div>
            </div>
            {leader.department === 'Other' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Enter Department Name *</label>
                <input
                  required
                  type="text"
                  className="input-cyber"
                  placeholder="Type your department name"
                  value={leader.custom_department}
                  onChange={(e) => setLeader({ ...leader, custom_department: e.target.value })}
                />
              </div>
            )}
          </div>

          {/* Team Members */}
          <div className="space-y-4 rounded-xl border border-[#1E3A5F] bg-[#060B14]/55 p-4 sm:p-5">
            <h2 className="badge-mono text-[#7DD3FC]">Team Member Details</h2>

            {/* Participant 2 (Required) */}
            <div className="space-y-3 rounded-xl border border-[#1E3A5F]/80 bg-[#0B1322]/60 p-3.5">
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
                  inputMode="numeric"
                  maxLength={10}
                  pattern="\d{10}"
                  className="input-cyber text-xs"
                  placeholder="10-digit Mobile Number *"
                  value={participant2.phone}
                  onChange={(e) => setParticipant2({ ...participant2, phone: sanitizePhone(e.target.value) })}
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
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  required
                  className="input-cyber text-xs"
                  value={participant2.department}
                  onChange={(e) => setParticipant2({ ...participant2, department: e.target.value })}
                >
                  <option value="">Select Department *</option>
                  {DEPARTMENT_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  required
                  className="input-cyber text-xs"
                  value={participant2.year_of_study}
                  onChange={(e) => setParticipant2({ ...participant2, year_of_study: e.target.value })}
                >
                  <option value="">Select Year *</option>
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
              </div>
              {participant2.department === 'Other' && (
                <input
                  required
                  type="text"
                  className="input-cyber text-xs"
                  placeholder="Enter Department Name *"
                  value={participant2.custom_department}
                  onChange={(e) => setParticipant2({ ...participant2, custom_department: e.target.value })}
                />
              )}
            </div>

            {/* Participant 3 (Required) */}
            <div className="space-y-3 rounded-xl border border-[#1E3A5F]/80 bg-[#0B1322]/60 p-3.5">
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
                  inputMode="numeric"
                  maxLength={10}
                  pattern="\d{10}"
                  className="input-cyber text-xs"
                  placeholder="10-digit Mobile Number *"
                  value={participant3.phone}
                  onChange={(e) => setParticipant3({ ...participant3, phone: sanitizePhone(e.target.value) })}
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
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  required
                  className="input-cyber text-xs"
                  value={participant3.department}
                  onChange={(e) => setParticipant3({ ...participant3, department: e.target.value })}
                >
                  <option value="">Select Department *</option>
                  {DEPARTMENT_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  required
                  className="input-cyber text-xs"
                  value={participant3.year_of_study}
                  onChange={(e) => setParticipant3({ ...participant3, year_of_study: e.target.value })}
                >
                  <option value="">Select Year *</option>
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
              </div>
              {participant3.department === 'Other' && (
                <input
                  required
                  type="text"
                  className="input-cyber text-xs"
                  placeholder="Enter Department Name *"
                  value={participant3.custom_department}
                  onChange={(e) => setParticipant3({ ...participant3, custom_department: e.target.value })}
                />
              )}
            </div>

            {/* Participant 4 (Optional) */}
            <div className="space-y-3 rounded-xl border border-[#1E3A5F]/60 bg-[#0B1322]/40 p-3.5">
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
                  inputMode="numeric"
                  maxLength={10}
                  className="input-cyber text-xs"
                  placeholder="10-digit Mobile Number (Optional)"
                  value={participant4.phone}
                  onChange={(e) => setParticipant4({ ...participant4, phone: sanitizePhone(e.target.value) })}
                />
                <input
                  type="email"
                  className="input-cyber text-xs"
                  placeholder="Email ID (Optional)"
                  value={participant4.email}
                  onChange={(e) => setParticipant4({ ...participant4, email: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  className="input-cyber text-xs"
                  value={participant4.department}
                  onChange={(e) => setParticipant4({ ...participant4, department: e.target.value })}
                >
                  <option value="">Select Department (Optional)</option>
                  {DEPARTMENT_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <select
                  className="input-cyber text-xs"
                  value={participant4.year_of_study}
                  onChange={(e) => setParticipant4({ ...participant4, year_of_study: e.target.value })}
                >
                  <option value="">Select Year (Optional)</option>
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>Year {y}</option>
                  ))}
                </select>
              </div>
              {participant4.department === 'Other' && (
                <input
                  required
                  type="text"
                  className="input-cyber text-xs"
                  placeholder="Enter Department Name"
                  value={participant4.custom_department}
                  onChange={(e) => setParticipant4({ ...participant4, custom_department: e.target.value })}
                />
              )}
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
              <>
                <div className="overflow-hidden rounded-2xl border-2 border-[#38BDF8]/60 bg-white p-2 shadow-[0_0_30px_rgba(56,189,248,0.35)]">
                  <img src={paymentQrUrl} alt="Payment QR Code ₹300" className="h-60 w-60 object-contain" />
                </div>
                <a
                  href={paymentQrUrl}
                  download="gizverse-payment-qr.jpeg"
                  className="btn-secondary inline-flex items-center gap-2 !py-2 !px-4 !text-xs"
                >
                  <Download className="h-4 w-4 text-[#38BDF8]" /> Download QR Code
                </a>
              </>
            )}

            <p className="font-display text-lg font-bold text-white">Amount: ₹300 / Team</p>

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
