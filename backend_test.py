#!/usr/bin/env python3
"""
Emergency Data Protection API Backend Testing
Tests all backend functionality including authentication, contacts, emergency triggers, backups, and notifications.
"""

import requests
import json
import base64
import uuid
from datetime import datetime
import sys

# Backend API base URL
BASE_URL = "https://emergency-alert-12.preview.emergentagent.com/api"

# Test credentials
TEST_EMAIL = "test@example.com"
TEST_PIN = "1234"
TEST_USER_ID = "f9e7b482-c863-42a0-9157-46c3350e4f84"

class BackendTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.test_user_id = None
        self.test_contact_id = None
        self.test_emergency_id = None
        self.test_backup_id = None
        self.results = {
            "passed": 0,
            "failed": 0,
            "errors": []
        }

    def log_result(self, test_name, success, message="", response=None):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name}")
        if message:
            print(f"   {message}")
        if response and not success:
            print(f"   Response: {response.status_code} - {response.text}")
        
        if success:
            self.results["passed"] += 1
        else:
            self.results["failed"] += 1
            self.results["errors"].append(f"{test_name}: {message}")
        print()

    def test_health_check(self):
        """Test API health check"""
        try:
            response = requests.get(f"{self.base_url}/health")
            success = response.status_code == 200
            self.log_result("Health Check", success, 
                          f"API is {'healthy' if success else 'unhealthy'}", response)
            return success
        except Exception as e:
            self.log_result("Health Check", False, f"Connection error: {str(e)}")
            return False

    def test_user_registration_valid(self):
        """Test user registration with valid data"""
        try:
            # Generate unique email for testing
            test_email = f"testuser_{uuid.uuid4().hex[:8]}@example.com"
            
            user_data = {
                "name": "Test User",
                "email": test_email,
                "phone": "+1234567890",
                "pin": "1234"
            }
            
            response = requests.post(f"{self.base_url}/auth/register", json=user_data)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                self.test_user_id = data.get("id")
                self.log_result("User Registration (Valid)", True, 
                              f"User created with ID: {self.test_user_id}")
            else:
                self.log_result("User Registration (Valid)", False, 
                              "Failed to register user", response)
            
            return success
        except Exception as e:
            self.log_result("User Registration (Valid)", False, f"Error: {str(e)}")
            return False

    def test_user_registration_duplicate(self):
        """Test user registration with duplicate email (should fail)"""
        try:
            user_data = {
                "name": "Duplicate User",
                "email": TEST_EMAIL,  # Using existing email
                "phone": "+1234567890",
                "pin": "1234"
            }
            
            response = requests.post(f"{self.base_url}/auth/register", json=user_data)
            success = response.status_code == 400  # Should fail with 400
            
            self.log_result("User Registration (Duplicate Email)", success,
                          "Correctly rejected duplicate email" if success else "Should have rejected duplicate email",
                          response)
            return success
        except Exception as e:
            self.log_result("User Registration (Duplicate Email)", False, f"Error: {str(e)}")
            return False

    def test_user_login_valid(self):
        """Test user login with correct credentials"""
        try:
            login_data = {
                "email": TEST_EMAIL,
                "pin": TEST_PIN
            }
            
            response = requests.post(f"{self.base_url}/auth/login", json=login_data)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                user_id = data.get("id")
                self.log_result("User Login (Valid Credentials)", True,
                              f"Login successful for user: {user_id}")
            else:
                self.log_result("User Login (Valid Credentials)", False,
                              "Login failed with valid credentials", response)
            
            return success
        except Exception as e:
            self.log_result("User Login (Valid Credentials)", False, f"Error: {str(e)}")
            return False

    def test_user_login_invalid(self):
        """Test user login with wrong credentials (should fail)"""
        try:
            login_data = {
                "email": TEST_EMAIL,
                "pin": "9999"  # Wrong PIN
            }
            
            response = requests.post(f"{self.base_url}/auth/login", json=login_data)
            success = response.status_code == 401  # Should fail with 401
            
            self.log_result("User Login (Invalid Credentials)", success,
                          "Correctly rejected invalid credentials" if success else "Should have rejected invalid credentials",
                          response)
            return success
        except Exception as e:
            self.log_result("User Login (Invalid Credentials)", False, f"Error: {str(e)}")
            return False

    def test_add_trusted_contact(self):
        """Test adding trusted contacts"""
        try:
            contact_data = {
                "name": "Emergency Contact 1",
                "phone": "+1987654321",
                "email": "emergency1@example.com"
            }
            
            response = requests.post(f"{self.base_url}/users/{TEST_USER_ID}/contacts", json=contact_data)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                self.test_contact_id = data.get("id")
                self.log_result("Add Trusted Contact", True,
                              f"Contact added with ID: {self.test_contact_id}")
            else:
                self.log_result("Add Trusted Contact", False,
                              "Failed to add contact", response)
            
            return success
        except Exception as e:
            self.log_result("Add Trusted Contact", False, f"Error: {str(e)}")
            return False

    def test_get_trusted_contacts(self):
        """Test getting list of trusted contacts"""
        try:
            response = requests.get(f"{self.base_url}/users/{TEST_USER_ID}/contacts")
            success = response.status_code == 200
            
            if success:
                contacts = response.json()
                self.log_result("Get Trusted Contacts", True,
                              f"Retrieved {len(contacts)} contacts")
            else:
                self.log_result("Get Trusted Contacts", False,
                              "Failed to get contacts", response)
            
            return success
        except Exception as e:
            self.log_result("Get Trusted Contacts", False, f"Error: {str(e)}")
            return False

    def test_add_contact_nonexistent_user(self):
        """Test adding contact for non-existent user (should fail)"""
        try:
            fake_user_id = str(uuid.uuid4())
            contact_data = {
                "name": "Test Contact",
                "phone": "+1111111111"
            }
            
            response = requests.post(f"{self.base_url}/users/{fake_user_id}/contacts", json=contact_data)
            success = response.status_code == 404  # Should fail with 404
            
            self.log_result("Add Contact (Non-existent User)", success,
                          "Correctly rejected non-existent user" if success else "Should have rejected non-existent user",
                          response)
            return success
        except Exception as e:
            self.log_result("Add Contact (Non-existent User)", False, f"Error: {str(e)}")
            return False

    def test_trigger_emergency_with_location(self):
        """Test triggering emergency with location data"""
        try:
            emergency_data = {
                "user_id": TEST_USER_ID,
                "trigger_type": "manual",
                "location": {
                    "latitude": 40.7128,
                    "longitude": -74.0060,
                    "address": "New York, NY"
                },
                "sensor_data": {
                    "accelerometer": {"x": 0.1, "y": 0.2, "z": 9.8}
                }
            }
            
            response = requests.post(f"{self.base_url}/emergency/trigger", json=emergency_data)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                self.test_emergency_id = data.get("id")
                self.log_result("Trigger Emergency (With Location)", True,
                              f"Emergency triggered with ID: {self.test_emergency_id}")
            else:
                self.log_result("Trigger Emergency (With Location)", False,
                              "Failed to trigger emergency", response)
            
            return success
        except Exception as e:
            self.log_result("Trigger Emergency (With Location)", False, f"Error: {str(e)}")
            return False

    def test_trigger_emergency_without_location(self):
        """Test triggering emergency without location"""
        try:
            emergency_data = {
                "user_id": TEST_USER_ID,
                "trigger_type": "automatic"
            }
            
            response = requests.post(f"{self.base_url}/emergency/trigger", json=emergency_data)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                emergency_id = data.get("id")
                self.log_result("Trigger Emergency (Without Location)", True,
                              f"Emergency triggered with ID: {emergency_id}")
            else:
                self.log_result("Trigger Emergency (Without Location)", False,
                              "Failed to trigger emergency", response)
            
            return success
        except Exception as e:
            self.log_result("Trigger Emergency (Without Location)", False, f"Error: {str(e)}")
            return False

    def test_get_emergency_logs(self):
        """Test getting emergency logs for user"""
        try:
            response = requests.get(f"{self.base_url}/emergency/{TEST_USER_ID}")
            success = response.status_code == 200
            
            if success:
                logs = response.json()
                self.log_result("Get Emergency Logs", True,
                              f"Retrieved {len(logs)} emergency logs")
            else:
                self.log_result("Get Emergency Logs", False,
                              "Failed to get emergency logs", response)
            
            return success
        except Exception as e:
            self.log_result("Get Emergency Logs", False, f"Error: {str(e)}")
            return False

    def test_cancel_emergency(self):
        """Test canceling emergency"""
        try:
            if not self.test_emergency_id:
                self.log_result("Cancel Emergency", False, "No emergency ID available for testing")
                return False
                
            response = requests.post(f"{self.base_url}/emergency/cancel/{self.test_emergency_id}")
            success = response.status_code == 200
            
            self.log_result("Cancel Emergency", success,
                          "Emergency cancelled successfully" if success else "Failed to cancel emergency",
                          response)
            return success
        except Exception as e:
            self.log_result("Cancel Emergency", False, f"Error: {str(e)}")
            return False

    def test_create_backup(self):
        """Test creating backup with base64 data"""
        try:
            # Create sample file data
            sample_data = "This is a test backup file content"
            encoded_data = base64.b64encode(sample_data.encode()).decode()
            
            backup_data = {
                "user_id": TEST_USER_ID,
                "file_name": "test_backup.txt",
                "file_type": "text/plain",
                "file_data": encoded_data
            }
            
            response = requests.post(f"{self.base_url}/backup", json=backup_data)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                self.test_backup_id = data.get("id")
                self.log_result("Create Backup", True,
                              f"Backup created with ID: {self.test_backup_id}")
            else:
                self.log_result("Create Backup", False,
                              "Failed to create backup", response)
            
            return success
        except Exception as e:
            self.log_result("Create Backup", False, f"Error: {str(e)}")
            return False

    def test_get_backups(self):
        """Test getting all backups for user"""
        try:
            response = requests.get(f"{self.base_url}/backup/{TEST_USER_ID}")
            success = response.status_code == 200
            
            if success:
                backups = response.json()
                self.log_result("Get Backups", True,
                              f"Retrieved {len(backups)} backups")
            else:
                self.log_result("Get Backups", False,
                              "Failed to get backups", response)
            
            return success
        except Exception as e:
            self.log_result("Get Backups", False, f"Error: {str(e)}")
            return False

    def test_delete_backups(self):
        """Test deleting all backups for user"""
        try:
            response = requests.delete(f"{self.base_url}/backup/{TEST_USER_ID}")
            success = response.status_code == 200
            
            if success:
                data = response.json()
                deleted_count = data.get("deleted_count", 0)
                self.log_result("Delete Backups", True,
                              f"Deleted {deleted_count} backups")
            else:
                self.log_result("Delete Backups", False,
                              "Failed to delete backups", response)
            
            return success
        except Exception as e:
            self.log_result("Delete Backups", False, f"Error: {str(e)}")
            return False

    def test_toggle_monitoring_on(self):
        """Test toggling monitoring status on"""
        try:
            response = requests.put(f"{self.base_url}/users/{TEST_USER_ID}/monitoring?is_monitoring=true")
            success = response.status_code == 200
            
            if success:
                data = response.json()
                is_monitoring = data.get("is_monitoring")
                self.log_result("Toggle Monitoring (On)", True,
                              f"Monitoring status: {is_monitoring}")
            else:
                self.log_result("Toggle Monitoring (On)", False,
                              "Failed to toggle monitoring on", response)
            
            return success
        except Exception as e:
            self.log_result("Toggle Monitoring (On)", False, f"Error: {str(e)}")
            return False

    def test_toggle_monitoring_off(self):
        """Test toggling monitoring status off"""
        try:
            response = requests.put(f"{self.base_url}/users/{TEST_USER_ID}/monitoring?is_monitoring=false")
            success = response.status_code == 200
            
            if success:
                data = response.json()
                is_monitoring = data.get("is_monitoring")
                self.log_result("Toggle Monitoring (Off)", True,
                              f"Monitoring status: {is_monitoring}")
            else:
                self.log_result("Toggle Monitoring (Off)", False,
                              "Failed to toggle monitoring off", response)
            
            return success
        except Exception as e:
            self.log_result("Toggle Monitoring (Off)", False, f"Error: {str(e)}")
            return False

    def test_send_notification_mock(self):
        """Test sending notification (mock)"""
        try:
            notification_data = {
                "user_id": TEST_USER_ID,
                "message": "Emergency alert! User needs help.",
                "emergency_type": "manual_trigger"
            }
            
            response = requests.post(f"{self.base_url}/notify/send", json=notification_data)
            success = response.status_code == 200
            
            if success:
                data = response.json()
                recipients = data.get("recipients", 0)
                self.log_result("Send Notification (Mock)", True,
                              f"Mock notification sent to {recipients} recipients")
            else:
                self.log_result("Send Notification (Mock)", False,
                              "Failed to send notification", response)
            
            return success
        except Exception as e:
            self.log_result("Send Notification (Mock)", False, f"Error: {str(e)}")
            return False

    def test_delete_trusted_contact(self):
        """Test deleting a trusted contact"""
        try:
            if not self.test_contact_id:
                self.log_result("Delete Trusted Contact", False, "No contact ID available for testing")
                return False
                
            response = requests.delete(f"{self.base_url}/users/{TEST_USER_ID}/contacts/{self.test_contact_id}")
            success = response.status_code == 200
            
            self.log_result("Delete Trusted Contact", success,
                          "Contact deleted successfully" if success else "Failed to delete contact",
                          response)
            return success
        except Exception as e:
            self.log_result("Delete Trusted Contact", False, f"Error: {str(e)}")
            return False

    def run_all_tests(self):
        """Run all backend tests"""
        print("=" * 60)
        print("EMERGENCY DATA PROTECTION API - BACKEND TESTING")
        print("=" * 60)
        print(f"Testing API at: {self.base_url}")
        print(f"Test User ID: {TEST_USER_ID}")
        print("=" * 60)
        print()

        # Test sequence
        tests = [
            # Health check
            self.test_health_check,
            
            # Authentication tests
            self.test_user_registration_valid,
            self.test_user_registration_duplicate,
            self.test_user_login_valid,
            self.test_user_login_invalid,
            
            # Trusted contacts tests
            self.test_add_trusted_contact,
            self.test_get_trusted_contacts,
            self.test_add_contact_nonexistent_user,
            
            # Emergency tests
            self.test_trigger_emergency_with_location,
            self.test_trigger_emergency_without_location,
            self.test_get_emergency_logs,
            self.test_cancel_emergency,
            
            # Backup tests
            self.test_create_backup,
            self.test_get_backups,
            self.test_delete_backups,
            
            # Monitoring tests
            self.test_toggle_monitoring_on,
            self.test_toggle_monitoring_off,
            
            # Notification tests
            self.test_send_notification_mock,
            
            # Cleanup tests
            self.test_delete_trusted_contact,
        ]

        for test in tests:
            test()

        # Print summary
        print("=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        print(f"✅ Passed: {self.results['passed']}")
        print(f"❌ Failed: {self.results['failed']}")
        print(f"📊 Total: {self.results['passed'] + self.results['failed']}")
        
        if self.results['errors']:
            print("\n🚨 FAILED TESTS:")
            for error in self.results['errors']:
                print(f"   • {error}")
        
        print("=" * 60)
        
        return self.results['failed'] == 0

if __name__ == "__main__":
    tester = BackendTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)