/*
  # Audio Transcription Edge Function

  This function handles audio transcription using OpenAI's Whisper API.
  
  ## Features
  - Accepts audio data via multipart/form-data or base64
  - Transcribes audio using OpenAI Whisper
  - Returns transcribed text
  - Handles CORS for web requests
  
  ## Environment Variables Required
  - OPENAI_API_KEY: Your OpenAI API key
  
  ## Usage
  POST /functions/v1/transcribe-audio
  Content-Type: multipart/form-data or application/json
  
  Body (multipart):
  - audio: audio file
  
  Body (JSON):
  - audioData: base64 encoded audio
  - mimeType: audio mime type (e.g., 'audio/wav', 'audio/mp3')
*/

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

interface TranscriptionRequest {
  audioData?: string; // base64 encoded audio
  mimeType?: string;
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
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');
    
    if (!openaiApiKey) {
      return new Response(
        JSON.stringify({ error: 'OpenAI API key not configured' }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    let audioBlob: Blob;
    let filename = 'audio.wav';

    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      // Handle multipart form data (direct file upload)
      const formData = await req.formData();
      const audioFile = formData.get('audio') as File;
      
      if (!audioFile) {
        return new Response(
          JSON.stringify({ error: 'No audio file provided' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      audioBlob = audioFile;
      filename = audioFile.name || 'audio.wav';
    } else {
      // Handle JSON with base64 audio data
      const body: TranscriptionRequest = await req.json();
      
      if (!body.audioData) {
        return new Response(
          JSON.stringify({ error: 'No audio data provided' }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      // Convert base64 to blob
      const audioData = body.audioData.replace(/^data:audio\/[^;]+;base64,/, '');
      const binaryData = atob(audioData);
      const bytes = new Uint8Array(binaryData.length);
      
      for (let i = 0; i < binaryData.length; i++) {
        bytes[i] = binaryData.charCodeAt(i);
      }

      const mimeType = body.mimeType || 'audio/wav';
      audioBlob = new Blob([bytes], { type: mimeType });
      
      // Set filename based on mime type
      if (mimeType.includes('mp3')) {
        filename = 'audio.mp3';
      } else if (mimeType.includes('m4a')) {
        filename = 'audio.m4a';
      } else if (mimeType.includes('webm')) {
        filename = 'audio.webm';
      }
    }

    // Prepare form data for OpenAI API
    const formData = new FormData();
    formData.append('file', audioBlob, filename);
    formData.append('model', 'whisper-1');
    formData.append('language', 'en'); // You can make this configurable
    formData.append('response_format', 'json');

    // Call OpenAI Whisper API
    const openaiResponse = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiApiKey}`,
      },
      body: formData,
    });

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text();
      console.error('OpenAI API error:', errorText);
      
      return new Response(
        JSON.stringify({ 
          error: 'Transcription failed',
          details: `OpenAI API returned ${openaiResponse.status}` 
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const transcriptionResult = await openaiResponse.json();
    
    return new Response(
      JSON.stringify({
        transcription: transcriptionResult.text,
        success: true,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

  } catch (error) {
    console.error('Error in transcribe-audio function:', error);
    
    return new Response(
      JSON.stringify({ 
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