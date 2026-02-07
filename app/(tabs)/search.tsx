import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Colors, theme } from '../../constants/Colors';
import { Search, Filter, Calendar, Tag } from 'lucide-react-native';
import { BookOpen, Mic } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import type { Response, Chapter } from '../../types/database';

interface SearchResult {
  id: string;
  type: 'response' | 'chapter';
  title: string;
  content: string;
  category: string;
  date: string;
}

export default function SearchScreen() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [responses, setResponses] = useState<Response[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);

  useEffect(() => {
    if (user) {
      fetchAllContent();
    }
  }, [user]);

  useEffect(() => {
    if (searchQuery.length > 0) {
      performSearch();
    } else {
      setResults([]);
    }
  }, [searchQuery, responses, chapters]);

  const fetchAllContent = async () => {
    try {
      const [responsesData, chaptersData] = await Promise.all([
        supabase
          .from('responses')
          .select(`
            *,
            prompts (
              prompt_text,
              topic_category
            )
          `)
          .eq('user_id', user?.id)
          .not('transcription', 'is', null),
        
        supabase
          .from('chapters')
          .select('*')
          .eq('user_id', user?.id)
      ]);

      if (responsesData.data) {
        setResponses(responsesData.data as any);
      }

      if (chaptersData.data) {
        setChapters(chaptersData.data);
      }
    } catch (error) {
      console.error('Error fetching content:', error);
    }
  };

  const performSearch = () => {
    const query = searchQuery.toLowerCase().trim();
    const searchResults: SearchResult[] = [];

    // Search in responses
    responses.forEach((response: any) => {
      if (response.transcription?.toLowerCase().includes(query)) {
        searchResults.push({
          id: response.id,
          type: 'response',
          title: response.prompts?.prompt_text || 'Interview Response',
          content: response.transcription,
          category: response.prompts?.topic_category || 'General',
          date: response.created_at,
        });
      }
    });

    // Search in chapters
    chapters.forEach((chapter) => {
      if (
        chapter.title.toLowerCase().includes(query) ||
        chapter.content.toLowerCase().includes(query)
      ) {
        searchResults.push({
          id: chapter.id,
          type: 'chapter',
          title: chapter.title,
          content: chapter.content,
          category: chapter.topic_category,
          date: chapter.created_at,
        });
      }
    });

    // Sort by date (newest first)
    searchResults.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    setResults(searchResults);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const truncateText = (text: string, length: number = 150) => {
    return text.length > length ? text.substring(0, length) + '...' : text;
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchHeader}>
        <Text style={styles.title}>Search Your Memories</Text>
        <View style={styles.searchContainer}>
          <Search size={20} color={Colors.neutral[500]} strokeWidth={2} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search your stories and memories..."
            placeholderTextColor={Colors.neutral[400]}
          />
        </View>
      </View>

      <ScrollView style={styles.resultsContainer}>
        {searchQuery.length === 0 ? (
          <View style={styles.emptySearch}>
            <Text style={styles.emptyTitle}>Start Searching</Text>
            <Text style={styles.emptyText}>
              Type keywords to search through all your recorded memories and written stories.
            </Text>
            
            <View style={styles.searchTips}>
              <Text style={styles.tipsTitle}>Search Tips:</Text>
              <Text style={styles.tipText}>• Search for people, places, or events</Text>
              <Text style={styles.tipText}>• Try keywords like "childhood", "school", "family"</Text>
              <Text style={styles.tipText}>• Look for specific memories or emotions</Text>
            </View>
          </View>
        ) : results.length === 0 ? (
          <View style={styles.noResults}>
            <Text style={styles.noResultsText}>No matches found for "{searchQuery}"</Text>
            <Text style={styles.noResultsSubtext}>
              Try different keywords or check your spelling
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.resultsHeader}>
              {results.length} {results.length === 1 ? 'result' : 'results'} for "{searchQuery}"
            </Text>
            
            {results.map((result) => (
              <View key={`${result.type}-${result.id}`} style={styles.resultCard}>
                <View style={styles.resultHeader}>
                  <View style={styles.resultTypeContainer}>
                    {result.type === 'chapter' ? (
                      <BookOpen size={16} color={Colors.primary[600]} strokeWidth={2} />
                    ) : (
                      <Mic size={16} color={Colors.accent[600]} strokeWidth={2} />
                    )}
                    <Text style={styles.resultType}>
                      {result.type === 'chapter' ? 'Story Chapter' : 'Interview Response'}
                    </Text>
                  </View>
                  
                  <View style={styles.categoryContainer}>
                    <Tag size={14} color={Colors.neutral[500]} strokeWidth={2} />
                    <Text style={styles.category}>{result.category}</Text>
                  </View>
                </View>

                <Text style={styles.resultTitle}>{result.title}</Text>
                <Text style={styles.resultContent}>
                  {truncateText(result.content)}
                </Text>

                <View style={styles.resultFooter}>
                  <View style={styles.dateContainer}>
                    <Calendar size={14} color={Colors.neutral[500]} strokeWidth={2} />
                    <Text style={styles.dateText}>{formatDate(result.date)}</Text>
                  </View>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primary[50],
  },
  searchHeader: {
    padding: theme.spacing.lg,
    paddingTop: 60,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: Colors.neutral[200],
  },
  title: {
    ...theme.typography.title1,
    color: Colors.primary[800],
    marginBottom: theme.spacing.lg,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.neutral[100],
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  searchInput: {
    ...theme.typography.body,
    flex: 1,
    marginLeft: theme.spacing.sm,
    color: Colors.neutral[800],
  },
  resultsContainer: {
    flex: 1,
    padding: theme.spacing.lg,
  },
  emptySearch: {
    alignItems: 'center',
    padding: theme.spacing.xl,
    marginTop: theme.spacing.xl,
  },
  emptyTitle: {
    ...theme.typography.title1,
    color: Colors.neutral[700],
    marginBottom: theme.spacing.md,
  },
  emptyText: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    textAlign: 'center',
    lineHeight: 27,
    marginBottom: theme.spacing.xl,
  },
  searchTips: {
    backgroundColor: 'white',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    width: '100%',
  },
  tipsTitle: {
    ...theme.typography.title3,
    color: Colors.primary[700],
    marginBottom: theme.spacing.md,
  },
  tipText: {
    ...theme.typography.body,
    color: Colors.neutral[600],
    marginBottom: theme.spacing.sm,
  },
  noResults: {
    alignItems: 'center',
    padding: theme.spacing.xl,
    marginTop: theme.spacing.xl,
  },
  noResultsText: {
    ...theme.typography.title2,
    color: Colors.neutral[700],
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  noResultsSubtext: {
    ...theme.typography.body,
    color: Colors.neutral[500],
    textAlign: 'center',
  },
  resultsHeader: {
    ...theme.typography.title3,
    color: Colors.neutral[700],
    marginBottom: theme.spacing.lg,
  },
  resultCard: {
    backgroundColor: 'white',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    shadowColor: Colors.neutral[900],
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  resultTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultType: {
    ...theme.typography.caption,
    color: Colors.neutral[600],
    marginLeft: theme.spacing.xs,
    fontWeight: '500',
  },
  categoryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  category: {
    ...theme.typography.caption,
    color: Colors.neutral[500],
    marginLeft: theme.spacing.xs,
  },
  resultTitle: {
    ...theme.typography.title3,
    color: Colors.primary[800],
    marginBottom: theme.spacing.sm,
    lineHeight: 25,
  },
  resultContent: {
    ...theme.typography.body,
    color: Colors.neutral[700],
    lineHeight: 27,
    marginBottom: theme.spacing.md,
  },
  resultFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    ...theme.typography.caption,
    color: Colors.neutral[500],
    marginLeft: theme.spacing.xs,
  },
});