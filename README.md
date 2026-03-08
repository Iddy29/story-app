# StoryVerse - Story Sharing App

A social media-style mobile application for sharing stories through text, audio, and images, with a built-in book library featuring text-to-speech capabilities.

## Features

- **Story Sharing**: Share stories as text, audio recordings, or images (no video)
- **Comments & Likes**: Engage with stories through comments and likes
- **Book Library**: Read classic books or listen to them as audiobooks
- **AI Text-to-Speech**: Convert books to audiobooks using OpenAI TTS
- **User Profiles**: Edit profile, view your stories
- **Inbox**: Personalized story feed

## Tech Stack

- **Frontend**: Expo React Native with expo-router
- **Backend**: FastAPI + MongoDB
- **Audio**: expo-av for recording/playback
- **TTS**: OpenAI TTS API

## Demo Account

- **Email**: admin@gmail.com
- **Password**: admin

## Getting Started

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn server:app --reload --port 8001
```

### Frontend
```bash
cd frontend
yarn install
npx expo start
```

## API Endpoints

### Auth
- POST `/api/auth/register` - Register new user
- POST `/api/auth/login` - Login user
- GET `/api/auth/me` - Get current user
- PUT `/api/auth/profile` - Update profile

### Stories
- GET `/api/stories` - Get all stories
- POST `/api/stories` - Create story
- POST `/api/stories/{id}/like` - Like/unlike story
- DELETE `/api/stories/{id}` - Delete story

### Comments
- GET `/api/stories/{id}/comments` - Get comments
- POST `/api/stories/{id}/comments` - Add comment
- DELETE `/api/comments/{id}` - Delete comment

### Books
- GET `/api/books` - Get all books
- GET `/api/books/{id}` - Get book details
- POST `/api/books/{id}/tts` - Generate audiobook

## License

MIT
