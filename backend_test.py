#!/usr/bin/env python3
"""
StoryVerse Backend API Test Suite
Tests all endpoints as specified in the review request
"""
import requests
import json
import sys
from datetime import datetime

# Configuration
BASE_URL = "https://story-share-read.preview.emergentagent.com/api"
HEADERS = {"Content-Type": "application/json"}

class StoryVerseAPITester:
    def __init__(self):
        self.auth_token = None
        self.test_results = []
        self.user_id = None
        self.story_id = None
        self.book_id = None
        self.comment_id = None
        
    def log_test(self, test_name, success, message, response_data=None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "message": message,
            "timestamp": datetime.utcnow().isoformat(),
            "response_data": response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name} - {message}")
        if response_data and not success:
            print(f"   Response: {response_data}")
    
    def test_user_registration(self):
        """Test POST /api/auth/register"""
        print("\n🧪 Testing User Registration...")
        
        # Test data as specified in review request
        test_data = {
            "email": "demo@example.com",
            "password": "demo123",
            "username": "demouser"
        }
        
        try:
            response = requests.post(f"{BASE_URL}/auth/register", 
                                   json=test_data, 
                                   headers=HEADERS,
                                   timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and "user" in data:
                    self.auth_token = data["access_token"]
                    self.user_id = data["user"]["id"]
                    self.log_test("User Registration", True, 
                                f"User registered successfully with token and user data",
                                {"status_code": response.status_code, "has_token": bool(self.auth_token)})
                else:
                    self.log_test("User Registration", False, 
                                "Response missing required fields (access_token, user)",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 400:
                # User might already exist, try different email
                test_data["email"] = f"test{datetime.utcnow().microsecond}@example.com"
                test_data["username"] = f"testuser{datetime.utcnow().microsecond}"
                
                response = requests.post(f"{BASE_URL}/auth/register", 
                                       json=test_data, 
                                       headers=HEADERS,
                                       timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    self.auth_token = data["access_token"]
                    self.user_id = data["user"]["id"]
                    self.log_test("User Registration", True, 
                                "User registered with unique credentials",
                                {"status_code": response.status_code})
                else:
                    self.log_test("User Registration", False, 
                                f"Registration failed with status {response.status_code}",
                                {"status_code": response.status_code, "response": response.text})
            else:
                self.log_test("User Registration", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("User Registration", False, f"Request failed: {str(e)}")
    
    def test_user_login(self):
        """Test POST /api/auth/login"""
        print("\n🧪 Testing User Login...")
        
        login_data = {
            "email": "demo@example.com", 
            "password": "demo123"
        }
        
        try:
            response = requests.post(f"{BASE_URL}/auth/login", 
                                   json=login_data, 
                                   headers=HEADERS,
                                   timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and "user" in data:
                    # Update token in case we're using an existing user
                    self.auth_token = data["access_token"]
                    self.user_id = data["user"]["id"]
                    self.log_test("User Login", True, 
                                "Login successful with valid token",
                                {"status_code": response.status_code})
                else:
                    self.log_test("User Login", False, 
                                "Login response missing required fields",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 401:
                self.log_test("User Login", False, 
                            "Authentication failed - invalid credentials",
                            {"status_code": response.status_code})
            else:
                self.log_test("User Login", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("User Login", False, f"Request failed: {str(e)}")
    
    def test_get_current_user(self):
        """Test GET /api/auth/me"""
        print("\n🧪 Testing Get Current User...")
        
        if not self.auth_token:
            self.log_test("Get Current User", False, "No auth token available")
            return
            
        auth_headers = {
            **HEADERS,
            "Authorization": f"Bearer {self.auth_token}"
        }
        
        try:
            response = requests.get(f"{BASE_URL}/auth/me", 
                                  headers=auth_headers,
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["id", "email", "username", "created_at"]
                if all(field in data for field in required_fields):
                    self.log_test("Get Current User", True, 
                                "User data retrieved successfully",
                                {"status_code": response.status_code, "user_id": data.get("id")})
                else:
                    self.log_test("Get Current User", False, 
                                "User data missing required fields",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 401:
                self.log_test("Get Current User", False, 
                            "Authentication failed - invalid token",
                            {"status_code": response.status_code})
            else:
                self.log_test("Get Current User", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Get Current User", False, f"Request failed: {str(e)}")
    
    def test_create_story(self):
        """Test POST /api/stories"""
        print("\n🧪 Testing Create Story...")
        
        if not self.auth_token:
            self.log_test("Create Story", False, "No auth token available")
            return
            
        auth_headers = {
            **HEADERS,
            "Authorization": f"Bearer {self.auth_token}"
        }
        
        # Test data as specified in review request  
        story_data = {
            "story_type": "text",
            "content": "Hello everyone! This is my first story on StoryVerse!",
            "caption": "My First Post"
        }
        
        try:
            response = requests.post(f"{BASE_URL}/stories", 
                                   json=story_data, 
                                   headers=auth_headers,
                                   timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["id", "user_id", "story_type", "content", "caption", "created_at"]
                if all(field in data for field in required_fields):
                    self.story_id = data["id"]
                    self.log_test("Create Story", True, 
                                "Story created successfully",
                                {"status_code": response.status_code, "story_id": self.story_id})
                else:
                    self.log_test("Create Story", False, 
                                "Story response missing required fields",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 401:
                self.log_test("Create Story", False, 
                            "Authentication failed",
                            {"status_code": response.status_code})
            else:
                self.log_test("Create Story", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Create Story", False, f"Request failed: {str(e)}")
    
    def test_get_all_stories(self):
        """Test GET /api/stories"""
        print("\n🧪 Testing Get All Stories...")
        
        try:
            response = requests.get(f"{BASE_URL}/stories", 
                                  headers=HEADERS,
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get All Stories", True, 
                                f"Retrieved {len(data)} stories successfully",
                                {"status_code": response.status_code, "story_count": len(data)})
                else:
                    self.log_test("Get All Stories", False, 
                                "Expected array of stories",
                                {"status_code": response.status_code, "response_type": type(data)})
            else:
                self.log_test("Get All Stories", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Get All Stories", False, f"Request failed: {str(e)}")
    
    def test_like_story(self):
        """Test POST /api/stories/{story_id}/like"""
        print("\n🧪 Testing Like Story...")
        
        if not self.auth_token:
            self.log_test("Like Story", False, "No auth token available")
            return
            
        if not self.story_id:
            self.log_test("Like Story", False, "No story ID available")
            return
            
        auth_headers = {
            **HEADERS,
            "Authorization": f"Bearer {self.auth_token}"
        }
        
        try:
            response = requests.post(f"{BASE_URL}/stories/{self.story_id}/like", 
                                   headers=auth_headers,
                                   timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "action" in data and "likes_count" in data:
                    self.log_test("Like Story", True, 
                                f"Story {data['action']} successfully",
                                {"status_code": response.status_code, "action": data["action"], "likes": data["likes_count"]})
                else:
                    self.log_test("Like Story", False, 
                                "Like response missing required fields",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 404:
                self.log_test("Like Story", False, 
                            "Story not found",
                            {"status_code": response.status_code})
            elif response.status_code == 401:
                self.log_test("Like Story", False, 
                            "Authentication failed",
                            {"status_code": response.status_code})
            else:
                self.log_test("Like Story", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Like Story", False, f"Request failed: {str(e)}")
    
    def test_seed_books(self):
        """Test POST /api/seed-books"""
        print("\n🧪 Testing Seed Books...")
        
        try:
            response = requests.post(f"{BASE_URL}/seed-books", 
                                   headers=HEADERS,
                                   timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data:
                    self.log_test("Seed Books", True, 
                                f"Books seeded: {data['message']}",
                                {"status_code": response.status_code})
                else:
                    self.log_test("Seed Books", False, 
                                "Seed response missing message",
                                {"status_code": response.status_code, "response": data})
            else:
                self.log_test("Seed Books", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Seed Books", False, f"Request failed: {str(e)}")
    
    def test_get_all_books(self):
        """Test GET /api/books"""
        print("\n🧪 Testing Get All Books...")
        
        try:
            response = requests.get(f"{BASE_URL}/books", 
                                  headers=HEADERS,
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    if len(data) > 0:
                        self.book_id = data[0]["id"]  # Store first book ID for next test
                    self.log_test("Get All Books", True, 
                                f"Retrieved {len(data)} books successfully",
                                {"status_code": response.status_code, "book_count": len(data)})
                else:
                    self.log_test("Get All Books", False, 
                                "Expected array of books",
                                {"status_code": response.status_code, "response_type": type(data)})
            else:
                self.log_test("Get All Books", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Get All Books", False, f"Request failed: {str(e)}")
    
    def test_get_single_book(self):
        """Test GET /api/books/{book_id}"""
        print("\n🧪 Testing Get Single Book...")
        
        if not self.book_id:
            self.log_test("Get Single Book", False, "No book ID available")
            return
            
        try:
            response = requests.get(f"{BASE_URL}/books/{self.book_id}", 
                                  headers=HEADERS,
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["id", "title", "author", "content", "created_at"]
                if all(field in data for field in required_fields):
                    self.log_test("Get Single Book", True, 
                                f"Book retrieved successfully: {data['title']}",
                                {"status_code": response.status_code, "book_title": data["title"]})
                else:
                    self.log_test("Get Single Book", False, 
                                "Book response missing required fields",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 404:
                self.log_test("Get Single Book", False, 
                            "Book not found",
                            {"status_code": response.status_code})
            else:
                self.log_test("Get Single Book", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Get Single Book", False, f"Request failed: {str(e)}")
    
    def test_update_profile(self):
        """Test PUT /api/auth/profile"""
        print("\n🧪 Testing Update Profile...")
        
        if not self.auth_token:
            self.log_test("Update Profile", False, "No auth token available")
            return
            
        auth_headers = {
            **HEADERS,
            "Authorization": f"Bearer {self.auth_token}"
        }
        
        # Test data as specified in review request
        profile_data = {
            "username": "newdemouser"
        }
        
        try:
            response = requests.put(f"{BASE_URL}/auth/profile", 
                                  json=profile_data, 
                                  headers=auth_headers,
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["id", "email", "username", "created_at"]
                if all(field in data for field in required_fields):
                    self.log_test("Update Profile", True, 
                                f"Profile updated successfully, new username: {data['username']}",
                                {"status_code": response.status_code, "new_username": data["username"]})
                else:
                    self.log_test("Update Profile", False, 
                                "Profile response missing required fields",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 400:
                self.log_test("Update Profile", False, 
                            "Bad request - username may be taken",
                            {"status_code": response.status_code})
            elif response.status_code == 401:
                self.log_test("Update Profile", False, 
                            "Authentication failed",
                            {"status_code": response.status_code})
            else:
                self.log_test("Update Profile", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Update Profile", False, f"Request failed: {str(e)}")
    
    def test_create_comment(self):
        """Test POST /api/stories/{story_id}/comments"""
        print("\n🧪 Testing Create Comment...")
        
        if not self.auth_token:
            self.log_test("Create Comment", False, "No auth token available")
            return
            
        if not self.story_id:
            self.log_test("Create Comment", False, "No story ID available")
            return
            
        auth_headers = {
            **HEADERS,
            "Authorization": f"Bearer {self.auth_token}"
        }
        
        # Test data as specified in review request
        comment_data = {
            "text": "Great story! Love it!"
        }
        
        try:
            response = requests.post(f"{BASE_URL}/stories/{self.story_id}/comments", 
                                   json=comment_data, 
                                   headers=auth_headers,
                                   timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                required_fields = ["id", "user_id", "username", "text", "created_at"]
                if all(field in data for field in required_fields):
                    self.comment_id = data["id"]
                    self.log_test("Create Comment", True, 
                                f"Comment created successfully: {data['text']}",
                                {"status_code": response.status_code, "comment_id": self.comment_id})
                else:
                    self.log_test("Create Comment", False, 
                                "Comment response missing required fields",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 404:
                self.log_test("Create Comment", False, 
                            "Story not found",
                            {"status_code": response.status_code})
            elif response.status_code == 401:
                self.log_test("Create Comment", False, 
                            "Authentication failed",
                            {"status_code": response.status_code})
            else:
                self.log_test("Create Comment", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Create Comment", False, f"Request failed: {str(e)}")
    
    def test_get_comments(self):
        """Test GET /api/stories/{story_id}/comments"""
        print("\n🧪 Testing Get Comments...")
        
        if not self.story_id:
            self.log_test("Get Comments", False, "No story ID available")
            return
            
        try:
            response = requests.get(f"{BASE_URL}/stories/{self.story_id}/comments", 
                                  headers=HEADERS,
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get Comments", True, 
                                f"Retrieved {len(data)} comments successfully",
                                {"status_code": response.status_code, "comment_count": len(data)})
                else:
                    self.log_test("Get Comments", False, 
                                "Expected array of comments",
                                {"status_code": response.status_code, "response_type": type(data)})
            elif response.status_code == 404:
                self.log_test("Get Comments", False, 
                            "Story not found",
                            {"status_code": response.status_code})
            else:
                self.log_test("Get Comments", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Get Comments", False, f"Request failed: {str(e)}")
    
    def test_delete_comment(self):
        """Test DELETE /api/comments/{comment_id}"""
        print("\n🧪 Testing Delete Comment...")
        
        if not self.auth_token:
            self.log_test("Delete Comment", False, "No auth token available")
            return
            
        if not self.comment_id:
            self.log_test("Delete Comment", False, "No comment ID available")
            return
            
        auth_headers = {
            **HEADERS,
            "Authorization": f"Bearer {self.auth_token}"
        }
        
        try:
            response = requests.delete(f"{BASE_URL}/comments/{self.comment_id}", 
                                     headers=auth_headers,
                                     timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data:
                    self.log_test("Delete Comment", True, 
                                f"Comment deleted: {data['message']}",
                                {"status_code": response.status_code})
                else:
                    self.log_test("Delete Comment", False, 
                                "Delete response missing message",
                                {"status_code": response.status_code, "response": data})
            elif response.status_code == 404:
                self.log_test("Delete Comment", False, 
                            "Comment not found",
                            {"status_code": response.status_code})
            elif response.status_code == 401:
                self.log_test("Delete Comment", False, 
                            "Authentication failed",
                            {"status_code": response.status_code})
            elif response.status_code == 403:
                self.log_test("Delete Comment", False, 
                            "Not authorized to delete this comment",
                            {"status_code": response.status_code})
            else:
                self.log_test("Delete Comment", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Delete Comment", False, f"Request failed: {str(e)}")
    
    def test_inbox(self):
        """Test GET /api/inbox"""
        print("\n🧪 Testing Inbox...")
        
        if not self.auth_token:
            self.log_test("Inbox", False, "No auth token available")
            return
            
        auth_headers = {
            **HEADERS,
            "Authorization": f"Bearer {self.auth_token}"
        }
        
        try:
            response = requests.get(f"{BASE_URL}/inbox", 
                                  headers=auth_headers,
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Inbox", True, 
                                f"Retrieved {len(data)} inbox stories successfully",
                                {"status_code": response.status_code, "inbox_story_count": len(data)})
                else:
                    self.log_test("Inbox", False, 
                                "Expected array of stories",
                                {"status_code": response.status_code, "response_type": type(data)})
            elif response.status_code == 401:
                self.log_test("Inbox", False, 
                            "Authentication failed",
                            {"status_code": response.status_code})
            else:
                self.log_test("Inbox", False, 
                            f"Unexpected status code: {response.status_code}",
                            {"status_code": response.status_code, "response": response.text})
                
        except requests.exceptions.RequestException as e:
            self.log_test("Inbox", False, f"Request failed: {str(e)}")
    
    def run_all_tests(self):
        """Run all API tests in sequence"""
        print(f"🚀 Starting StoryVerse API Testing - NEW Endpoints Focus")
        print(f"📡 Base URL: {BASE_URL}")
        print("="*60)
        
        # Run original tests first
        self.test_user_registration()
        self.test_user_login()
        self.test_get_current_user()
        self.test_create_story()
        self.test_get_all_stories()
        self.test_like_story()
        
        # NEW ENDPOINTS TESTING
        print("\n🆕 TESTING NEW ENDPOINTS FROM REVIEW REQUEST")
        print("="*60)
        self.test_update_profile()
        self.test_create_comment()
        self.test_get_comments()
        self.test_delete_comment()
        self.test_inbox()
        
        # Keep books tests for completeness
        self.test_seed_books()
        self.test_get_all_books()
        self.test_get_single_book()
        
        # Summary
        print("\n" + "="*60)
        print("📊 TEST SUMMARY")
        print("="*60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        failed = len(self.test_results) - passed
        
        print(f"Total Tests: {len(self.test_results)}")
        print(f"✅ Passed: {passed}")
        print(f"❌ Failed: {failed}")
        
        if failed > 0:
            print(f"\n🚨 FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"   • {result['test']}: {result['message']}")
        
        return failed == 0

if __name__ == "__main__":
    tester = StoryVerseAPITester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)