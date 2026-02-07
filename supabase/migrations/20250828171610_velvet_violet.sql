/*
  # Add date of birth to users table

  1. Schema Changes
    - Add `date_of_birth` column to `users` table
    - Column is optional (nullable) to maintain compatibility with existing users
    - Uses `date` type for proper date handling

  2. Security
    - No changes to RLS policies needed as existing policies cover the new column
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'date_of_birth'
  ) THEN
    ALTER TABLE users ADD COLUMN date_of_birth date;
  END IF;
END $$;