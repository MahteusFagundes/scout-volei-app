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

    DB_USER = os.getenv("DB_USER", "root")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "")
    DB_HOST = os.getenv("DB_HOST", "localhost")
    DB_NAME = os.getenv("DB_NAME", "scout_volei")

    SQLALCHEMY_DATABASE_URI = (
        f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}/{DB_NAME}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False