-- Role e usuário do painel da operadora (cloud).
INSERT INTO roles (name, description)
VALUES ('COMPANY_ADMIN', 'Administrador do painel da empresa (nuvem)')
ON CONFLICT (name) DO NOTHING;

-- Senha: admin123 (mesmo hash BCrypt do seed demo)
INSERT INTO users (name, email, password_hash, active, store_id, created_at, updated_at)
VALUES (
    'Operadora Cloud',
    'empresa@smartguard.local',
    '$2a$10$DYGPF372l7HekHsaejB1QO0xgNRUjVcY2/2v0qxkWJNgkt/XW0aLa',
    TRUE,
    NULL,
    NOW(),
    NOW()
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM users u
CROSS JOIN roles r
WHERE u.email = 'empresa@smartguard.local'
  AND r.name = 'COMPANY_ADMIN'
ON CONFLICT DO NOTHING;
