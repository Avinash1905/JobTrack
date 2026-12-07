import { z } from 'zod';

export const LoopStageSchema = z.enum([
  'recruiter_screen',
  'technical_screen',
  'onsite_loop',
  'executive_final',
  'team_match',
]);
export type LoopStage = z.infer<typeof LoopStageSchema>;

export const LoopStatusSchema = z.enum([
  'scheduling',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
]);
export type LoopStatus = z.infer<typeof LoopStatusSchema>;

export const SessionTypeSchema = z.enum([
  'recruiter_screen',
  'coding',
  'system_design',
  'architecture_deep_dive',
  'behavioral',
  'hiring_manager',
  'bar_raiser',
]);
export type SessionType = z.infer<typeof SessionTypeSchema>;

export const SessionStatusSchema = z.enum([
  'proposed',
  'scheduled',
  'confirmed',
  'rescheduled',
  'completed',
  'cancelled',
]);
export type SessionStatus = z.infer<typeof SessionStatusSchema>;

export const PrepCategorySchema = z.enum([
  'coding_drill',
  'system_design',
  'star_story',
  'company_research',
  'tech_setup',
]);
export type PrepCategory = z.infer<typeof PrepCategorySchema>;

export const PerceivedSignalSchema = z.enum(['strong_yes', 'yes', 'mixed', 'no', 'unclear']);
export type PerceivedSignal = z.infer<typeof PerceivedSignalSchema>;

export const CreateAvailabilityBodySchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startMinuteUtc: z.number().int().min(0).max(1439),
  endMinuteUtc: z.number().int().min(1).max(1440),
  timezone: z.string().trim().min(2).max(60).default('UTC'),
  bufferMinutes: z.number().int().min(0).max(120).default(15),
  maxDailySessions: z.number().int().min(1).max(10).default(3),
});
export type CreateAvailabilityBody = z.infer<typeof CreateAvailabilityBodySchema>;

export const CreateBlackoutBodySchema = z.object({
  title: z.string().trim().min(2).max(120),
  startIso: z.string().trim().min(16).max(40),
  endIso: z.string().trim().min(16).max(40),
  reason: z.string().trim().max(200).default('unavailable'),
});
export type CreateBlackoutBody = z.infer<typeof CreateBlackoutBodySchema>;

export const CreateLoopBodySchema = z.object({
  applicationId: z.string().trim().max(80).nullable().optional(),
  companyName: z.string().trim().min(1).max(120),
  roleTitle: z.string().trim().min(2).max(140),
  loopStage: LoopStageSchema,
  coordinatorName: z.string().trim().max(100).nullable().optional(),
  coordinatorEmail: z.string().trim().email().max(160).nullable().optional(),
  candidateTimezone: z.string().trim().min(2).max(60).default('UTC'),
  notes: z.string().trim().max(2000).default(''),
});
export type CreateLoopBody = z.infer<typeof CreateLoopBodySchema>;

export const CreateSessionBodySchema = z.object({
  loopId: z.string().trim().min(4).max(80),
  roundTitle: z.string().trim().min(2).max(140),
  sessionType: SessionTypeSchema,
  startIso: z.string().trim().min(16).max(40),
  durationMinutes: z.number().int().min(15).max(240).default(60),
  meetingUrl: z.string().trim().url().max(500).nullable().optional(),
  panelists: z.array(z.string().trim().min(1).max(100)).max(12).default([]),
  autoGeneratePrep: z.boolean().default(true),
  enforceConflictCheck: z.boolean().default(true),
});
export type CreateSessionBody = z.infer<typeof CreateSessionBodySchema>;

export const UpdateSessionBodySchema = z.object({
  status: SessionStatusSchema.optional(),
  startIso: z.string().trim().min(16).max(40).optional(),
  durationMinutes: z.number().int().min(15).max(240).optional(),
  meetingUrl: z.string().trim().url().max(500).nullable().optional(),
  confidenceRating: z.number().int().min(1).max(5).nullable().optional(),
});
export type UpdateSessionBody = z.infer<typeof UpdateSessionBodySchema>;

export const FindSlotsBodySchema = z.object({
  rangeStartIso: z.string().trim().min(10).max(40),
  rangeEndIso: z.string().trim().min(10).max(40),
  durationMinutes: z.number().int().min(15).max(240).default(60),
  stepMinutes: z.number().int().min(15).max(60).default(30),
  maxResults: z.number().int().min(1).max(50).default(15),
});
export type FindSlotsBody = z.infer<typeof FindSlotsBodySchema>;

export const UpsertDebriefBodySchema = z.object({
  selfRating: z.number().int().min(1).max(5),
  perceivedSignal: PerceivedSignalSchema,
  questionsAsked: z.array(z.string().trim().min(2).max(300)).max(15).default([]),
  wentWell: z.string().trim().max(2000).default(''),
  gapsNoticed: z.string().trim().max(2000).default(''),
  followUpSent: z.boolean().default(false),
});
export type UpsertDebriefBody = z.infer<typeof UpsertDebriefBodySchema>;

export const TogglePrepTaskBodySchema = z.object({
  isCompleted: z.boolean(),
});
export type TogglePrepTaskBody = z.infer<typeof TogglePrepTaskBodySchema>;

export const IdParamSchema = z.object({
  id: z.string().trim().min(4).max(80),
});

export interface AvailabilityWindowRow {
  id: string;
  user_id: string;
  day_of_week: number;
  start_minute_utc: number;
  end_minute_utc: number;
  timezone: string;
  buffer_minutes: number;
  max_daily_sessions: number;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface BlackoutBlockRow {
  id: string;
  user_id: string;
  title: string;
  start_iso: string;
  end_iso: string;
  reason: string;
  created_at: string;
}

export interface InterviewLoopRow {
  id: string;
  user_id: string;
  application_id: string | null;
  company_name: string;
  role_title: string;
  loop_stage: LoopStage;
  coordinator_name: string | null;
  coordinator_email: string | null;
  candidate_timezone: string;
  status: LoopStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface LoopSessionRow {
  id: string;
  loop_id: string;
  user_id: string;
  round_title: string;
  session_type: SessionType;
  start_iso: string;
  end_iso: string;
  duration_minutes: number;
  meeting_url: string | null;
  panelists_json: string;
  status: SessionStatus;
  conflict_warning: string | null;
  confidence_rating: number | null;
  created_at: string;
  updated_at: string;
}

export interface PrepTaskRow {
  id: string;
  session_id: string;
  user_id: string;
  title: string;
  category: PrepCategory;
  due_iso: string;
  estimated_minutes: number;
  is_completed: number;
  completed_at: string | null;
  created_at: string;
}

export interface DebriefLogRow {
  id: string;
  session_id: string;
  user_id: string;
  self_rating: number;
  perceived_signal: PerceivedSignal;
  questions_asked_json: string;
  went_well: string;
  gaps_noticed: string;
  follow_up_sent: number;
  created_at: string;
}

export interface CandidateSlotSuggestion {
  startIso: string;
  endIso: string;
  dayOfWeek: number;
  dailyLoadAfterBooking: number;
  bufferProtected: boolean;
}
