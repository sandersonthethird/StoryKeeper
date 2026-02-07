export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  date_of_birth?: string;
  created_at: string;
}

export interface Prompt {
  id: string;
  user_id: string;
  topic_category: string;
  prompt_text: string;
  prompt_order: number;
  status: 'pending' | 'answered';
  created_at: string;
}

export interface Response {
  id: string;
  prompt_id: string;
  user_id: string;
  audio_url?: string;
  transcription?: string;
  created_at: string;
}

export interface Chapter {
  id: string;
  user_id: string;
  title: string;
  content: string;
  topic_category: string;
  status: 'draft' | 'published';
  reading_time_minutes: number;
  created_at: string;
  updated_at: string;
}

export interface SharedContent {
  id: string;
  chapter_id: string;
  shared_by: string;
  shared_with_email: string;
  share_type: 'chapter' | 'full_biography';
  created_at: string;
}