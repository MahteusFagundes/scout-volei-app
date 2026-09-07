from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from models import db, Scout, Partida, Escalacao, Atleta, Set
from auth_utils import verificar_dono

scout_bp = Blueprint("scout", __name__)


# scout.html -> "Próximo Set" (fecha o set atual com o placar de pontos e
# soma 1 set pro time que venceu). Sem essa rota, "Próximo Set" só avançava
# um contador local e o placar da partida (sets_equipe/sets_adversario)
# nunca era gravado.
@scout_bp.route("/api/partidas/<int:partida_id>/sets", methods=["POST"])
@jwt_required()
def fechar_set(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)
    dados = request.get_json(silent=True) or {}

    obrigatorios = ["numero", "pontos_equipe", "pontos_adversario"]
    faltando = [c for c in obrigatorios if dados.get(c) is None]
    if faltando:
        return jsonify({"erro": f"campos obrigatórios: {', '.join(faltando)}"}), 400

    numero = dados["numero"]
    pontos_equipe = dados["pontos_equipe"]
    pontos_adversario = dados["pontos_adversario"]

    if pontos_equipe == pontos_adversario:
        return jsonify({"erro": "o set não pode terminar empatado"}), 400

    if Set.query.filter_by(partida_id=partida_id, numero=numero).first():
        return jsonify({"erro": f"o set {numero} já foi fechado"}), 409

    db.session.add(Set(
        partida_id=partida_id,
        numero=numero,
        pontos_equipe=pontos_equipe,
        pontos_adversario=pontos_adversario,
    ))

    if pontos_equipe > pontos_adversario:
        partida.sets_equipe += 1
    else:
        partida.sets_adversario += 1

    db.session.commit()
    return jsonify(partida.to_dict()), 201


# scout.html / estatisticas.html / relatorio.html -> placar set a set
@scout_bp.route("/api/partidas/<int:partida_id>/sets", methods=["GET"])
@jwt_required()
def listar_sets(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    sets = Set.query.filter_by(partida_id=partida_id).order_by(Set.numero).all()
    return jsonify([
        {"numero": s.numero, "pontos_equipe": s.pontos_equipe, "pontos_adversario": s.pontos_adversario}
        for s in sets
    ]), 200


# scout.html -> form "Registrar" (jogadora + fundamento + resultado)
@scout_bp.route("/api/partidas/<int:partida_id>/scout", methods=["POST"])
@jwt_required()
def registrar_evento(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)
    dados = request.get_json(silent=True) or {}

    obrigatorios = ["jogadora", "fundamento", "resultado", "set_numero"]
    faltando = [c for c in obrigatorios if dados.get(c) is None]
    if faltando:
        return jsonify({"erro": f"campos obrigatórios: {', '.join(faltando)}"}), 400

    # Garante que a jogadora pertence ao usuário logado. Sem isso, seria
    # possível registrar (e depois ver o nome de) uma jogadora de outro
    # técnico só adivinhando o id dela.
    atleta = Atleta.query.get(dados["jogadora"])
    if not atleta or atleta.usuario_id != int(get_jwt_identity()):
        return jsonify({"erro": "jogadora inválida"}), 400

    evento = Scout(
        partida_id=partida_id,
        atleta_id=dados["jogadora"],
        set_numero=dados["set_numero"],
        fundamento=dados["fundamento"],
        tipo=dados.get("tipo") or None,
        resultado=dados["resultado"],
    )
    db.session.add(evento)
    db.session.commit()

    return jsonify(evento.to_dict()), 201


# scout.html -> feed com os últimos eventos registrados (pra pessoa ver e conferir)
@scout_bp.route("/api/partidas/<int:partida_id>/scout", methods=["GET"])
@jwt_required()
def listar_eventos(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    eventos = (
        Scout.query.filter_by(partida_id=partida_id)
        .order_by(Scout.criado_em.desc())
        .limit(20)
        .all()
    )

    return jsonify([evento.to_dict() for evento in eventos]), 200


# scout.html -> apagar UM evento específico (corrigir se registrou errado)
@scout_bp.route("/api/scout/<int:evento_id>", methods=["DELETE"])
@jwt_required()
def excluir_evento(evento_id):
    evento = Scout.query.get_or_404(evento_id)
    verificar_dono(evento.partida.usuario_id)

    db.session.delete(evento)
    db.session.commit()
    return jsonify({"ok": True}), 200


# scout.html -> "Zerar Set" (apaga só os eventos do set informado)
@scout_bp.route("/api/partidas/<int:partida_id>/scout/set/<int:set_numero>", methods=["DELETE"])
@jwt_required()
def zerar_set(partida_id, set_numero):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    Scout.query.filter_by(partida_id=partida_id, set_numero=set_numero).delete()

    # Se esse set já tinha sido fechado (placar gravado), desfaz o placar
    # também — senão "Zerar Set" limpava os eventos mas o set continuava
    # contando no placar da partida.
    set_fechado = Set.query.filter_by(partida_id=partida_id, numero=set_numero).first()
    if set_fechado:
        if set_fechado.pontos_equipe > set_fechado.pontos_adversario:
            partida.sets_equipe = max(0, partida.sets_equipe - 1)
        else:
            partida.sets_adversario = max(0, partida.sets_adversario - 1)
        db.session.delete(set_fechado)

    db.session.commit()

    return jsonify({"ok": True}), 200


# scout.html -> "Zerar Partida" (apaga todos os eventos da partida)
@scout_bp.route("/api/partidas/<int:partida_id>/scout", methods=["DELETE"])
@jwt_required()
def zerar_partida(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    Scout.query.filter_by(partida_id=partida_id).delete()
    Set.query.filter_by(partida_id=partida_id).delete()
    partida.sets_equipe = 0
    partida.sets_adversario = 0
    db.session.commit()

    return jsonify({"ok": True}), 200


# estatisticas.html -> estatísticas separadas por Time 1 e Time 2, com % de acerto por fundamento
@scout_bp.route("/api/partidas/<int:partida_id>/estatisticas", methods=["GET"])
@jwt_required()
def obter_estatisticas(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    eventos = Scout.query.filter_by(partida_id=partida_id).all()
    escalacao = Escalacao.query.filter_by(partida_id=partida_id).all()

    # Mapa rápido: atleta_id -> "1" ou "2"
    time_do_atleta = {e.atleta_id: e.time for e in escalacao}

    fundamentos_base = ["saque", "ataque", "recepcao", "bloqueio"]

    def novo_contador():
        return {"total": 0, "ponto": 0, "acerto": 0, "erro": 0}

    def calcular_pct(contador):
        if contador["total"] == 0:
            contador["pct_acerto"] = 0
        else:
            positivos = contador["ponto"] + contador["acerto"]
            contador["pct_acerto"] = round(positivos / contador["total"] * 100, 1)
        return contador

    def time_vazio():
        return {
            "geral": {f: novo_contador() for f in fundamentos_base},
            "por_tipo": {},   # ex: por_tipo["saque"]["flutuante"] = {total, ponto, acerto, erro, pct_acerto}
            "por_atleta": {},
        }

    times = {"1": time_vazio(), "2": time_vazio()}

    for evento in eventos:
        time = time_do_atleta.get(evento.atleta_id, "1")  # se não foi escalado, cai no time 1
        bloco = times[time]

        bloco["geral"][evento.fundamento]["total"] += 1
        bloco["geral"][evento.fundamento][evento.resultado] += 1

        if evento.tipo:
            tipos_do_fundamento = bloco["por_tipo"].setdefault(evento.fundamento, {})
            if evento.tipo not in tipos_do_fundamento:
                tipos_do_fundamento[evento.tipo] = novo_contador()
            tipos_do_fundamento[evento.tipo]["total"] += 1
            tipos_do_fundamento[evento.tipo][evento.resultado] += 1

        atleta_id = evento.atleta_id
        if atleta_id not in bloco["por_atleta"]:
            bloco["por_atleta"][atleta_id] = {
                "atleta_id": atleta_id,
                "nome": evento.atleta.nome,
                "pontos": 0,
                "fundamentos": {f: novo_contador() for f in fundamentos_base},
            }

        bloco["por_atleta"][atleta_id]["fundamentos"][evento.fundamento]["total"] += 1
        bloco["por_atleta"][atleta_id]["fundamentos"][evento.fundamento][evento.resultado] += 1
        if evento.resultado == "ponto":
            bloco["por_atleta"][atleta_id]["pontos"] += 1

    for time in ("1", "2"):
        bloco = times[time]
        for f in fundamentos_base:
            calcular_pct(bloco["geral"][f])

        for fundamento, tipos in bloco["por_tipo"].items():
            for contador in tipos.values():
                calcular_pct(contador)

        lista_atletas = list(bloco["por_atleta"].values())
        for atleta in lista_atletas:
            for f in fundamentos_base:
                calcular_pct(atleta["fundamentos"][f])
        lista_atletas.sort(key=lambda a: a["pontos"], reverse=True)

        bloco["por_atleta"] = lista_atletas

    return jsonify({"time1": times["1"], "time2": times["2"]}), 200

