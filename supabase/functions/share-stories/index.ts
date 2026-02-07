/*
  # Share Stories Email Function

  This function sends emails containing shared stories to recipients using Resend.
  
  ## Features
  - Sends formatted emails with story content
  - Uses Resend API for reliable email delivery
  - Handles multiple stories in a single email
  - Beautiful HTML email template
  
  ## Environment Variables Required
  - RESEND_API_KEY: Your Resend API key (set in Supabase Dashboard)
  
  ## Usage
  POST /functions/v1/share-stories
  Content-Type: application/json
  Authorization: Bearer [supabase_anon_key]
  
  Body:
  {
    "recipientEmail": "recipient@example.com",
    "senderName": "John Doe",
    "stories": [
      {
        "title": "My First Day of School",
        "content": "I remember walking into...",
        "category": "Early Life & Family"
      }
    ]
  }
*/

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

interface Story {
  title: string;
  content: string;
  category: string;
}

interface ShareRequest {
  recipientEmail: string;
  senderName: string;
  stories: Story[];
}

function generateEmailHTML(senderName: string, stories: Story[], recipientEmail: string): string {
  const storyCount = stories.length;
  const storyText = storyCount === 1 ? 'story' : 'stories';
  
  const storiesHTML = stories.map(story => `
    <div style="margin-bottom: 32px; padding: 24px; background-color: #f9fafb; border-radius: 12px; border-left: 4px solid #8B7355;">
      <div style="margin-bottom: 12px;">
        <span style="display: inline-block; padding: 6px 12px; background-color: #EDE4D3; color: #705D45; border-radius: 16px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
          ${story.category}
        </span>
      </div>
      <h2 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 700; color: #1F2937; line-height: 1.4;">
        ${story.title}
      </h2>
      <div style="font-size: 16px; line-height: 1.6; color: #374151; white-space: pre-wrap;">
        ${story.content}
      </div>
    </div>
  `).join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${senderName} shared ${storyCount} ${storyText} with you</title>
      </head>
      <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #F7F3E9; line-height: 1.6;">
        <div style="max-width: 600px; margin: 0 auto; background-color: white;">
          <!-- Header -->
          <div style="background: linear-gradient(135deg, #8B7355 0%, #705D45 100%); padding: 40px 24px; text-align: center;">
            <h1 style="margin: 0; color: white; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
              📖 My Life Stories
            </h1>
            <p style="margin: 12px 0 0 0; color: #EDE4D3; font-size: 16px; opacity: 0.9;">
              Precious memories shared with love
            </p>
          </div>
          
          <!-- Content -->
          <div style="padding: 40px 24px;">
            <div style="text-align: center; margin-bottom: 40px;">
              <h2 style="margin: 0 0 12px 0; font-size: 24px; font-weight: 700; color: #1F2937;">
                ${senderName} shared ${storyCount} ${storyText} with you
              </h2>
              <p style="margin: 0; font-size: 16px; color: #6B7280;">
                These are precious memories from their life journey
              </p>
            </div>
            
            <!-- Stories -->
            ${storiesHTML}
            
            <!-- Footer -->
            <div style="margin-top: 48px; padding-top: 24px; border-top: 1px solid #E5E7EB; text-align: center;">
              <p style="margin: 0 0 8px 0; font-size: 14px; color: #6B7280;">
                This email was sent from My Life Stories
              </p>
              <p style="margin: 0; font-size: 12px; color: #9CA3AF;">
                Preserving precious memories for future generations
              </p>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;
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
    // Get and validate Resend API key
    const resendApiKey = Deno.env.get('RESEND_API_KEY')?.trim();
    
    if (!resendApiKey) {
      console.error('RESEND_API_KEY environment variable not found');
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'Email service not configured. Please set RESEND_API_KEY in Supabase Dashboard.' 
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Parse and validate request body
    const body: ShareRequest = await req.json();
    
    if (!body.recipientEmail || !body.senderName || !body.stories || body.stories.length === 0) {
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'Missing required fields: recipientEmail, senderName, or stories' 
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.recipientEmail)) {
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'Invalid email address format' 
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Generate email content
    const storyCount = body.stories.length;
    const storyText = storyCount === 1 ? 'story' : 'stories';
    const htmlContent = generateEmailHTML(body.senderName, body.stories, body.recipientEmail);

    // Send email using Resend API
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'My Life Stories <onboarding@resend.dev>',
        to: [body.recipientEmail],
        subject: `${body.senderName} shared ${storyCount} ${storyText} with you`,
        html: htmlContent,
      }),
    });

    if (!emailResponse.ok) {
      const errorText = await emailResponse.text();
      console.error('Resend API error:', errorText);
      
      return new Response(
        JSON.stringify({ 
          success: false,
          error: 'Failed to send email',
          details: `Email service returned status ${emailResponse.status}` 
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const emailResult = await emailResponse.json();
    console.log('Email sent successfully:', emailResult);
    
    return new Response(
      JSON.stringify({
        success: true,
        emailId: emailResult.id,
        message: `Email sent successfully to ${body.recipientEmail}`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in share-stories function:', error);
    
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