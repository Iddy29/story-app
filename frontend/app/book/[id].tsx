import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import { apiService, Book } from '../../src/services/api';
import { useAudioPlayer } from '../../src/hooks/useAudio';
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

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAuthenticated } = useAuthStore();
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingTTS, setGeneratingTTS] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState('alloy');
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);

  const {
    isPlaying,
    isLoaded,
    position,
    duration,
    loadAudio,
    play,
    pause,
    stop,
    seekTo,
    unload,
  } = useAudioPlayer();

  const voices = [
    { id: 'alloy', name: 'Alloy', description: 'Neutral' },
    { id: 'echo', name: 'Echo', description: 'Male' },
    { id: 'fable', name: 'Fable', description: 'Expressive' },
    { id: 'onyx', name: 'Onyx', description: 'Deep' },
    { id: 'nova', name: 'Nova', description: 'Female' },
    { id: 'shimmer', name: 'Shimmer', description: 'Soft' },
  ];

  useEffect(() => {
    fetchBook();
    return () => {
      unload();
    };
  }, [id]);

  const fetchBook = async () => {
    try {
      const data = await apiService.getBook(id);
      setBook(data);
      if (data.audio_base64) {
        await loadAudio(data.audio_base64);
      }
    } catch (error) {
      console.error('Error fetching book:', error);
      Alert.alert('Error', 'Failed to load book');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateTTS = async () => {
    if (!book || !isAuthenticated) {
      Alert.alert('Sign in required', 'Please sign in to generate audiobook');
      return;
    }

    setGeneratingTTS(true);
    try {
      // Use first part of content for TTS (API limit)
      const textToSpeak = book.content.substring(0, 4000);
      const result = await apiService.generateTTS(book.id, textToSpeak, selectedVoice);
      
      // Update book with new audio
      setBook({ ...book, audio_base64: result.audio_base64 });
      await loadAudio(result.audio_base64);
      
      Alert.alert('Success', 'Audiobook generated successfully!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to generate audiobook');
    } finally {
      setGeneratingTTS(false);
    }
  };

  const handlePlayPause = async () => {
    if (isPlaying) {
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

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading book...</Text>
      </View>
    );
  }

  if (!book) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle" size={60} color={COLORS.textLight} />
        <Text style={styles.errorText}>Book not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Book Header */}
        <View style={styles.header}>
          <View style={styles.bookIcon}>
            <Ionicons name="book" size={40} color={COLORS.primary} />
          </View>
          <Text style={styles.title}>{book.title}</Text>
          <Text style={styles.author}>by {book.author}</Text>
          {book.description && (
            <Text style={styles.description}>{book.description}</Text>
          )}
        </View>

        {/* Audio Player Section */}
        <View style={styles.audioSection}>
          <Text style={styles.sectionTitle}>
            <Ionicons name="headset" size={18} color={COLORS.primary} /> Listen
          </Text>

          {book.audio_base64 ? (
            <View style={styles.playerContainer}>
              <TouchableOpacity
                style={styles.playButton}
                onPress={handlePlayPause}
              >
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={32}
                  color={COLORS.cardBg}
                />
              </TouchableOpacity>
              
              <View style={styles.playerInfo}>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: duration > 0 ? `${(position / duration) * 100}%` : '0%' },
                    ]}
                  />
                </View>
                <View style={styles.timeRow}>
                  <Text style={styles.timeText}>{formatTime(position)}</Text>
                  <Text style={styles.timeText}>{formatTime(duration || 0)}</Text>
                </View>
              </View>

              <TouchableOpacity style={styles.stopButton} onPress={stop}>
                <Ionicons name="stop" size={24} color={COLORS.primary} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.generateSection}>
              <Text style={styles.generateText}>
                Generate an audiobook with AI text-to-speech
              </Text>

              <TouchableOpacity
                style={styles.voiceSelector}
                onPress={() => setShowVoiceSelector(!showVoiceSelector)}
              >
                <Ionicons name="person" size={18} color={COLORS.primary} />
                <Text style={styles.voiceSelectorText}>
                  Voice: {voices.find((v) => v.id === selectedVoice)?.name}
                </Text>
                <Ionicons
                  name={showVoiceSelector ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={COLORS.primary}
                />
              </TouchableOpacity>

              {showVoiceSelector && (
                <View style={styles.voiceList}>
                  {voices.map((voice) => (
                    <TouchableOpacity
                      key={voice.id}
                      style={[
                        styles.voiceItem,
                        selectedVoice === voice.id && styles.voiceItemActive,
                      ]}
                      onPress={() => {
                        setSelectedVoice(voice.id);
                        setShowVoiceSelector(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.voiceName,
                          selectedVoice === voice.id && styles.voiceNameActive,
                        ]}
                      >
                        {voice.name}
                      </Text>
                      <Text style={styles.voiceDesc}>{voice.description}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.generateButton,
                  generatingTTS && styles.generateButtonDisabled,
                ]}
                onPress={handleGenerateTTS}
                disabled={generatingTTS}
              >
                {generatingTTS ? (
                  <>
                    <ActivityIndicator color={COLORS.cardBg} size="small" />
                    <Text style={styles.generateButtonText}>Generating...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="sparkles" size={20} color={COLORS.cardBg} />
                    <Text style={styles.generateButtonText}>
                      Generate Audiobook
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Read Section */}
        <View style={styles.readSection}>
          <Text style={styles.sectionTitle}>
            <Ionicons name="book" size={18} color={COLORS.primary} /> Read
          </Text>
          <View style={styles.contentContainer}>
            <Text style={styles.bookContent}>{book.content}</Text>
          </View>
        </View>
      </ScrollView>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 40,
  },
  errorText: {
    fontSize: 18,
    color: COLORS.textLight,
    marginTop: 16,
  },
  backButton: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
  },
  backButtonText: {
    color: COLORS.cardBg,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  bookIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.cardBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  author: {
    fontSize: 16,
    color: COLORS.textLight,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    lineHeight: 20,
  },
  audioSection: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 16,
  },
  playerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  playButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerInfo: {
    flex: 1,
    marginHorizontal: 16,
  },
  progressBar: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    fontSize: 12,
    color: COLORS.textLight,
  },
  stopButton: {
    padding: 8,
  },
  generateSection: {
    alignItems: 'center',
  },
  generateText: {
    fontSize: 14,
    color: COLORS.textLight,
    textAlign: 'center',
    marginBottom: 16,
  },
  voiceSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  voiceSelectorText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: COLORS.text,
  },
  voiceList: {
    width: '100%',
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: 8,
    marginBottom: 16,
  },
  voiceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  voiceItemActive: {
    backgroundColor: COLORS.primary,
  },
  voiceName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  voiceNameActive: {
    color: COLORS.cardBg,
  },
  voiceDesc: {
    fontSize: 12,
    color: COLORS.textLight,
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 25,
  },
  generateButtonDisabled: {
    opacity: 0.7,
  },
  generateButtonText: {
    color: COLORS.cardBg,
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 8,
  },
  readSection: {
    marginBottom: 24,
  },
  contentContainer: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bookContent: {
    fontSize: 16,
    color: COLORS.text,
    lineHeight: 26,
  },
});
