import logging
import boto3
from botocore.exceptions import BotoCoreError, ClientError
from config import Config

logger = logging.getLogger(__name__)

def send_low_stock_email(product_name, barcode, remaining_stock):
    """
    Sends a low stock alert email using AWS SES.
    """
    try:
        # Load AWS credentials and config
        region = Config.AWS_REGION
        access_key = Config.AWS_ACCESS_KEY_ID
        secret_key = Config.AWS_SECRET_ACCESS_KEY
        sender = Config.SES_SENDER_EMAIL
        recipient = Config.SES_OWNER_EMAIL

        # Check if configuration is present
        if not region:
            logger.error("AWS SES region is not configured.")
            return
        if not sender or not recipient:
            logger.error("SES_SENDER_EMAIL or SES_OWNER_EMAIL is not configured.")
            return

        # Prepare parameters for boto3 client
        client_kwargs = {
            'service_name': 'ses',
            'region_name': region,
        }
        if access_key:
            client_kwargs['aws_access_key_id'] = access_key
        if secret_key:
            client_kwargs['aws_secret_access_key'] = secret_key

        # Create client
        ses_client = boto3.client(**client_kwargs)

        # Subject and email body formatting
        subject = f"Low Stock Alert: {product_name}"
        body_text = (
            f"Alert: The following product in the inventory has fallen below the minimum stock threshold (<= 5).\n\n"
            f"Product Name: {product_name}\n"
            f"Barcode: {barcode}\n"
            f"Remaining Stock: {remaining_stock}\n\n"
            f"Please restock this item soon.\n"
        )

        response = ses_client.send_email(
            Source=sender,
            Destination={
                'ToAddresses': [recipient]
            },
            Message={
                'Subject': {
                    'Data': subject,
                    'Charset': 'UTF-8'
                },
                'Body': {
                    'Text': {
                        'Data': body_text,
                        'Charset': 'UTF-8'
                    }
                }
            }
        )
        logger.info(f"Low stock email sent successfully for '{product_name}'. MessageId: {response.get('MessageId')}")

    except (BotoCoreError, ClientError) as e:
        logger.error(f"Failed to send low stock email for '{product_name}' (barcode: {barcode}) via SES: {e}")
    except Exception as e:
        logger.error(f"Unexpected error when sending low stock email for '{product_name}' (barcode: {barcode}): {e}")

def send_reset_password_email(recipient_email, reset_link):
    """
    Sends a password reset request email using AWS SES.
    """
    try:
        region = Config.AWS_REGION
        access_key = Config.AWS_ACCESS_KEY_ID
        secret_key = Config.AWS_SECRET_ACCESS_KEY
        sender = Config.SES_SENDER_EMAIL

        if not region:
            logger.error("AWS SES region is not configured.")
            return
        if not sender:
            logger.error("SES_SENDER_EMAIL is not configured.")
            return

        client_kwargs = {
            'service_name': 'ses',
            'region_name': region,
        }
        if access_key:
            client_kwargs['aws_access_key_id'] = access_key
        if secret_key:
            client_kwargs['aws_secret_access_key'] = secret_key

        ses_client = boto3.client(**client_kwargs)

        subject = "SmartPOS - Password Reset Link"
        body_text = (
            f"You requested a password reset for your SmartPOS supermarket billing terminal account.\n\n"
            f"Please click the link below to set a new password:\n"
            f"{reset_link}\n\n"
            f"This link will expire in 15 minutes.\n"
            f"If you did not request this reset, please ignore this email.\n"
        )

        response = ses_client.send_email(
            Source=sender,
            Destination={
                'ToAddresses': [recipient_email]
            },
            Message={
                'Subject': {
                    'Data': subject,
                    'Charset': 'UTF-8'
                },
                'Body': {
                    'Text': {
                        'Data': body_text,
                        'Charset': 'UTF-8'
                    }
                }
            }
        )
        logger.info(f"Password reset email sent successfully to '{recipient_email}'. MessageId: {response.get('MessageId')}")

    except (BotoCoreError, ClientError) as e:
        logger.error(f"Failed to send password reset email to '{recipient_email}' via SES: {e}")
    except Exception as e:
        logger.error(f"Unexpected error when sending password reset email to '{recipient_email}': {e}")

