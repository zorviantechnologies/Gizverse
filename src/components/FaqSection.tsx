import React, { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

const FAQS = [
  {
    q: 'Who is eligible to participate in GIZVERSE 2027?',
    a: 'Only Engineering and Arts students are eligible to participate. Teams must complete pre-registration online before 28 Jan 2027.',
  },
  {
    q: 'What is the required team size?',
    a: 'Each team must have 3 to 4 members: Team Leader, Participant 2, and Participant 3 are required, while Participant 4 is optional. Each participant provides their own Name, 10-digit Mobile Number, Email ID, Department, and Year.',
  },
  {
    q: 'What is the registration fee and how do we pay?',
    a: 'The registration fee is ₹300 per team. After filling out team and member details, you can scan or download the UPI QR code on the payment step, complete the ₹300 payment, and enter your UPI Transaction ID / UTR number.',
  },
  {
    q: 'Are on-spot registrations allowed at the venue?',
    a: 'No. GIZVERSE 2027 is strictly pre-registration only — there are no on-spot entries.',
  },
  {
    q: 'What happens after we submit our registration?',
    a: 'After submitting your registration and UPI Transaction ID, you will see a Join Group button for the official WhatsApp community. Once our admin team verifies your payment and approves your registration, the Team Leader will receive a confirmation email.',
  },
  {
    q: 'Can participants from different departments or years form a team?',
    a: 'Yes! Each participant selects their own Department (including IT, CSE, AIML, AI & DS, AGRI, ECE, EEE, MECH, CIVIL, Biotechnology, Cyber Security, or Other) and Year (1–4) during registration.',
  },
  {
    q: 'Will refreshments and food be provided during the event?',
    a: 'Yes, refreshments and food will be provided for all registered participants throughout the hackathon.',
  },
  {
    q: 'Where is GIZVERSE 2027 hosted and how can we contact support?',
    a: 'The hackathon is hosted at PPG Institute of Technology, Coimbatore. For any help, email gizverse.support@gmail.com or ask in our official WhatsApp group.',
  },
  {
    q: 'How does the hackathon work (Round 1 and Round 2)?',
    a: 'The event has two rounds. Round 1 is online, where your team picks a problem statement and submits your idea/PPT. Selected teams are invited to Round 2, an 8-hour offline hackathon at PPG Institute of Technology where you build a working project and present it to the judges.',
  },
  {
    q: 'How do we select a problem statement and upload our PPT?',
    a: 'Open the Timeline (Event Schedule) page on this website, log in with your team details, choose your problem statement, and upload your presentation (PPT) before the Round 1 deadline.',
  },
  {
    q: 'What is the Timeline page used for during the event?',
    a: 'The Timeline page shows all event steps with dates, times, and live status. After logging in as a team, you can also use it to upload your PPT and scan QR codes for campus check-in, refreshments, and food.',
  },
  {
    q: 'What should we bring for Round 2 on campus?',
    a: 'Bring your valid physical College ID card, your own laptops and chargers, any pre-approved hardware kits if your project needs them, and your team login / QR pass for entry check-in.',
  },
  {
    q: 'How will our project be judged and where are results shown?',
    a: 'Judges score your project on the rubric listed on the About page, looking at your idea, working prototype, and live demo. Shortlisted teams and final winners are announced on the Results page.',
  },
];

export default function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="mx-auto mt-14 w-full max-w-5xl px-4 sm:px-6 lg:px-8 no-print">
      <div className="mb-6 text-center">
        <span className="badge-mono inline-flex items-center gap-1.5 text-[#38BDF8]">
          <HelpCircle className="h-3.5 w-3.5" /> Got Questions?
        </span>
        <h2 className="mt-1.5 font-display text-2xl font-bold text-white sm:text-3xl">
          Frequently Asked Questions
        </h2>
      </div>

      <div className="space-y-3">
        {FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div
              key={item.q}
              className="glass-card overflow-hidden rounded-2xl border border-[#1E3A5F] transition"
            >
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="text-sm font-semibold text-white sm:text-base">{item.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#38BDF8] transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-[#1E3A5F]/60 px-5 py-3.5 text-xs leading-relaxed text-[#BAE6FD] sm:text-sm">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
