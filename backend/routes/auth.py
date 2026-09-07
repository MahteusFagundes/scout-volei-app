from flask import Blueprint, request, jsonify
from werkzeug.security import check_password_hash, generate_password_hash
from flask_jwt_extended import create_access_token

from models import db, Usuario

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/api/login", methods=["POST"])
def login():
    dados = request.get_json(silent=True) or {}
    email = dados.get("email")
    senha = dados.get("senha")

    if not email or not senha:
        return jsonify({"erro": "email e senha são obrigatórios"}), 400

    usuario = Usuario.query.filter_by(email=email).first()

    if not usuario or not check_password_hash(usuario.senha_hash, senha):
        return jsonify({"erro": "credenciais inválidas"}), 401

    token = create_access_token(identity=str(usuario.id))
    return jsonify({"token": token, "nome": usuario.nome}), 200


# cadastro.html -> cria um novo usuário (outro técnico/scout pode se cadastrar)
@auth_bp.route("/api/cadastro", methods=["POST"])
def cadastrar_usuario():
    dados = request.get_json(silent=True) or {}

    nome = (dados.get("nome") or "").strip()
    email = (dados.get("email") or "").strip().lower()
    senha = dados.get("senha") or ""
    pergunta = (dados.get("pergunta_seguranca") or "").strip()
    resposta = (dados.get("resposta_seguranca") or "").strip()

    if not nome or not email or not senha:
        return jsonify({"erro": "nome, e-mail e senha são obrigatórios"}), 400

    if len(senha) < 4:
        return jsonify({"erro": "a senha precisa ter pelo menos 4 caracteres"}), 400

    if not pergunta or not resposta:
        return jsonify({"erro": "cadastre uma pergunta e resposta de segurança"}), 400

    if Usuario.query.filter_by(email=email).first():
        return jsonify({"erro": "já existe uma conta com esse e-mail"}), 409

    usuario = Usuario(
        nome=nome,
        email=email,
        senha_hash=generate_password_hash(senha),
        pergunta_seguranca=pergunta,
        resposta_hash=generate_password_hash(resposta.lower().strip()),
    )
    db.session.add(usuario)
    db.session.commit()

    return jsonify({"ok": True}), 201


# esqueci-senha.html (passo 1) -> busca a pergunta de segurança do e-mail
@auth_bp.route("/api/recuperar-senha", methods=["POST"])
def obter_pergunta_seguranca():
    dados = request.get_json(silent=True) or {}
    email = dados.get("email")

    usuario = Usuario.query.filter_by(email=email).first()

    # Mensagem igual pra e-mail inexistente ou sem pergunta cadastrada,
    # pra não dar pista de quais e-mails existem no sistema.
    if not usuario or not usuario.pergunta_seguranca:
        return jsonify({"erro": "Não foi possível recuperar a senha para este e-mail."}), 404

    return jsonify({"pergunta": usuario.pergunta_seguranca}), 200


# esqueci-senha.html (passo 2) -> confirma a resposta e define a senha nova
@auth_bp.route("/api/redefinir-senha", methods=["POST"])
def redefinir_senha():
    dados = request.get_json(silent=True) or {}
    email = dados.get("email")
    resposta = dados.get("resposta", "")
    nova_senha = dados.get("nova_senha")

    if not nova_senha or len(nova_senha) < 4:
        return jsonify({"erro": "a nova senha precisa ter pelo menos 4 caracteres"}), 400

    usuario = Usuario.query.filter_by(email=email).first()

    if not usuario or not usuario.resposta_hash:
        return jsonify({"erro": "Não foi possível redefinir a senha."}), 404

    if not check_password_hash(usuario.resposta_hash, resposta.lower().strip()):
        return jsonify({"erro": "Resposta incorreta."}), 401

    usuario.senha_hash = generate_password_hash(nova_senha)
    db.session.commit()

    return jsonify({"ok": True}), 200
