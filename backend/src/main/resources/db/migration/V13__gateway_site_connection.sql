-- Conexão do site (MikroTik/VPN) com o PC SmartGuard alcançável.
ALTER TABLE gateways ADD COLUMN gateway_type VARCHAR(30) NOT NULL DEFAULT 'GENERIC';
ALTER TABLE gateways ADD COLUMN api_base_url VARCHAR(500);
ALTER TABLE gateways ADD COLUMN viewer_base_url VARCHAR(500);
ALTER TABLE gateways ADD COLUMN public_host VARCHAR(255);
