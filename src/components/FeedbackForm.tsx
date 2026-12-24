import React, { useState } from 'react';
import { Send, CheckCircle2, Loader2, MessageSquareHeart, X } from 'lucide-react';

export default function FeedbackForm() {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [rating, setRating] = useState('5 - Excellent');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          subject: `Feedback (${rating})`,
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit feedback.');
      } else {
        setSent(true);
        setFullName('');
        setEmail('');
        setMessage('');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="glass-card flex flex-col items-center justify-center gap-4 rounded-3xl p-6 text-center sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]">
          <MessageSquareHeart className="h-6 w-6" />
        </div>
        <div>
          <h3 className="font-display text-xl font-bold text-white sm:text-2xl">Feedback</h3>
          <p className="mt-1 text-xs text-[#BAE6FD]">Share your thoughts and experience with our team.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSent(false);
            setOpen(true);
          }}
          className="btn-primary cursor-pointer !px-7 !py-2.5"
        >
          <Send className="h-4 w-4" />
          Submit Feedback
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-card glow-border relative w-full max-w-lg rounded-3xl p-6 sm:p-8">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-4 top-4 cursor-pointer rounded-lg border border-[#1E3A5F] p-1.5 text-[#BAE6FD] hover:text-white"
              aria-label="Close Feedback Modal"
            >
              <X className="h-4 w-4" />
            </button>

            <h3 className="mb-4 font-display text-xl font-bold text-white">Submit Feedback</h3>

            {sent ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-[#38BDF8]/40 bg-[#0B1322] p-6 text-center">
                <CheckCircle2 className="h-8 w-8 text-[#38BDF8]" />
                <p className="font-semibold text-white">Thank you for your feedback!</p>
                <p className="text-xs text-[#BAE6FD]">Your feedback has been recorded for the organizing team.</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="btn-primary mt-3 cursor-pointer !px-5 !py-2 !text-xs"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Your Name</label>
                  <input
                    required
                    type="text"
                    className="input-cyber"
                    placeholder="Enter your name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Email Address</label>
                  <input
                    required
                    type="email"
                    className="input-cyber"
                    placeholder="you@college.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Overall Experience</label>
                  <select
                    className="input-cyber"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                  >
                    <option value="5 - Excellent">5 - Excellent</option>
                    <option value="4 - Very Good">4 - Very Good</option>
                    <option value="3 - Good">3 - Good</option>
                    <option value="2 - Fair">2 - Fair</option>
                    <option value="1 - Needs Improvement">1 - Needs Improvement</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#E0F2FE]">Feedback Message</label>
                  <textarea
                    required
                    rows={3}
                    className="input-cyber"
                    placeholder="Share your suggestions, experience, or comments..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </div>
                {error && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </div>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="btn-secondary cursor-pointer !px-4 !py-2 !text-xs"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={loading} className="btn-primary cursor-pointer !px-5 !py-2 !text-xs">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Submit Feedback
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
