from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class Usuario(db.Model):
    __tablename__ = "usuarios"

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(160), unique=True, nullable=False)
    senha_hash = db.Column(db.String(255), nullable=False)
    pergunta_seguranca = db.Column(db.String(255))
    resposta_hash = db.Column(db.String(255))
    criado_em = db.Column(db.DateTime, default=datetime.utcnow)


class Atleta(db.Model):
    __tablename__ = "atletas"

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(120), nullable=False)
    numero = db.Column(db.Integer)
    posicao = db.Column(db.String(40))
    funcao = db.Column(db.String(3))
    ativo = db.Column(db.Boolean, default=True)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id"))

    def to_dict(self):
        return {
            "id": self.id,
            "nome": self.nome,
            "numero": self.numero,
            "posicao": self.posicao,
            "funcao": self.funcao,
        }


class Partida(db.Model):
    __tablename__ = "partidas"

    id = db.Column(db.Integer, primary_key=True)
    equipe = db.Column(db.String(120), nullable=False)
    adversario = db.Column(db.String(120), nullable=False)
    campeonato = db.Column(db.String(160))
    data_partida = db.Column(db.Date, nullable=False)
    status = db.Column(db.Enum("em_andamento", "finalizada", name="status_enum"), default="em_andamento")
    sets_equipe = db.Column(db.Integer, default=0)
    sets_adversario = db.Column(db.Integer, default=0)
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id"))
    criado_em = db.Column(db.DateTime, default=datetime.utcnow)

    sets = db.relationship("Set", backref="partida", cascade="all, delete-orphan")
    scouts = db.relationship("Scout", backref="partida", cascade="all, delete-orphan")
    escalacoes = db.relationship("Escalacao", backref="partida", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "equipe": self.equipe,
            "adversario": self.adversario,
            "campeonato": self.campeonato,
            "data": self.data_partida.isoformat(),
            "status": self.status,
            "sets_equipe": self.sets_equipe,
            "sets_adversario": self.sets_adversario,
        }


class Set(db.Model):
    __tablename__ = "sets"

    id = db.Column(db.Integer, primary_key=True)
    partida_id = db.Column(db.Integer, db.ForeignKey("partidas.id"), nullable=False)
    numero = db.Column(db.Integer, nullable=False)
    pontos_equipe = db.Column(db.Integer, default=0)
    pontos_adversario = db.Column(db.Integer, default=0)


# Escalação: qual atleta jogou por qual time (1 = sua equipe, 2 = adversário) em cada partida
class Escalacao(db.Model):
    __tablename__ = "escalacoes"

    id = db.Column(db.Integer, primary_key=True)
    partida_id = db.Column(db.Integer, db.ForeignKey("partidas.id"), nullable=False)
    atleta_id = db.Column(db.Integer, db.ForeignKey("atletas.id"), nullable=False)
    time = db.Column(db.Enum("1", "2", name="time_enum"), nullable=False, default="1")

    atleta = db.relationship("Atleta")

    def to_dict(self):
        return {"atleta_id": self.atleta_id, "nome": self.atleta.nome, "time": self.time}


class Scout(db.Model):
    __tablename__ = "scouts"

    id = db.Column(db.Integer, primary_key=True)
    partida_id = db.Column(db.Integer, db.ForeignKey("partidas.id"), nullable=False)
    atleta_id = db.Column(db.Integer, db.ForeignKey("atletas.id"), nullable=False)
    set_numero = db.Column(db.Integer, nullable=False)
    fundamento = db.Column(
        db.Enum(
            "saque",
            "ataque",
            "recepcao",
            "bloqueio",
            "levantamento",
            "defesa",
            name="fundamento_enum",
        ),
        nullable=False,
    )
    tipo = db.Column(db.String(40))  # subtipo, ex: "flutuante", "paralela" (opcional)
    resultado = db.Column(db.Enum("ponto", "acerto", "erro", name="resultado_enum"), nullable=False)
    criado_em = db.Column(db.DateTime, default=datetime.utcnow)

    atleta = db.relationship("Atleta")

    def to_dict(self):
        return {
            "id": self.id,
            "atleta_id": self.atleta_id,
            "nome_atleta": self.atleta.nome,
            "set_numero": self.set_numero,
            "fundamento": self.fundamento,
            "tipo": self.tipo,
            "resultado": self.resultado,
        }
