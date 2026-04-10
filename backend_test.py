#!/usr/bin/env python3

import requests
import sys
from datetime import datetime, timedelta
import json

class ParkingAPITester:
    def __init__(self, base_url="https://workspace-book-2.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({'Content-Type': 'application/json'})
        self.tests_run = 0
        self.tests_passed = 0
        self.user_token = None

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED {details}")
        else:
            print(f"❌ {name} - FAILED {details}")
        return success

    def test_login(self):
        """Test admin login"""
        try:
            response = self.session.post(
                f"{self.base_url}/api/auth/login",
                json={"email": "admin@cowork.com", "password": "Admin123!"}
            )
            
            if response.status_code == 200:
                data = response.json()
                return self.log_test("Admin Login", True, f"- User: {data.get('name', 'Unknown')}")
            else:
                return self.log_test("Admin Login", False, f"- Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            return self.log_test("Admin Login", False, f"- Error: {str(e)}")

    def test_parking_spots_endpoint(self):
        """Test GET /api/parking/spots"""
        try:
            response = self.session.get(f"{self.base_url}/api/parking/spots")
            
            if response.status_code == 200:
                data = response.json()
                spots = data.get('spots', [])
                zones = data.get('zones', {})
                
                # Verify 7 spots
                if len(spots) == 7 and spots == [1, 2, 3, 4, 5, 6, 7]:
                    # Verify 3 zones
                    if len(zones) == 3 and 'A' in zones and 'B' in zones and 'C' in zones:
                        # Verify zone configuration
                        zone_a = zones['A']['spots'] == [1, 2]
                        zone_b = zones['B']['spots'] == [3, 4, 5]
                        zone_c = zones['C']['spots'] == [6, 7]
                        
                        if zone_a and zone_b and zone_c:
                            return self.log_test("Parking Spots Configuration", True, "- 7 spots in 3 zones correctly configured")
                        else:
                            return self.log_test("Parking Spots Configuration", False, f"- Zone configuration incorrect: A={zones['A']['spots']}, B={zones['B']['spots']}, C={zones['C']['spots']}")
                    else:
                        return self.log_test("Parking Spots Configuration", False, f"- Expected 3 zones (A,B,C), got: {list(zones.keys())}")
                else:
                    return self.log_test("Parking Spots Configuration", False, f"- Expected 7 spots [1,2,3,4,5,6,7], got: {spots}")
            else:
                return self.log_test("Parking Spots Configuration", False, f"- Status: {response.status_code}")
        except Exception as e:
            return self.log_test("Parking Spots Configuration", False, f"- Error: {str(e)}")

    def test_parking_booking_creation(self):
        """Test POST /api/parking/bookings"""
        try:
            # Test booking spot 1 for tomorrow morning
            tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
            
            response = self.session.post(
                f"{self.base_url}/api/parking/bookings",
                json={
                    "spot_id": 1,
                    "date": tomorrow,
                    "period": "morning"
                }
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get('spot_id') == 1 and data.get('period') == 'morning':
                    return self.log_test("Parking Booking Creation", True, f"- Spot 1 booked for {tomorrow} morning")
                else:
                    return self.log_test("Parking Booking Creation", False, f"- Unexpected response: {data}")
            else:
                return self.log_test("Parking Booking Creation", False, f"- Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            return self.log_test("Parking Booking Creation", False, f"- Error: {str(e)}")

    def test_parking_booking_conflict(self):
        """Test booking conflict detection"""
        try:
            # Try to book the same spot and period again
            tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
            
            response = self.session.post(
                f"{self.base_url}/api/parking/bookings",
                json={
                    "spot_id": 1,
                    "date": tomorrow,
                    "period": "morning"
                }
            )
            
            if response.status_code == 400:
                return self.log_test("Parking Booking Conflict Detection", True, "- Correctly rejected duplicate booking")
            else:
                return self.log_test("Parking Booking Conflict Detection", False, f"- Expected 400, got {response.status_code}")
        except Exception as e:
            return self.log_test("Parking Booking Conflict Detection", False, f"- Error: {str(e)}")

    def test_parking_periods(self):
        """Test different parking periods"""
        try:
            tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
            
            # Test afternoon booking for same spot (should work)
            response = self.session.post(
                f"{self.base_url}/api/parking/bookings",
                json={
                    "spot_id": 1,
                    "date": tomorrow,
                    "period": "afternoon"
                }
            )
            
            if response.status_code == 200:
                # Test full day booking for different spot
                response2 = self.session.post(
                    f"{self.base_url}/api/parking/bookings",
                    json={
                        "spot_id": 2,
                        "date": tomorrow,
                        "period": "full_day"
                    }
                )
                
                if response2.status_code == 200:
                    return self.log_test("Parking Period Booking", True, "- Morning, afternoon, and full_day periods work")
                else:
                    return self.log_test("Parking Period Booking", False, f"- Full day booking failed: {response2.status_code}")
            else:
                return self.log_test("Parking Period Booking", False, f"- Afternoon booking failed: {response.status_code}")
        except Exception as e:
            return self.log_test("Parking Period Booking", False, f"- Error: {str(e)}")

    def test_get_my_parking_bookings(self):
        """Test GET /api/parking/bookings"""
        try:
            response = self.session.get(f"{self.base_url}/api/parking/bookings")
            
            if response.status_code == 200:
                bookings = response.json()
                if isinstance(bookings, list) and len(bookings) >= 3:  # We created 3 bookings
                    return self.log_test("Get My Parking Bookings", True, f"- Retrieved {len(bookings)} bookings")
                else:
                    return self.log_test("Get My Parking Bookings", False, f"- Expected at least 3 bookings, got {len(bookings) if isinstance(bookings, list) else 'invalid response'}")
            else:
                return self.log_test("Get My Parking Bookings", False, f"- Status: {response.status_code}")
        except Exception as e:
            return self.log_test("Get My Parking Bookings", False, f"- Error: {str(e)}")

    def test_get_parking_bookings_by_date(self):
        """Test GET /api/parking/bookings/by-date"""
        try:
            tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
            response = self.session.get(f"{self.base_url}/api/parking/bookings/by-date?date={tomorrow}")
            
            if response.status_code == 200:
                bookings = response.json()
                if isinstance(bookings, list) and len(bookings) >= 3:  # We created 3 bookings for tomorrow
                    # Check if bookings have required fields
                    first_booking = bookings[0]
                    required_fields = ['id', 'spot_id', 'date', 'period', 'is_mine']
                    if all(field in first_booking for field in required_fields):
                        return self.log_test("Get Parking Bookings by Date", True, f"- Retrieved {len(bookings)} bookings for {tomorrow}")
                    else:
                        return self.log_test("Get Parking Bookings by Date", False, f"- Missing required fields in response")
                else:
                    return self.log_test("Get Parking Bookings by Date", False, f"- Expected at least 3 bookings, got {len(bookings) if isinstance(bookings, list) else 'invalid response'}")
            else:
                return self.log_test("Get Parking Bookings by Date", False, f"- Status: {response.status_code}")
        except Exception as e:
            return self.log_test("Get Parking Bookings by Date", False, f"- Error: {str(e)}")

    def test_invalid_parking_requests(self):
        """Test invalid parking booking requests"""
        try:
            tomorrow = (datetime.now() + timedelta(days=1)).strftime('%Y-%m-%d')
            
            # Test invalid spot
            response1 = self.session.post(
                f"{self.base_url}/api/parking/bookings",
                json={"spot_id": 99, "date": tomorrow, "period": "morning"}
            )
            
            # Test invalid period
            response2 = self.session.post(
                f"{self.base_url}/api/parking/bookings",
                json={"spot_id": 3, "date": tomorrow, "period": "invalid_period"}
            )
            
            if response1.status_code == 400 and response2.status_code == 400:
                return self.log_test("Invalid Parking Requests", True, "- Correctly rejected invalid spot and period")
            else:
                return self.log_test("Invalid Parking Requests", False, f"- Expected 400 for both, got {response1.status_code} and {response2.status_code}")
        except Exception as e:
            return self.log_test("Invalid Parking Requests", False, f"- Error: {str(e)}")

    def run_all_tests(self):
        """Run all parking API tests"""
        print("🚀 Starting Parking API Tests...")
        print("=" * 50)
        
        # Login first
        if not self.test_login():
            print("❌ Login failed, stopping tests")
            return False
        
        # Run parking-specific tests
        self.test_parking_spots_endpoint()
        self.test_parking_booking_creation()
        self.test_parking_booking_conflict()
        self.test_parking_periods()
        self.test_get_my_parking_bookings()
        self.test_get_parking_bookings_by_date()
        self.test_invalid_parking_requests()
        
        # Print summary
        print("=" * 50)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All parking API tests passed!")
            return True
        else:
            print(f"⚠️  {self.tests_run - self.tests_passed} tests failed")
            return False

def main():
    tester = ParkingAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())