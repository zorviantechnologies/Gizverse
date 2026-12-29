import { z } from 'zod';
import path from 'node:path';

export const safeUrlSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Must be a valid http(s) URL');

export const loginSchema = z.object({
  username: z.string().trim().max(160).optional().default('admin'),
  password: z.string().min(1, 'Password is required').max(128),
});

const phone10Schema = z
  .string()
  .trim()
  .regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits');

export const registerSchema = z.object({
  team_name: z.string().trim().min(2, 'Team name is required').max(80),
  college: z.string().trim().min(2, 'College name is required').max(180),
  department: z.string().trim().max(120).optional().default(''),
  year_of_study: z.string().trim().max(30).optional().default('1'),
  full_name: z.string().trim().min(2, 'Team leader name is required').max(120),
  phone: phone10Schema,
  email: z.string().trim().email('Enter a valid team leader email address').max(160),
  leader_department: z.string().trim().min(1, 'Team leader department is required').max(120),
  leader_year: z.string().trim().min(1, 'Team leader year is required').max(30),
  upi_transaction_id: z.string().trim().min(6, 'Valid UPI Transaction ID is required').max(100),
  members: z
    .array(
      z.object({
        full_name: z.string().trim().min(2, 'Participant name is required').max(120),
        phone: phone10Schema,
        email: z.string().trim().email('Enter a valid participant email').max(160),
        department: z.string().trim().min(1, 'Participant department is required').max(120),
        year_of_study: z.string().trim().min(1, 'Participant year is required').max(30),
      }),
    )
    .min(2, 'Participant 2 and Participant 3 details are required')
    .max(3, 'Maximum 3 additional participants (4 total including leader)'),
});

export const teamCreateSchema = z.object({
  name: z.string().trim().min(3, 'Team name must be at least 3 characters').max(80),
  college: z.string().trim().min(2).max(180),
  department: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(160).optional().default(''),
});

export const teamMemberSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(8).max(20),
  college: z.string().trim().min(2).max(180),
  department: z.string().trim().min(2).max(120),
  year_of_study: z.string().trim().min(1).max(30),
  student_id: z.string().trim().min(2).max(60),
  is_leader: z.boolean().optional().default(false),
});

export const submissionSchema = z.object({
  problem_statement_id: z.string().min(1, 'Please select a problem statement'),
  project_title: z.string().trim().min(3, 'Project title is required').max(140),
  abstract: z.string().trim().min(20, 'Abstract must be at least 20 characters').max(2000),
  proposed_solution: z.string().trim().min(20, 'Proposed solution is required').max(4000),
  tech_stack: z.string().trim().min(2, 'Technology stack is required').max(500),
  implementation_details: z.string().trim().min(10, 'Implementation details are required').max(4000),
  expected_impact: z.string().trim().min(10, 'Expected impact is required').max(2000),
  github_url: safeUrlSchema.optional().default(''),
  demo_video_url: safeUrlSchema.optional().default(''),
  mode: z.enum(['draft', 'submit']).default('draft'),
});

export const contactSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Enter a valid email address').max(160),
  subject: z.string().trim().min(3, 'Subject is required').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(3000),
  website: z.string().max(0, 'Spam detected').optional().default(''), // honeypot
});

export const ALLOWED_UPLOAD_MIMES: Record<string, string[]> = {
  presentation: [
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ],
  supporting: [
    'application/pdf',
    'application/zip',
    'application/x-zip-compressed',
    'text/plain',
    'image/png',
    'image/jpeg',
  ],
  image: ['image/png', 'image/jpeg', 'image/webp'],
  id_document: ['application/pdf', 'image/png', 'image/jpeg'],
};

export const ALLOWED_UPLOAD_EXTENSIONS: Record<string, string[]> = {
  presentation: ['.pdf', '.ppt', '.pptx'],
  supporting: ['.pdf', '.zip', '.txt', '.png', '.jpg', '.jpeg'],
  image: ['.png', '.jpg', '.jpeg', '.webp'],
  id_document: ['.pdf', '.png', '.jpg', '.jpeg'],
};

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'file');
  const cleaned = base
    .normalize('NFKD')
    .replace(/[^\w.\-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^\.+/, '');
  return cleaned.slice(0, 120) || 'upload.bin';
}

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function formatZodError(error: z.ZodError): string {
  return error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`).join('; ');
}
