"""
Uso: python definir_pergunta_seguranca.py email@exemplo.com
Define (ou atualiza) a pergunta de segurança de um usuário que já existe,
sem precisar recriar o usuário do zero.
"""
import sys
from werkzeug.security import generate_password_hash

from app import create_app
from models import db, Usuario

if len(sys.argv) != 2:
    print("Uso: python definir_pergunta_seguranca.py <email>")
    sys.exit(1)

email = sys.argv[1]

app = create_app()
with app.app_context():
    usuario = Usuario.query.filter_by(email=email).first()

    if not usuario:
        print(f"Nenhum usuário encontrado com o e-mail {email}.")
        sys.exit(1)

    pergunta = input("Pergunta de segurança (ex: Nome do seu primeiro time?): ").strip()
    resposta = input("Resposta: ").strip()

    usuario.pergunta_seguranca = pergunta
    usuario.resposta_hash = generate_password_hash(resposta.lower().strip())
    db.session.commit()

    print(f"\nPergunta de segurança definida para {email}.")
