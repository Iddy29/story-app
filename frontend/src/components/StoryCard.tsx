import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Story, apiService } from '../services/api';
import { useAudioPlayer } from '../hooks/useAudio';
import { useAuthStore } from '../store/authStore';

interface StoryCardProps {
  story: Story;
  onLikeUpdate?: (storyId: string, newLikesCount: number, liked: boolean) => void;
}

const COLORS = {
  primary: '#8B4513',
  secondary: '#D2691E',
  background: '#FDF5E6',
  cardBg: '#FFFAF0',
  text: '#3E2723',
  textLight: '#795548',
  border: '#DEB887',
  accent: '#CD853F',
};

export const StoryCard: React.FC<StoryCardProps> = ({ story, onLikeUpdate }) => {
  const { isAuthenticated } = useAuthStore();
  const { isPlaying, isLoaded, loadAudio, play, pause, stop, position, duration } = useAudioPlayer();
  const [isLiked, setIsLiked] = useState(story.liked_by_user);
  const [likesCount, setLikesCount] = useState(story.likes_count);
  const [isLiking, setIsLiking] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);

  const handleLike = async () => {
    if (!isAuthenticated || isLiking) return;
    
    setIsLiking(true);
    try {
      const result = await apiService.likeStory(story.id);
      setIsLiked(result.action === 'liked');
      setLikesCount(result.likes_count);
      onLikeUpdate?.(story.id, result.likes_count, result.action === 'liked');
    } catch (error) {
      console.error('Like error:', error);
    } finally {
      setIsLiking(false);
    }
  };

  const handlePlayPause = async () => {
    if (!story.audio_base64) return;
    
    if (!isLoaded) {
      setAudioLoading(true);
      await loadAudio(story.audio_base64);
      setAudioLoading(false);
      await play();
    } else if (isPlaying) {
      await pause();
    } else {
      await play();
    }
  };

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  const getTypeIcon = () => {
    switch (story.story_type) {
      case 'audio': return 'mic';
      case 'text': return 'document-text';
      case 'image': return 'image';
      default: return 'document';
    }
  };

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.userInfo}>
          {story.user_avatar ? (
            <Image
              source={{ uri: `data:image/jpeg;base64,${story.user_avatar}` }}
              style={styles.avatar}
            />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={20} color={COLORS.textLight} />
            </View>
          )}
          <View>
            <Text style={styles.username}>{story.username}</Text>
            <Text style={styles.timestamp}>{formatDate(story.created_at)}</Text>
          </View>
        </View>
        <View style={styles.typeTag}>
          <Ionicons name={getTypeIcon() as any} size={14} color={COLORS.primary} />
          <Text style={styles.typeText}>{story.story_type}</Text>
        </View>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {story.story_type === 'text' && story.content && (
          <Text style={styles.textContent}>{story.content}</Text>
        )}

        {story.story_type === 'image' && story.image_base64 && (
          <View>
            <Image
              source={{ uri: `data:image/jpeg;base64,${story.image_base64}` }}
              style={styles.storyImage}
              resizeMode="cover"
            />
            {story.caption && (
              <Text style={styles.caption}>{story.caption}</Text>
            )}
          </View>
        )}

        {story.story_type === 'audio' && story.audio_base64 && (
          <View style={styles.audioContainer}>
            <TouchableOpacity
              style={styles.playButton}
              onPress={handlePlayPause}
              disabled={audioLoading}
            >
              {audioLoading ? (
                <ActivityIndicator color={COLORS.cardBg} size="small" />
              ) : (
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={28}
                  color={COLORS.cardBg}
                />
              )}
            </TouchableOpacity>
            <View style={styles.audioInfo}>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: duration > 0 ? `${(position / duration) * 100}%` : '0%' },
                  ]}
                />
              </View>
              <Text style={styles.audioTime}>
                {formatTime(position)} / {formatTime(duration || 0)}
              </Text>
            </View>
            {story.caption && (
              <Text style={styles.audioCaption}>{story.caption}</Text>
            )}
          </View>
        )}
      </View>

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={handleLike}
          disabled={!isAuthenticated || isLiking}
        >
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={22}
            color={isLiked ? '#E91E63' : COLORS.textLight}
          />
          <Text style={[styles.actionText, isLiked && styles.likedText]}>
            {likesCount}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  avatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  username: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  timestamp: {
    fontSize: 12,
    color: COLORS.textLight,
    marginTop: 2,
  },
  typeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeText: {
    fontSize: 12,
    color: COLORS.primary,
    marginLeft: 4,
    textTransform: 'capitalize',
  },
  content: {
    marginBottom: 12,
  },
  textContent: {
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 22,
  },
  storyImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  caption: {
    fontSize: 14,
    color: COLORS.text,
    marginTop: 8,
  },
  audioContainer: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: 12,
  },
  playButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  audioInfo: {
    flex: 1,
  },
  progressBar: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    marginBottom: 6,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },
  audioTime: {
    fontSize: 12,
    color: COLORS.textLight,
  },
  audioCaption: {
    fontSize: 14,
    color: COLORS.text,
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionText: {
    fontSize: 14,
    color: COLORS.textLight,
    marginLeft: 6,
  },
  likedText: {
    color: '#E91E63',
  },
});
