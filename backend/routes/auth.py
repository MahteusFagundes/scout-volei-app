import time
from collections import defaultdict

from flask import Blueprint, request, jsonify
from werkzeug.security import check_password_hash, generate_password_hash
from flask_jwt_extended import create_access_token

from models import db, Usuario

auth_bp = Blueprint("auth", __name__)

TAMANHO_MINIMO_SENHA = 8

# ---------- Limite de tentativas ----------
# Guarda na memória o horário de cada erro de login. Quem erra demais espera.
# Reiniciar o servidor zera a contagem.
JANELA_SEGUNDOS = 15 * 60
LIMITE_POR_PESSOA = 5    # mesmo e-mail, mesmo endereço de internet
LIMITE_POR_EMAIL = 30    # mesmo e-mail, de qualquer lugar
_erros = defaultdict(list)

# Usado quando o e-mail não existe, para a resposta demorar o mesmo tempo
# e não revelar quais e-mails têm conta.
_HASH_FALSO = generate_password_hash("senha-que-nao-existe")


def _chaves(email):
    origem = request.headers.get("X-Forwarded-For", request.remote_addr or "")
    origem = origem.split(",")[0].strip()
    return [
        (("pessoa", email, origem), LIMITE_POR_PESSOA),
        (("email", email), LIMITE_POR_EMAIL),
    ]


def _bloqueado(email):
    agora = time.time()
    for chave, limite in _chaves(email):
        recentes = [t for t in _erros.get(chave, []) if agora - t < JANELA_SEGUNDOS]
        if recentes:
            _erros[chave] = recentes
        else:
            _erros.pop(chave, None)
        if len(recentes) >= limite:
            return True
    return False


def _registrar_erro(email):
    agora = time.time()
    # Limpa registros antigos para a memória não crescer sem parar
    if len(_erros) > 5000:
        for chave in [c for c, t in _erros.items() if agora - t[-1] >= JANELA_SEGUNDOS]:
            _erros.pop(chave, None)
    for chave, _ in _chaves(email):
        _erros[chave].append(agora)


def _esquecer_erros(email):
    for chave, _ in _chaves(email):
        _erros.pop(chave, None)


# ---------- Login ----------
@auth_bp.route("/api/login", methods=["POST"])
def login():
    dados = request.get_json(silent=True) or {}
    email = dados.get("email")
    senha = dados.get("senha")

    if not isinstance(email, str) or not isinstance(senha, str) or not email or not senha:
        return jsonify({"erro": "email e senha são obrigatórios"}), 400

    chave_email = email.strip().lower()
    if _bloqueado(chave_email):
        return jsonify({"erro": "Muitas tentativas. Espere 15 minutos e tente de novo."}), 429

    usuario = Usuario.query.filter_by(email=email).first()
    senha_certa = check_password_hash(usuario.senha_hash if usuario else _HASH_FALSO, senha)

    if not usuario or not senha_certa:
        _registrar_erro(chave_email)
        return jsonify({"erro": "credenciais inválidas"}), 401

    _esquecer_erros(chave_email)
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

    if len(senha) < TAMANHO_MINIMO_SENHA:
        return jsonify({"erro": f"a senha precisa ter pelo menos {TAMANHO_MINIMO_SENHA} caracteres"}), 400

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


# ---------- Recuperação de senha: desligada ----------
# A versão com pergunta de segurança mostrava a pergunta para qualquer pessoa
# e aceitava respostas sem limite. Fica desligada até existir a recuperação
# por e-mail.
@auth_bp.route("/api/recuperar-senha", methods=["POST"])
@auth_bp.route("/api/redefinir-senha", methods=["POST"])
def recuperacao_desligada():
    return jsonify({"erro": "A recuperação de senha está desligada no momento. Fale com o responsável pelo sistema."}), 503
