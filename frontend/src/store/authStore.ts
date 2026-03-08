import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiService, setAuthToken, User } from '../services/api';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, username: string) => Promise<void>;
  logout: () => Promise<void>;
  loadStoredAuth: () => Promise<void>;
  updateUser: (user: User) => void;
  updateAvatar: (avatar: string) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email: string, password: string) => {
    try {
      const response = await apiService.login(email, password);
      setAuthToken(response.access_token);
      try {
        await AsyncStorage.setItem('token', response.access_token);
        await AsyncStorage.setItem('user', JSON.stringify(response.user));
      } catch (e) {
        console.log('AsyncStorage not available');
      }
      set({
        user: response.user,
        token: response.access_token,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Login failed');
    }
  },

  register: async (email: string, password: string, username: string) => {
    try {
      const response = await apiService.register(email, password, username);
      setAuthToken(response.access_token);
      try {
        await AsyncStorage.setItem('token', response.access_token);
        await AsyncStorage.setItem('user', JSON.stringify(response.user));
      } catch (e) {
        console.log('AsyncStorage not available');
      }
      set({
        user: response.user,
        token: response.access_token,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (error: any) {
      throw new Error(error.response?.data?.detail || 'Registration failed');
    }
  },

  logout: async () => {
    setAuthToken(null);
    try {
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('user');
    } catch (e) {
      console.log('AsyncStorage not available');
    }
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },

  loadStoredAuth: async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      const userStr = await AsyncStorage.getItem('user');
      if (token && userStr) {
        const user = JSON.parse(userStr);
        setAuthToken(token);
        set({
          user,
          token,
          isAuthenticated: true,
          isLoading: false,
        });
      } else {
        set({ isLoading: false });
      }
    } catch (error) {
      set({ isLoading: false });
    }
  },

  updateUser: (user: User) => {
    set({ user });
    try {
      AsyncStorage.setItem('user', JSON.stringify(user));
    } catch (e) {
      console.log('AsyncStorage not available');
    }
  },

  updateAvatar: (avatar: string) => {
    const currentUser = get().user;
    if (currentUser) {
      const updatedUser = { ...currentUser, avatar };
      set({ user: updatedUser });
      try {
        AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      } catch (e) {
        console.log('AsyncStorage not available');
      }
    }
  },
}));
