import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  RefreshControl,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { Colors, theme } from '../../constants/Colors';
import { Book, CreditCard as Edit3, X, Check, Trash2, Grid3x3 as Grid, List, ChevronDown, ChevronRight, Plus, Sparkles, Clock, CircleCheck as CheckCircle, FileText, Users } from 'lucide-react-native';
import { Pencil } from 'lucide-react-native';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';

interface Chapter {
  id: string;
  title: string;
  content: string;
  topic_category: string;
  status: 'draft' | 'published';
  reading_time_minutes: number;
  created_at: string;
  updated_at: string;
}

interface AnsweredPrompt {
  id: string;
  prompt_text: string;
  topic_category: string;
  created_at: string;
  response: {
    id: string;
    transcription: string;
    created_at: string;
  };
}

type ViewMode = 'stories' | 'topics';
type FilterType = 'all' | 'draft' | 'published';

export default function StoriesScreen() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [answeredPrompts, setAnsweredPrompts] = useState<AnsweredPrompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('stories');
  const [selectedPrompts, setSelectedPrompts] = useState<string[]>([]);
  const [expandedTopics, setExpandedTopics] = useState<string[]>([]);
  const [convertingToStory, setConvertingToStory] = useState(false);
  const [conversionModalVisible, setConversionModalVisible] = useState(false);
  const [storyTitle, setStoryTitle] = useState('');
  const [storyCategory, setStoryCategory] = useState('');

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!user && !loading) {
      router.replace('/auth');
    }
  }, [user, loading]);

  const getFilterCount = (filterType: FilterType): number => {
    if (filterType === 'all') return chapters.length;
    return chapters.filter(chapter => chapter.status === filterType).length;
  };

  const getFilteredChapters = (): Chapter[] => {
    if (filter === 'all') return chapters;
    return chapters.filter(chapter => chapter.status === filter);
  };

  useEffect(() => {
    if (user) {
      fetchChapters();
      fetchAnsweredPrompts();
    }
  }, [user]);

  const fetchChapters = async () => {
    try {
      const { data, error } = await supabase
        .from('chapters')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setChapters(data || []);
    } catch (error) {
      console.error('Error fetching chapters:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchAnsweredPrompts = async () => {
    try {
      const { data, error } = await supabase
        .from('prompts')
        .select(`
          id,
          prompt_text,
          topic_category,
          created_at,
          responses (
            id,
            transcription,
            created_at
          )
        `)
        .eq('user_id', user?.id)
        .eq('status', 'answered')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Transform data to include response details
      const promptsWithResponses = (data || [])
        .filter(prompt => prompt.responses && prompt.responses.length > 0)
        .map(prompt => ({
          ...prompt,
          response: prompt.responses[0], // Get the most recent response
        }));

      setAnsweredPrompts(promptsWithResponses as AnsweredPrompt[]);
    } catch (error) {
      console.error('Error fetching answered prompts:', error);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchChapters();
    fetchAnsweredPrompts();
  };

  const openChapter = (chapter: Chapter) => {
    setSelectedChapter(chapter);
    setEditTitle(chapter.title);
    setEditContent(chapter.content);
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setSelectedChapter(null);
    setIsEditing(false);
  };

  const saveChanges = async () => {
    if (!selectedChapter) return;

    try {
      const { error } = await supabase
        .from('chapters')
        .update({
          title: editTitle,
          content: editContent,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedChapter.id);

      if (error) throw error;

      // Update local state
      setChapters(prev => prev.map(chapter => 
        chapter.id === selectedChapter.id 
          ? { ...chapter, title: editTitle, content: editContent }
          : chapter
      ));

      setIsEditing(false);
      Alert.alert('Success', 'Story updated successfully!');
    } catch (error) {
      console.error('Error updating chapter:', error);
      Alert.alert('Error', 'Failed to update story');
    }
  };

  const publishChapter = async (chapterId: string) => {
    try {
      const { error } = await supabase
        .from('chapters')
        .update({ status: 'published' })
        .eq('id', chapterId);

      if (error) throw error;

      setChapters(prev => prev.map(chapter => 
        chapter.id === chapterId 
          ? { ...chapter, status: 'published' as const }
          : chapter
      ));

      // Close modal and return to stories list
      closeModal();
      Alert.alert('Success', 'Story published successfully!');
    } catch (error) {
      console.error('Error publishing chapter:', error);
      Alert.alert('Error', 'Failed to publish story');
    }
  };

  const deleteChapter = async (chapterId: string) => {
    Alert.alert(
      'Delete Story',
      'Are you sure you want to delete this story? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('chapters')
                .delete()
                .eq('id', chapterId);

              if (error) throw error;

              setChapters(prev => prev.filter(chapter => chapter.id !== chapterId));
            } catch (error) {
              console.error('Error deleting chapter:', error);
              Alert.alert('Error', 'Failed to delete story');
            }
          },
        },
      ]
    );
  };

  // Topic view functions
  const getTopicsWithPrompts = () => {
    const topicMap = new Map<string, AnsweredPrompt[]>();
    
    answeredPrompts.forEach(prompt => {
      const topic = prompt.topic_category;
      if (!topicMap.has(topic)) {
        topicMap.set(topic, []);
      }
      topicMap.get(topic)!.push(prompt);
    });

    return Array.from(topicMap.entries()).map(([topic, prompts]) => ({
      topic,
      prompts: prompts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
      count: prompts.length,
    }));
  };

  const toggleTopicExpansion = (topic: string) => {
    setExpandedTopics(prev => 
      prev.includes(topic) 
        ? prev.filter(t => t !== topic)
        : [...prev, topic]
    );
  };

  const togglePromptSelection = (promptId: string) => {
    setSelectedPrompts(prev => 
      prev.includes(promptId)
        ? prev.filter(id => id !== promptId)
        : [...prev, promptId]
    );
  };

  const selectAllPromptsInTopic = (prompts: AnsweredPrompt[]) => {
    const promptIds = prompts.map(p => p.id);
    const allSelected = promptIds.every(id => selectedPrompts.includes(id));
    
    if (allSelected) {
      setSelectedPrompts(prev => prev.filter(id => !promptIds.includes(id)));
    } else {
      setSelectedPrompts(prev => [...new Set([...prev, ...promptIds])]);
    }
  };

  const convertPromptsToStory = async () => {
    if (selectedPrompts.length === 0) return;

    // Get selected prompt data for preview
    const selectedPromptData = answeredPrompts.filter(p => 
      selectedPrompts.includes(p.id)
    );

    // Set default title and category
    if (selectedPrompts.length === 1) {
      const prompt = selectedPromptData[0];
      setStoryTitle(`My Memory: ${prompt.prompt_text.substring(0, 50)}...`);
      setStoryCategory(prompt.topic_category);
    } else {
      const topics = [...new Set(selectedPromptData.map(p => p.topic_category))];
      setStoryTitle(topics.length === 1 ? `${topics[0]} Memories` : 'My Life Stories Collection');
      setStoryCategory(topics[0] || 'Mixed Topics');
    }

    setConversionModalVisible(true);
  };

  const confirmConversion = async () => {
    if (!storyTitle.trim()) {
      Alert.alert('Missing Title', 'Please enter a title for your story.');
      return;
    }

    setConvertingToStory(true);

    try {
      // Call the generate-story Edge Function
      const { data, error } = await supabase.functions.invoke('generate-story', {
        body: {
          userId: user?.id!,
          selectedPromptIds: selectedPrompts,
          storyTitle: storyTitle,
          storyCategory: storyCategory,
        },
      });

      if (error) {
        console.error('Edge Function error:', error);
        throw new Error(`Failed to generate story: ${error.message || 'Unknown error'}`);
      }

      if (!data || !data.success) {
        console.error('Edge Function returned error:', data);
        throw new Error(`Story generation failed: ${data?.error || 'Unknown error from story service'}`);
      }

      const newChapter = data.chapter;

      // Update local chapters state
      setChapters(prev => [newChapter, ...prev]);

      // Clear selections
      setSelectedPrompts([]);
      setConversionModalVisible(false);
      setStoryTitle('');
      setStoryCategory('');

      Alert.alert(
        'Story Created!',
        `Your ${selectedPrompts.length === 1 ? 'memory' : 'memories'} ${selectedPrompts.length === 1 ? 'has' : 'have'} been transformed into a beautiful story chapter using AI.`,
        [
          { text: 'View Story', onPress: () => openChapter(newChapter) },
          { text: 'Continue', style: 'cancel' }
        ]
      );

    } catch (error) {
      console.error('Error converting prompts to story:', error);
      Alert.alert('Error', `Failed to create story: ${error instanceof Error ? error.message : 'Unknown error'}. Please try again.`);
    } finally {
      setConvertingToStory(false);
    }
  };

  const closeConversionModal = () => {
    setConversionModalVisible(false);
    setStoryTitle('');
    setStoryCategory('');
  };

  const SwipeableChapter = ({ chapter }: { chapter: Chapter }) => {
    const translateX = useSharedValue(0);
    const opacity = useSharedValue(1);

    const gesture = Gesture.Pan()
      .onUpdate((event) => {
        translateX.value = event.translationX;
      })
      .onEnd((event) => {
        const threshold = 100;
        
        if (event.translationX > threshold && chapter.status === 'draft') {
          // Swipe right to publish
          runOnJS(publishChapter)(chapter.id);
          translateX.value = withSpring(0);
        } else if (event.translationX < -threshold) {
          // Swipe left to delete
          runOnJS(deleteChapter)(chapter.id);
          translateX.value = withSpring(0);
        } else {
          translateX.value = withSpring(0);
        }
      });

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: translateX.value }],
      opacity: opacity.value,
    }));

    const backgroundStyle = useAnimatedStyle(() => {
      const showPublish = translateX.value > 50 && chapter.status === 'draft';
      const showDelete = translateX.value < -50;
      
      return {
        backgroundColor: showPublish ? '#10B981' : showDelete ? '#EF4444' : 'transparent',
        opacity: Math.abs(translateX.value) > 50 ? 0.8 : 0,
      };
    });

    return (
      <View style={styles.swipeContainer}>
        <Animated.View style={[styles.swipeBackground, backgroundStyle]} />
        <GestureDetector gesture={gesture}>
          <Animated.View style={animatedStyle}>
            <TouchableOpacity
              style={styles.chapterCard}
              onPress={() => openChapter(chapter)}
            >
              <View style={styles.chapterHeader}>
                <Text style={styles.chapterTitle} numberOfLines={2}>
                  {chapter.title}
                </Text>
                <View style={styles.statusContainer}>
                  <View style={[
                    styles.statusBadge,
                    chapter.status === 'published' ? styles.publishedBadge : styles.draftBadge
                  ]}>
                    <Text style={[
                      styles.statusText,
                      chapter.status === 'published' ? styles.publishedText : styles.draftText
                    ]}>
                      {chapter.status === 'published' ? 'Published' : 'Draft'}
                    </Text>
                  </View>
                </View>
              </View>
              <Text style={styles.chapterPreview} numberOfLines={3}>
                {chapter.content}
              </Text>
              <View style={styles.chapterMeta}>
                <Text style={styles.metaText}>
                  {chapter.reading_time_minutes} min read
                </Text>
                <Text style={styles.metaText}>
                  {new Date(chapter.created_at).toLocaleDateString()}
                </Text>
              </View>
            </TouchableOpacity>
          </Animated.View>
        </GestureDetector>
      </View>
    );
  };

  const filteredChapters = getFilteredChapters();
  const topicsWithPrompts = getTopicsWithPrompts();

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading your stories...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Stories</Text>
        <Text style={styles.subtitle}>
          {viewMode === 'stories' 
            ? `${chapters.length} ${chapters.length === 1 ? 'story' : 'stories'} created`
            : `${answeredPrompts.length} answered ${answeredPrompts.length === 1 ? 'prompt' : 'prompts'}`
          }
        </Text>
      </View>

      {/* View Mode Toggle */}
      <View style={styles.viewModeContainer}>
        <TouchableOpacity
          style={[styles.viewModeButton, viewMode === 'stories' && styles.activeViewMode]}
          onPress={() => {
            setViewMode('stories');
            setSelectedPrompts([]);
          }}
        >
          <Book size={18} color={viewMode === 'stories' ? 'white' : Colors.neutral[600]} strokeWidth={2} />
          <Text style={[styles.viewModeText, viewMode === 'stories' && styles.activeViewModeText]}>
            Stories
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.viewModeButton, viewMode === 'topics' && styles.activeViewMode]}
          onPress={() => {
            setViewMode('topics');
            setSelectedPrompts([]);
          }}
        >
          <Grid size={18} color={viewMode === 'topics' ? 'white' : Colors.neutral[600]} strokeWidth={2} />
          <Text style={[styles.viewModeText, viewMode === 'topics' && styles.activeViewModeText]}>
            View by Topic
          </Text>
        </TouchableOpacity>
      </View>

      {viewMode === 'stories' ? (
        // Stories View (existing functionality)
        <>
          {/* Filter Tabs */}
          <View style={styles.filterContainer}>
            <TouchableOpacity
              style={[styles.filterTab, filter === 'all' && styles.activeFilterTab]}
              onPress={() => setFilter('all')}
            >
              <Text style={[styles.filterText, filter === 'all' && styles.activeFilterText]}>
                All ({getFilterCount('all')})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterTab, filter === 'draft' && styles.activeFilterTab]}
              onPress={() => setFilter('draft')}
            >
              <Text style={[styles.filterText, filter === 'draft' && styles.activeFilterText]}>
                Drafts ({getFilterCount('draft')})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.filterTab, filter === 'published' && styles.activeFilterTab]}
              onPress={() => setFilter('published')}
            >
              <Text style={[styles.filterText, filter === 'published' && styles.activeFilterText]}>
                Published ({getFilterCount('published')})
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollView}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {filteredChapters.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Book size={48} color={Colors.neutral[400]} />
                <Text style={styles.emptyTitle}>
                  {filter === 'all' ? 'No stories yet' : 
                   filter === 'draft' ? 'No drafts' : 'No published stories'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {filter === 'all' ? 'Start creating your life story by answering prompts' :
                   filter === 'draft' ? 'Draft stories will appear here' :
                   'Published stories will appear here'}
                </Text>
              </View>
            ) : (
              <View style={styles.chaptersContainer}>
                {filteredChapters.map((chapter) => (
                  <SwipeableChapter key={chapter.id} chapter={chapter} />
                ))}
              </View>
            )}
          </ScrollView>
        </>
      ) : (
        // Topics View (new functionality)
        <>
          {/* Selection Controls */}
          {selectedPrompts.length > 0 && (
            <View style={styles.selectionControls}>
              <Text style={styles.selectionText}>
                {selectedPrompts.length} {selectedPrompts.length === 1 ? 'prompt' : 'prompts'} selected
              </Text>
              <View style={styles.selectionActions}>
                <TouchableOpacity
                  style={styles.clearSelectionButton}
                  onPress={() => setSelectedPrompts([])}
                >
                  <Text style={styles.clearSelectionText}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.convertButton}
                  onPress={convertPromptsToStory}
                >
                  <Sparkles size={16} color="white" strokeWidth={2} />
                  <Text style={styles.convertButtonText}>
                    Convert to Story
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <ScrollView
            style={styles.scrollView}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {topicsWithPrompts.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Grid size={48} color={Colors.neutral[400]} />
                <Text style={styles.emptyTitle}>No answered prompts yet</Text>
                <Text style={styles.emptySubtitle}>
                  Answer some interview prompts to see them organized by topic here
                </Text>
              </View>
            ) : (
              <View style={styles.topicsContainer}>
                <View style={styles.topicsInstructions}>
                  <FileText size={20} color={Colors.secondary[600]} strokeWidth={2} />
                  <Text style={styles.instructionsText}>
                    Select prompts below to convert them into a story chapter
                  </Text>
                </View>
                
                {topicsWithPrompts.map(({ topic, prompts, count }) => {
                  const isExpanded = expandedTopics.includes(topic);
                  const topicSelectedCount = prompts.filter(p => selectedPrompts.includes(p.id)).length;
                  const allTopicSelected = topicSelectedCount === prompts.length;

                  return (
                    <View key={topic} style={styles.topicSection}>
                      <TouchableOpacity
                        style={styles.topicHeader}
                        onPress={() => toggleTopicExpansion(topic)}
                      >
                        <View style={styles.topicHeaderLeft}>
                          {isExpanded ? (
                            <ChevronDown size={20} color={Colors.primary[600]} strokeWidth={2} />
                          ) : (
                            <ChevronRight size={20} color={Colors.primary[600]} strokeWidth={2} />
                          )}
                          <Text style={styles.topicTitle}>{topic}</Text>
                          <View style={styles.topicCountBadge}>
                            <Text style={styles.topicCountText}>{count}</Text>
                          </View>
                        </View>
                        
                        {isExpanded && (
                          <TouchableOpacity
                            style={styles.selectAllTopicButton}
                            onPress={() => selectAllPromptsInTopic(prompts)}
                          >
                            <Text style={styles.selectAllTopicText}>
                              {allTopicSelected ? 'Deselect All' : 'Select All'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </TouchableOpacity>

                      {isExpanded && (
                        <View style={styles.promptsList}>
                          {prompts.map((prompt) => {
                            const isSelected = selectedPrompts.includes(prompt.id);
                            return (
                              <TouchableOpacity
                                key={prompt.id}
                                style={[styles.promptItem, isSelected && styles.selectedPromptItem]}
                                onPress={() => togglePromptSelection(prompt.id)}
                              >
                                <View style={styles.promptItemHeader}>
                                  <View style={styles.promptItemLeft}>
                                    <View style={[styles.checkbox, isSelected && styles.checkedBox]}>
                                      {isSelected && (
                                        <Check size={14} color="white" strokeWidth={2} />
                                      )}
                                    </View>
                                    <Text style={styles.promptItemText} numberOfLines={2}>
                                      {prompt.prompt_text}
                                    </Text>
                                  </View>
                                  <View style={styles.promptItemMeta}>
                                    <Clock size={14} color={Colors.neutral[400]} strokeWidth={2} />
                                    <Text style={styles.promptItemDate}>
                                      {new Date(prompt.created_at).toLocaleDateString()}
                                    </Text>
                                  </View>
                                </View>
                                <Text style={styles.promptResponse} numberOfLines={3}>
                                  {prompt.response.transcription}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </>
      )}

      {/* Story Modal (existing functionality) */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeModal}>
              <X size={24} color={Colors.neutral[800]} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {isEditing ? 'Edit Story' : 'Story'}
            </Text>
            {selectedChapter?.status === 'draft' && (
              <TouchableOpacity
                style={styles.publishButton}
                onPress={() => publishChapter(selectedChapter.id)}
              >
                <Text style={styles.publishButtonText}>Publish</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={isEditing ? saveChanges : () => setIsEditing(true)}
            >
              {isEditing ? (
                <Check size={24} color={Colors.primary[600]} />
              ) : (
                <Pencil size={24} color={Colors.primary[600]} />
              )}
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {isEditing ? (
              <>
                <Text style={styles.fieldLabel}>Title</Text>
                <TextInput
                  style={styles.titleInput}
                  value={editTitle}
                  onChangeText={setEditTitle}
                  placeholder="Enter story title"
                  multiline
                />
                
                <Text style={styles.fieldLabel}>Content</Text>
                <TextInput
                  style={styles.contentInput}
                  value={editContent}
                  onChangeText={setEditContent}
                  placeholder="Write your story..."
                  multiline
                  textAlignVertical="top"
                />
              </>
            ) : (
              <>
                <Text style={styles.storyTitle}>{selectedChapter?.title}</Text>
                <View style={styles.storyMeta}>
                  <View style={[
                    styles.statusBadge,
                    selectedChapter?.status === 'published' ? styles.publishedBadge : styles.draftBadge
                  ]}>
                    <Text style={[
                      styles.statusText,
                      selectedChapter?.status === 'published' ? styles.publishedText : styles.draftText
                    ]}>
                      {selectedChapter?.status === 'published' ? 'Published' : 'Draft'}
                    </Text>
                  </View>
                  <Text style={styles.readingTime}>
                    {selectedChapter?.reading_time_minutes} min read
                  </Text>
                </View>
                <Text style={styles.storyContent}>{selectedChapter?.content}</Text>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Story Conversion Modal */}
      <Modal
        visible={conversionModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeConversionModal}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={closeConversionModal}>
              <X size={24} color={Colors.neutral[800]} strokeWidth={2} />
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Create New Story</Text>
            <TouchableOpacity
              onPress={confirmConversion}
              disabled={convertingToStory || !storyTitle.trim()}
            >
              <Check 
                size={24} 
                color={convertingToStory || !storyTitle.trim() ? Colors.neutral[400] : Colors.primary[600]} 
                strokeWidth={2} 
              />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.conversionPreview}>
              <View style={styles.previewHeader}>
                <Sparkles size={24} color={Colors.accent[600]} strokeWidth={2} />
                <Text style={styles.previewTitle}>Story Preview</Text>
              </View>
              
              <Text style={styles.previewText}>
                Converting {selectedPrompts.length} {selectedPrompts.length === 1 ? 'prompt' : 'prompts'} into a new story chapter
              </Text>
            </View>

            <View style={styles.storyForm}>
              <View style={styles.formField}>
                <Text style={styles.fieldLabel}>Story Title</Text>
                <TextInput
                  style={styles.titleInput}
                  value={storyTitle}
                  onChangeText={setStoryTitle}
                  placeholder="Enter a title for your story"
                  placeholderTextColor={Colors.neutral[400]}
                  multiline
                />
              </View>

              <View style={styles.formField}>
                <Text style={styles.fieldLabel}>Category</Text>
                <View style={styles.categoryContainer}>
                  <Text style={styles.categoryText}>{storyCategory}</Text>
                </View>
              </View>

              <View style={styles.selectedPromptsPreview}>
                <Text style={styles.fieldLabel}>Selected Prompts</Text>
                {answeredPrompts
                  .filter(p => selectedPrompts.includes(p.id))
                  .map((prompt, index) => (
                    <View key={prompt.id} style={styles.promptPreviewItem}>
                      <Text style={styles.promptPreviewNumber}>{index + 1}.</Text>
                      <View style={styles.promptPreviewContent}>
                        <Text style={styles.promptPreviewText} numberOfLines={2}>
                          {prompt.prompt_text}
                        </Text>
                        <Text style={styles.promptPreviewResponse} numberOfLines={3}>
                          {prompt.response.transcription}
                        </Text>
                      </View>
                    </View>
                  ))}
              </View>
            </View>
          </ScrollView>

          <View style={styles.conversionActions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={closeConversionModal}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.createStoryButton, (convertingToStory || !storyTitle.trim()) && styles.createStoryButtonDisabled]}
              onPress={confirmConversion}
              disabled={convertingToStory || !storyTitle.trim()}
            >
              <Sparkles size={16} color="white" strokeWidth={2} />
              <Text style={styles.createStoryButtonText}>
                {convertingToStory ? 'Creating Story...' : 'Create Story'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary[50],
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: Colors.neutral[400],
  },
  header: {
    padding: theme.spacing.lg,
    paddingTop: 60,
    backgroundColor: Colors.primary[50],
  },
  title: {
    ...theme.typography.title1,
    color: Colors.neutral[800],
    marginBottom: theme.spacing.xs,
  },
  subtitle: {
    ...theme.typography.body,
    color: Colors.neutral[400],
  },
  viewModeContainer: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  viewModeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: Colors.neutral[200],
  },
  activeViewMode: {
    backgroundColor: Colors.primary[600],
    borderColor: Colors.primary[600],
  },
  viewModeText: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
  activeViewModeText: {
    color: 'white',
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  filterTab: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: Colors.primary[50],
    borderWidth: 1,
    borderColor: Colors.neutral[400],
    alignItems: 'center',
  },
  activeFilterTab: {
    backgroundColor: Colors.primary[600],
    borderColor: Colors.primary[600],
  },
  filterText: {
    ...theme.typography.caption,
    color: Colors.neutral[400],
    fontWeight: '500',
  },
  activeFilterText: {
    color: 'white',
  },
  scrollView: {
    flex: 1,
  },
  chaptersContainer: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  swipeContainer: {
    position: 'relative',
    borderRadius: theme.borderRadius.md,
    overflow: 'hidden',
  },
  swipeBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chapterCard: {
    backgroundColor: 'white',
    padding: theme.spacing.lg,
    borderRadius: theme.borderRadius.md,
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  chapterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.sm,
  },
  chapterTitle: {
    ...theme.typography.title3,
    color: Colors.neutral[800],
    flex: 1,
    marginRight: theme.spacing.md,
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.md,
  },
  draftBadge: {
    backgroundColor: Colors.warning[100],
  },
  publishedBadge: {
    backgroundColor: Colors.success[100],
  },
  statusText: {
    ...theme.typography.caption,
    fontWeight: '500',
  },
  draftText: {
    color: Colors.warning[700],
  },
  publishedText: {
    color: Colors.success[700],
  },
  chapterPreview: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    lineHeight: 24,
    marginBottom: theme.spacing.md,
  },
  chapterMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaText: {
    ...theme.typography.caption,
    color: Colors.neutral[400],
  },
  publishButton: {
    backgroundColor: Colors.success[500],
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  publishButtonText: {
    ...theme.typography.caption,
    color: 'white',
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    ...theme.typography.title2,
    color: Colors.neutral[800],
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  emptySubtitle: {
    ...theme.typography.body,
    color: Colors.neutral[400],
    textAlign: 'center',
    paddingHorizontal: theme.spacing.xl,
  },
  // Topics View Styles
  selectionControls: {
    backgroundColor: Colors.secondary[100],
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral[200],
  },
  selectionText: {
    ...theme.typography.body,
    color: Colors.secondary[700],
    fontWeight: '600',
  },
  selectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  clearSelectionButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  clearSelectionText: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    fontWeight: '500',
  },
  convertButton: {
    backgroundColor: Colors.accent[500],
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  convertButtonDisabled: {
    opacity: 0.6,
  },
  convertButtonText: {
    ...theme.typography.body,
    color: 'white',
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
  topicsContainer: {
    padding: theme.spacing.lg,
  },
  topicSection: {
    backgroundColor: 'white',
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.lg,
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    overflow: 'hidden',
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    backgroundColor: Colors.primary[50],
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral[100],
  },
  topicHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  topicTitle: {
    ...theme.typography.title3,
    color: Colors.primary[800],
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  topicCountBadge: {
    backgroundColor: Colors.secondary[500],
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    marginLeft: theme.spacing.sm,
  },
  topicCountText: {
    ...theme.typography.caption,
    color: 'white',
    fontWeight: '600',
  },
  selectAllTopicButton: {
    backgroundColor: Colors.neutral[100],
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  selectAllTopicText: {
    ...theme.typography.caption,
    color: Colors.neutral[700],
    fontWeight: '600',
  },
  promptsList: {
    padding: theme.spacing.md,
  },
  promptItem: {
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 2,
    borderColor: Colors.neutral[200],
    marginBottom: theme.spacing.md,
    backgroundColor: 'white',
  },
  selectedPromptItem: {
    borderColor: Colors.secondary[400],
    backgroundColor: Colors.secondary[50],
  },
  promptItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.sm,
  },
  promptItemLeft: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: theme.borderRadius.xs,
    borderWidth: 2,
    borderColor: Colors.neutral[300],
    marginRight: theme.spacing.sm,
    marginTop: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkedBox: {
    backgroundColor: Colors.secondary[500],
    borderColor: Colors.secondary[500],
  },
  promptItemText: {
    ...theme.typography.body,
    color: Colors.neutral[800],
    flex: 1,
    lineHeight: 24,
  },
  promptItemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  promptItemDate: {
    ...theme.typography.caption,
    color: Colors.neutral[400],
    marginLeft: theme.spacing.xs,
  },
  promptResponse: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    lineHeight: 24,
    fontStyle: 'italic',
  },
  // Modal Styles (existing)
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.primary[50],
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral[200],
  },
  modalTitle: {
    ...theme.typography.title2,
    color: Colors.primary[800],
  },
  modalContent: {
    flex: 1,
    padding: theme.spacing.lg,
  },
  fieldLabel: {
    ...theme.typography.title3,
    color: Colors.primary[800],
    marginBottom: theme.spacing.sm,
  },
  titleInput: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: Colors.neutral[200],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    ...theme.typography.body,
    color: Colors.primary[800],
    marginBottom: theme.spacing.lg,
    minHeight: 50,
  },
  contentInput: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: Colors.neutral[200],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    ...theme.typography.body,
    color: Colors.primary[800],
    minHeight: 200,
  },
  storyTitle: {
    ...theme.typography.title1,
    color: Colors.primary[800],
    marginBottom: theme.spacing.lg,
    lineHeight: 32,
  },
  storyMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  readingTime: {
    ...theme.typography.caption,
    color: Colors.neutral[400],
  },
  storyContent: {
    ...theme.typography.body,
    lineHeight: 27,
    color: Colors.primary[800],
  },
  topicsInstructions: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.secondary[50],
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    marginBottom: theme.spacing.lg,
  },
  instructionsText: {
    ...theme.typography.body,
    color: Colors.secondary[700],
    marginLeft: theme.spacing.sm,
    flex: 1,
  },
  conversionPreview: {
    backgroundColor: Colors.accent[50],
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
    borderWidth: 1,
    borderColor: Colors.accent[200],
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  previewTitle: {
    ...theme.typography.title3,
    color: Colors.accent[700],
    marginLeft: theme.spacing.sm,
  },
  previewText: {
    ...theme.typography.body,
    color: Colors.accent[600],
  },
  storyForm: {
    gap: theme.spacing.lg,
  },
  formField: {
    gap: theme.spacing.sm,
  },
  categoryContainer: {
    backgroundColor: Colors.neutral[100],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
  },
  categoryText: {
    ...theme.typography.body,
    color: Colors.neutral[700],
    fontWeight: '500',
  },
  promptPreviewItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral[200],
  },
  promptPreviewNumber: {
    ...theme.typography.body,
    color: Colors.secondary[600],
    fontWeight: '600',
    marginRight: theme.spacing.sm,
    minWidth: 20,
  },
  promptPreviewContent: {
    flex: 1,
  },
  promptPreviewText: {
    ...theme.typography.body,
    color: Colors.neutral[800],
    fontWeight: '600',
    marginBottom: theme.spacing.xs,
  },
  promptPreviewResponse: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    fontStyle: 'italic',
    lineHeight: 22,
  },
  conversionActions: {
    flexDirection: 'row',
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.neutral[200],
    backgroundColor: 'white',
  },
  cancelButton: {
    flex: 1,
    backgroundColor: Colors.neutral[100],
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
  },
  cancelButtonText: {
    ...theme.typography.body,
    color: Colors.neutral[700],
    fontWeight: '600',
  },
  createStoryButton: {
    flex: 2,
    backgroundColor: Colors.accent[500],
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createStoryButtonDisabled: {
    opacity: 0.6,
  },
  createStoryButtonText: {
    ...theme.typography.body,
    color: 'white',
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
});