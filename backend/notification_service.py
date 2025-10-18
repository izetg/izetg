import os
from typing import List, Optional
from twilio.rest import Client
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail
import logging

logger = logging.getLogger(__name__)


class NotificationService:
    """Service for sending SMS and Email notifications"""
    
    def __init__(self):
        # Twilio configuration
        self.twilio_account_sid = os.getenv('TWILIO_ACCOUNT_SID')
        self.twilio_auth_token = os.getenv('TWILIO_AUTH_TOKEN')
        self.twilio_phone_number = os.getenv('TWILIO_PHONE_NUMBER')
        
        # SendGrid configuration
        self.sendgrid_api_key = os.getenv('SENDGRID_API_KEY')
        self.sender_email = os.getenv('SENDER_EMAIL', 'noreply@emergency-app.com')
        
        # Initialize clients if credentials are available
        self.twilio_client = None
        self.sendgrid_client = None
        
        if self.twilio_account_sid and self.twilio_auth_token:
            try:
                self.twilio_client = Client(self.twilio_account_sid, self.twilio_auth_token)
                logger.info("Twilio client initialized successfully")
            except Exception as e:
                logger.error(f"Failed to initialize Twilio client: {e}")
        
        if self.sendgrid_api_key:
            try:
                self.sendgrid_client = SendGridAPIClient(self.sendgrid_api_key)
                logger.info("SendGrid client initialized successfully")
            except Exception as e:
                logger.error(f"Failed to initialize SendGrid client: {e}")
    
    
    def send_sms(self, to: str, message: str) -> bool:
        """Send SMS via Twilio"""
        if not self.twilio_client or not self.twilio_phone_number:
            logger.warning("Twilio not configured - SMS not sent")
            return False
        
        try:
            message_obj = self.twilio_client.messages.create(
                body=message,
                from_=self.twilio_phone_number,
                to=to
            )
            logger.info(f"SMS sent successfully to {to}. SID: {message_obj.sid}")
            return True
        except Exception as e:
            logger.error(f"Failed to send SMS to {to}: {e}")
            return False
    
    
    def send_email(self, to: str, subject: str, html_content: str) -> bool:
        """Send Email via SendGrid"""
        if not self.sendgrid_client:
            logger.warning("SendGrid not configured - Email not sent")
            return False
        
        try:
            message = Mail(
                from_email=self.sender_email,
                to_emails=to,
                subject=subject,
                html_content=html_content
            )
            
            response = self.sendgrid_client.send(message)
            logger.info(f"Email sent successfully to {to}. Status: {response.status_code}")
            return response.status_code in [200, 202]
        except Exception as e:
            logger.error(f"Failed to send email to {to}: {e}")
            return False
    
    
    def send_emergency_notifications(
        self,
        user_name: str,
        contacts: List[dict],
        location: Optional[dict] = None,
        emergency_type: str = "manual"
    ) -> dict:
        """
        Send emergency notifications to all trusted contacts
        
        Args:
            user_name: Name of the user in emergency
            contacts: List of trusted contacts with name, phone, email
            location: Optional location data {latitude, longitude}
            emergency_type: Type of emergency (manual/automatic)
        
        Returns:
            Dictionary with success counts
        """
        sms_sent = 0
        email_sent = 0
        
        # Prepare location string
        location_str = ""
        if location:
            lat = location.get('latitude', 'N/A')
            lon = location.get('longitude', 'N/A')
            location_str = f"\nKonum: https://maps.google.com/?q={lat},{lon}"
        
        # SMS message (shorter for SMS)
        sms_message = f"🚨 ACİL DURUM!\n\n{user_name} acil durum sinyali gönderdi!{location_str}\n\nLütfen derhal kontrol edin."
        
        # Email HTML content (more detailed)
        email_subject = f"🚨 Acil Durum Bildirimi - {user_name}"
        email_html = f"""
        <html>
        <body style="font-family: Arial, sans-serif; padding: 20px; background-color: #f5f5f5;">
            <div style="max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                <div style="background-color: #dc2626; color: white; padding: 20px; border-radius: 5px; text-align: center;">
                    <h1 style="margin: 0;">🚨 ACİL DURUM BİLDİRİMİ</h1>
                </div>
                
                <div style="padding: 20px 0;">
                    <h2 style="color: #333;">Sevgili Güvenilir Kişi,</h2>
                    
                    <p style="font-size: 16px; line-height: 1.6; color: #555;">
                        <strong>{user_name}</strong> acil durum protokolünü tetikledi. Bu, hayati bir durum olabilir ve acil müdahaleniz gerekebilir.
                    </p>
                    
                    <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
                        <p style="margin: 0; font-weight: bold; color: #92400e;">Acil Durum Detayları:</p>
                        <p style="margin: 10px 0 0 0; color: #78350f;">
                            <strong>Tetikleme Tipi:</strong> {"Manuel" if emergency_type == "manual" else "Otomatik (Sensör)"}<br>
                            <strong>Zaman:</strong> Az önce
                        </p>
                    </div>
        """
        
        if location:
            email_html += f"""
                    <div style="background-color: #dbeafe; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0;">
                        <p style="margin: 0; font-weight: bold; color: #1e40af;">Konum Bilgisi:</p>
                        <p style="margin: 10px 0 0 0; color: #1e3a8a;">
                            <strong>Enlem:</strong> {location.get('latitude', 'N/A')}<br>
                            <strong>Boylam:</strong> {location.get('longitude', 'N/A')}<br>
                            <a href="https://maps.google.com/?q={location.get('latitude', 0)},{location.get('longitude', 0)}" 
                               style="display: inline-block; margin-top: 10px; padding: 10px 20px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 5px;">
                                📍 Haritada Görüntüle
                            </a>
                        </p>
                    </div>
            """
        
        email_html += """
                    <div style="margin-top: 30px; padding: 20px; background-color: #fee2e2; border-radius: 5px;">
                        <p style="margin: 0; font-weight: bold; color: #991b1b;">ÖNEMLİ:</p>
                        <p style="margin: 10px 0 0 0; color: #7f1d1d;">
                            Lütfen mümkün olan en kısa sürede <strong>{user_name}</strong> ile iletişime geçin. 
                            Eğer ulaşamazsanız, gerekli acil servisleri arayın.
                        </p>
                    </div>
                    
                    <div style="margin-top: 30px; text-align: center; color: #6b7280; font-size: 14px;">
                        <p>Bu bildirim Hayat Koruma Uygulaması tarafından otomatik olarak gönderilmiştir.</p>
                    </div>
                </div>
            </div>
        </body>
        </html>
        """
        
        # Send to all contacts
        for contact in contacts:
            contact_name = contact.get('name', 'İsimsiz')
            
            # Send SMS if phone number available
            if contact.get('phone'):
                try:
                    if self.send_sms(contact['phone'], sms_message):
                        sms_sent += 1
                        logger.info(f"SMS sent to {contact_name} ({contact['phone']})")
                except Exception as e:
                    logger.error(f"Failed to send SMS to {contact_name}: {e}")
            
            # Send Email if email available
            if contact.get('email'):
                try:
                    if self.send_email(contact['email'], email_subject, email_html):
                        email_sent += 1
                        logger.info(f"Email sent to {contact_name} ({contact['email']})")
                except Exception as e:
                    logger.error(f"Failed to send email to {contact_name}: {e}")
        
        return {
            "sms_sent": sms_sent,
            "email_sent": email_sent,
            "total_contacts": len(contacts),
            "success": (sms_sent + email_sent) > 0
        }


# Global instance
notification_service = NotificationService()
