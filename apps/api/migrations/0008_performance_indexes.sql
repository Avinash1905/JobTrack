-- Composite, covering, and partial indexes plus analytical views for hot JobTrack query paths

CREATE INDEX IF NOT EXISTS idx_jobs_open_published
  ON jobs(published_at DESC, id)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_jobs_open_work_mode_salary
  ON jobs(work_mode, experience_level, normalized_annual_max DESC)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_jobs_source_external
  ON jobs(source, external_id)
  WHERE external_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_jobs_deadline_open
  ON jobs(application_deadline ASC)
  WHERE status = 'open' AND application_deadline IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_applications_active_board
  ON applications(user_id, stage_key, updated_at DESC)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_applications_follow_up_pending
  ON applications(user_id, follow_up_at ASC)
  WHERE archived_at IS NULL AND follow_up_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_applications_salary_offers
  ON applications(user_id, offered_salary DESC)
  WHERE offered_salary IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_app_events_user_recent
  ON application_events(user_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_app_notes_pinned
  ON application_notes(application_id, is_pinned DESC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_saved_searches_frequency
  ON saved_searches(alert_frequency, last_run_at)
  WHERE alert_frequency <> 'off';

CREATE INDEX IF NOT EXISTS idx_interviews_upcoming_status
  ON interviews(status, scheduled_start ASC)
  WHERE status IN ('scheduled', 'confirmed', 'rescheduled');

CREATE INDEX IF NOT EXISTS idx_prep_questions_practiced
  ON interview_prep_questions(user_id, practice_count DESC, last_practiced_at DESC);

CREATE INDEX IF NOT EXISTS idx_star_stories_user_strength
  ON star_stories(user_id, strength_score DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_unread_priority
  ON notifications(user_id, priority, created_at DESC)
  WHERE read_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_invoices_user_issued
  ON invoices(user_id, status, issued_at DESC);

CREATE VIEW IF NOT EXISTS v_user_pipeline_summary AS
SELECT
  user_id,
  stage_key,
  COUNT(*) AS application_count,
  AVG(match_score) AS avg_match_score,
  MAX(updated_at) AS latest_activity_at
FROM applications
WHERE archived_at IS NULL
GROUP BY user_id, stage_key;

CREATE VIEW IF NOT EXISTS v_open_jobs_summary AS
SELECT
  work_mode,
  experience_level,
  COUNT(*) AS open_count,
  MIN(normalized_annual_min) AS min_annual_salary,
  AVG(normalized_annual_max) AS avg_max_annual_salary,
  MAX(published_at) AS newest_published_at
FROM jobs
WHERE status = 'open'
GROUP BY work_mode, experience_level;
