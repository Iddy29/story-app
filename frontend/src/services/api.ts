import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'https://story-share-read.preview.emergentagent.com';

const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Token management
let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

// Add auth token to requests
api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

export interface Story {
  id: string;
  user_id: string;
  username: string;
  user_avatar: string | null;
  story_type: 'audio' | 'text' | 'image';
  content: string | null;
  audio_base64: string | null;
  image_base64: string | null;
  caption: string | null;
  likes_count: number;
  comments_count: number;
  liked_by_user: boolean;
  created_at: string;
}

export interface Comment {
  id: string;
  user_id: string;
  username: string;
  user_avatar: string | null;
  text: string;
  created_at: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  cover_image_base64: string | null;
  content: string;
  description: string | null;
  audio_base64: string | null;
  created_at: string;
}

export interface User {
  id: string;
  email: string;
  username: string;
  avatar: string | null;
  created_at: string;
}

export const apiService = {
  // Auth
  login: async (email: string, password: string) => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
  },

  register: async (email: string, password: string, username: string) => {
    const response = await api.post('/auth/register', { email, password, username });
    return response.data;
  },

  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  updateProfile: async (data: { username?: string; avatar?: string }): Promise<User> => {
    const response = await api.put('/auth/profile', data);
    return response.data;
  },

  // Stories
  getStories: async (): Promise<Story[]> => {
    const response = await api.get('/stories');
    return response.data;
  },

  getUserStories: async (userId: string): Promise<Story[]> => {
    const response = await api.get(`/stories/user/${userId}`);
    return response.data;
  },

  createStory: async (storyData: {
    story_type: string;
    content?: string;
    audio_base64?: string;
    image_base64?: string;
    caption?: string;
  }): Promise<Story> => {
    const response = await api.post('/stories', storyData);
    return response.data;
  },

  likeStory: async (storyId: string) => {
    const response = await api.post(`/stories/${storyId}/like`);
    return response.data;
  },

  deleteStory: async (storyId: string) => {
    const response = await api.delete(`/stories/${storyId}`);
    return response.data;
  },

  // Comments
  getComments: async (storyId: string): Promise<Comment[]> => {
    const response = await api.get(`/stories/${storyId}/comments`);
    return response.data;
  },

  createComment: async (storyId: string, text: string): Promise<Comment> => {
    const response = await api.post(`/stories/${storyId}/comments`, { text });
    return response.data;
  },

  deleteComment: async (commentId: string) => {
    const response = await api.delete(`/comments/${commentId}`);
    return response.data;
  },

  // Inbox
  getInbox: async (): Promise<Story[]> => {
    const response = await api.get('/inbox');
    return response.data;
  },

  // Books
  getBooks: async (): Promise<Book[]> => {
    const response = await api.get('/books');
    return response.data;
  },

  getBook: async (bookId: string): Promise<Book> => {
    const response = await api.get(`/books/${bookId}`);
    return response.data;
  },

  createBook: async (bookData: {
    title: string;
    author: string;
    content: string;
    description?: string;
    cover_image_base64?: string;
  }): Promise<Book> => {
    const response = await api.post('/books', bookData);
    return response.data;
  },

  generateTTS: async (bookId: string, text: string, voice: string = 'alloy') => {
    const response = await api.post(`/books/${bookId}/tts`, { text, voice });
    return response.data;
  },

  seedBooks: async () => {
    const response = await api.post('/seed-books');
    return response.data;
  },
};

export default api;
