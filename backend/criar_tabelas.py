"""
Uso: python criar_tabelas.py
Cria as tabelas que ainda não existem no banco. Não apaga nenhum dado.
"""
from app import create_app
from models import db

app = create_app()
with app.app_context():
    db.create_all()
    print("Tabelas prontas.")
