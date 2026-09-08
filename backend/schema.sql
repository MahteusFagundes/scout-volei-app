-- Scout Vôlei — schema MySQL/MariaDB

CREATE DATABASE IF NOT EXISTS scout_volei CHARACTER SET utf8mb4;
USE scout_volei;

-- Usuários que fazem login (técnicos / scouts)
CREATE TABLE usuarios (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    nome          VARCHAR(120) NOT NULL,
    email         VARCHAR(160) NOT NULL UNIQUE,
    senha_hash    VARCHAR(255) NOT NULL,
    criado_em     DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Elenco de atletas
CREATE TABLE atletas (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    nome          VARCHAR(120) NOT NULL,
    numero        INT,
    posicao       VARCHAR(40),
    funcao        VARCHAR(3),
    ativo         BOOLEAN DEFAULT TRUE
);

-- Partidas
CREATE TABLE partidas (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    equipe            VARCHAR(120) NOT NULL,
    adversario        VARCHAR(120) NOT NULL,
    campeonato        VARCHAR(160),
    data_partida      DATE NOT NULL,
    status            ENUM('em_andamento', 'finalizada') DEFAULT 'em_andamento',
    sets_equipe       INT DEFAULT 0,
    sets_adversario   INT DEFAULT 0,
    usuario_id        INT,
    criado_em         DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Escalação: quais atletas jogaram cada partida (N:N)
CREATE TABLE partida_atletas (
    partida_id    INT NOT NULL,
    atleta_id     INT NOT NULL,
    PRIMARY KEY (partida_id, atleta_id),
    FOREIGN KEY (partida_id) REFERENCES partidas(id) ON DELETE CASCADE,
    FOREIGN KEY (atleta_id)  REFERENCES atletas(id)
);

-- Sets de cada partida
CREATE TABLE sets (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    partida_id        INT NOT NULL,
    numero            INT NOT NULL,
    pontos_equipe     INT DEFAULT 0,
    pontos_adversario INT DEFAULT 0,
    FOREIGN KEY (partida_id) REFERENCES partidas(id) ON DELETE CASCADE
);

-- Eventos de scout (cada toque registrado em quadra)
CREATE TABLE scouts (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    partida_id    INT NOT NULL,
    atleta_id     INT NOT NULL,
    set_numero    INT NOT NULL,
    fundamento    ENUM('saque', 'ataque', 'recepcao', 'bloqueio', 'levantamento', 'defesa') NOT NULL,
    resultado     ENUM('ponto', 'acerto', 'erro') NOT NULL,
    criado_em     DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (partida_id) REFERENCES partidas(id) ON DELETE CASCADE,
    FOREIGN KEY (atleta_id)  REFERENCES atletas(id)
);

CREATE INDEX idx_scouts_partida ON scouts(partida_id);
CREATE INDEX idx_scouts_atleta  ON scouts(atleta_id);
