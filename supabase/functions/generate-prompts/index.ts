/*
  # Generate Interview Prompts Edge Function

  This function generates personalized interview prompts using OpenAI's API.
  
  ## Features
  - Generates contextual prompts based on topic category and user profile
  - Creates prompts that encourage storytelling and memory sharing
  - Returns prompts in the exact format expected by the database
  
  ## Environment Variables Required
  - OPENAI_API_PROMPT_KEY: Your OpenAI API key for prompt generation
  
  ## Usage
  POST /functions/v1/generate-prompts
  Content-Type: application/json
  Authorization: Bearer [supabase_anon_key]
  
  Body:
  {
    "userId": "uuid",
    "topicCategory": "Early Life & Family",
    "count": 5,
    "existingPromptCount": 10
  }
*/

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

interface GeneratePromptsRequest {
  userId: string;
  topicCategory: string;
  count: number;
  existingPromptCount: number;
}

interface GeneratedPrompt {
  user_id: string;
  topic_category: string;
  prompt_text: string;
  prompt_order: number;
  status: 'pending';
}

const topicPromptTemplates = {
  'Early Life & Family': [
    'Tell me about your earliest childhood memory.',
    'Describe the house you grew up in and what made it feel like home.',
    'What family traditions did you have growing up?',
    'Who was your favorite relative and why?',
    'What was a typical Sunday like in your family?'
  ],
  'Education & Career': [
    'What was your first day of school like?',
    'Tell me about a teacher who made a lasting impact on you.',
    'What was your first job and what did you learn from it?',
    'Describe a moment when you felt proud of your work.',
    'What career advice would you give to your younger self?'
  ],
  'Relationships & Love': [
    'Tell me about your first crush or romantic interest.',
    'How did you meet your spouse or significant other?',
    'What\'s the best relationship advice you\'ve ever received?',
    'Describe a friendship that has meant the world to you.',
    'What does love mean to you now versus when you were younger?'
  ],
  'Adventures & Travel': [
    'What\'s the most adventurous thing you\'ve ever done?',
    'Tell me about a trip that changed your perspective.',
    'Describe a place that holds special meaning for you.',
    'What\'s the farthest you\'ve ever traveled from home?',
    'Tell me about a time you got lost and what happened.'
  ],
  'Challenges & Growth': [
    'Tell me about a time you overcame a significant challenge.',
    'What\'s the most important lesson you\'ve learned from failure?',
    'Describe a moment when you had to be brave.',
    'How have you changed the most over the years?',
    'What would you tell someone going through a difficult time?'
  ],
  'Hobbies & Interests': [
    'What hobby or interest brings you the most joy?',
    'Tell me about something you\'ve always wanted to learn.',
    'What\'s a skill you\'re proud of developing?',
    'Describe a creative project you\'ve worked on.',
    'What activity makes you lose track of time?'
  ],
  'Values & Beliefs': [
    'What values are most important to you and why?',
    'Tell me about a belief you\'ve changed your mind about.',
    'What does success mean to you?',
    'How do you define a life well-lived?',
    'What principles guide your daily decisions?'
  ],
  'Legacy & Wisdom': [
    'What do you hope to be remembered for?',
    'What wisdom would you pass down to future generations?',
    'Tell me about something you\'re proud to have accomplished.',
    'What legacy do you want to leave behind?',
    'If you could give one piece of advice to the world, what would it be?'
  ]
};

async function generatePromptsWithOpenAI(
  topicCategory: string,
  count: number,
  existingPromptCount: number
): Promise<string[]> {
  const openaiApiKey = Deno.env.get('OPENAI_API_PROMPT_KEY');
  
  if (!openaiApiKey) {
    throw new Error('OpenAI API key not configured');
  }

  const systemPrompt = `You are an expert interviewer specializing in life story preservation and memoir creation. Your role is to generate thoughtful, engaging interview prompts that help people share their most meaningful memories and experiences.

Generate ${count} unique interview prompts for the topic category "${topicCategory}". These prompts should:

1. Be personal and emotionally engaging
2. Encourage detailed storytelling and specific memories
3. Be appropriate for adults reflecting on their life experiences
4. Avoid yes/no questions - focus on open-ended prompts that invite stories
5. Be different from typical interview questions - make them feel conversational and warm
6. Help preserve family history and personal legacy

The prompts should feel like they're coming from a caring family member or friend who genuinely wants to hear their stories.

Return only the prompts, one per line, without numbering or bullet points.`;

  const userPrompt = `Generate ${count} interview prompts for "${topicCategory}". This is batch ${Math.floor(existingPromptCount / 5) + 1} of prompts for this category, so make sure they're unique and don't repeat common themes from earlier prompts.`;

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.8,
        max_tokens: 1000,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI API error:', errorText);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const result = await response.json();
    const generatedText = result.choices[0]?.message?.content;
    
    if (!generatedText) {
      throw new Error('No content generated by OpenAI');
    }

    // Parse the generated prompts
    const prompts = generatedText
      .split('\n')
      .map((line: string) => line.trim())
      .filter((line: string) => line.length > 0)
      .slice(0, count); // Ensure we don't exceed requested count

    return prompts;
  } catch (error) {
    console.error('Error calling OpenAI API:', error);
    throw error;
  }
}

function getFallbackPrompts(topicCategory: string, count: number): string[] {
  const templates = topicPromptTemplates[topicCategory as keyof typeof topicPromptTemplates] || 
                   topicPromptTemplates['Early Life & Family'];
  
  // If we need more prompts than templates, repeat with variations
  const prompts: string[] = [];
  for (let i = 0; i < count; i++) {
    const templateIndex = i % templates.length;
    prompts.push(templates[templateIndex]);
  }
  
  return prompts;
}

Deno.serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const body: GeneratePromptsRequest = await req.json();
    
    if (!body.userId || !body.topicCategory || !body.count) {
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'Missing required fields: userId, topicCategory, or count' 
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    let promptTexts: string[];
    
    try {
      // Try to generate prompts with OpenAI
      promptTexts = await generatePromptsWithOpenAI(
        body.topicCategory,
        body.count,
        body.existingPromptCount || 0
      );
    } catch (error) {
      console.warn('OpenAI generation failed, using fallback prompts:', error);
      // Fall back to template prompts if OpenAI fails
      promptTexts = getFallbackPrompts(body.topicCategory, body.count);
    }

    // Format prompts for database insertion
    const prompts: GeneratedPrompt[] = promptTexts.map((text, index) => ({
      user_id: body.userId,
      topic_category: body.topicCategory,
      prompt_text: text,
      prompt_order: body.existingPromptCount + index + 1,
      status: 'pending' as const,
    }));

    return new Response(
      JSON.stringify({
        success: true,
        prompts: prompts,
        generated_with_ai: promptTexts.length > 0,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in generate-prompts function:', error);
    
    return new Response(
      JSON.stringify({ 
        success: false,
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});