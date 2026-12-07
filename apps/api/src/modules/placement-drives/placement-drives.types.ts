export type PlacementTier = 'standard' | 'dream' | 'super_dream' | 'internship_ppo';

export type PlacementRoundType =
  | 'aptitude_test'
  | 'coding_oa'
  | 'group_discussion'
  | 'technical_interview'
  | 'system_design'
  | 'hr_managerial';

export interface PlacementCycleRow {
  id: string;
  owner_user_id: string;
  name: string;
  academic_year: string;
  campus_name: string;
  target_placement_pct: number;
  dream_tier_threshold: number;
  super_dream_threshold: number;
  max_offers_per_student: number;
  status: 'planning' | 'active' | 'frozen' | 'completed';
  created_at: string;
  updated_at: string;
}

export interface PlacementCampaignRow {
  id: string;
  cycle_id: string;
  owner_user_id: string;
  company_name: string;
  role_title: string;
  tier: PlacementTier;
  ctc_annual: number;
  base_salary_annual: number;
  joining_bonus: number;
  equity_annual: number;
  currency: string;
  min_cgpa: number;
  max_active_backlogs: number;
  allowed_branches_json: string;
  min_tenth_pct: number;
  min_twelfth_pct: number;
  allow_already_placed_upgrade: number;
  intake_capacity: number;
  drive_date: string;
  registration_deadline: string;
  venue: string;
  status: 'draft' | 'open' | 'shortlisting' | 'interviewing' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
}

export interface PlacementRoundRow {
  id: string;
  campaign_id: string;
  round_order: number;
  round_name: string;
  round_type: PlacementRoundType;
  duration_minutes: number;
  cutoff_score: number;
  elimination_rate_est: number;
  status: 'pending' | 'in_progress' | 'completed';
  created_at: string;
}

export interface PlacementRoomRow {
  id: string;
  cycle_id: string;
  room_code: string;
  building: string;
  capacity: number;
  panel_lead: string;
  mode: 'in_person' | 'virtual' | 'hybrid';
  meeting_url: string | null;
  is_available: number;
  created_at: string;
}

export interface PlacementRegistrationRow {
  id: string;
  campaign_id: string;
  student_user_id: string;
  student_name: string;
  roll_number: string;
  branch: string;
  cgpa: number;
  active_backlogs: number;
  tenth_pct: number;
  twelfth_pct: number;
  prior_offers_count: number;
  prior_highest_ctc: number;
  eligibility_passed: number;
  eligibility_reasons_json: string;
  current_round_order: number;
  stage: 'registered' | 'shortlisted' | 'interviewing' | 'waitlisted' | 'offered' | 'rejected' | 'withdrawn';
  assigned_room_id: string | null;
  slot_start_iso: string | null;
  slot_end_iso: string | null;
  panel_score: number | null;
  registered_at: string;
  updated_at: string;
}

export interface PlacementOfferRow {
  id: string;
  cycle_id: string;
  campaign_id: string;
  registration_id: string;
  student_user_id: string;
  company_name: string;
  role_title: string;
  tier: PlacementTier;
  offered_ctc: number;
  is_ppo: number;
  offer_status: 'extended' | 'accepted' | 'declined' | 'revoked' | 'expired';
  decision_deadline: string;
  issued_at: string;
  responded_at: string | null;
}

export interface SlotAssignmentPlan {
  registrationId: string;
  studentName: string;
  rollNumber: string;
  roomId: string;
  roomCode: string;
  panelLead: string;
  slotStartIso: string;
  slotEndIso: string;
}

export interface CycleAnalyticsSummary {
  cycle: PlacementCycleRow;
  totalCampaigns: number;
  openCampaigns: number;
  totalRegistrations: number;
  eligibleRegistrations: number;
  totalOffers: number;
  acceptedOffers: number;
  tierBreakdown: Record<PlacementTier, number>;
  packageStats: {
    min: number;
    median: number;
    mean: number;
    p90: number;
    max: number;
    giniCoefficient: number;
  };
  branchSummary: Array<{
    branch: string;
    participatingStudents: number;
    totalOffers: number;
    acceptedOffers: number;
    avgCtc: number;
    maxCtc: number;
  }>;
}
