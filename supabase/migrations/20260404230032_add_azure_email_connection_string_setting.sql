/*
  # Add Azure Email Connection String to App Settings

  1. New App Settings
    - `azure_email_connection_string` - Azure Communication Services connection string containing the endpoint and access key for authentication

  2. Purpose
    - Moves the Azure Email connection string from an edge function secret to a database-stored setting
    - Allows administrators to configure the connection string through the Integration Settings UI
*/

INSERT INTO app_settings (key, value, description)
VALUES
  ('azure_email_connection_string', '', 'Azure Communication Services connection string (contains endpoint and access key)')
ON CONFLICT (key) DO NOTHING;
