/*
  # Update Prompt Topic Categories

  This migration updates all existing prompts to use the new consolidated topic categories.
  
  ## Changes
  1. Updates all existing prompts to use 7 consolidated categories instead of 24+ granular ones
  2. Maps old categories to new broader categories:
     - Early Life & Family (childhood, family, school, food memories)
     - Relationships (character studies, love, friendship)
     - Growth & Milestones (turning points, challenges, personal growth)
     - Reflections & Wisdom (life lessons, regrets, legacy)
     - Moments of Joy (laughter, simple pleasures, kindness)
     - Achievements & Passions (career, pride, creative work)
     - Travel & Adventure (unchanged)
  
  ## Notes
  - Uses safe UPDATE statements with WHERE clauses
  - No data loss - only category names are updated
*/

-- Update prompts to use consolidated topic categories
UPDATE prompts 
SET topic_category = 'Early Life & Family'
WHERE topic_category IN (
  'Childhood Memories', 
  'Sensory Memories', 
  'Family Traditions', 
  'Family Stories', 
  'School Days', 
  'Food & Family'
);

UPDATE prompts 
SET topic_category = 'Relationships'
WHERE topic_category IN (
  'Character Studies', 
  'Love & Relationships', 
  'Friendship'
);

UPDATE prompts 
SET topic_category = 'Growth & Milestones'
WHERE topic_category IN (
  'Turning Points', 
  'Overcoming Challenges', 
  'Life Changes', 
  'Personal Growth'
);

UPDATE prompts 
SET topic_category = 'Reflections & Wisdom'
WHERE topic_category IN (
  'Life Lessons', 
  'Wisdom & Regrets', 
  'Legacy & Values', 
  'Generational Wisdom'
);

UPDATE prompts 
SET topic_category = 'Moments of Joy'
WHERE topic_category IN (
  'Joy & Laughter', 
  'Simple Pleasures', 
  'Unexpected Gifts'
);

UPDATE prompts 
SET topic_category = 'Achievements & Passions'
WHERE topic_category IN (
  'Career & Purpose', 
  'Moments of Pride', 
  'Creative Expression'
);

-- Travel & Adventure remains unchanged
-- No update needed for this category