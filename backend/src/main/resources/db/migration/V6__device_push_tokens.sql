CREATE TABLE device_push_tokens (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER      NOT NULL REFERENCES users (id),
    token       VARCHAR(512) NOT NULL UNIQUE,
    platform    VARCHAR(30)  NOT NULL DEFAULT 'android',
    created_at  TEXT         NOT NULL,
    updated_at  TEXT         NOT NULL
);

CREATE INDEX idx_device_push_tokens_user ON device_push_tokens (user_id);
