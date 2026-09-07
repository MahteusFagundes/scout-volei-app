"""
Uso: python criar_usuario.py "Nome" email@exemplo.com senha123
Cria o primeiro usuário para poder logar no index.html.
Também pede uma pergunta de segurança, usada em "Esqueci minha senha".
"""
import sys
from werkzeug.security import generate_password_hash

from app import create_app
from models import db, Usuario

if len(sys.argv) != 4:
    print("Uso: python criar_usuario.py <nome> <email> <senha>")
    sys.exit(1)

nome, email, senha = sys.argv[1], sys.argv[2], sys.argv[3]

print("\nAgora vamos cadastrar uma pergunta de segurança,")
print("caso você esqueça a senha no futuro.\n")
pergunta = input("Pergunta de segurança (ex: Nome do seu primeiro time?): ").strip()
resposta = input("Resposta: ").strip()

app = create_app()
with app.app_context():
    if Usuario.query.filter_by(email=email).first():
        print("Já existe um usuário com esse e-mail.")
        sys.exit(1)

    usuario = Usuario(
        nome=nome,
        email=email,
        senha_hash=generate_password_hash(senha),
        pergunta_seguranca=pergunta,
        resposta_hash=generate_password_hash(resposta.lower().strip()),
    )
    db.session.add(usuario)
    db.session.commit()
    print(f"\nUsuário {email} criado com sucesso.")