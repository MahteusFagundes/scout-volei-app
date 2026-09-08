from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from models import db, Atleta
from auth_utils import verificar_dono

atletas_bp = Blueprint("atletas", __name__)


# escalacao.html -> lista de checkboxes (só os jogadores do usuário logado)
@atletas_bp.route("/api/atletas", methods=["GET"])
@jwt_required()
def listar_atletas():
    usuario_id = int(get_jwt_identity())
    atletas = Atleta.query.filter_by(ativo=True, usuario_id=usuario_id).all()
    return jsonify([a.to_dict() for a in atletas]), 200


@atletas_bp.route("/api/atletas", methods=["POST"])
@jwt_required()
def criar_atleta():
    dados = request.get_json(silent=True) or {}
    if not dados.get("nome"):
        return jsonify({"erro": "nome é obrigatório"}), 400

    atleta = Atleta(
        nome=dados["nome"],
        numero=dados.get("numero"),
        posicao=dados.get("posicao"),
        funcao=dados.get("funcao") or None,
        usuario_id=int(get_jwt_identity()),
    )
    db.session.add(atleta)
    db.session.commit()

    return jsonify(atleta.to_dict()), 201


# escalacao.html -> botão de remover jogador que não treina mais.
# Não apaga de verdade (isso quebraria o histórico de partidas antigas),
# só marca como inativa e ela some das próximas escalações.
@atletas_bp.route("/api/atletas/<int:atleta_id>", methods=["DELETE"])
@jwt_required()
def remover_atleta(atleta_id):
    atleta = Atleta.query.get_or_404(atleta_id)
    verificar_dono(atleta.usuario_id)

    atleta.ativo = False
    db.session.commit()
    return jsonify({"ok": True}), 200
