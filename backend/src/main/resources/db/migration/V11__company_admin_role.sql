-- Role e usuário do painel da operadora (cloud).
INSERT INTO roles (name, description)
SELECT 'COMPANY_ADMIN', 'Administrador do painel da empresa (nuvem)'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'COMPANY_ADMIN');

-- Senha: admin123 (mesmo hash BCrypt do seed demo)
INSERT INTO users (name, email, password_hash, active, store_id, created_at, updated_at)
SELECT 'Operadora Cloud', 'empresa@smartguard.local',
       '$2a$10$DYGPF372l7HekHsaejB1QO0xgNRUjVcY2/2v0qxkWJNgkt/XW0aLa',
       1, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'empresa@smartguard.local');

INSERT INTO user_roles (user_id, role_id)
SELECT u.id, r.id
FROM users u
CROSS JOIN roles r
WHERE u.email = 'empresa@smartguard.local'
  AND r.name = 'COMPANY_ADMIN'
  AND NOT EXISTS (
      SELECT 1 FROM user_roles ur
      WHERE ur.user_id = u.id AND ur.role_id = r.id
  );
