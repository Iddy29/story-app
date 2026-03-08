import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { apiService } from '../src/services/api';
import { useAudioRecorder } from '../src/hooks/useAudio';

const COLORS = {
  primary: '#8B4513',
  secondary: '#D2691E',
  background: '#FDF5E6',
  cardBg: '#FFFAF0',
  text: '#3E2723',
  textLight: '#795548',
  border: '#DEB887',
  error: '#D32F2F',
  success: '#388E3C',
};

type StoryType = 'text' | 'audio' | 'image';

export default function CreateStoryScreen() {
  const [storyType, setStoryType] = useState<StoryType>('text');
  const [textContent, setTextContent] = useState('');
  const [caption, setCaption] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    isRecording,
    permissionGranted,
    startRecording,
    stopRecording,
    cancelRecording,
    error: recordingError,
  } = useAudioRecorder();

  const handleRecordToggle = async () => {
    if (isRecording) {
      const base64 = await stopRecording();
      if (base64) {
        setAudioBase64(base64);
      }
    } else {
      setAudioBase64(null);
      await startRecording();
    }
  };

  const handleCancelRecording = async () => {
    await cancelRecording();
    setAudioBase64(null);
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setSelectedImage(result.assets[0].base64);
    }
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your camera');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setSelectedImage(result.assets[0].base64);
    }
  };

  const handleSubmit = async () => {
    // Validate
    if (storyType === 'text' && !textContent.trim()) {
      Alert.alert('Error', 'Please write something for your story');
      return;
    }
    if (storyType === 'audio' && !audioBase64) {
      Alert.alert('Error', 'Please record an audio story');
      return;
    }
    if (storyType === 'image' && !selectedImage) {
      Alert.alert('Error', 'Please select an image');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiService.createStory({
        story_type: storyType,
        content: storyType === 'text' ? textContent : undefined,
        audio_base64: storyType === 'audio' ? audioBase64 : undefined,
        image_base64: storyType === 'image' ? selectedImage : undefined,
        caption: caption.trim() || undefined,
      });

      Alert.alert('Success', 'Your story has been shared!', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to create story');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderTypeSelector = () => (
    <View style={styles.typeSelector}>
      <TouchableOpacity
        style={[styles.typeButton, storyType === 'text' && styles.typeButtonActive]}
        onPress={() => setStoryType('text')}
      >
        <Ionicons
          name="document-text"
          size={24}
          color={storyType === 'text' ? COLORS.cardBg : COLORS.primary}
        />
        <Text
          style={[
            styles.typeButtonText,
            storyType === 'text' && styles.typeButtonTextActive,
          ]}
        >
          Text
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.typeButton, storyType === 'audio' && styles.typeButtonActive]}
        onPress={() => setStoryType('audio')}
      >
        <Ionicons
          name="mic"
          size={24}
          color={storyType === 'audio' ? COLORS.cardBg : COLORS.primary}
        />
        <Text
          style={[
            styles.typeButtonText,
            storyType === 'audio' && styles.typeButtonTextActive,
          ]}
        >
          Audio
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.typeButton, storyType === 'image' && styles.typeButtonActive]}
        onPress={() => setStoryType('image')}
      >
        <Ionicons
          name="image"
          size={24}
          color={storyType === 'image' ? COLORS.cardBg : COLORS.primary}
        />
        <Text
          style={[
            styles.typeButtonText,
            storyType === 'image' && styles.typeButtonTextActive,
          ]}
        >
          Image
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderTextInput = () => (
    <View style={styles.inputSection}>
      <Text style={styles.sectionLabel}>Write your story</Text>
      <TextInput
        style={styles.textArea}
        placeholder="Share your thoughts, ideas, or a short story..."
        placeholderTextColor={COLORS.textLight}
        value={textContent}
        onChangeText={setTextContent}
        multiline
        numberOfLines={8}
        textAlignVertical="top"
      />
    </View>
  );

  const renderAudioRecorder = () => (
    <View style={styles.inputSection}>
      <Text style={styles.sectionLabel}>Record your voice</Text>
      
      {recordingError && (
        <Text style={styles.errorText}>{recordingError}</Text>
      )}

      {!permissionGranted && (
        <Text style={styles.warningText}>
          Microphone permission is required to record audio
        </Text>
      )}

      <View style={styles.audioControls}>
        <TouchableOpacity
          style={[
            styles.recordButton,
            isRecording && styles.recordButtonRecording,
          ]}
          onPress={handleRecordToggle}
          disabled={!permissionGranted}
        >
          <Ionicons
            name={isRecording ? 'stop' : 'mic'}
            size={40}
            color={COLORS.cardBg}
          />
        </TouchableOpacity>
        <Text style={styles.recordingStatus}>
          {isRecording
            ? 'Recording... Tap to stop'
            : audioBase64
            ? 'Audio recorded!'
            : 'Tap to start recording'}
        </Text>
      </View>

      {audioBase64 && (
        <View style={styles.audioPreview}>
          <Ionicons name="checkmark-circle" size={24} color={COLORS.success} />
          <Text style={styles.audioPreviewText}>Audio ready to share</Text>
          <TouchableOpacity onPress={handleCancelRecording}>
            <Ionicons name="trash" size={20} color={COLORS.error} />
          </TouchableOpacity>
        </View>
      )}

      <TextInput
        style={styles.captionInput}
        placeholder="Add a caption (optional)"
        placeholderTextColor={COLORS.textLight}
        value={caption}
        onChangeText={setCaption}
      />
    </View>
  );

  const renderImagePicker = () => (
    <View style={styles.inputSection}>
      <Text style={styles.sectionLabel}>Share an image</Text>

      {selectedImage ? (
        <View style={styles.imagePreview}>
          <Image
            source={{ uri: `data:image/jpeg;base64,${selectedImage}` }}
            style={styles.previewImage}
          />
          <TouchableOpacity
            style={styles.removeImageButton}
            onPress={() => setSelectedImage(null)}
          >
            <Ionicons name="close-circle" size={30} color={COLORS.error} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.imageOptions}>
          <TouchableOpacity style={styles.imageOptionButton} onPress={handlePickImage}>
            <Ionicons name="images" size={32} color={COLORS.primary} />
            <Text style={styles.imageOptionText}>Gallery</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.imageOptionButton} onPress={handleTakePhoto}>
            <Ionicons name="camera" size={32} color={COLORS.primary} />
            <Text style={styles.imageOptionText}>Camera</Text>
          </TouchableOpacity>
        </View>
      )}

      <TextInput
        style={styles.captionInput}
        placeholder="Add a caption (optional)"
        placeholderTextColor={COLORS.textLight}
        value={caption}
        onChangeText={setCaption}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {renderTypeSelector()}

          {storyType === 'text' && renderTextInput()}
          {storyType === 'audio' && renderAudioRecorder()}
          {storyType === 'image' && renderImagePicker()}

          <TouchableOpacity
            style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color={COLORS.cardBg} />
            ) : (
              <>
                <Ionicons name="paper-plane" size={20} color={COLORS.cardBg} />
                <Text style={styles.submitButtonText}>Share Story</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  typeSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    paddingVertical: 16,
    marginHorizontal: 4,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  typeButtonActive: {
    backgroundColor: COLORS.primary,
  },
  typeButtonText: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  typeButtonTextActive: {
    color: COLORS.cardBg,
  },
  inputSection: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  textArea: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: COLORS.text,
    minHeight: 200,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  audioControls: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  recordButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  recordButtonRecording: {
    backgroundColor: COLORS.error,
  },
  recordingStatus: {
    fontSize: 15,
    color: COLORS.textLight,
  },
  audioPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.cardBg,
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  audioPreviewText: {
    fontSize: 14,
    color: COLORS.success,
    flex: 1,
  },
  captionInput: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: COLORS.text,
    marginTop: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  imageOptions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 24,
  },
  imageOptionButton: {
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    paddingVertical: 24,
    paddingHorizontal: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  imageOptionText: {
    marginTop: 8,
    fontSize: 14,
    color: COLORS.textLight,
  },
  imagePreview: {
    position: 'relative',
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: 250,
    borderRadius: 12,
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: COLORS.cardBg,
    fontSize: 17,
    fontWeight: '600',
    marginLeft: 8,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
  },
  warningText: {
    color: COLORS.secondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
  },
});
