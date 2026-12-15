-- Allow Runtime Key Result scores to be genuinely blank when a
-- calculated score cannot be completed because required inputs are missing.
-- Existing numeric scores and all other progress data are preserved.

ALTER TABLE public.key_result_progress
  ALTER COLUMN score DROP NOT NULL;
