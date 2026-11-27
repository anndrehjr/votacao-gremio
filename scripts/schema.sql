CREATE TABLE IF NOT EXISTS usuarios (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  senha_hash VARCHAR(255) NOT NULL,
  perfil ENUM('ADMIN','DEV','PROFESSOR') NOT NULL DEFAULT 'PROFESSOR',
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email (email)
) ENGINE=InnoDB;

-- Migração compatível: o antigo ADMIN passa a se chamar DEV.
ALTER TABLE usuarios MODIFY perfil ENUM('ADMIN','DEV','PROFESSOR') NOT NULL DEFAULT 'PROFESSOR';
UPDATE usuarios SET perfil = 'DEV' WHERE perfil = 'ADMIN';
ALTER TABLE usuarios MODIFY perfil ENUM('DEV','PROFESSOR') NOT NULL DEFAULT 'PROFESSOR';

CREATE TABLE IF NOT EXISTS sessoes_login (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expira_em DATETIME(3) NOT NULL,
  criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_sessoes_token (token_hash),
  KEY idx_sessoes_usuario (usuario_id),
  CONSTRAINT fk_sessao_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS eleicoes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  nome VARCHAR(160) NOT NULL,
  chapa VARCHAR(160) NOT NULL,
  pergunta VARCHAR(240) NOT NULL,
  status ENUM('RASCUNHO','ABERTA','ENCERRADA') NOT NULL DEFAULT 'RASCUNHO',
  abre_em DATETIME(3) NULL,
  encerra_em DATETIME(3) NULL,
  criado_por BIGINT UNSIGNED NOT NULL,
  criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_eleicoes_status (status),
  CONSTRAINT fk_eleicao_usuario FOREIGN KEY (criado_por) REFERENCES usuarios(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS urnas (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  eleicao_id BIGINT UNSIGNED NOT NULL,
  nome VARCHAR(100) NOT NULL,
  identificador CHAR(36) NOT NULL,
  aberta_por BIGINT UNSIGNED NOT NULL,
  aberta_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  ultima_atividade_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_urna_identificador (identificador),
  UNIQUE KEY uq_urna_nome_eleicao (eleicao_id, nome),
  CONSTRAINT fk_urna_eleicao FOREIGN KEY (eleicao_id) REFERENCES eleicoes(id),
  CONSTRAINT fk_urna_usuario FOREIGN KEY (aberta_por) REFERENCES usuarios(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS credenciais_voto (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  eleicao_id BIGINT UNSIGNED NOT NULL,
  codigo_hash CHAR(64) NOT NULL,
  utilizado BOOLEAN NOT NULL DEFAULT FALSE,
  lote CHAR(36) NOT NULL,
  criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_credencial_codigo (codigo_hash),
  KEY idx_credencial_eleicao_usado (eleicao_id, utilizado),
  CONSTRAINT fk_credencial_eleicao FOREIGN KEY (eleicao_id) REFERENCES eleicoes(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS votos (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  eleicao_id BIGINT UNSIGNED NOT NULL,
  urna_id BIGINT UNSIGNED NOT NULL,
  opcao ENUM('SIM','NAO','BRANCO') NOT NULL,
  recibo CHAR(21) NOT NULL,
  registrado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_voto_recibo (recibo),
  KEY idx_voto_eleicao (eleicao_id),
  KEY idx_voto_urna (urna_id),
  CONSTRAINT fk_voto_eleicao FOREIGN KEY (eleicao_id) REFERENCES eleicoes(id),
  CONSTRAINT fk_voto_urna FOREIGN KEY (urna_id) REFERENCES urnas(id)
) ENGINE=InnoDB;

-- Mantém instalações anteriores compatíveis com o recibo formatado V-XXXX-XXXX-XXXX-XXXX.
ALTER TABLE votos MODIFY recibo CHAR(21) NOT NULL;
ALTER TABLE votos MODIFY opcao ENUM('SIM','NAO','BRANCO') NOT NULL;

CREATE TABLE IF NOT EXISTS auditoria (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_id BIGINT UNSIGNED NULL,
  acao VARCHAR(80) NOT NULL,
  detalhes JSON NULL,
  registrado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_auditoria_data (registrado_em),
  CONSTRAINT fk_auditoria_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB;
