from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, File, UploadFile, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
from passlib.context import CryptContext
from jose import JWTError, jwt
import base64
from openai import OpenAI

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'storyverse')]

# JWT Config
SECRET_KEY = os.environ.get('SECRET_KEY', 'storyverse-secret-key-2025')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# OpenAI for TTS
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
openai_client = None
if EMERGENT_LLM_KEY:
    openai_client = OpenAI(
        api_key=EMERGENT_LLM_KEY,
        base_url="https://emergent-api.onrender.com/v1"
    )

# Create the main app
app = FastAPI(title="StoryVerse API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    username: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    username: str
    avatar: Optional[str] = None
    created_at: datetime

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class StoryCreate(BaseModel):
    story_type: str  # 'audio', 'text', 'image'
    content: Optional[str] = None  # For text stories
    audio_base64: Optional[str] = None  # For audio stories
    image_base64: Optional[str] = None  # For image stories
    caption: Optional[str] = None  # Optional caption

class CommentCreate(BaseModel):
    text: str

class CommentResponse(BaseModel):
    id: str
    user_id: str
    username: str
    user_avatar: Optional[str] = None
    text: str
    created_at: datetime

class StoryResponse(BaseModel):
    id: str
    user_id: str
    username: str
    user_avatar: Optional[str] = None
    story_type: str
    content: Optional[str] = None
    audio_base64: Optional[str] = None
    image_base64: Optional[str] = None
    caption: Optional[str] = None
    likes_count: int = 0
    comments_count: int = 0
    liked_by_user: bool = False
    created_at: datetime

class ProfileUpdate(BaseModel):
    username: Optional[str] = None
    avatar: Optional[str] = None

class BookCreate(BaseModel):
    title: str
    author: str
    cover_image_base64: Optional[str] = None
    content: str  # Book text content
    description: Optional[str] = None

class BookResponse(BaseModel):
    id: str
    title: str
    author: str
    cover_image_base64: Optional[str] = None
    content: str
    description: Optional[str] = None
    audio_base64: Optional[str] = None  # TTS generated audio
    created_at: datetime

class TTSRequest(BaseModel):
    text: str
    voice: str = "alloy"  # alloy, echo, fable, onyx, nova, shimmer

# ==================== AUTH HELPERS ====================

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_optional_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False))):
    if credentials is None:
        return None
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id:
            user = await db.users.find_one({"id": user_id})
            return user
    except:
        pass
    return None

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if email exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Check if username exists
    existing_username = await db.users.find_one({"username": user_data.username})
    if existing_username:
        raise HTTPException(status_code=400, detail="Username already taken")
    
    # Create user
    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": user_data.email,
        "username": user_data.username,
        "password_hash": get_password_hash(user_data.password),
        "avatar": None,
        "created_at": datetime.utcnow()
    }
    await db.users.insert_one(user_doc)
    
    # Create token
    access_token = create_access_token({"sub": user_id})
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            id=user_id,
            email=user_data.email,
            username=user_data.username,
            avatar=None,
            created_at=user_doc["created_at"]
        )
    )

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email})
    if not user or not verify_password(user_data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token({"sub": user["id"]})
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            id=user["id"],
            email=user["email"],
            username=user["username"],
            avatar=user.get("avatar"),
            created_at=user["created_at"]
        )
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=current_user["id"],
        email=current_user["email"],
        username=current_user["username"],
        avatar=current_user.get("avatar"),
        created_at=current_user["created_at"]
    )

@api_router.put("/auth/profile")
async def update_profile(
    profile_data: ProfileUpdate,
    current_user: dict = Depends(get_current_user)
):
    update_data = {}
    if profile_data.avatar:
        update_data["avatar"] = profile_data.avatar
    if profile_data.username:
        # Check if username is taken by another user
        existing = await db.users.find_one({"username": profile_data.username, "id": {"$ne": current_user["id"]}})
        if existing:
            raise HTTPException(status_code=400, detail="Username already taken")
        update_data["username"] = profile_data.username
    
    if update_data:
        await db.users.update_one({"id": current_user["id"]}, {"$set": update_data})
    
    updated_user = await db.users.find_one({"id": current_user["id"]})
    return UserResponse(
        id=updated_user["id"],
        email=updated_user["email"],
        username=updated_user["username"],
        avatar=updated_user.get("avatar"),
        created_at=updated_user["created_at"]
    )

# ==================== STORIES ENDPOINTS ====================

@api_router.post("/stories", response_model=StoryResponse)
async def create_story(story_data: StoryCreate, current_user: dict = Depends(get_current_user)):
    story_id = str(uuid.uuid4())
    story_doc = {
        "id": story_id,
        "user_id": current_user["id"],
        "story_type": story_data.story_type,
        "content": story_data.content,
        "audio_base64": story_data.audio_base64,
        "image_base64": story_data.image_base64,
        "caption": story_data.caption,
        "likes": [],
        "created_at": datetime.utcnow()
    }
    await db.stories.insert_one(story_doc)
    
    return StoryResponse(
        id=story_id,
        user_id=current_user["id"],
        username=current_user["username"],
        user_avatar=current_user.get("avatar"),
        story_type=story_data.story_type,
        content=story_data.content,
        audio_base64=story_data.audio_base64,
        image_base64=story_data.image_base64,
        caption=story_data.caption,
        likes_count=0,
        liked_by_user=False,
        created_at=story_doc["created_at"]
    )

@api_router.get("/stories", response_model=List[StoryResponse])
async def get_stories(current_user: Optional[dict] = Depends(get_optional_user)):
    stories = await db.stories.find().sort("created_at", -1).to_list(100)
    
    response = []
    for story in stories:
        # Get user info
        user = await db.users.find_one({"id": story["user_id"]})
        if not user:
            continue
        
        liked_by_user = False
        if current_user:
            liked_by_user = current_user["id"] in story.get("likes", [])
        
        comments_count = await db.comments.count_documents({"story_id": story["id"]})
        
        response.append(StoryResponse(
            id=story["id"],
            user_id=story["user_id"],
            username=user["username"],
            user_avatar=user.get("avatar"),
            story_type=story["story_type"],
            content=story.get("content"),
            audio_base64=story.get("audio_base64"),
            image_base64=story.get("image_base64"),
            caption=story.get("caption"),
            likes_count=len(story.get("likes", [])),
            comments_count=comments_count,
            liked_by_user=liked_by_user,
            created_at=story["created_at"]
        ))
    
    return response

@api_router.get("/stories/user/{user_id}", response_model=List[StoryResponse])
async def get_user_stories(user_id: str, current_user: Optional[dict] = Depends(get_optional_user)):
    stories = await db.stories.find({"user_id": user_id}).sort("created_at", -1).to_list(100)
    
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    response = []
    for story in stories:
        liked_by_user = False
        if current_user:
            liked_by_user = current_user["id"] in story.get("likes", [])
        
        response.append(StoryResponse(
            id=story["id"],
            user_id=story["user_id"],
            username=user["username"],
            user_avatar=user.get("avatar"),
            story_type=story["story_type"],
            content=story.get("content"),
            audio_base64=story.get("audio_base64"),
            image_base64=story.get("image_base64"),
            caption=story.get("caption"),
            likes_count=len(story.get("likes", [])),
            liked_by_user=liked_by_user,
            created_at=story["created_at"]
        ))
    
    return response

@api_router.post("/stories/{story_id}/like")
async def toggle_like(story_id: str, current_user: dict = Depends(get_current_user)):
    story = await db.stories.find_one({"id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    
    likes = story.get("likes", [])
    user_id = current_user["id"]
    
    if user_id in likes:
        likes.remove(user_id)
        action = "unliked"
    else:
        likes.append(user_id)
        action = "liked"
    
    await db.stories.update_one({"id": story_id}, {"$set": {"likes": likes}})
    
    return {"action": action, "likes_count": len(likes)}

@api_router.delete("/stories/{story_id}")
async def delete_story(story_id: str, current_user: dict = Depends(get_current_user)):
    story = await db.stories.find_one({"id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    
    if story["user_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized to delete this story")
    
    await db.stories.delete_one({"id": story_id})
    await db.comments.delete_many({"story_id": story_id})
    return {"message": "Story deleted successfully"}

# ==================== COMMENTS ENDPOINTS ====================

@api_router.post("/stories/{story_id}/comments", response_model=CommentResponse)
async def create_comment(story_id: str, comment_data: CommentCreate, current_user: dict = Depends(get_current_user)):
    story = await db.stories.find_one({"id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    
    comment_id = str(uuid.uuid4())
    comment_doc = {
        "id": comment_id,
        "story_id": story_id,
        "user_id": current_user["id"],
        "text": comment_data.text,
        "created_at": datetime.utcnow()
    }
    await db.comments.insert_one(comment_doc)
    
    return CommentResponse(
        id=comment_id,
        user_id=current_user["id"],
        username=current_user["username"],
        user_avatar=current_user.get("avatar"),
        text=comment_data.text,
        created_at=comment_doc["created_at"]
    )

@api_router.get("/stories/{story_id}/comments", response_model=List[CommentResponse])
async def get_comments(story_id: str):
    story = await db.stories.find_one({"id": story_id})
    if not story:
        raise HTTPException(status_code=404, detail="Story not found")
    
    comments = await db.comments.find({"story_id": story_id}).sort("created_at", -1).to_list(100)
    
    response = []
    for comment in comments:
        user = await db.users.find_one({"id": comment["user_id"]})
        if user:
            response.append(CommentResponse(
                id=comment["id"],
                user_id=comment["user_id"],
                username=user["username"],
                user_avatar=user.get("avatar"),
                text=comment["text"],
                created_at=comment["created_at"]
            ))
    
    return response

@api_router.delete("/comments/{comment_id}")
async def delete_comment(comment_id: str, current_user: dict = Depends(get_current_user)):
    comment = await db.comments.find_one({"id": comment_id})
    if not comment:
        raise HTTPException(status_code=404, detail="Comment not found")
    
    if comment["user_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized to delete this comment")
    
    await db.comments.delete_one({"id": comment_id})
    return {"message": "Comment deleted successfully"}

# ==================== INBOX ENDPOINTS ====================

@api_router.get("/inbox")
async def get_inbox(current_user: dict = Depends(get_current_user)):
    """Get stories from all users for the inbox/feed"""
    stories = await db.stories.find().sort("created_at", -1).to_list(50)
    
    response = []
    for story in stories:
        user = await db.users.find_one({"id": story["user_id"]})
        if not user:
            continue
        
        comments_count = await db.comments.count_documents({"story_id": story["id"]})
        liked_by_user = current_user["id"] in story.get("likes", [])
        
        response.append({
            "id": story["id"],
            "user_id": story["user_id"],
            "username": user["username"],
            "user_avatar": user.get("avatar"),
            "story_type": story["story_type"],
            "content": story.get("content"),
            "audio_base64": story.get("audio_base64"),
            "image_base64": story.get("image_base64"),
            "caption": story.get("caption"),
            "likes_count": len(story.get("likes", [])),
            "comments_count": comments_count,
            "liked_by_user": liked_by_user,
            "created_at": story["created_at"]
        })
    
    return response

# ==================== BOOKS ENDPOINTS ====================

@api_router.post("/books", response_model=BookResponse)
async def create_book(book_data: BookCreate, current_user: dict = Depends(get_current_user)):
    book_id = str(uuid.uuid4())
    book_doc = {
        "id": book_id,
        "title": book_data.title,
        "author": book_data.author,
        "cover_image_base64": book_data.cover_image_base64,
        "content": book_data.content,
        "description": book_data.description,
        "audio_base64": None,
        "created_by": current_user["id"],
        "created_at": datetime.utcnow()
    }
    await db.books.insert_one(book_doc)
    
    return BookResponse(
        id=book_id,
        title=book_data.title,
        author=book_data.author,
        cover_image_base64=book_data.cover_image_base64,
        content=book_data.content,
        description=book_data.description,
        audio_base64=None,
        created_at=book_doc["created_at"]
    )

@api_router.get("/books", response_model=List[BookResponse])
async def get_books():
    books = await db.books.find().sort("created_at", -1).to_list(100)
    
    return [
        BookResponse(
            id=book["id"],
            title=book["title"],
            author=book["author"],
            cover_image_base64=book.get("cover_image_base64"),
            content=book["content"],
            description=book.get("description"),
            audio_base64=book.get("audio_base64"),
            created_at=book["created_at"]
        )
        for book in books
    ]

@api_router.get("/books/{book_id}", response_model=BookResponse)
async def get_book(book_id: str):
    book = await db.books.find_one({"id": book_id})
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    
    return BookResponse(
        id=book["id"],
        title=book["title"],
        author=book["author"],
        cover_image_base64=book.get("cover_image_base64"),
        content=book["content"],
        description=book.get("description"),
        audio_base64=book.get("audio_base64"),
        created_at=book["created_at"]
    )

@api_router.post("/books/{book_id}/tts")
async def generate_book_tts(book_id: str, tts_request: TTSRequest, current_user: dict = Depends(get_current_user)):
    if not openai_client:
        raise HTTPException(status_code=500, detail="TTS service not available")
    
    book = await db.books.find_one({"id": book_id})
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    
    try:
        # Generate TTS audio (limit text length for API)
        text_to_speak = tts_request.text[:4096]  # OpenAI TTS limit
        
        response = openai_client.audio.speech.create(
            model="tts-1",
            voice=tts_request.voice,
            input=text_to_speak
        )
        
        # Convert to base64
        audio_content = response.content
        audio_base64 = base64.b64encode(audio_content).decode('utf-8')
        
        # Update book with audio
        await db.books.update_one(
            {"id": book_id},
            {"$set": {"audio_base64": audio_base64}}
        )
        
        return {"audio_base64": audio_base64, "message": "TTS generated successfully"}
    
    except Exception as e:
        logger.error(f"TTS generation error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"TTS generation failed: {str(e)}")

@api_router.delete("/books/{book_id}")
async def delete_book(book_id: str, current_user: dict = Depends(get_current_user)):
    book = await db.books.find_one({"id": book_id})
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    
    await db.books.delete_one({"id": book_id})
    return {"message": "Book deleted successfully"}

# ==================== SEED DATA ====================

@api_router.post("/seed-books")
async def seed_books():
    """Seed some sample books for the library"""
    sample_books = [
        {
            "id": str(uuid.uuid4()),
            "title": "The Art of Storytelling",
            "author": "Classic Tales",
            "content": """Once upon a time, in a land far away, there lived a wise storyteller who knew the secrets of captivating audiences. Every evening, villagers would gather around the ancient oak tree to hear tales of adventure, love, and mystery.

The storyteller believed that every person has a story worth telling. "Your voice is your instrument," she would say, "and your words are the music that moves hearts."

One day, a young traveler arrived in the village. He had lost his way and his purpose. The storyteller took him under her wing and taught him the ancient art of narrative.

"Begin with truth," she instructed. "Let your heart speak through your words. A story told with passion will resonate forever."

The young man learned to weave tales that made listeners laugh, cry, and dream. He discovered that storytelling was not just about entertaining—it was about connecting souls across time and space.

Years later, when the old storyteller passed on, the young man took her place under the oak tree. And so, the tradition continued, stories flowing like rivers from generation to generation, keeping the magic of human connection alive.""",
            "description": "A timeless tale about the power of stories and how they connect us all.",
            "cover_image_base64": None,
            "audio_base64": None,
            "created_at": datetime.utcnow()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "Whispers of the Wind",
            "author": "Nature's Voice",
            "content": """The wind carries secrets from distant lands. If you listen carefully, you can hear the whispers of ancient forests, the songs of mountain peaks, and the lullabies of ocean waves.

In a small cottage by the sea, there lived an old sailor who had traveled the world. He claimed to understand the language of the wind.

"Every breeze tells a story," he would say to the children who visited him. "The north wind speaks of snow-capped mountains and frozen lakes. The south wind brings tales of tropical islands and exotic birds."

The children would sit spellbound as he translated the wind's messages. One evening, a particularly strong gust swept through the village.

"Ah," said the sailor, closing his eyes. "This wind has traveled far. It carries the laughter of children playing in faraway meadows, the aroma of spices from Eastern markets, and the dreams of those who gaze at the same stars we see tonight."

The children learned that the world was connected by invisible threads of air, carrying our stories, our hopes, and our love to every corner of the earth.

And whenever they felt lonely, they would whisper their thoughts to the wind, knowing that somewhere, somehow, their words would reach someone who needed to hear them.""",
            "description": "A poetic journey through the world, carried by the gentle whispers of the wind.",
            "cover_image_base64": None,
            "audio_base64": None,
            "created_at": datetime.utcnow()
        },
        {
            "id": str(uuid.uuid4()),
            "title": "The Library of Dreams",
            "author": "Midnight Reader",
            "content": """Deep within the heart of an ancient city stands a library unlike any other. Its shelves stretch endlessly into shadow, holding books that have never been written—at least, not in the waking world.

This is the Library of Dreams, where every night, the thoughts and fantasies of sleepers materialize into bound volumes.

A young librarian named Elena discovered this magical place by accident. She had fallen asleep among the dusty stacks of the city library, and when she awoke, she found herself in this impossible realm.

"Welcome, Keeper of Stories," said a voice. An elderly figure in flowing robes emerged from between the shelves. "You have been chosen to guard the dreams of humanity."

Elena learned that every dream ever dreamed had a place in this library. Happy dreams glowed with golden light. Nightmares were kept in a locked section, their dark energy contained by ancient spells.

Her duties were simple but vital: organize the dreams, protect the nightmares from escaping, and occasionally, send a particularly beautiful dream back to a sleeper who needed hope.

Years passed in dream-time, though only moments in the waking world. Elena became a guardian of human imagination, ensuring that the library—and the dreams it held—would endure forever.""",
            "description": "Enter a magical library where dreams become books and imagination knows no bounds.",
            "cover_image_base64": None,
            "audio_base64": None,
            "created_at": datetime.utcnow()
        }
    ]
    
    # Clear existing books and insert samples
    await db.books.delete_many({})
    await db.books.insert_many(sample_books)
    
    return {"message": f"Seeded {len(sample_books)} sample books"}

# ==================== ROOT ENDPOINT ====================

@api_router.get("/")
async def root():
    return {"message": "StoryVerse API - Share Stories, Read Books, Listen to Tales"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
