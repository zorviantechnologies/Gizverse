export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'registration_manager'
  | 'check_in_staff'
  | 'judge'
  | 'participant'
  | 'team_member';

export const ADMIN_PANEL_ROLES: UserRole[] = [
  'super_admin',
  'admin',
  'registration_manager',
  'check_in_staff',
];

export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'correction_requested';
export type SubmissionStatus =
  | 'not_started'
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'shortlisted'
  | 'rejected';
export type ShortlistStatus = 'pending' | 'under_review' | 'shortlisted' | 'not_shortlisted';
export type CheckInStatus = 'pending' | 'checked_in' | 'closed';
export type RoomStatus = 'available' | 'full' | 'maintenance';
export type PrizeCategory = 'first_prize' | 'second_prize' | 'third_prize' | 'special_award';
export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type TimelineRound = 'round_1_online' | 'round_2_offline';
export type TimelineStatus = 'completed' | 'active' | 'upcoming';
export type ContactStatus = 'new' | 'in_progress' | 'resolved' | 'spam';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  password_hash?: string;
  phone: string;
  college: string;
  department: string;
  year_of_study: string;
  degree?: string;
  student_id: string;
  username?: string;
  avatar_url?: string;
  roles: UserRole[];
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SessionUser {
  id: string;
  full_name: string;
  email: string;
  roles: UserRole[];
  college: string;
  department: string;
  is_verified: boolean;
  team_id?: string | null;
  judge_id?: string | null;
}

export interface Team {
  id: string;
  team_code: string;
  name: string;
  leader_id: string;
  college: string;
  department: string;
  tagline: string;
  participation_type?: 'solo' | 'team';
  custom_problem?: string;
  is_locked: boolean;
  created_at: string;
  updated_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  user_id?: string | null;
  full_name: string;
  email: string;
  phone: string;
  college: string;
  department: string;
  year_of_study: string;
  degree?: string;
  student_id: string;
  is_leader: boolean;
  confirmed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Registration {
  id: string;
  registration_code: string;
  team_id: string;
  submitted_by: string;
  status: RegistrationStatus;
  payment_amount?: number;
  upi_transaction_id?: string;
  payment_verified?: boolean;
  email_sent?: boolean;
  email_sent_at?: string | null;
  reviewer_notes: string;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProblemCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  accent_color: string;
  sort_order: number;
  is_active: boolean;
}

export interface ProblemStatement {
  id: string;
  problem_code: string;
  category_id: string;
  title: string;
  short_description: string;
  background: string;
  problem_description: string;
  existing_challenges: string[];
  expected_solution: string;
  deliverables: string[];
  technical_requirements: string[];
  evaluation_criteria: string[];
  reference_resources: { label: string; url: string }[];
  technologies: string[];
  difficulty: DifficultyLevel;
  is_available: boolean;
  max_teams?: number | null;
  submission_deadline?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeamProblemSelection {
  id: string;
  team_id: string;
  problem_statement_id: string;
  selected_by: string;
  is_active: boolean;
  selected_at: string;
  updated_at: string;
}

export interface TimelineEvent {
  id: string;
  round: TimelineRound;
  title: string;
  description: string;
  instructions: string;
  event_date: string;
  event_time: string;
  start_at?: string | null;
  end_at?: string | null;
  status: TimelineStatus;
  sort_order: number;
  is_visible: boolean;
  icon?: string;
}

export interface SubmissionFile {
  id: string;
  submission_id: string;
  bucket: 'project-presentations' | 'supporting-documents' | 'project-images' | 'participant-documents';
  file_path: string;
  original_name: string;
  mime_type: string;
  file_size_bytes: number;
  file_kind: 'presentation' | 'supporting' | 'image' | 'id_document';
  uploaded_by: string;
  created_at: string;
}

export interface Submission {
  id: string;
  team_id: string;
  problem_statement_id: string;
  project_title: string;
  abstract: string;
  proposed_solution: string;
  tech_stack: string;
  implementation_details: string;
  expected_impact: string;
  github_url: string;
  demo_video_url: string;
  status: SubmissionStatus;
  version: number;
  internal_notes: string;
  submitted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CheckIn {
  id: string;
  registration_id: string;
  team_id: string;
  member_id?: string | null;
  qr_token: string;
  status: CheckInStatus;
  venue: string;
  checked_in_at?: string | null;
  verified_by?: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: string;
  room_code: string;
  name: string;
  building: string;
  floor: string;
  capacity: number;
  status: RoomStatus;
  created_at: string;
  updated_at: string;
}

export interface RoomAllocation {
  id: string;
  room_id: string;
  team_id: string;
  seat_label: string;
  assigned_by: string;
  assigned_at: string;
}

export interface Judge {
  id: string;
  judge_code: string;
  user_id?: string | null;
  full_name: string;
  email: string;
  organization: string;
  designation: string;
  expertise: string[];
  assigned_category_ids: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface JudgeAssignment {
  id: string;
  judge_id: string;
  submission_id: string;
  assigned_by: string;
  assigned_at: string;
}

export interface EvaluationCriterion {
  id: string;
  name: string;
  description: string;
  weight_percent: number;
  max_score: number;
  sort_order: number;
  is_active: boolean;
}

export interface EvaluationScore {
  criterion_id: string;
  score: number;
  comment: string;
}

export interface Evaluation {
  id: string;
  submission_id: string;
  judge_id: string;
  scores: EvaluationScore[];
  weighted_total: number;
  feedback: string;
  status: 'draft' | 'finalized';
  finalized_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShortlistedTeam {
  id: string;
  team_id: string;
  submission_id?: string | null;
  status: ShortlistStatus;
  reviewer_notes: string;
  is_published: boolean;
  updated_by?: string | null;
  updated_at: string;
}

export interface Winner {
  id: string;
  team_id: string;
  prize_category: PrizeCategory;
  award_title: string;
  prize_amount: string;
  project_description: string;
  project_image_url?: string | null;
  is_published: boolean;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: 'all' | 'participants' | 'judges' | 'admins';
  priority: 'normal' | 'important' | 'urgent';
  is_pinned: boolean;
  is_published: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ContactMessage {
  id: string;
  full_name: string;
  email: string;
  subject: string;
  message: string;
  status: ContactStatus;
  ip_hash: string;
  created_at: string;
  updated_at: string;
}

export interface Coordinator {
  role: string;
  name: string;
  designation: string;
  email: string;
  phone: string;
  isPublic: boolean;
}

export interface EventSettings {
  event_title: string;
  event_tagline: string;
  hero_subheading: string;
  hero_description: string;
  college_name: string;
  department_name: string;
  association_name: string;
  college_logo_url: string;
  registration_deadline: string;
  hackathon_start_date: string;
  hackathon_end_date: string;
  hackathon_duration_hours: number;
  timezone: string;
  prize_pool_label: string;
  min_team_size: number;
  max_team_size: number;
  allow_problem_change: boolean;
  require_member_confirmation: boolean;
  show_splash_screen: boolean;
  registrations_open: boolean;
  submissions_open: boolean;
  check_in_open: boolean;
  shortlist_published: boolean;
  winners_published: boolean;
  qr_unlock_versions?: {
    checkin?: number;
    refreshments?: number;
    food?: number;
  };
  tie_breaker_policy: string;
  rules: string[];
  eligibility: {
    colleges: string;
    departments: string;
    years: string;
    format: string;
    teamSize: string;
    identification: string;
    conditions: string;
  };
  contact_info: {
    email: string;
    phone: string;
    address: string;
    mapsEmbedUrl: string;
    socials: {
      github: string;
      linkedin: string;
      instagram: string;
      x: string;
    };
    coordinators: Coordinator[];
  };
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id?: string | null;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface EmailOutboxEntry {
  id: string;
  registration_id: string;
  team_id: string;
  to_email: string;
  to_name: string;
  role: 'leader' | 'member';
  includes_team_id: boolean;
  subject: string;
  body: string;
  created_at: string;
}

export interface GizverseDatabase {
  profiles: Profile[];
  teams: Team[];
  team_members: TeamMember[];
  registrations: Registration[];
  problem_categories: ProblemCategory[];
  problem_statements: ProblemStatement[];
  team_problem_selections: TeamProblemSelection[];
  timeline_events: TimelineEvent[];
  submissions: Submission[];
  submission_files: SubmissionFile[];
  check_ins: CheckIn[];
  rooms: Room[];
  room_allocations: RoomAllocation[];
  judges: Judge[];
  judge_assignments: JudgeAssignment[];
  evaluation_criteria: EvaluationCriterion[];
  evaluations: Evaluation[];
  shortlisted_teams: ShortlistedTeam[];
  winners: Winner[];
  announcements: Announcement[];
  contact_messages: ContactMessage[];
  event_settings: EventSettings;
  audit_logs: AuditLog[];
  refreshment_claims?: Record<string, Record<string, boolean>>;
  food_claims?: Record<string, Record<string, boolean>>;
  email_outbox?: EmailOutboxEntry[];
  reset_tokens: { token_hash: string; user_id: string; expires_at: string }[];
  verify_tokens: { token_hash: string; user_id: string; expires_at: string }[];
}
