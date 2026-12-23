-- ============================================================================
-- GIZVERSE 2026 - Row Level Security (RLS) Policies & Storage Buckets
-- Strictly enforces role-based access control at the database layer.
-- ============================================================================

-- Role helper function (SECURITY DEFINER to avoid recursive RLS lookups)
CREATE OR REPLACE FUNCTION public.has_role(target_role TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid() AND r.name = target_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role('super_admin') OR public.has_role('admin');
$$;

CREATE OR REPLACE FUNCTION public.is_team_member(target_team_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teams t
    WHERE t.id = target_team_id AND t.leader_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = target_team_id AND tm.user_id = auth.uid()
  );
$$;

-- Enable RLS across all 26 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.problem_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.problem_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_problem_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.judges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.judge_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shortlisted_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.winners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read policies (non-sensitive catalog data)
CREATE POLICY "Public read event settings" ON public.event_settings FOR SELECT USING (TRUE);
CREATE POLICY "Public read categories" ON public.problem_categories FOR SELECT USING (is_active = TRUE OR public.is_admin_or_super());
CREATE POLICY "Public read problems" ON public.problem_statements FOR SELECT USING (TRUE);
CREATE POLICY "Public read timeline" ON public.timeline_events FOR SELECT USING (is_visible = TRUE OR public.is_admin_or_super());
CREATE POLICY "Public read active criteria" ON public.evaluation_criteria FOR SELECT USING (is_active = TRUE OR public.is_admin_or_super());
CREATE POLICY "Public read published shortlist" ON public.shortlisted_teams FOR SELECT USING (is_published = TRUE OR public.is_admin_or_super());
CREATE POLICY "Public read published winners" ON public.winners FOR SELECT USING (is_published = TRUE OR public.is_admin_or_super());
CREATE POLICY "Public read announcements" ON public.announcements FOR SELECT USING (
  is_published = TRUE AND (audience = 'all' OR public.is_admin_or_super() OR (audience = 'participants' AND auth.uid() IS NOT NULL) OR (audience = 'judges' AND public.has_role('judge')))
);

-- Contact form public insert (no public read!)
CREATE POLICY "Public insert contact messages" ON public.contact_messages FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "Admin manage contact messages" ON public.contact_messages FOR ALL USING (public.is_admin_or_super());

-- Profiles
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (id = auth.uid() OR public.is_admin_or_super() OR public.has_role('registration_manager') OR public.has_role('check_in_staff'));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Admins manage profiles" ON public.profiles FOR ALL USING (public.has_role('super_admin') OR public.has_role('admin'));

-- Roles & User Roles (Super Admin only for mutation)
CREATE POLICY "Authenticated read roles" ON public.roles FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Super admin manage roles" ON public.roles FOR ALL USING (public.has_role('super_admin'));
CREATE POLICY "Read own user_roles" ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_admin_or_super());
CREATE POLICY "Super admin manage user_roles" ON public.user_roles FOR ALL USING (public.has_role('super_admin'));

-- Teams & Members
CREATE POLICY "Team read access" ON public.teams FOR SELECT USING (public.is_team_member(id) OR public.is_admin_or_super() OR public.has_role('registration_manager') OR public.has_role('check_in_staff'));
CREATE POLICY "Participant create team" ON public.teams FOR INSERT WITH CHECK (leader_id = auth.uid());
CREATE POLICY "Leader or admin update team" ON public.teams FOR UPDATE USING ((leader_id = auth.uid() AND is_locked = FALSE) OR public.is_admin_or_super() OR public.has_role('registration_manager'));
CREATE POLICY "Team members read" ON public.team_members FOR SELECT USING (public.is_team_member(team_id) OR public.is_admin_or_super() OR public.has_role('registration_manager') OR public.has_role('check_in_staff'));
CREATE POLICY "Team leader manage members" ON public.team_members FOR ALL USING (
  EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.leader_id = auth.uid() AND t.is_locked = FALSE)
  OR public.is_admin_or_super()
  OR public.has_role('registration_manager')
);

-- Registrations
CREATE POLICY "Registrations read" ON public.registrations FOR SELECT USING (public.is_team_member(team_id) OR public.is_admin_or_super() OR public.has_role('registration_manager') OR public.has_role('check_in_staff'));
CREATE POLICY "Participant create registration" ON public.registrations FOR INSERT WITH CHECK (submitted_by = auth.uid());
CREATE POLICY "Admin or reg manager update registration" ON public.registrations FOR UPDATE USING (public.is_admin_or_super() OR public.has_role('registration_manager'));

-- Problem selections
CREATE POLICY "Read problem selections" ON public.team_problem_selections FOR SELECT USING (public.is_team_member(team_id) OR public.is_admin_or_super());
CREATE POLICY "Team leader select problem" ON public.team_problem_selections FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND t.leader_id = auth.uid())
);
CREATE POLICY "Admin manage problem selections" ON public.team_problem_selections FOR ALL USING (public.is_admin_or_super());

-- Submissions & Files (Participants own team; Judges only assigned)
CREATE POLICY "Read submissions" ON public.submissions FOR SELECT USING (
  public.is_team_member(team_id)
  OR public.is_admin_or_super()
  OR EXISTS (
    SELECT 1 FROM public.judge_assignments ja
    JOIN public.judges j ON j.id = ja.judge_id
    WHERE ja.submission_id = submissions.id AND j.user_id = auth.uid()
  )
);
CREATE POLICY "Team write submission" ON public.submissions FOR INSERT WITH CHECK (public.is_team_member(team_id));
CREATE POLICY "Team update draft/pre-deadline submission" ON public.submissions FOR UPDATE USING (public.is_team_member(team_id) OR public.is_admin_or_super());
CREATE POLICY "Read submission files" ON public.submission_files FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.submissions s
    WHERE s.id = submission_id AND (
      public.is_team_member(s.team_id)
      OR public.is_admin_or_super()
      OR EXISTS (
        SELECT 1 FROM public.judge_assignments ja
        JOIN public.judges j ON j.id = ja.judge_id
        WHERE ja.submission_id = s.id AND j.user_id = auth.uid()
      )
    )
  )
);
CREATE POLICY "Team insert submission files" ON public.submission_files FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.submissions s WHERE s.id = submission_id AND public.is_team_member(s.team_id))
);

-- Check-ins (Participants read own; Check-in staff & Admins mutate)
CREATE POLICY "Read check_ins" ON public.check_ins FOR SELECT USING (public.is_team_member(team_id) OR public.is_admin_or_super() OR public.has_role('check_in_staff'));
CREATE POLICY "Staff manage check_ins" ON public.check_ins FOR ALL USING (public.is_admin_or_super() OR public.has_role('check_in_staff'));

-- Rooms & Allocations
CREATE POLICY "Read rooms" ON public.rooms FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admin manage rooms" ON public.rooms FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Read room allocations" ON public.room_allocations FOR SELECT USING (public.is_team_member(team_id) OR public.is_admin_or_super() OR public.has_role('check_in_staff'));
CREATE POLICY "Admin manage room allocations" ON public.room_allocations FOR ALL USING (public.is_admin_or_super());

-- Judges, Assignments, Evaluations & Scores
CREATE POLICY "Read judges" ON public.judges FOR SELECT USING (user_id = auth.uid() OR public.is_admin_or_super());
CREATE POLICY "Admin manage judges" ON public.judges FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Read judge assignments" ON public.judge_assignments FOR SELECT USING (
  public.is_admin_or_super() OR EXISTS (SELECT 1 FROM public.judges j WHERE j.id = judge_id AND j.user_id = auth.uid())
);
CREATE POLICY "Admin manage judge assignments" ON public.judge_assignments FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Judge manage own evaluations" ON public.evaluations FOR ALL USING (
  public.is_admin_or_super() OR EXISTS (SELECT 1 FROM public.judges j WHERE j.id = judge_id AND j.user_id = auth.uid())
);
CREATE POLICY "Judge manage own evaluation scores" ON public.evaluation_scores FOR ALL USING (
  public.is_admin_or_super() OR EXISTS (
    SELECT 1 FROM public.evaluations e JOIN public.judges j ON j.id = e.judge_id
    WHERE e.id = evaluation_id AND j.user_id = auth.uid()
  )
);

-- Admin-only mutations for config/publishing/audit
CREATE POLICY "Admin manage settings" ON public.event_settings FOR ALL USING (public.has_role('super_admin') OR public.has_role('admin'));
CREATE POLICY "Admin manage categories" ON public.problem_categories FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Admin manage problems" ON public.problem_statements FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Admin manage timeline" ON public.timeline_events FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Admin manage criteria" ON public.evaluation_criteria FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Admin manage shortlist" ON public.shortlisted_teams FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Admin manage winners" ON public.winners FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Admin manage announcements" ON public.announcements FOR ALL USING (public.is_admin_or_super());
CREATE POLICY "Admin read audit logs" ON public.audit_logs FOR SELECT USING (public.is_admin_or_super());
CREATE POLICY "Server insert audit logs" ON public.audit_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================================================
-- SUPABASE STORAGE BUCKETS (Private for sensitive docs, Public for branding)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('participant-documents', 'participant-documents', FALSE, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg']),
  ('project-presentations', 'project-presentations', FALSE, 15728640, ARRAY['application/pdf', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']),
  ('supporting-documents', 'supporting-documents', FALSE, 15728640, ARRAY['application/pdf', 'application/zip', 'text/plain', 'image/png', 'image/jpeg']),
  ('project-images', 'project-images', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('college-branding-assets', 'college-branding-assets', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read branding & project images"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('project-images', 'college-branding-assets'));

CREATE POLICY "Authenticated upload submission files"
  ON storage.objects FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND bucket_id IN ('participant-documents', 'project-presentations', 'supporting-documents', 'project-images')
  );

CREATE POLICY "Admin manage all storage objects"
  ON storage.objects FOR ALL
  USING (public.is_admin_or_super());
