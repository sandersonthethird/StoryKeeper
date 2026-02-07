/*
  # Separate first and last names

  1. Changes
    - Add `first_name` column (text, not null)
    - Add `last_name` column (text, not null)
    - Remove `name` column after data migration
  
  2. Migration Strategy
    - Add new columns as nullable first
    - Update existing records by splitting name
    - Make columns not null
    - Drop old name column
*/

-- Add new columns as nullable initially
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name text;

-- Update existing records by splitting the name field
UPDATE users 
SET 
  first_name = CASE 
    WHEN position(' ' in name) > 0 THEN split_part(name, ' ', 1)
    ELSE name
  END,
  last_name = CASE 
    WHEN position(' ' in name) > 0 THEN substring(name from position(' ' in name) + 1)
    ELSE ''
  END
WHERE first_name IS NULL OR last_name IS NULL;

-- Make the new columns not null
ALTER TABLE users ALTER COLUMN first_name SET NOT NULL;
ALTER TABLE users ALTER COLUMN last_name SET NOT NULL;

-- Drop the old name column
ALTER TABLE users DROP COLUMN IF EXISTS name;