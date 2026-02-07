import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
} from 'react-native';
import { Audio } from 'expo-av';
import { useAuth } from '../../contexts/AuthContext';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Colors, theme } from '../../constants/Colors';
import { Mic, Play, Square, ChevronDown, Clock, X, CircleCheck as CheckCircle, SkipForward, ArrowLeft, Pause, CreditCard as Edit3, Plus, RotateCcw, Trash2 } from 'lucide-react-native';
import { Prompt, Response } from '../../types/database';
import { transcribeAudio } from '../../utils/audioUtils';
import { supabase } from '../../lib/supabase';
import {
  Modal,
  TextInput,
} from 'react-native';

const samplePrompts = [
  {
    topic_category: 'Early Life & Family',
    prompt_text: "What's the first smell that takes you back to childhood? Walk me through that memory and tell me what made it so special.",
    prompt_order: 1,
    status: 'pending' as const,
  },
  {
    topic_category: 'Relationships',
    prompt_text: "Tell me about someone who believed in you before you believed in yourself. How did they show their faith in you?",
    prompt_order: 2,
    status: 'pending' as const,
  },
  {
    topic_category: 'Growth & Milestones',
    prompt_text: "Describe a decision that seemed small at the time but changed everything. What were you thinking in that moment?",



    
    prompt_order: 3,
    status: 'pending' as const,
  },
  {
    topic_category: 'Early Life & Family',
    prompt_text: "What family story or trait skipped a generation and landed on you? How do you see it playing out in your life?",
    prompt_order: 4,
    status: 'pending' as const,
  },
  {
    topic_category: 'Reflections & Wisdom',
    prompt_text: "What would your 10-year-old self be most surprised to learn about your life now?",
    prompt_order: 5,
    status: 'pending' as const,
  },
  {
    topic_category: 'Early Life & Family',
    prompt_text: "Describe your most memorable meal and who you shared it with. What made it so special?",
    prompt_order: 6,
    status: 'pending' as const,
  },
  {
    topic_category: 'Reflections & Wisdom',
    prompt_text: "What's a piece of advice you ignored that you wish you'd followed? What happened instead?",
    prompt_order: 7,
    status: 'pending' as const,
  },
  {
    topic_category: 'Moments of Joy',
    prompt_text: "Tell me about a time you laughed until you cried. What was so funny?",
    prompt_order: 8,
    status: 'pending' as const,
  },
];

const additionalPrompts = [ ];

const morePrompts = [ ];

type FilterType = 'all' | 'pending' | 'answered';

const allTopics = [
  'Early Life & Family',
  'Relationships', 
  'Growth & Milestones',
  'Reflections & Wisdom',
  'Moments of Joy',
  'Hobbies & Interests',
  'Travel & Adventure'
];

export default function InterviewScreen() {
  const { user, profile, loading: authLoading } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams();
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [selectedPrompt, setSelectedPrompt] = useState<Prompt | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [permissionResponse, requestPermission] = Audio.usePermissions();
  const [responses, setResponses] = useState<any[]>([]);
  const [promptsLoading, setPromptsLoading] = useState(true);
  const [managementModal, setManagementModal] = useState<{ visible: boolean; prompt: Prompt | null; response: any }>({
    visible: false,
    prompt: null,
    response: null,
  });
  const [editedText, setEditedText] = useState('');
  const [isAddingMore, setIsAddingMore] = useState(false);
  const [isAnsweringAgain, setIsAnsweringAgain] = useState(false);
  const [activeTopicFilter, setActiveTopicFilter] = useState<string>('Early Life & Family');
  const [currentPromptSet, setCurrentPromptSet] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [scrollViewRef, setScrollViewRef] = useState<ScrollView | null>(null);
  const [generatingPrompts, setGeneratingPrompts] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Early Life & Family');

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!user && !authLoading) {
      router.replace('/auth');
    }
  }, [user, authLoading]);

  // Handle reset parameter to return to prompt list
  useEffect(() => {
    if (params.reset === 'true') {
      setSelectedPrompt(null);
      setCurrentAction(null);
      // Scroll to top when returning to prompt list
      if (scrollViewRef) {
        scrollViewRef.scrollTo({ y: 0, animated: true });
      }
      // Clear the parameter
      router.setParams({ reset: undefined });
    }
  }, [params.reset]);

  useEffect(() => {
    if (user && !authLoading) {
      fetchPrompts();
      fetchResponses();
    }
  }, [user, authLoading, selectedPrompt]);

  const fetchPrompts = async () => {
    setPromptsLoading(true);
    try {
      // Get existing prompts from database
      const { data: existingPrompts } = await supabase
        .from('prompts')
        .select('*')
        .eq('user_id', user?.id)
        .order('prompt_order', { ascending: true });

      if (existingPrompts && existingPrompts.length > 0) {
        setPrompts(existingPrompts);
      } else {
        // Generate initial prompts if none exist
        const newPrompts = await generateInitialPrompts();
        if (newPrompts && newPrompts.length > 0) {
          setPrompts(newPrompts);
        }
      }
    } catch (error) {
      console.error('Error fetching prompts:', error);
    } finally {
      setPromptsLoading(false);
    }
  };

  const generateInitialPrompts = async () => {
    // Ensure user exists before generating prompts
    if (!user) {
      console.log('Cannot generate prompts: user not available');
      return [];
    }

    setGeneratingPrompts(true);
    try {
      // Try to generate prompts using OpenAI via Edge Function
      const { data, error } = await supabase.functions.invoke('generate-prompts', {
        body: {
          userId: user.id,
          topicCategory: 'Early Life & Family',
          count: 5,
          existingPromptCount: 0,
        },
      });

      if (error || !data?.success || !data?.prompts) {
        console.warn('Edge Function not available, using fallback prompts');
        // Use fallback prompts
        const fallbackPrompts = samplePrompts.slice(0, 5).map(prompt => ({
          ...prompt,
          id: `fallback-${prompt.prompt_order}`,
          user_id: user.id,
          created_at: new Date().toISOString(),
        }));

        // Insert fallback prompts into database
        const { data: insertedPrompts, error: insertError } = await supabase
          .from('prompts')
          .insert(fallbackPrompts)
          .select()
          .order('prompt_order', { ascending: true });

        if (insertError) {
          console.error('Error inserting fallback prompts:', insertError);
          return [];
        }

        return insertedPrompts || [];
      }

      // Insert generated prompts into database
      const { data: insertedPrompts, error: insertError } = await supabase
        .from('prompts')
        .insert(data.prompts)
        .select()
        .order('prompt_order', { ascending: true });

      if (insertError) {
        console.error('Error inserting generated prompts:', insertError);
        return [];
      }

      return insertedPrompts || [];
    } catch (error) {
      console.error('Error generating initial prompts:', error);
      return [];
    } finally {
      setGeneratingPrompts(false);
    }
  };

  const generatePromptsForCategory = async (category: string) => {
    if (!user || generatingPrompts) return [];

    setGeneratingPrompts(true);
    try {
      // Get current prompt count for this category to determine order
      const { data: existingPrompts } = await supabase
        .from('prompts')
        .select('prompt_order')
        .eq('user_id', user.id)
        .eq('topic_category', category)
        .order('prompt_order', { ascending: false })
        .limit(1);

      const existingCount = existingPrompts?.length ? existingPrompts[0].prompt_order : 0;

      // Try to generate new prompts using OpenAI
      const { data, error } = await supabase.functions.invoke('generate-prompts', {
        body: {
          userId: user.id,
          topicCategory: category,
          count: 5,
          existingPromptCount: existingCount,
        },
      });

      if (error || !data?.success || !data?.prompts) {
        console.warn('Edge Function not available, using fallback prompts');
        // Use fallback prompts based on current set
        let fallbackSet = [];
        if (currentPromptSet === 0) {
          fallbackSet = additionalPrompts.slice(0, 5);
        } else {
          fallbackSet = morePrompts.slice(0, 5);
        }

        const fallbackPrompts = fallbackSet.map((prompt, index) => ({
          ...prompt,
          id: `fallback-${existingCount + index + 1}`,
          user_id: user.id,
          prompt_order: existingCount + index + 1,
          created_at: new Date().toISOString(),
        }));

        // Insert fallback prompts into database
        const { data: insertedPrompts, error: insertError } = await supabase
          .from('prompts')
          .insert(fallbackPrompts)
          .select()
          .order('prompt_order', { ascending: true });

        if (insertError) {
          console.error('Error inserting fallback prompts:', insertError);
          return [];
        }

        return insertedPrompts || [];
      }

      // Insert generated prompts into database
      const { data: insertedPrompts, error: insertError } = await supabase
        .from('prompts')
        .insert(data.prompts)
        .select()
        .order('prompt_order', { ascending: true });

      if (insertError) {
        console.error('Error inserting generated prompts:', insertError);
        return [];
      }

      return insertedPrompts || [];
    } catch (error) {
      console.error('Error generating prompts for category:', error);
      return [];
    } finally {
      setGeneratingPrompts(false);
    }
  };

  const getTopicCounts = (topic: string) => {
    const topicPrompts = prompts.filter(p => p.topic_category === topic);
    const pending = topicPrompts.filter(p => p.status === 'pending').length;
    const answered = topicPrompts.filter(p => p.status === 'answered').length;
    return { pending, answered };
  };

  const loadMorePrompts = async () => {
    if (isLoadingMore || generatingPrompts) return;
    
    setIsLoadingMore(true);
    try {
      // Generate more prompts for the current category
      const category = activeTopicFilter;
      const newPrompts = await generatePromptsForCategory(category);

      if (newPrompts && newPrompts.length > 0) {
        setPrompts(prev => [...prev, ...newPrompts]);
      }
    } catch (error) {
      console.error('Error loading more prompts:', error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const fetchResponses = async () => {
    try {
      const { data, error } = await supabase
        .from('responses')
        .select('*')
        .eq('user_id', user?.id);

      if (error) {
        console.error('Error fetching responses:', error);
        return;
      }

      setResponses(data || []);
    } catch (error) {
      console.error('Error fetching responses:', error);
    }
  };

  
  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const paddingToBottom = 100;
    const nearBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;
    
    if (nearBottom && !isLoadingMore && currentPromptSet < 2) {
      loadMorePrompts();
    }
  };

const [responseIdToUpdate, setResponseIdToUpdate] = useState<string | null>(null);  
const [currentAction, setCurrentAction] = useState<string | null>(null);
  
const handleAddMore = () => {
  // Set the action explicitly
  setCurrentAction('add_more');
  setSelectedPrompt(managementModal.prompt);
  closeManagementModal();
};
  
  // B. REVISED handleRecord
const handleRecord = async () => {
    if (!selectedPrompt) {
      Alert.alert('Select a Prompt', 'Please choose a prompt to answer first.');
      return;
    }
  
    // Check if we have permission to record
    if (Platform.OS !== 'web' && !permissionResponse?.granted) {
      const permission = await requestPermission();
      if (!permission.granted) {
        Alert.alert('Permission Required', 'Please allow microphone access to record your responses.');
        return;
      }
    }
  
    if (isRecording) {
      // Stop recording
      setIsRecording(false);
      await stopRecording();
    } else {
      // Start recording
      await startRecording();
    }
};

  const startRecording = async () => {
    try {
      if (Platform.OS === 'web') {
        // For web, we'll simulate recording for now
        setIsRecording(true);
        return;
      }

      // Configure audio mode for recording
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      
      setRecording(recording);
      setIsRecording(true);
    } catch (error) {
      console.error('Failed to start recording:', error);
      Alert.alert('Error', 'Failed to start recording. Please try again.');
    }
  };

// C. REVISED stopRecording
const stopRecording = async () => {
  try {
    if (Platform.OS === 'web') {
      await saveResponse(null, currentAction); // Pass currentAction
      return;
    }

    if (!recording) {
      Alert.alert('Error', 'No active recording found.');
      return;
    }

    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    setRecording(null);

    if (uri) {
      await saveResponse(uri, currentAction); // Pass currentAction
    } else {
      Alert.alert('Error', 'Failed to get recording. Please try again.');
    }
  } catch (error) {
    console.error('Failed to stop recording:', error);
    Alert.alert('Error', 'Failed to stop recording. Please try again.');
  }
};

// D. REVISED saveResponse (this is the most important part)
const saveResponse = async (audioUri: string | null) => {
    if (!selectedPrompt) return;

    if (!audioUri) {
        Alert.alert('Error', 'No audio recording found. Please try recording again.');
        return;
    }


    try {
        const transcriptionResult = await transcribeAudio(audioUri);
        
        if (!transcriptionResult.success || !transcriptionResult.transcription) {
            console.error('Transcription failed:', transcriptionResult.error);
            Alert.alert('Transcription Failed', `Unable to transcribe your audio: ${transcriptionResult.error || 'Unknown error'}. Please try recording again.`);
            return;
        }
        
        const newTranscription = transcriptionResult.transcription;

        switch (currentAction) {
            case 'answer_again':
                // Replace the existing transcription with the new one.
                const { error: updateError } = await supabase
                    .from('responses')
                    .update({ transcription: newTranscription })
                    .eq('prompt_id', selectedPrompt.id);

                if (updateError) {
                    console.error('Error updating response:', updateError);
                    Alert.alert('Error', 'Failed to replace your story. Please try again.');
                    return;
                }
                Alert.alert('Success', 'Your story has been replaced!');
                break;

            case 'add_more':
                const { data: existingResponse, error: fetchAddMoreError } = await supabase
                    .from('responses')
                    .select('transcription, id')
                    .eq('prompt_id', selectedPrompt.id)
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .single();

                if (fetchAddMoreError || !existingResponse) {
                    Alert.alert('Error', 'Failed to find an existing response to update.');
                    return;
                }

                const finalTranscription = `${existingResponse.transcription}\n\n${newTranscription}`;

                const { error: updateMoreError } = await supabase
                    .from('responses')
                    .update({ transcription: finalTranscription })
                    .eq('id', existingResponse.id);

                if (updateMoreError) {
                    Alert.alert('Error', 'Failed to add to your response. Please try again.');
                    return;
                }
                Alert.alert('Success', 'Additional content added to your story!');
                break;

            case 'new_answer':
            default:
                const { error: insertError } = await supabase
                    .from('responses')
                    .insert({
                        prompt_id: selectedPrompt.id,
                        user_id: user?.id!,
                        audio_url: null,
                        transcription: newTranscription,
                    });

                if (insertError) {
                    Alert.alert('Error', 'Failed to save your response. Please try again.');
                    return;
                }
                
                await supabase
                    .from('prompts')
                    .update({ status: 'answered' })
                    .eq('id', selectedPrompt.id);
                
                Alert.alert('Success', 'Your story has been transcribed and saved!');
                break;
        }
        
        setSelectedPrompt(null);
        setCurrentAction(null);
        await fetchResponses();

    } catch (error) {
        Alert.alert('Error', `Failed to process your response: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.`);
    }
};


  const handleSkip = async () => {
    if (!selectedPrompt) return;

    try {
      // Return prompt to pending status (removing skip functionality)
      const { error } = await supabase
        .from('prompts')
        .update({ status: 'pending' })
        .eq('id', selectedPrompt.id);

      if (error) {
        console.error('Error updating prompt:', error);
        Alert.alert('Error', 'Failed to update prompt. Please try again.');
        return;
      }

      // Update local state
      setPrompts(prev => prev.map(p => 
        p.id === selectedPrompt.id ? { ...p, status: 'pending' } : p
      ));
      
      setSelectedPrompt(null);
      Alert.alert('Saved', 'Prompt has been saved for later.');
    } catch (error) {
      console.error('Error updating prompt:', error);
      Alert.alert('Error', 'Failed to update prompt. Please try again.');
    }
  };

  const openManagementModal = async (prompt: any) => {
    try {
      // Fetch the most recent response for this prompt (latest ID)
      const { data: freshResponses, error } = await supabase
        .from('responses')
        .select('*')
        .eq('user_id', user?.id)
        .eq('prompt_id', prompt.id)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) {
        Alert.alert('Error', 'Failed to load response data. Please try again.');
        return;
      }

      const response = freshResponses?.[0] || null;
      setManagementModal({ visible: true, prompt, response });
      setEditedText(response?.transcription || '');
    } catch (error) {
      Alert.alert('Error', 'Failed to load response data. Please try again.');
    }
  };

  const closeManagementModal = () => {
    setManagementModal({ visible: false, prompt: null, response: null });
    setEditedText('');
    setIsAddingMore(false);
    setIsAnsweringAgain(false);
  };

  const handleDeleteAnswer = async () => {
    if (!managementModal.response) return;

    Alert.alert(
      'Delete Answer',
      'Are you sure you want to delete this answer? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete the response
              await supabase
                .from('responses')
                .delete()
                .eq('id', managementModal.response.id);

              // Mark prompt as pending
              await supabase
                .from('prompts')
                .update({ status: 'pending' })
                .eq('id', managementModal.prompt!.id);

              // Update local state
              setPrompts(prev => prev.map(p => 
                p.id === managementModal.prompt!.id ? { ...p, status: 'pending' } : p
              ));
              
              await fetchResponses();
              closeManagementModal();
              Alert.alert('Success', 'Answer deleted successfully.');
            } catch (error) {
              console.error('Error deleting answer:', error);
              Alert.alert('Error', 'Failed to delete answer. Please try again.');
            }
          }
        }
      ]
    );
  };

  const handleSaveEdit = async () => {
    if (!managementModal.response || !editedText.trim()) return;

    try {
      await supabase
        .from('responses')
        .update({ transcription: editedText.trim() })
        .eq('id', managementModal.response.id);

      await fetchResponses();
      closeManagementModal();
      Alert.alert('Success', 'Answer updated successfully.');
    } catch (error) {
      console.error('Error updating answer:', error);
      Alert.alert('Error', 'Failed to update answer. Please try again.');
    }
  };

const prepareForRecording = (prompt, action) => {
  setSelectedPrompt(prompt);
  setCurrentAction(action);
  closeManagementModal();
};
  
const handleAnswerAgain = () => {
  Alert.alert(
    'Answer Again',
    'This will replace your current answer with a new recording. Continue?',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Continue',
        onPress: () => {
          // Pass the prompt and the action to a new function that handles the start of recording
          prepareForRecording(managementModal.prompt, 'answer_again');
        }
      }
    ]
  );
};

  // Update management modal data when responses change
  useEffect(() => {
    if (managementModal.visible && managementModal.prompt) {
      const updatedResponse = responses.find(r => r.prompt_id === managementModal.prompt!.id);
      if (updatedResponse && updatedResponse.transcription !== managementModal.response?.transcription) {
        setManagementModal(prev => ({ ...prev, response: updatedResponse }));
        setEditedText(updatedResponse.transcription || '');
      }
    }
  }, [responses, managementModal.visible, managementModal.prompt]);

  const getPromptStatus = (promptId: string) => {
    const prompt = prompts.find(p => p.id === promptId);
    return prompt?.status || 'pending';
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'answered':
        return <CheckCircle size={20} color={Colors.success[500]} strokeWidth={2} />;
      default:
        return <Clock size={20} color={Colors.neutral[400]} strokeWidth={2} />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'answered':
        return 'Answered';
      default:
        return 'Pending';
    }
  };

  if (authLoading || promptsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>
          {generatingPrompts ? 'Generating your prompts...' : 'Loading your interview...'}
        </Text>
      </View>
    );
  }

  if (!user) {
    return null;
  }

  const pendingPrompts = prompts.filter(p => p.status === 'pending');
  const answeredCount = prompts.filter(p => p.status === 'answered').length;

  const getFilteredPrompts = () => {
    let filtered = prompts;
    
    // Only show pending prompts
    filtered = filtered.filter(p => p.status === 'pending');
    
    // Filter by topic category
    filtered = filtered.filter(p => p.topic_category === activeTopicFilter);
    
    // Randomize order for better variety
    filtered = [...filtered].sort(() => Math.random() - 0.5);
    
    return filtered;
  };

  const filteredPrompts = getFilteredPrompts();

  return (
    <View style={styles.container}>
      {selectedPrompt ? (
        // Recording Mode
        <ScrollView style={styles.recordingScrollView} contentContainerStyle={styles.recordingContent}>
          <View style={styles.recordingSection}>
            <View style={styles.backButtonContainer}>
              <TouchableOpacity 
                style={styles.backButton}
                onPress={() => setSelectedPrompt(null)}
              >
                <ArrowLeft size={28} color={Colors.neutral[600]} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            <Text style={styles.recordingHeader}>Talk to me...</Text>

            <View style={styles.selectedPromptCard}>
              <Text style={styles.selectedCategory}>{selectedPrompt.topic_category}</Text>
              <Text style={styles.selectedPromptText}>{selectedPrompt.prompt_text}</Text>
            </View>

            <View style={styles.controls}>
              <TouchableOpacity 
                style={[styles.recordButton, isRecording && styles.recordingButton]}
                onPress={handleRecord}
              >
                {isRecording ? (
                  <Pause size={32} color="white" strokeWidth={2} />
                ) : (
                  <Mic size={32} color="white" strokeWidth={2} />
                )}
              </TouchableOpacity>
              
              <Text style={styles.recordingText}>
                {isRecording ? 'Tap to stop recording' : 'Tap to start recording'}
              </Text>
            </View>

            <View style={styles.recordingActions}>
              <TouchableOpacity style={styles.skipButton} onPress={handleSkip}>
                <Clock size={20} color={Colors.neutral[500]} strokeWidth={2} />
                <Text style={styles.skipText}>Save for later</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      ) : (
        // Prompt Selection Mode
        <ScrollView 
          ref={setScrollViewRef}
          style={styles.mainScrollView}
          contentContainerStyle={styles.mainScrollContent}
          onScroll={handleScroll}
          scrollEventThrottle={400}
          stickyHeaderIndices={[2]} // Make the filter container sticky (index 2: header, sectionTitle, filters)
        >
          {/* Scrollable Header */}
          <View style={styles.header}>
            <Text style={styles.greeting}>Hello, {profile?.first_name}!</Text>
            <Text style={styles.subtitle}>
              {answeredCount > 0 
                ? `You've shared ${answeredCount} ${answeredCount === 1 ? 'memory' : 'memories'} so far`
                : 'Choose a prompt below to start sharing your memories'
              }
            </Text>
          </View>

          {/* Scrollable Section Title */}
          <View style={styles.sectionTitleContainer}>
            <Text style={styles.sectionTitle}>Choose a Memory to Share</Text>
          </View>

          {/* Sticky Filter Container */}
          <View style={styles.stickyFilterContainer}>
            {/* Topic Filter */}
            <View style={styles.topicFilterContainer}>
              <Text style={styles.topicFilterLabel}>Filter by Topic</Text>
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false}
                style={styles.topicFilterScroll}
                contentContainerStyle={styles.topicFilterContent}
              >
                {allTopics.map((topic) => (
                  <TouchableOpacity
                    key={topic}
                    key={topic}
                    style={[
                      styles.topicFilterButton,
                      activeTopicFilter === topic && styles.activeTopicFilterButton
                    ]}
                    onPress={() => setActiveTopicFilter(topic)}
                  >
                    {(() => {
                      const counts = getTopicCounts(topic);
                      return (
                        <>
                    <Text style={[
                      styles.topicFilterButtonText,
                      activeTopicFilter === topic && styles.activeTopicFilterText
                    ]}>
                      {topic}
                          {counts.pending > 0 && (
                            <View style={styles.pendingBadgeCorner}>
                              <Text style={styles.badgeText}>{counts.pending}</Text>
                            </View>
                          )}
                          {counts.answered > 0 && (
                            <View style={styles.answeredBadgeCorner}>
                              <Text style={styles.badgeText}>{counts.answered}</Text>
                            </View>
                          )}
                    </Text>
                        </>
                      );
                    })()}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>

          {/* Prompts Content */}
          <View style={styles.promptsContainer}>
            {filteredPrompts.length === 0 ? (
              <View style={styles.emptyFilterState}>
                <Text style={styles.emptyFilterTitle}>
                  No pending prompts in {activeTopicFilter}
                </Text>
                <Text style={styles.emptyFilterText}>
                  All prompts in this category have been answered. Try selecting a different topic or check back later for new prompts.
                </Text>
              </View>
            ) : (
              filteredPrompts.map((prompt) => (
                <TouchableOpacity
                  key={prompt.id}
                  style={[
                    styles.promptCard,
                    prompt.status === 'answered' && styles.answeredCard,
                  ]}
                  onPress={() => {
                    if (prompt.status === 'pending') {
                      // Set the action for a brand new answer
                      setCurrentAction('new_answer');
                      setSelectedPrompt(prompt);
                    } else if (prompt.status === 'answered') {
                      openManagementModal(prompt);
                    }
                  }}
                >
                 <View style={styles.promptHeader}>
                  <Text style={styles.promptCategory}>{prompt.topic_category}</Text>
                 </View>
                
                <Text style={[
                  styles.promptText,
                ]}>
                  {prompt.prompt_text}
                </Text>
              </TouchableOpacity>
              ))
            )}

            {isLoadingMore && (
              <View style={styles.loadingMoreContainer}>
                <Text style={styles.loadingMoreText}>Loading more prompts...</Text>
              </View>
            )}

            {prompts.filter(p => p.status === 'pending').length === 0 && (
              <View style={styles.completionContainer}>
                <CheckCircle size={48} color={Colors.success[500]} strokeWidth={2} />
                <Text style={styles.completionTitle}>All prompts completed!</Text>
                <Text style={styles.completionText}>
                  Great job! Check the Stories tab to see your captured memories transformed into beautiful chapters.
                </Text>
                <TouchableOpacity 
                  style={styles.storiesButton}
                  onPress={() => router.push('/(tabs)/stories')}
                >
                  <Text style={styles.storiesButtonText}>View My Stories</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      {/* Management Modal */}
      <Modal
        visible={managementModal.visible}
        animationType="slide"
        onRequestClose={closeManagementModal}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Manage Answer</Text>
            <TouchableOpacity 
              style={styles.closeButton}
              onPress={closeManagementModal}
            >
              <X size={24} color={Colors.neutral[600]} strokeWidth={2} />
            </TouchableOpacity>
          </View>
          
          {managementModal.prompt && (
            <ScrollView style={styles.modalContent}>
              <View style={styles.promptDisplay}>
                <Text style={styles.promptCategoryModal}>{managementModal.prompt.topic_category}</Text>
                <Text style={styles.promptTextModal}>{managementModal.prompt.prompt_text}</Text>
              </View>

              <View style={styles.answerSection}>
                <Text style={styles.answerLabel}>Your Answer</Text>
                <TextInput
                  style={styles.answerInput}
                  value={editedText}
                  onChangeText={setEditedText}
                  placeholder="Your answer will appear here..."
                  placeholderTextColor={Colors.neutral[400]}
                  multiline
                />
                
                <TouchableOpacity style={styles.saveEditButton} onPress={handleSaveEdit}>
                  <Edit3 size={16} color="white" strokeWidth={2} />
                  <Text style={styles.saveEditText}>Save Changes</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.actionButtons}>
                <TouchableOpacity style={styles.actionButton} onPress={handleAddMore}>
                  <Plus size={20} color={Colors.neutral[700]} strokeWidth={2} />
                  <Text style={styles.actionButtonText}>Record More</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionButton} onPress={handleAnswerAgain}>
                  <RotateCcw size={20} color={Colors.neutral[700]} strokeWidth={2} />
                  <Text style={styles.actionButtonText}>Answer Again</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.actionButton, styles.deleteButton]} 
                  onPress={handleDeleteAnswer}
                >
                  <Trash2 size={20} color={Colors.error[600]} strokeWidth={2} />
                  <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Delete Answer</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary[50],
    paddingTop: 60,
  },
  mainScrollView: {
    flex: 1,
  },
  mainScrollContent: {
    flexGrow: 1,
  },
  header: {
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  sectionTitleContainer: {
    paddingHorizontal: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  stickyFilterContainer: {
    backgroundColor: Colors.primary[50],
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral[200],
  },
  promptsContainer: {
    padding: theme.spacing.lg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.primary[50],
  },
  loadingText: {
    ...theme.typography.body,
    color: Colors.neutral[600],
  },
  greeting: {
    ...theme.typography.title1,
    color: Colors.primary[800],
    marginBottom: theme.spacing.sm,
  },
  subtitle: {
    ...theme.typography.body,
    color: Colors.neutral[600],
  },
  recordingScrollView: {
    flex: 1,
  },
  recordingContent: {
    padding: theme.spacing.lg,
  },
  sectionTitle: {
    ...theme.typography.title2,
    color: Colors.primary[800],
  },
  promptCard: {
    backgroundColor: 'white',
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  answeredCard: {
    backgroundColor: Colors.success[50],
    borderColor: Colors.success[200],
  },
  promptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  promptCategory: {
    ...theme.typography.caption,
    color: Colors.secondary[600],
    fontWeight: '600',
    flex: 1,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusText: {
    ...theme.typography.caption,
    color: Colors.neutral[500],
    marginLeft: theme.spacing.xs,
    fontWeight: '500',
  },
  answeredText: {
    color: Colors.success[600],
  },
  promptText: {
    ...theme.typography.body,
    color: Colors.neutral[800],
    lineHeight: 27,
    marginBottom: theme.spacing.md,
  },
  disabledText: {
    color: Colors.neutral[500],
  },
  tapToAnswer: {
    ...theme.typography.caption,
    color: Colors.secondary[600],
    fontWeight: '600',
  },
  tapToManage: {
    ...theme.typography.caption,
    color: Colors.success[600],
    fontWeight: '600',
  },
  promptFooter: {
    alignItems: 'center',
  },
  recordingSection: {
    // Remove flex: 1 since it's now in a ScrollView
  },
  selectedPromptCard: {
    backgroundColor: 'white',
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.xl,
    marginBottom: theme.spacing.xl,
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    borderWidth: 2,
    borderColor: Colors.secondary[200],
  },
  selectedCategory: {
    ...theme.typography.caption,
    color: Colors.secondary[600],
    fontWeight: '600',
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  recordingHeader: {
    ...theme.typography.title1,
    color: Colors.primary[800],
    fontWeight: '700',
    marginBottom: theme.spacing.lg,
    textAlign: 'center',
  },
  selectedPromptText: {
    ...theme.typography.bodyLarge,
    color: Colors.neutral[800],
    lineHeight: 30,
    textAlign: 'center',
  },
  controls: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  recordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.accent[500],
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  recordingButton: {
    backgroundColor: Colors.error[500],
    transform: [{ scale: 1.1 }],
  },
  recordingText: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    textAlign: 'center',
  },
  recordingActions: {
    alignItems: 'center',
  },
  skipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
  },
  skipText: {
    ...theme.typography.body,
    color: Colors.neutral[500],
    marginLeft: theme.spacing.sm,
  },
  completionContainer: {
    alignItems: 'center',
    padding: theme.spacing.xl,
    marginTop: theme.spacing.xl,
  },
  completionTitle: {
    ...theme.typography.title1,
    color: Colors.primary[800],
    textAlign: 'center',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  completionText: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    textAlign: 'center',
    lineHeight: 27,
    marginBottom: theme.spacing.xl,
  },
  storiesButton: {
    backgroundColor: Colors.secondary[600],
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.lg,
  },
  storiesButtonText: {
    ...theme.typography.title3,
    color: 'white',
    fontWeight: '600',
  },
  manageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.sm,
    backgroundColor: Colors.neutral[100],
    borderRadius: theme.borderRadius.sm,
  },
  manageButtonText: {
    ...theme.typography.caption,
    color: Colors.neutral[600],
    marginLeft: theme.spacing.xs,
    fontWeight: '500',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'white',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    paddingTop: theme.spacing.xxl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral[200],
  },
  modalTitle: {
    ...theme.typography.title2,
    color: Colors.primary[800],
  },
  closeButton: {
    padding: theme.spacing.sm,
  },
  modalContent: {
    flex: 1,
    padding: theme.spacing.lg,
  },
  promptDisplay: {
    backgroundColor: Colors.primary[50],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
  },
  promptCategoryModal: {
    ...theme.typography.caption,
    color: Colors.secondary[600],
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
  },
  promptTextModal: {
    ...theme.typography.body,
    color: Colors.neutral[800],
    lineHeight: 27,
  },
  answerSection: {
    marginBottom: theme.spacing.xl,
  },
  answerLabel: {
    ...theme.typography.title3,
    color: Colors.primary[800],
    marginBottom: theme.spacing.md,
  },
  answerInput: {
    ...theme.typography.body,
    borderWidth: 2,
    borderColor: Colors.neutral[200],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    minHeight: 120,
    textAlignVertical: 'top',
    color: Colors.neutral[800],
    marginBottom: theme.spacing.md,
  },
  saveEditButton: {
    backgroundColor: Colors.primary[600],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveEditText: {
    ...theme.typography.body,
    color: 'white',
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
  actionButtons: {
    gap: theme.spacing.md,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    backgroundColor: Colors.neutral[100],
    borderWidth: 1,
    borderColor: Colors.neutral[200],
  },
  actionButtonText: {
    ...theme.typography.body,
    color: Colors.neutral[700],
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
  deleteButton: {
    backgroundColor: Colors.error[50],
    borderColor: Colors.error[200],
  },
  deleteButtonText: {
    color: Colors.error[600],
  },
  emptyFilterState: {
    alignItems: 'center',
    padding: theme.spacing.xl,
    marginTop: theme.spacing.lg,
  },
  emptyFilterTitle: {
    ...theme.typography.title2,
    color: Colors.neutral[600],
    marginBottom: theme.spacing.sm,
  },
  emptyFilterText: {
    ...theme.typography.body,
    color: Colors.neutral[500],
    textAlign: 'center',
  },
  backButtonContainer: {
    marginBottom: theme.spacing.lg,
  },
  backButton: {
    padding: theme.spacing.sm,
  },
  loadingMoreContainer: {
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  loadingMoreText: {
    ...theme.typography.caption,
    color: Colors.neutral[500],
  },
  topicFilterContainer: {
    marginBottom: theme.spacing.md,
  },
  topicFilterLabel: {
    ...theme.typography.title3,
    color: Colors.primary[800],
    marginBottom: theme.spacing.md,
  },
  topicFilterScroll: {
    flexGrow: 0,
  },
  topicFilterContent: {
    paddingHorizontal: theme.spacing.xs,
  },
  topicFilterButton: {
    position: 'relative',
    backgroundColor: 'white',
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginHorizontal: theme.spacing.xs,
    borderWidth: 1,
    borderColor: Colors.neutral[200],
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  activeTopicFilterButton: {
    backgroundColor: Colors.secondary[600],
    borderColor: Colors.secondary[600],
  },
  topicFilterButtonText: {
    ...theme.typography.caption,
    color: Colors.neutral[700],
    fontWeight: '500',
  },
  activeTopicFilterText: {
    color: 'white',
    fontWeight: '600',
  },
  pendingBadgeCorner: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: Colors.error[500],
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xs,
    borderWidth: 2,
    borderColor: 'white',
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  answeredBadgeCorner: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: Colors.success[500],
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.xs,
    borderWidth: 2,
    borderColor: 'white',
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  answeredBadgeOffset: {
    right: 20,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'white',
  },
});