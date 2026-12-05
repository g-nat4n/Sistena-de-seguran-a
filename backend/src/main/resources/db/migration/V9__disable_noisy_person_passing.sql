-- "Pessoa passando" gera muito alerta em loja; fica desligado por padrão (pode religar em Configurações).
UPDATE detection_configurations
SET enabled = 0,
    updated_at = CURRENT_TIMESTAMP
WHERE alert_type = 'PERSON_PASSING'
  AND enabled = 1;
