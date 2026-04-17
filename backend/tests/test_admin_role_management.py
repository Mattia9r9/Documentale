"""
Test Admin Role Management Features
- Create user with admin role
- Create user without admin role (default)
- Update user role from user to admin
- Update user role from admin to user
- Cannot change own role
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAdminRoleManagement:
    """Test admin role management endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup: Login as admin and get session"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
        # Login as admin
        login_response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "admin@cowork.com", "password": "Admin123!"}
        )
        assert login_response.status_code == 200, f"Admin login failed: {login_response.text}"
        self.admin_data = login_response.json()
        print(f"Logged in as admin: {self.admin_data['email']}")
        
        # Store created user IDs for cleanup
        self.created_user_ids = []
        
        yield
        
        # Cleanup: Delete test users
        for user_id in self.created_user_ids:
            try:
                self.session.delete(f"{BASE_URL}/api/admin/users/{user_id}")
            except:
                pass
    
    def test_create_user_with_admin_role(self):
        """Test creating a user with admin role"""
        timestamp = int(time.time())
        user_data = {
            "email": f"TEST_admin_user_{timestamp}@test.com",
            "password": "TestPass123!",
            "name": f"Test Admin User {timestamp}",
            "role": "admin"
        }
        
        response = self.session.post(
            f"{BASE_URL}/api/admin/users",
            json=user_data
        )
        
        assert response.status_code == 200, f"Create admin user failed: {response.text}"
        
        created_user = response.json()
        self.created_user_ids.append(created_user["id"])
        
        # Verify role is admin
        assert created_user["role"] == "admin", f"Expected role 'admin', got '{created_user['role']}'"
        assert created_user["email"] == user_data["email"].lower()
        assert created_user["name"] == user_data["name"]
        
        print(f"✓ Created user with admin role: {created_user['email']} (role={created_user['role']})")
    
    def test_create_user_without_admin_role(self):
        """Test creating a user without specifying role (should default to 'user')"""
        timestamp = int(time.time())
        user_data = {
            "email": f"TEST_regular_user_{timestamp}@test.com",
            "password": "TestPass123!",
            "name": f"Test Regular User {timestamp}"
            # No role specified - should default to 'user'
        }
        
        response = self.session.post(
            f"{BASE_URL}/api/admin/users",
            json=user_data
        )
        
        assert response.status_code == 200, f"Create user failed: {response.text}"
        
        created_user = response.json()
        self.created_user_ids.append(created_user["id"])
        
        # Verify role is user (default)
        assert created_user["role"] == "user", f"Expected role 'user', got '{created_user['role']}'"
        
        print(f"✓ Created user with default role: {created_user['email']} (role={created_user['role']})")
    
    def test_create_user_with_explicit_user_role(self):
        """Test creating a user with explicit 'user' role"""
        timestamp = int(time.time())
        user_data = {
            "email": f"TEST_explicit_user_{timestamp}@test.com",
            "password": "TestPass123!",
            "name": f"Test Explicit User {timestamp}",
            "role": "user"
        }
        
        response = self.session.post(
            f"{BASE_URL}/api/admin/users",
            json=user_data
        )
        
        assert response.status_code == 200, f"Create user failed: {response.text}"
        
        created_user = response.json()
        self.created_user_ids.append(created_user["id"])
        
        # Verify role is user
        assert created_user["role"] == "user", f"Expected role 'user', got '{created_user['role']}'"
        
        print(f"✓ Created user with explicit user role: {created_user['email']} (role={created_user['role']})")
    
    def test_update_user_role_from_user_to_admin(self):
        """Test updating a user's role from 'user' to 'admin'"""
        timestamp = int(time.time())
        
        # First create a regular user
        user_data = {
            "email": f"TEST_role_change_{timestamp}@test.com",
            "password": "TestPass123!",
            "name": f"Test Role Change {timestamp}",
            "role": "user"
        }
        
        create_response = self.session.post(
            f"{BASE_URL}/api/admin/users",
            json=user_data
        )
        assert create_response.status_code == 200
        created_user = create_response.json()
        self.created_user_ids.append(created_user["id"])
        
        assert created_user["role"] == "user"
        print(f"Created user with role 'user': {created_user['id']}")
        
        # Update role to admin
        update_response = self.session.put(
            f"{BASE_URL}/api/admin/users/{created_user['id']}/role",
            json={"role": "admin"}
        )
        
        assert update_response.status_code == 200, f"Update role failed: {update_response.text}"
        
        # Verify the update via GET users list
        users_response = self.session.get(f"{BASE_URL}/api/admin/users")
        assert users_response.status_code == 200
        
        users = users_response.json()
        updated_user = next((u for u in users if u["id"] == created_user["id"]), None)
        
        assert updated_user is not None, "User not found in users list"
        assert updated_user["role"] == "admin", f"Expected role 'admin', got '{updated_user['role']}'"
        
        print(f"✓ Updated user role from 'user' to 'admin': {updated_user['email']}")
    
    def test_update_user_role_from_admin_to_user(self):
        """Test updating a user's role from 'admin' to 'user'"""
        timestamp = int(time.time())
        
        # First create an admin user
        user_data = {
            "email": f"TEST_admin_to_user_{timestamp}@test.com",
            "password": "TestPass123!",
            "name": f"Test Admin to User {timestamp}",
            "role": "admin"
        }
        
        create_response = self.session.post(
            f"{BASE_URL}/api/admin/users",
            json=user_data
        )
        assert create_response.status_code == 200
        created_user = create_response.json()
        self.created_user_ids.append(created_user["id"])
        
        assert created_user["role"] == "admin"
        print(f"Created user with role 'admin': {created_user['id']}")
        
        # Update role to user
        update_response = self.session.put(
            f"{BASE_URL}/api/admin/users/{created_user['id']}/role",
            json={"role": "user"}
        )
        
        assert update_response.status_code == 200, f"Update role failed: {update_response.text}"
        
        # Verify the update via GET users list
        users_response = self.session.get(f"{BASE_URL}/api/admin/users")
        assert users_response.status_code == 200
        
        users = users_response.json()
        updated_user = next((u for u in users if u["id"] == created_user["id"]), None)
        
        assert updated_user is not None, "User not found in users list"
        assert updated_user["role"] == "user", f"Expected role 'user', got '{updated_user['role']}'"
        
        print(f"✓ Updated user role from 'admin' to 'user': {updated_user['email']}")
    
    def test_cannot_change_own_role(self):
        """Test that admin cannot change their own role"""
        admin_id = self.admin_data["id"]
        
        # Try to change own role
        update_response = self.session.put(
            f"{BASE_URL}/api/admin/users/{admin_id}/role",
            json={"role": "user"}
        )
        
        assert update_response.status_code == 400, f"Expected 400, got {update_response.status_code}"
        
        error_data = update_response.json()
        assert "detail" in error_data
        assert "own" in error_data["detail"].lower() or "cannot" in error_data["detail"].lower()
        
        print(f"✓ Correctly prevented admin from changing own role: {error_data['detail']}")
    
    def test_invalid_role_rejected(self):
        """Test that invalid role values are rejected"""
        timestamp = int(time.time())
        
        # First create a user
        user_data = {
            "email": f"TEST_invalid_role_{timestamp}@test.com",
            "password": "TestPass123!",
            "name": f"Test Invalid Role {timestamp}",
            "role": "user"
        }
        
        create_response = self.session.post(
            f"{BASE_URL}/api/admin/users",
            json=user_data
        )
        assert create_response.status_code == 200
        created_user = create_response.json()
        self.created_user_ids.append(created_user["id"])
        
        # Try to set invalid role
        update_response = self.session.put(
            f"{BASE_URL}/api/admin/users/{created_user['id']}/role",
            json={"role": "superadmin"}  # Invalid role
        )
        
        assert update_response.status_code == 400, f"Expected 400 for invalid role, got {update_response.status_code}"
        
        print(f"✓ Correctly rejected invalid role 'superadmin'")
    
    def test_update_nonexistent_user_role(self):
        """Test updating role for non-existent user returns 404"""
        fake_id = "000000000000000000000000"  # Valid ObjectId format but doesn't exist
        
        update_response = self.session.put(
            f"{BASE_URL}/api/admin/users/{fake_id}/role",
            json={"role": "admin"}
        )
        
        assert update_response.status_code == 404, f"Expected 404, got {update_response.status_code}"
        
        print(f"✓ Correctly returned 404 for non-existent user")
    
    def test_list_users_shows_roles(self):
        """Test that GET /api/admin/users returns user roles"""
        response = self.session.get(f"{BASE_URL}/api/admin/users")
        
        assert response.status_code == 200
        
        users = response.json()
        assert len(users) > 0, "No users found"
        
        # Check that all users have role field
        for user in users:
            assert "role" in user, f"User {user.get('email')} missing 'role' field"
            assert user["role"] in ["admin", "user"], f"Invalid role: {user['role']}"
        
        print(f"✓ All {len(users)} users have valid role field")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
