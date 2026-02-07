/*
  # Remove Skipped Status from Prompts System

  This migration removes the "skipped" status from the prompts system, converting it to a two-state system.
  
  ## Changes Made
  1. **Data Migration**
     - Convert all existing "skipped" prompts to "pending" status
     - Preserve all existing data while changing status values
  
  2. **Schema Updates**
     - Update the check constraint to only allow "pending" and "answered" statuses
     - Remove "skipped" from the allowed values
  
  3. **Data Integrity**
     - All existing data is preserved
     - No prompts are deleted or lost
     - Status transitions are handled gracefully
  
  ## Impact
  - Users will see previously skipped prompts as pending again
  - Simplified two-state system improves user experience
  - All filtering and management features updated accordingly
*/

-- Step 1: Convert all existing "skipped" prompts to "pending"
UPDATE prompts 
SET status = 'pending' 
WHERE status = 'skipped';

-- Step 2: Drop the existing check constraint
ALTER TABLE prompts DROP CONSTRAINT IF EXISTS prompts_status_check;

-- Step 3: Add new check constraint with only "pending" and "answered"
ALTER TABLE prompts ADD CONSTRAINT prompts_status_check 
CHECK (status = ANY (ARRAY['pending'::text, 'answered'::text]));