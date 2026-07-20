import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

class Config:
    """MySQL Database Configuration class with Environment Variable overrides."""
    MYSQL_HOST = os.environ.get('DB_HOST', 'localhost')
    MYSQL_USER = os.environ.get('DB_USER', 'root')
    MYSQL_PASSWORD = os.environ.get('DB_PASSWORD')
    MYSQL_DB = os.environ.get('DB_NAME', 'supermarket_billing')
    MYSQL_PORT = int(os.environ.get('DB_PORT', 3306))

    # AWS SES configuration loaded from environment variables
    AWS_ACCESS_KEY_ID = os.environ.get('AWS_ACCESS_KEY_ID')
    AWS_SECRET_ACCESS_KEY = os.environ.get('AWS_SECRET_ACCESS_KEY')
    AWS_REGION = os.environ.get('AWS_REGION', 'ap-south-1')
    SES_SENDER_EMAIL = os.environ.get('SES_SENDER_EMAIL')
    SES_OWNER_EMAIL = os.environ.get('SES_OWNER_EMAIL')

    # Flask Session Secret Key
    SECRET_KEY = os.environ.get('SECRET_KEY', 'default-session-secret-key-change-me')


