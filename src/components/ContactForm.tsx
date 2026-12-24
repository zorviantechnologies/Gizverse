import React, { useState } from 'react';
import { Send, CheckCircle2, Loader2 } from 'lucide-react';

export default function ContactForm() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    subject: '',
    message: '',
    website: '', // honeypot field
  });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'err', text: data.error || 'Could not send message.' });
      } else {
        setStatus({ type: 'ok', text: data.message });
        setForm({ full_name: '', email: '', subject: '', message: '', website: '' });
      }
    } catch {
      setStatus({ type: 'err', text: 'Network error. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="glass-card space-y-4 rounded-2xl p-6 sm:p-8">
      <h2 className="text-xl font-bold text-[#FFFFFF]">Send Us a Message</h2>
      <p className="text-xs text-[#BAE6FD]">
        Questions about eligibility, submissions, or sponsorship? Drop a note and our coordinators will reply shortly.
      </p>

      {/* Honeypot anti-spam field */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={form.website}
        onChange={(e) => setForm({ ...form, website: e.target.value })}
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Full Name</label>
          <input
            required
            className="input-cyber"
            placeholder="Your full name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Email Address</label>
          <input
            required
            type="email"
            className="input-cyber"
            placeholder="you@college.edu"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Subject</label>
        <input
          required
          className="input-cyber"
          placeholder="How can we help?"
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
        />
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium text-[#E0F2FE]">Message</label>
        <textarea
          required
          rows={5}
          className="input-cyber resize-none"
          placeholder="Share details of your inquiry..."
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
        />
      </div>

      {status && (
        <div
          className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
            status.type === 'ok'
              ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {status.type === 'ok' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
          <span>{status.text}</span>
        </div>
      )}

      <button type="submit" disabled={loading} className="btn-primary w-full cursor-pointer sm:w-auto">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {loading ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  );
}
