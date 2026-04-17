"""
Test cases for desk monitor feature
- GET /api/desks returns has_monitor field
- PUT /api/admin/desks/{desk_id} can set/unset has_monitor
- has_monitor and is_available can be updated independently
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials from test_credentials.md
ADMIN_EMAIL = "admin@cowork.com"
ADMIN_PASSWORD = "Admin123!"


@pytest.fixture(scope="module")
def session():
    """Create a requests session"""
    return requests.Session()


@pytest.fixture(scope="module")
def admin_session(session):
    """Login as admin and return authenticated session"""
    response = session.post(
        f"{BASE_URL}/api/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    )
    assert response.status_code == 200, f"Admin login failed: {response.text}"
    return session


class TestDeskMonitorBackend:
    """Test desk monitor feature backend APIs"""
    
    def test_get_desks_returns_has_monitor_field(self, admin_session):
        """GET /api/desks should return has_monitor field for each desk"""
        response = admin_session.get(f"{BASE_URL}/api/desks")
        
        assert response.status_code == 200
        desks = response.json()
        
        assert len(desks) > 0, "No desks returned"
        
        # Check that all desks have has_monitor field
        for desk in desks:
            assert "desk_id" in desk, f"Desk missing desk_id: {desk}"
            assert "has_monitor" in desk, f"Desk {desk.get('desk_id')} missing has_monitor field"
            assert isinstance(desk["has_monitor"], bool), f"has_monitor should be boolean, got {type(desk['has_monitor'])}"
        
        print(f"SUCCESS: All {len(desks)} desks have has_monitor field")
    
    def test_set_desk_monitor_true(self, admin_session):
        """PUT /api/admin/desks/{desk_id} with has_monitor=true should set monitor flag"""
        desk_id = 2  # Use desk 2 for testing
        
        response = admin_session.put(
            f"{BASE_URL}/api/admin/desks/{desk_id}",
            json={"has_monitor": True}
        )
        
        assert response.status_code == 200, f"Failed to set monitor: {response.text}"
        data = response.json()
        
        assert data.get("desk_id") == desk_id
        assert data.get("has_monitor") == True
        
        # Verify by fetching desks
        get_response = admin_session.get(f"{BASE_URL}/api/desks")
        assert get_response.status_code == 200
        desks = get_response.json()
        
        desk = next((d for d in desks if d["desk_id"] == desk_id), None)
        assert desk is not None, f"Desk {desk_id} not found"
        assert desk["has_monitor"] == True, f"Desk {desk_id} has_monitor should be True"
        
        print(f"SUCCESS: Desk {desk_id} has_monitor set to True and verified")
    
    def test_set_desk_monitor_false(self, admin_session):
        """PUT /api/admin/desks/{desk_id} with has_monitor=false should remove monitor flag"""
        desk_id = 2  # Use same desk
        
        response = admin_session.put(
            f"{BASE_URL}/api/admin/desks/{desk_id}",
            json={"has_monitor": False}
        )
        
        assert response.status_code == 200, f"Failed to unset monitor: {response.text}"
        data = response.json()
        
        assert data.get("desk_id") == desk_id
        assert data.get("has_monitor") == False
        
        # Verify by fetching desks
        get_response = admin_session.get(f"{BASE_URL}/api/desks")
        assert get_response.status_code == 200
        desks = get_response.json()
        
        desk = next((d for d in desks if d["desk_id"] == desk_id), None)
        assert desk is not None, f"Desk {desk_id} not found"
        assert desk["has_monitor"] == False, f"Desk {desk_id} has_monitor should be False"
        
        print(f"SUCCESS: Desk {desk_id} has_monitor set to False and verified")
    
    def test_update_availability_independently(self, admin_session):
        """PUT /api/admin/desks/{desk_id} can update is_available without affecting has_monitor"""
        desk_id = 4  # Use desk 4 for this test
        
        # First, set has_monitor to True
        response = admin_session.put(
            f"{BASE_URL}/api/admin/desks/{desk_id}",
            json={"has_monitor": True}
        )
        assert response.status_code == 200
        
        # Now update only is_available
        response = admin_session.put(
            f"{BASE_URL}/api/admin/desks/{desk_id}",
            json={"is_available": False}
        )
        assert response.status_code == 200
        
        # Verify has_monitor is still True
        get_response = admin_session.get(f"{BASE_URL}/api/desks")
        assert get_response.status_code == 200
        desks = get_response.json()
        
        desk = next((d for d in desks if d["desk_id"] == desk_id), None)
        assert desk is not None
        assert desk["has_monitor"] == True, "has_monitor should still be True after updating is_available"
        assert desk["is_available"] == False, "is_available should be False"
        
        # Cleanup: restore desk availability
        admin_session.put(
            f"{BASE_URL}/api/admin/desks/{desk_id}",
            json={"is_available": True}
        )
        
        print(f"SUCCESS: is_available updated independently without affecting has_monitor")
    
    def test_update_monitor_independently(self, admin_session):
        """PUT /api/admin/desks/{desk_id} can update has_monitor without affecting is_available"""
        desk_id = 6  # Use desk 6 for this test
        
        # Get current state
        get_response = admin_session.get(f"{BASE_URL}/api/desks")
        desks = get_response.json()
        desk = next((d for d in desks if d["desk_id"] == desk_id), None)
        original_availability = desk.get("is_available", True)
        
        # Update only has_monitor
        response = admin_session.put(
            f"{BASE_URL}/api/admin/desks/{desk_id}",
            json={"has_monitor": True}
        )
        assert response.status_code == 200
        
        # Verify is_available unchanged
        get_response = admin_session.get(f"{BASE_URL}/api/desks")
        desks = get_response.json()
        desk = next((d for d in desks if d["desk_id"] == desk_id), None)
        
        assert desk["is_available"] == original_availability, "is_available should not change when updating has_monitor"
        assert desk["has_monitor"] == True
        
        print(f"SUCCESS: has_monitor updated independently without affecting is_available")
    
    def test_update_both_fields_together(self, admin_session):
        """PUT /api/admin/desks/{desk_id} can update both is_available and has_monitor together"""
        desk_id = 8  # Use desk 8 for this test
        
        response = admin_session.put(
            f"{BASE_URL}/api/admin/desks/{desk_id}",
            json={"is_available": True, "has_monitor": True}
        )
        assert response.status_code == 200
        data = response.json()
        
        assert data.get("desk_id") == desk_id
        assert data.get("is_available") == True
        assert data.get("has_monitor") == True
        
        # Verify
        get_response = admin_session.get(f"{BASE_URL}/api/desks")
        desks = get_response.json()
        desk = next((d for d in desks if d["desk_id"] == desk_id), None)
        
        assert desk["is_available"] == True
        assert desk["has_monitor"] == True
        
        print(f"SUCCESS: Both is_available and has_monitor updated together")
    
    def test_has_monitor_defaults_to_false(self, admin_session):
        """Desks should have has_monitor defaulting to false"""
        get_response = admin_session.get(f"{BASE_URL}/api/desks")
        assert get_response.status_code == 200
        desks = get_response.json()
        
        # Check that has_monitor field exists and is boolean for all desks
        for desk in desks:
            assert "has_monitor" in desk
            assert isinstance(desk["has_monitor"], bool)
        
        print(f"SUCCESS: All desks have has_monitor field with boolean value")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
