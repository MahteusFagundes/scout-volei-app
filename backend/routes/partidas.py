from datetime import datetime
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from models import db, Partida, Escalacao, Atleta
from auth_utils import verificar_dono

partidas_bp = Blueprint("partidas", __name__)


# nova-partida.html -> POST
@partidas_bp.route("/api/partidas", methods=["POST"])
@jwt_required()
def criar_partida():
    dados = request.get_json(silent=True) or {}

    obrigatorios = ["equipe", "adversario", "data"]
    faltando = [campo for campo in obrigatorios if not dados.get(campo)]
    if faltando:
        return jsonify({"erro": f"campos obrigatórios: {', '.join(faltando)}"}), 400

    partida = Partida(
        equipe=dados["equipe"],
        adversario=dados["adversario"],
        campeonato=dados.get("campeonato"),
        data_partida=datetime.strptime(dados["data"], "%Y-%m-%d").date(),
        usuario_id=int(get_jwt_identity()),
    )
    db.session.add(partida)
    db.session.commit()

    return jsonify(partida.to_dict()), 201


# historico.html -> GET (só as partidas do usuário logado)
@partidas_bp.route("/api/partidas", methods=["GET"])
@jwt_required()
def listar_partidas():
    usuario_id = int(get_jwt_identity())
    partidas = Partida.query.filter_by(usuario_id=usuario_id).order_by(Partida.data_partida.desc()).all()
    return jsonify([p.to_dict() for p in partidas]), 200


@partidas_bp.route("/api/partidas/<int:partida_id>", methods=["GET"])
@jwt_required()
def obter_partida(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)
    return jsonify(partida.to_dict()), 200


# escalacao.html -> POST { "time1": [ids], "time2": [ids] }
# "atletas_ids" também é aceito como alias de "time1" para clientes novos.
@partidas_bp.route("/api/partidas/<int:partida_id>/escalacao", methods=["POST"])
@jwt_required()
def definir_escalacao(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    dados = request.get_json(silent=True)
    if not isinstance(dados, dict):
        return jsonify({"erro": "o corpo da requisição deve ser um objeto JSON"}), 400

    ids_time1 = dados.get("time1", dados.get("atletas_ids", []))
    ids_time2 = dados.get("time2", [])

    if not isinstance(ids_time1, list) or not isinstance(ids_time2, list):
        return jsonify({"erro": "as listas de atletas devem ser arrays"}), 400

    if any(isinstance(atleta_id, bool) or not isinstance(atleta_id, int) for atleta_id in ids_time1 + ids_time2):
        return jsonify({"erro": "os IDs dos jogadores devem ser números inteiros"}), 400

    if len(set(ids_time1)) != len(ids_time1) or len(set(ids_time2)) != len(ids_time2):
        return jsonify({"erro": "não repita jogadores na escalação"}), 400

    if set(ids_time1) & set(ids_time2):
        return jsonify({"erro": "um jogador não pode estar nos dois times"}), 400

    if not ids_time1 and not ids_time2:
        return jsonify({"erro": "selecione ao menos um jogador em algum dos times"}), 400

    # Garante que todos os jogadores escalados pertencem ao usuário logado.
    # Sem isso, seria possível escalar (e depois vazar o nome de) uma
    # jogador de outro técnico só adivinhando o id dele.
    usuario_id = int(get_jwt_identity())
    ids_recebidos = set(ids_time1) | set(ids_time2)
    qtd_valida = Atleta.query.filter(
        Atleta.id.in_(ids_recebidos), Atleta.usuario_id == usuario_id
    ).count()
    if qtd_valida != len(ids_recebidos):
        return jsonify({"erro": "um ou mais jogadores não pertencem ao seu elenco"}), 400

    Escalacao.query.filter_by(partida_id=partida_id).delete()

    for atleta_id in ids_time1:
        db.session.add(Escalacao(partida_id=partida_id, atleta_id=atleta_id, time="1"))
    for atleta_id in ids_time2:
        db.session.add(Escalacao(partida_id=partida_id, atleta_id=atleta_id, time="2"))

    db.session.commit()

    escalacao = Escalacao.query.filter_by(partida_id=partida_id).all()
    return jsonify({"ok": True, "escalacao": [e.to_dict() for e in escalacao]}), 200


# escalacao.html -> GET (recarregar quem já foi escalado)
@partidas_bp.route("/api/partidas/<int:partida_id>/escalacao", methods=["GET"])
@jwt_required()
def obter_escalacao(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    escalacao = Escalacao.query.filter_by(partida_id=partida_id).all()
    return jsonify([e.to_dict() for e in escalacao]), 200


# botão "Finalizar Jogo" no scout.html
@partidas_bp.route("/api/partidas/<int:partida_id>/finalizar", methods=["PATCH"])
@jwt_required()
def finalizar_partida(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    partida.status = "finalizada"
    db.session.commit()
    return jsonify(partida.to_dict()), 200


# historico.html -> botão de reabrir uma partida finalizada por engano
@partidas_bp.route("/api/partidas/<int:partida_id>/reabrir", methods=["PATCH"])
@jwt_required()
def reabrir_partida(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    partida.status = "em_andamento"
    db.session.commit()
    return jsonify(partida.to_dict()), 200


# editar dados de uma partida já criada (nome do time, adversário, campeonato, data)
@partidas_bp.route("/api/partidas/<int:partida_id>", methods=["PATCH"])
@jwt_required()
def editar_partida(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    dados = request.get_json(silent=True) or {}

    if "equipe" in dados and dados["equipe"]:
        partida.equipe = dados["equipe"]
    if "adversario" in dados and dados["adversario"]:
        partida.adversario = dados["adversario"]
    if "campeonato" in dados:
        partida.campeonato = dados["campeonato"]
    if "data" in dados and dados["data"]:
        partida.data_partida = datetime.strptime(dados["data"], "%Y-%m-%d").date()

    db.session.commit()
    return jsonify(partida.to_dict()), 200


# historico.html -> botão de excluir uma partida (e tudo relacionado a ela)
@partidas_bp.route("/api/partidas/<int:partida_id>", methods=["DELETE"])
@jwt_required()
def excluir_partida(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    db.session.delete(partida)
    db.session.commit()
    return jsonify({"ok": True}), 200
