import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { apiService, Story } from '../../src/services/api';
import { StoryCard } from '../../src/components/StoryCard';
import { useAuthStore } from '../../src/store/authStore';

const COLORS = {
  primary: '#8B4513',
  secondary: '#D2691E',
  background: '#FDF5E6',
  cardBg: '#FFFAF0',
  text: '#3E2723',
  textLight: '#795548',
  border: '#DEB887',
};

export default function InboxScreen() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { isAuthenticated } = useAuthStore();

  const fetchInbox = async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    
    try {
      const data = await apiService.getInbox();
      setStories(data);
    } catch (error) {
      console.error('Error fetching inbox:', error);
      // Fallback to regular stories if inbox fails
      try {
        const data = await apiService.getStories();
        setStories(data);
      } catch (e) {
        console.error('Error fetching stories:', e);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchInbox();
    }, [isAuthenticated])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchInbox();
  };

  const handleLikeUpdate = (storyId: string, newLikesCount: number, liked: boolean) => {
    setStories((prev) =>
      prev.map((story) =>
        story.id === storyId
          ? { ...story, likes_count: newLikesCount, liked_by_user: liked }
          : story
      )
    );
  };

  const renderEmptyState = () => {
    if (!isAuthenticated) {
      return (
        <View style={styles.emptyState}>
          <Ionicons name="mail-outline" size={80} color={COLORS.border} />
          <Text style={styles.emptyTitle}>Sign In to View Inbox</Text>
          <Text style={styles.emptyText}>
            Your personalized story feed will appear here
          </Text>
          <TouchableOpacity
            style={styles.signInButton}
            onPress={() => router.push('/auth')}
          >
            <Ionicons name="log-in" size={20} color={COLORS.cardBg} />
            <Text style={styles.signInText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={styles.emptyState}>
        <Ionicons name="mail-open-outline" size={80} color={COLORS.border} />
        <Text style={styles.emptyTitle}>Inbox Empty</Text>
        <Text style={styles.emptyText}>
          New stories will appear here. Start following creators!
        </Text>
      </View>
    );
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerIcon}>
        <Ionicons name="mail" size={24} color={COLORS.primary} />
      </View>
      <Text style={styles.headerTitle}>Your Story Inbox</Text>
      <Text style={styles.headerSubtitle}>
        Latest stories from the community
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading inbox...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <FlatList
        data={stories}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <StoryCard story={item} onLikeUpdate={handleLikeUpdate} />
        )}
        ListHeaderComponent={stories.length > 0 && isAuthenticated ? renderHeader : null}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        ListEmptyComponent={renderEmptyState}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.textLight,
  },
  listContent: {
    paddingVertical: 8,
    flexGrow: 1,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  headerIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.cardBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.textLight,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 20,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: COLORS.textLight,
    textAlign: 'center',
    lineHeight: 22,
  },
  signInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    marginTop: 24,
  },
  signInText: {
    color: COLORS.cardBg,
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 8,
  },
});
