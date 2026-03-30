#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime, timedelta

class CoworkingAPITester:
    def __init__(self, base_url="https://workspace-book-2.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.admin_token = None
        self.user_token = None
        self.test_user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def test_health_check(self):
        """Test API health check"""
        try:
            response = self.session.get(f"{self.base_url}/api/")
            success = response.status_code == 200
            details = f"Status: {response.status_code}"
            if success:
                data = response.json()
                details += f", Message: {data.get('message', 'No message')}"
            self.log_test("Health Check", success, details)
            return success
        except Exception as e:
            self.log_test("Health Check", False, str(e))
            return False

    def test_admin_login(self):
        """Test admin login"""
        try:
            response = self.session.post(
                f"{self.base_url}/api/auth/login",
                json={"email": "admin@cowork.com", "password": "Admin123!"}
            )
            success = response.status_code == 200
            if success:
                data = response.json()
                success = data.get("role") == "admin"
                details = f"Role: {data.get('role')}, Email: {data.get('email')}"
            else:
                details = f"Status: {response.status_code}, Response: {response.text}"
            
            self.log_test("Admin Login", success, details)
            return success
        except Exception as e:
            self.log_test("Admin Login", False, str(e))
            return False

    def test_get_auth_me(self):
        """Test getting current user info"""
        try:
            response = self.session.get(f"{self.base_url}/api/auth/me")
            success = response.status_code == 200
            if success:
                data = response.json()
                details = f"User: {data.get('name')}, Role: {data.get('role')}"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Get Auth Me", success, details)
            return success
        except Exception as e:
            self.log_test("Get Auth Me", False, str(e))
            return False

    def test_get_desks(self):
        """Test getting all desks"""
        try:
            response = self.session.get(f"{self.base_url}/api/desks")
            success = response.status_code == 200
            if success:
                data = response.json()
                success = len(data) == 12
                details = f"Found {len(data)} desks (expected 12)"
                if success:
                    available_count = sum(1 for d in data if d.get('is_available', True))
                    details += f", {available_count} available"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Get Desks", success, details)
            return success, data if success else []
        except Exception as e:
            self.log_test("Get Desks", False, str(e))
            return False, []

    def test_create_user(self):
        """Test creating a new user"""
        try:
            test_user = {
                "name": f"Test User {datetime.now().strftime('%H%M%S')}",
                "email": f"testuser{datetime.now().strftime('%H%M%S')}@test.com",
                "password": "TestPass123!"
            }
            
            response = self.session.post(
                f"{self.base_url}/api/admin/users",
                json=test_user
            )
            success = response.status_code == 200
            if success:
                data = response.json()
                self.test_user_id = data.get("id")
                details = f"Created user: {data.get('name')} ({data.get('email')})"
            else:
                details = f"Status: {response.status_code}, Response: {response.text}"
            
            self.log_test("Create User", success, details)
            return success, test_user if success else None
        except Exception as e:
            self.log_test("Create User", False, str(e))
            return False, None

    def test_get_users(self):
        """Test getting all users"""
        try:
            response = self.session.get(f"{self.base_url}/api/admin/users")
            success = response.status_code == 200
            if success:
                data = response.json()
                admin_count = sum(1 for u in data if u.get('role') == 'admin')
                user_count = sum(1 for u in data if u.get('role') == 'user')
                details = f"Found {len(data)} users ({admin_count} admin, {user_count} regular)"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Get Users", success, details)
            return success
        except Exception as e:
            self.log_test("Get Users", False, str(e))
            return False

    def test_user_login(self, user_credentials):
        """Test user login"""
        if not user_credentials:
            self.log_test("User Login", False, "No user credentials available")
            return False
            
        try:
            # Logout first to clear admin session
            self.session.post(f"{self.base_url}/api/auth/logout")
            
            response = self.session.post(
                f"{self.base_url}/api/auth/login",
                json={"email": user_credentials["email"], "password": user_credentials["password"]}
            )
            success = response.status_code == 200
            if success:
                data = response.json()
                success = data.get("role") == "user"
                details = f"Role: {data.get('role')}, Email: {data.get('email')}"
            else:
                details = f"Status: {response.status_code}, Response: {response.text}"
            
            self.log_test("User Login", success, details)
            return success
        except Exception as e:
            self.log_test("User Login", False, str(e))
            return False

    def test_toggle_desk_availability(self):
        """Test toggling desk availability (admin only)"""
        try:
            # Login as admin first
            self.session.post(f"{self.base_url}/api/auth/logout")
            admin_login = self.session.post(
                f"{self.base_url}/api/auth/login",
                json={"email": "admin@cowork.com", "password": "Admin123!"}
            )
            
            if admin_login.status_code != 200:
                self.log_test("Toggle Desk Availability", False, "Admin login failed")
                return False
            
            # Toggle desk 1 to unavailable
            response = self.session.put(
                f"{self.base_url}/api/admin/desks/1",
                json={"is_available": False}
            )
            success = response.status_code == 200
            
            if success:
                # Toggle back to available
                response2 = self.session.put(
                    f"{self.base_url}/api/admin/desks/1",
                    json={"is_available": True}
                )
                success = response2.status_code == 200
                details = "Successfully toggled desk 1 availability"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Toggle Desk Availability", success, details)
            return success
        except Exception as e:
            self.log_test("Toggle Desk Availability", False, str(e))
            return False

    def test_create_booking(self, user_credentials):
        """Test creating a booking"""
        if not user_credentials:
            self.log_test("Create Booking", False, "No user credentials available")
            return False, None
            
        try:
            # Login as user
            self.session.post(f"{self.base_url}/api/auth/logout")
            user_login = self.session.post(
                f"{self.base_url}/api/auth/login",
                json={"email": user_credentials["email"], "password": user_credentials["password"]}
            )
            
            if user_login.status_code != 200:
                self.log_test("Create Booking", False, "User login failed")
                return False, None
            
            # Create booking for tomorrow
            tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
            response = self.session.post(
                f"{self.base_url}/api/bookings",
                json={"desk_id": 1, "dates": [tomorrow]}
            )
            success = response.status_code == 200
            booking_id = None
            
            if success:
                data = response.json()
                bookings = data.get("bookings", [])
                if bookings:
                    booking_id = bookings[0].get("id")
                details = f"Created booking for desk 1 on {tomorrow}"
            else:
                details = f"Status: {response.status_code}, Response: {response.text}"
            
            self.log_test("Create Booking", success, details)
            return success, booking_id
        except Exception as e:
            self.log_test("Create Booking", False, str(e))
            return False, None

    def test_get_my_bookings(self):
        """Test getting user's bookings"""
        try:
            response = self.session.get(f"{self.base_url}/api/bookings")
            success = response.status_code == 200
            if success:
                data = response.json()
                details = f"Found {len(data)} bookings"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Get My Bookings", success, details)
            return success
        except Exception as e:
            self.log_test("Get My Bookings", False, str(e))
            return False

    def test_get_bookings_by_dates(self):
        """Test getting bookings by dates"""
        try:
            tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
            response = self.session.get(f"{self.base_url}/api/bookings/by-dates?dates={tomorrow}")
            success = response.status_code == 200
            if success:
                data = response.json()
                details = f"Found {len(data)} bookings for {tomorrow}"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Get Bookings by Dates", success, details)
            return success
        except Exception as e:
            self.log_test("Get Bookings by Dates", False, str(e))
            return False

    def test_admin_get_all_bookings(self):
        """Test admin getting all bookings"""
        try:
            # Login as admin
            self.session.post(f"{self.base_url}/api/auth/logout")
            admin_login = self.session.post(
                f"{self.base_url}/api/auth/login",
                json={"email": "admin@cowork.com", "password": "Admin123!"}
            )
            
            if admin_login.status_code != 200:
                self.log_test("Admin Get All Bookings", False, "Admin login failed")
                return False
            
            response = self.session.get(f"{self.base_url}/api/admin/bookings")
            success = response.status_code == 200
            if success:
                data = response.json()
                details = f"Found {len(data)} total bookings"
                # Check if user names are included (admin view)
                if data and 'user_name' in data[0]:
                    details += " with user names"
            else:
                details = f"Status: {response.status_code}"
            
            self.log_test("Admin Get All Bookings", success, details)
            return success
        except Exception as e:
            self.log_test("Admin Get All Bookings", False, str(e))
            return False

    def test_cancel_booking(self, booking_id):
        """Test canceling a booking"""
        if not booking_id:
            self.log_test("Cancel Booking", False, "No booking ID available")
            return False
            
        try:
            response = self.session.delete(f"{self.base_url}/api/bookings/{booking_id}")
            success = response.status_code == 200
            details = f"Booking {booking_id} cancelled" if success else f"Status: {response.status_code}"
            
            self.log_test("Cancel Booking", success, details)
            return success
        except Exception as e:
            self.log_test("Cancel Booking", False, str(e))
            return False

    def test_logout(self):
        """Test logout"""
        try:
            response = self.session.post(f"{self.base_url}/api/auth/logout")
            success = response.status_code == 200
            details = "Successfully logged out" if success else f"Status: {response.status_code}"
            
            self.log_test("Logout", success, details)
            return success
        except Exception as e:
            self.log_test("Logout", False, str(e))
            return False

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Coworking API Tests...")
        print("=" * 50)
        
        # Basic connectivity
        if not self.test_health_check():
            print("❌ Health check failed - stopping tests")
            return False
        
        # Admin authentication and user management
        if not self.test_admin_login():
            print("❌ Admin login failed - stopping tests")
            return False
        
        if not self.test_get_auth_me():
            print("❌ Auth me failed")
            return False
        
        # Desk management
        desk_success, desks = self.test_get_desks()
        if not desk_success:
            print("❌ Get desks failed")
            return False
        
        # User management
        if not self.test_get_users():
            print("❌ Get users failed")
        
        user_success, user_credentials = self.test_create_user()
        if not user_success:
            print("❌ Create user failed")
            return False
        
        if not self.test_toggle_desk_availability():
            print("❌ Toggle desk availability failed")
        
        # User authentication and booking
        if not self.test_user_login(user_credentials):
            print("❌ User login failed")
            return False
        
        booking_success, booking_id = self.test_create_booking(user_credentials)
        if not booking_success:
            print("❌ Create booking failed")
        
        if not self.test_get_my_bookings():
            print("❌ Get my bookings failed")
        
        if not self.test_get_bookings_by_dates():
            print("❌ Get bookings by dates failed")
        
        # Admin booking management
        if not self.test_admin_get_all_bookings():
            print("❌ Admin get all bookings failed")
        
        # Cleanup
        if booking_id:
            # Login as user to cancel booking
            self.test_user_login(user_credentials)
            self.test_cancel_booking(booking_id)
        
        self.test_logout()
        
        return True

    def print_summary(self):
        """Print test summary"""
        print("\n" + "=" * 50)
        print(f"📊 Test Summary: {self.tests_passed}/{self.tests_run} tests passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
        else:
            print("❌ Some tests failed:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['details']}")
        
        return self.tests_passed == self.tests_run

def main():
    tester = CoworkingAPITester()
    
    try:
        success = tester.run_all_tests()
        tester.print_summary()
        return 0 if success else 1
    except KeyboardInterrupt:
        print("\n⚠️ Tests interrupted by user")
        return 1
    except Exception as e:
        print(f"\n💥 Unexpected error: {e}")
        return 1

if __name__ == "__main__":
    sys.exit(main())