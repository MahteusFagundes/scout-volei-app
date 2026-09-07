import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "troque-esta-chave")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "troque-esta-chave-tambem")

    # Sem isso, o Flask-JWT-Extended usa o padrão dele (15 minutos) — curto
    # demais pra um jogo/treino inteiro. 8 horas cobre um dia de competição.
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=8)

    # O Render entrega a URL completa do banco pronta na variável DATABASE_URL,
    # já com usuário, senha, host e nome do banco tudo junto.
    # Se essa variável não existir (ex: rodando no seu computador), ele monta
    # a URL manualmente a partir das variáveis separadas do .env.
    DATABASE_URL = os.getenv("DATABASE_URL")

    if DATABASE_URL:
        # O Render às vezes entrega a URL começando com "postgres://",
        # mas a biblioteca que usamos exige "postgresql://". Esse trecho
        # corrige isso automaticamente, se precisar.
        if DATABASE_URL.startswith("postgres://"):
            DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)
        SQLALCHEMY_DATABASE_URI = DATABASE_URL
    else:
        DB_USER = os.getenv("DB_USER", "postgres")
        DB_PASSWORD = os.getenv("DB_PASSWORD", "")
        DB_HOST = os.getenv("DB_HOST", "localhost")
        DB_NAME = os.getenv("DB_NAME", "scout_volei")
        SQLALCHEMY_DATABASE_URI = (
            f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}/{DB_NAME}"
        )

    SQLALCHEMY_TRACK_MODIFICATIONS = False