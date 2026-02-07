import { supabase } from '../lib/supabase';

export interface TranscriptionResult {
  transcription: string;
  success: boolean;
  error?: string;
}

/**
 * Converts audio URI to base64 for transmission to Edge Function
 */
export async function audioUriToBase64(uri: string): Promise<string> {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error('Error converting audio to base64:', error);
    throw error;
  }
}

/**
 * Transcribes audio using the Supabase Edge Function
 */
export async function transcribeAudio(audioUri: string): Promise<TranscriptionResult> {
  try {
    console.log('Starting transcription for audio URI:', audioUri);
    
    // Convert audio URI to base64
    const base64Audio = await audioUriToBase64(audioUri);
    console.log('Audio converted to base64, length:', base64Audio.length);
    
    // Extract mime type from base64 data URL
    const mimeTypeMatch = base64Audio.match(/^data:([^;]+);base64,/);
    const mimeType = mimeTypeMatch ? mimeTypeMatch[1] : 'audio/wav';
    console.log('Detected mime type:', mimeType);

    // Call the Edge Function
    console.log('Calling Edge Function...');
    const { data, error } = await supabase.functions.invoke('transcribe-audio', {
      body: {
        audioData: base64Audio,
        mimeType: mimeType,
      },
    });

    console.log('Edge Function response:', { data, error });

    if (error) {
      console.error('Edge function error:', error);
      return {
        transcription: '',
        success: false,
        error: `Edge Function error: ${error.message || 'Unknown error'}`,
      };
    }

    if (!data) {
      return {
        transcription: '',
        success: false,
        error: 'No data returned from transcription service',
      };
    }

    return {
      transcription: data.transcription || '',
      success: data.success || false,
      error: data.error || (data.success ? null : 'Transcription returned no text'),
    };
  } catch (error) {
    console.error('Error transcribing audio:', error);
    return {
      transcription: '',
      success: false,
      error: `Transcription error: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Alternative method using FormData for direct file upload
 * This is more efficient for larger audio files
 */
export async function transcribeAudioFile(audioUri: string): Promise<TranscriptionResult> {
  try {
    // Create a blob from the audio URI
    const response = await fetch(audioUri);
    const audioBlob = await response.blob();
    
    // Create FormData
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.wav');

    // Get the Edge Function URL
    const functionUrl = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/transcribe-audio`;
    
    // Call the Edge Function with FormData
    const transcriptionResponse = await fetch(functionUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY}`,
      },
      body: formData,
    });

    if (!transcriptionResponse.ok) {
      const errorText = await transcriptionResponse.text();
      console.error('Transcription request failed:', errorText);
      return {
        transcription: '',
        success: false,
        error: `Request failed with status ${transcriptionResponse.status}`,
      };
    }

    const result = await transcriptionResponse.json();
    
    return {
      transcription: result.transcription || '',
      success: result.success || false,
      error: result.error,
    };
  } catch (error) {
    console.error('Error transcribing audio file:', error);
    return {
      transcription: '',
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}