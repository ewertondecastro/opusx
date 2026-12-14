-- Backup do Opus X: cada gravação é uma versão nova (rev). Nada é sobrescrito; as antigas são podadas.
CREATE TABLE IF NOT EXISTS backups (
  uid        TEXT    NOT NULL,   -- conta do Firebase
  rev        INTEGER NOT NULL,   -- 1, 2, 3… por conta
  created_at INTEGER NOT NULL,   -- hora do servidor (ms)
  saved_at   INTEGER NOT NULL,   -- hora do último save() no aparelho (ms)
  device     TEXT    NOT NULL DEFAULT '',
  size       INTEGER NOT NULL,
  body       TEXT    NOT NULL,   -- o backup inteiro, em JSON
  PRIMARY KEY (uid, rev)
);
