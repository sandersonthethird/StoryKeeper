import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Colors, theme } from '../../constants/Colors';
import { Share, Mail, Download, Users, Heart, Check } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import type { Chapter } from '../../types/database';

export default function ShareScreen() {
  const { user, profile } = useAuth();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    if (user) {
      fetchChapters();
    }
  }, [user]);

  const fetchChapters = async () => {
    try {
      const { data, error } = await supabase
        .from('chapters')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching chapters:', error);
        return;
      }

      setChapters(data || []);
    } catch (error) {
      console.error('Error fetching chapters:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (!email || selectedChapters.length === 0) {
      Alert.alert('Missing Information', 'Please select at least one chapter and enter an email address.');
      return;
    }


    setSharing(true);

    try {
      // Get the selected chapters data
      const selectedChapterData = chapters.filter(chapter => 
        selectedChapters.includes(chapter.id)
      );

      // Prepare stories for email
      const stories = selectedChapterData.map(chapter => ({
        title: chapter.title,
        content: chapter.content,
        category: chapter.topic_category,
      }));

      // Send email via Edge Function
      const { data, error } = await supabase.functions.invoke('share-stories', {
        body: {
          recipientEmail: email,
          senderName: `${profile?.first_name} ${profile?.last_name}`,
          stories: stories,
        },
      });

      if (error) {
        console.error('Edge Function error:', error);
        Alert.alert('Email Service Error', `Failed to send email: ${error.message || 'Unknown error'}`);
        return;
      }

      if (!data || !data.success) {
        console.error('Edge Function returned error:', data);
        Alert.alert('Email Service Error', `Failed to send email: ${data?.error || 'Unknown error from email service'}`);
        return;
      }
      // Create sharing records for tracking
      const sharingData = selectedChapters.map(chapterId => ({
        chapter_id: chapterId,
        shared_by: user?.id!,
        shared_with_email: email,
        share_type: 'chapter' as const,
      }));

      await supabase
        .from('shared_content')
        .insert(sharingData);

      const storyText = selectedChapters.length === 1 ? 'story' : 'stories';
      Alert.alert('Shared Successfully', `Your ${selectedChapters.length} ${storyText} ${selectedChapters.length === 1 ? 'has' : 'have'} been emailed to ${email}`);
      setEmail('');
      setSelectedChapters([]);
    } catch (error) {
      console.error('Error sharing chapters:', error);
      Alert.alert('Connection Error', `Unable to connect to the sharing service: ${error instanceof Error ? error.message : 'Unknown error'}. Please check your internet connection and try again.`);
    } finally {
      setSharing(false);
    }
  };

  const toggleChapterSelection = (chapterId: string) => {
    setSelectedChapters(prev => {
      if (prev.includes(chapterId)) {
        return prev.filter(id => id !== chapterId);
      } else {
        return [...prev, chapterId];
      }
    });
  };

  const selectAllChapters = () => {
    if (selectedChapters.length === chapters.length) {
      setSelectedChapters([]);
    } else {
      setSelectedChapters(chapters.map(c => c.id));
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Share size={32} color={Colors.accent[600]} strokeWidth={2} />
        </View>
        <Text style={styles.title}>Share Your Stories</Text>
        <Text style={styles.subtitle}>
          Share your precious memories with family and friends
        </Text>
      </View>

      {chapters.length === 0 ? (
        <View style={styles.emptyState}>
          <Heart size={48} color={Colors.neutral[400]} strokeWidth={1.5} />
          <Text style={styles.emptyTitle}>No Stories to Share Yet</Text>
          <Text style={styles.emptyText}>
            Complete some interview prompts and generate chapters to start sharing your stories.
          </Text>
        </View>
      ) : (
        <View style={styles.shareSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Select stories to share</Text>
            <TouchableOpacity 
              style={styles.selectAllButton}
              onPress={selectAllChapters}
            >
              <Text style={styles.selectAllText}>
                {selectedChapters.length === chapters.length ? 'Deselect All' : 'Select All'}
              </Text>
            </TouchableOpacity>
          </View>
          
          {selectedChapters.length > 0 && (
            <View style={styles.selectionSummary}>
              <Text style={styles.selectionText}>
                {selectedChapters.length} {selectedChapters.length === 1 ? 'story' : 'stories'} selected
              </Text>
            </View>
          )}
          
          {chapters.map((chapter) => (
            <TouchableOpacity
              key={chapter.id}
              style={[
                styles.chapterOption,
                selectedChapters.includes(chapter.id) && styles.chapterSelected
              ]}
              onPress={() => toggleChapterSelection(chapter.id)}
            >
              <View style={styles.chapterContent}>
                <Text style={styles.chapterTitle}>{chapter.title}</Text>
                <Text style={styles.chapterCategory}>{chapter.topic_category}</Text>
              </View>
              {selectedChapters.includes(chapter.id) && (
                <View style={styles.checkmark}>
                  <Check size={20} color="white" strokeWidth={2} />
                </View>
              )}
            </TouchableOpacity>
          ))}

          <View style={styles.emailSection}>
            <Text style={styles.sectionTitle}>Share with Family</Text>
            <TextInput
              style={styles.emailInput}
              value={email}
              onChangeText={setEmail}
              placeholder="Enter email address"
              placeholderTextColor={Colors.neutral[400]}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <TouchableOpacity 
            style={[styles.shareButton, (selectedChapters.length === 0 || !email) && styles.shareButtonDisabled]}
            onPress={handleShare}
            disabled={sharing || selectedChapters.length === 0 || !email}
          >
            <Mail size={20} color="white" strokeWidth={2} />
            <Text style={styles.shareButtonText}>
              {sharing ? 'Sharing...' : `Share ${selectedChapters.length > 1 ? 'Chapters' : 'Chapter'}`}
            </Text>
          </TouchableOpacity>

          <View style={styles.otherOptions}>
            <Text style={styles.sectionTitle}>Other Sharing Options</Text>
            
            <TouchableOpacity style={styles.optionButton}>
              <Download size={20} color={Colors.secondary[600]} strokeWidth={2} />
              <Text style={styles.optionText}>Export as PDF</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.optionButton}>
              <Users size={20} color={Colors.secondary[600]} strokeWidth={2} />
              <Text style={styles.optionText}>Create Family Account</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary[50],
  },
  content: {
    padding: theme.spacing.lg,
    paddingTop: 60,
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
  header: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  headerIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accent[100],
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  title: {
    ...theme.typography.title1,
    color: Colors.primary[800],
    marginBottom: theme.spacing.sm,
  },
  subtitle: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    textAlign: 'center',
  },
  emptyState: {
    alignItems: 'center',
    padding: theme.spacing.xl,
    marginTop: theme.spacing.xl,
  },
  emptyTitle: {
    ...theme.typography.title1,
    color: Colors.neutral[700],
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  emptyText: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    textAlign: 'center',
    lineHeight: 27,
  },
  shareSection: {
    backgroundColor: 'white',
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  sectionTitle: {
    ...theme.typography.title2,
    color: Colors.primary[800],
    marginBottom: theme.spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  selectAllButton: {
    backgroundColor: Colors.secondary[100],
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  selectAllText: {
    ...theme.typography.caption,
    color: Colors.secondary[700],
    fontWeight: '600',
  },
  selectionSummary: {
    backgroundColor: Colors.primary[100],
    borderRadius: theme.borderRadius.sm,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    alignItems: 'center',
  },
  selectionText: {
    ...theme.typography.body,
    color: Colors.primary[700],
    fontWeight: '600',
  },
  chapterOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    borderWidth: 2,
    borderColor: Colors.neutral[200],
    marginBottom: theme.spacing.md,
  },
  chapterSelected: {
    borderColor: Colors.secondary[400],
    backgroundColor: Colors.secondary[50],
  },
  chapterContent: {
    flex: 1,
  },
  chapterTitle: {
    ...theme.typography.title3,
    color: Colors.primary[800],
    marginBottom: theme.spacing.xs,
  },
  chapterCategory: {
    ...theme.typography.caption,
    color: Colors.secondary[600],
    fontWeight: '500',
  },
  checkmark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.secondary[500],
    justifyContent: 'center',
    alignItems: 'center',
  },
  emailSection: {
    marginTop: theme.spacing.xl,
  },
  emailInput: {
    ...theme.typography.body,
    borderWidth: 2,
    borderColor: Colors.neutral[200],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    backgroundColor: 'white',
    color: Colors.neutral[800],
  },
  shareButton: {
    backgroundColor: Colors.accent[500],
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.xl,
  },
  shareButtonDisabled: {
    opacity: 0.5,
  },
  shareButtonText: {
    ...theme.typography.title3,
    color: 'white',
    fontWeight: '600',
    marginLeft: theme.spacing.sm,
  },
  otherOptions: {
    marginTop: theme.spacing.xl,
    borderTopWidth: 1,
    borderTopColor: Colors.neutral[200],
    paddingTop: theme.spacing.lg,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: Colors.neutral[50],
    marginBottom: theme.spacing.md,
  },
  optionText: {
    ...theme.typography.body,
    color: Colors.secondary[600],
    marginLeft: theme.spacing.md,
    fontWeight: '500',
  },
});