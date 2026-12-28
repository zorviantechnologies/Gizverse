-- ============================================================================
-- GIZVERSE 2027 - Seed Data (Roles, Settings, Categories, Timeline, Criteria)
-- ============================================================================

INSERT INTO public.roles (name, description, permissions) VALUES
  ('super_admin', 'Full system access, role management, and event settings.', '["*"]'::jsonb),
  ('admin', 'Manage hackathon operations, registrations, judging, and results.', '["registrations","shortlisting","check_in","rooms","submissions","judges","evaluations","results","reports","announcements","settings"]'::jsonb),
  ('registration_manager', 'Review, verify, and approve participant registrations.', '["registrations","reports"]'::jsonb),
  ('check_in_staff', 'Scan QR codes and verify event-day check-in attendance.', '["check_in"]'::jsonb),
  ('judge', 'Evaluate assigned submissions and submit structured scores.', '["judge_portal"]'::jsonb),
  ('participant', 'Team leader who creates teams, picks problems, and submits projects.', '["dashboard"]'::jsonb),
  ('team_member', 'Team member with read access to team profile, submission, and check-in.', '["dashboard_read"]'::jsonb)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.event_settings (
  setting_key, event_title, event_tagline, hero_subheading, college_name,
  department_name, association_name, prize_pool_label, min_team_size, max_team_size,
  rules, eligibility, contact_info
) VALUES (
  'default',
  'GIZVERSE 2027',
  'Innovate. Build. Transform.',
  'Where Innovation Meets Imagination.',
  'PPG Institute of Technology',
  'Department of Information Technology',
  'Tech Titans Association',
  '₹2,50,000',
  1,
  5,
  '[
    "Participants must provide accurate registration details.",
    "Teams must follow the configured team-size limits (2 to 4 members).",
    "Each team must select an eligible problem statement.",
    "Projects must be developed according to event guidelines.",
    "Plagiarism and unauthorized copying are strictly prohibited.",
    "Participants must respect intellectual property rights.",
    "Teams must submit projects before the deadline.",
    "All participants must follow event instructions and code of conduct.",
    "Judges decisions will be final, subject to published event policies.",
    "Organizers reserve the right to disqualify teams violating event rules."
  ]'::jsonb,
  '{
    "colleges": "Open to all recognized undergraduate and postgraduate engineering, science, and technology institutions across India.",
    "departments": "CSE, IT, AI & DS, ECE, EEE, Mechanical, Biotech, and allied interdisciplinary branches.",
    "years": "1st Year through Final Year students (valid College ID mandatory).",
    "format": "Team-based participation only (inter-departmental teams welcome).",
    "teamSize": "Minimum 2 and maximum 4 members per team.",
    "identification": "Valid physical college ID card & GIZVERSE digital QR pass required for Round 2 offline check-in.",
    "conditions": "Laptops, chargers, and pre-approved hardware kits must be brought by participants."
  }'::jsonb,
  '{
    "email": "gizverse@techtitans.edu",
    "phone": "+91 98450 20260",
    "address": "PPG Institute of Technology, RATHNAGIRI ROAD, Viswasapuram, Saravanampatti, Coimbatore, Tamil Nadu 641035, India",
    "mapsEmbedUrl": "https://maps.google.com/maps?q=PPG+Institute+of+Technology,+RATHNAGIRI+ROAD,+Viswasapuram,+Saravanampatti,+Coimbatore,+Tamil+Nadu+641035,+India&t=&z=15&ie=UTF8&iwloc=&output=embed",
    "socials": {
      "github": "https://github.com/techtitans-gizverse",
      "linkedin": "https://linkedin.com/company/techtitans-gizverse",
      "instagram": "https://instagram.com/techtitans_gizverse",
      "x": "https://x.com/techtitans_giz"
    },
    "coordinators": [
      {"role": "Faculty Coordinator", "name": "Dr. Kavitha Raman", "designation": "Associate Professor, IT", "email": "kavitha.r@techtitans.edu", "phone": "+91 98450 11101", "isPublic": true},
      {"role": "Event Coordinator", "name": "Prof. Arvind Menon", "designation": "Assistant Professor, IT", "email": "arvind.m@techtitans.edu", "phone": "+91 98450 11102", "isPublic": true},
      {"role": "Student Lead", "name": "Rohan Kulkarni", "designation": "President, Tech Titans Association", "email": "rohan.k@techtitans.edu", "phone": "+91 98450 22201", "isPublic": true},
      {"role": "Operations Lead", "name": "Ananya Iyer", "designation": "Secretary, Tech Titans Association", "email": "ananya.i@techtitans.edu", "phone": "+91 98450 22202", "isPublic": true}
    ]
  }'::jsonb
) ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO public.problem_categories (slug, name, description, icon, accent_color, sort_order) VALUES
  ('ai', 'Artificial Intelligence', 'Autonomous agents, reasoning systems, and applied generative AI solutions.', 'BrainCircuit', '#8B5CF6', 1),
  ('ml', 'Machine Learning', 'Predictive analytics, computer vision, and edge inference models.', 'Sparkles', '#A855F7', 2),
  ('web', 'Web Development', 'High-performance cloud-native apps, developer tooling, and accessible web platforms.', 'Globe', '#06B6D4', 3),
  ('healthcare', 'Healthcare Technology', 'Clinical decision support, telemedicine, and patient-centric digital care.', 'HeartPulse', '#EC4899', 4),
  ('agritech', 'Agriculture Technology', 'Precision farming, crop diagnostics, and resilient supply chain tools.', 'Sprout', '#A3E635', 5),
  ('cybersecurity', 'Cybersecurity', 'Threat detection, zero-trust architecture, and privacy-preserving systems.', 'ShieldCheck', '#F59E0B', 6),
  ('iot', 'Internet of Things', 'Connected sensors, embedded telemetry, and smart campus infrastructure.', 'Cpu', '#22D3EE', 7),
  ('sustainability', 'Sustainable Technology', 'Clean energy optimization, circular economy tracking, and climate resilience.', 'Leaf', '#10B981', 8),
  ('edtech', 'Smart Education', 'Adaptive learning ecosystems, interactive labs, and inclusive assessment tools.', 'GraduationCap', '#6366F1', 9),
  ('open-innovation', 'Open Innovation', 'Moonshot ideas breaking disciplinary boundaries to solve real-world problems.', 'Rocket', '#C084FC', 10)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.evaluation_criteria (name, description, weight_percent, max_score, sort_order) VALUES
  ('Innovation and Originality', 'Novelty of the approach and creative problem-solving.', 25, 10, 1),
  ('Technical Implementation', 'Architecture quality, code execution, scalability, and technical depth.', 25, 10, 2),
  ('Problem Relevance', 'Alignment with the chosen challenge and real user pain points.', 20, 10, 3),
  ('Practical Feasibility', 'Viability of deployment, cost efficiency, and operational readiness.', 15, 10, 4),
  ('Presentation and Demonstration', 'Clarity of storytelling, live demo quality, and Q&A handling.', 15, 10, 5)
ON CONFLICT (name) DO NOTHING;
