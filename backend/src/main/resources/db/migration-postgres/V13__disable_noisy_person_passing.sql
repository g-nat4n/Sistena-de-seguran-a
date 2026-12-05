UPDATE detection_configurations
SET enabled = false,
    updated_at = NOW()
WHERE alert_type = 'PERSON_PASSING'
  AND enabled = true;
