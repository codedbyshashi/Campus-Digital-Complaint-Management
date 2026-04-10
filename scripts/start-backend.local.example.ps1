$env:EMAIL_NOTIFICATIONS_ENABLED = "true"
$env:EMAIL_NOTIFICATIONS_FROM = "your-gmail@gmail.com"
$env:FRONTEND_BASE_URL = "http://localhost:5173"

$env:SMTP_HOST = "smtp.gmail.com"
$env:SMTP_PORT = "587"
$env:SMTP_USERNAME = "your-gmail@gmail.com"

# Gmail requires a 16-character App Password here, not your normal Google account password.
$env:SMTP_PASSWORD = "replace-with-gmail-app-password"

$env:SMTP_AUTH = "true"
$env:SMTP_STARTTLS = "true"
