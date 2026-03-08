import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Book } from '../services/api';
import { router } from 'expo-router';

interface BookCardProps {
  book: Book;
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

export const BookCard: React.FC<BookCardProps> = ({ book }) => {
  const handlePress = () => {
    router.push({
      pathname: '/book/[id]',
      params: { id: book.id },
    });
  };

  const getPreviewText = (content: string) => {
    return content.length > 120 ? content.substring(0, 120) + '...' : content;
  };

  return (
    <TouchableOpacity style={styles.card} onPress={handlePress} activeOpacity={0.8}>
      <View style={styles.coverContainer}>
        {book.cover_image_base64 ? (
          <Image
            source={{ uri: `data:image/jpeg;base64,${book.cover_image_base64}` }}
            style={styles.coverImage}
          />
        ) : (
          <View style={styles.coverPlaceholder}>
            <Ionicons name="book" size={40} color={COLORS.primary} />
          </View>
        )}
        {book.audio_base64 && (
          <View style={styles.audioIndicator}>
            <Ionicons name="headset" size={16} color={COLORS.cardBg} />
          </View>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>{book.title}</Text>
        <Text style={styles.author}>by {book.author}</Text>
        {book.description && (
          <Text style={styles.description} numberOfLines={2}>
            {book.description}
          </Text>
        )}
        <View style={styles.actions}>
          <View style={styles.actionItem}>
            <Ionicons name="book-outline" size={14} color={COLORS.textLight} />
            <Text style={styles.actionText}>Read</Text>
          </View>
          <View style={styles.actionItem}>
            <Ionicons name="headset-outline" size={14} color={COLORS.textLight} />
            <Text style={styles.actionText}>Listen</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  coverContainer: {
    position: 'relative',
  },
  coverImage: {
    width: 80,
    height: 120,
    borderRadius: 6,
  },
  coverPlaceholder: {
    width: 80,
    height: 120,
    borderRadius: 6,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  audioIndicator: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  author: {
    fontSize: 13,
    color: COLORS.textLight,
    fontStyle: 'italic',
    marginBottom: 6,
  },
  description: {
    fontSize: 12,
    color: COLORS.textLight,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    marginTop: 8,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  actionText: {
    fontSize: 12,
    color: COLORS.textLight,
    marginLeft: 4,
  },
});
