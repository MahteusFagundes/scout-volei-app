import io
from flask import Blueprint, jsonify, send_file
from flask_jwt_extended import jwt_required
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import cm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from models import Partida, Scout, Escalacao, Set
from auth_utils import verificar_dono

relatorio_bp = Blueprint("relatorio", __name__)

NOMES_FUNDAMENTO = {
    "saque": "Saque",
    "ataque": "Ataque",
    "recepcao": "Recepção",
    "bloqueio": "Bloqueio",
    "levantamento": "Levantamento",
    "defesa": "Defesa",
}


def montar_estatisticas(partida_id):
    """Monta estatísticas gerais e detalhadas por atleta para o PDF."""
    eventos = Scout.query.filter_by(partida_id=partida_id).all()
    escalacao = Escalacao.query.filter_by(partida_id=partida_id).all()
    time_do_atleta = {e.atleta_id: e.time for e in escalacao}

    fundamentos_base = ["saque", "ataque", "recepcao", "bloqueio", "levantamento", "defesa"]

    def novo_contador():
        return {"total": 0, "ponto": 0, "acerto": 0, "erro": 0}

    def calcular_pct(c):
        c["pct_acerto"] = 0 if c["total"] == 0 else round((c["ponto"] + c["acerto"]) / c["total"] * 100, 1)
        return c

    times = {
        "1": {"geral": {f: novo_contador() for f in fundamentos_base}, "por_atleta": {}},
        "2": {"geral": {f: novo_contador() for f in fundamentos_base}, "por_atleta": {}},
    }

    for evento in eventos:
        time = time_do_atleta.get(evento.atleta_id, "1")
        bloco = times[time]

        # Computa no geral da equipe
        bloco["geral"][evento.fundamento]["total"] += 1
        bloco["geral"][evento.fundamento][evento.resultado] += 1

        atleta_id = evento.atleta_id
        if atleta_id not in bloco["por_atleta"]:
            bloco["por_atleta"][atleta_id] = {
                "nome": evento.atleta.nome,
                "pontos": 0,
                "fundamentos": {f: novo_contador() for f in fundamentos_base},
            }

        # Computa também no individual da atleta
        fundamento = bloco["por_atleta"][atleta_id]["fundamentos"][evento.fundamento]
        fundamento["total"] += 1
        fundamento[evento.resultado] += 1

        if evento.resultado == "ponto":
            bloco["por_atleta"][atleta_id]["pontos"] += 1

    for time in ("1", "2"):
        for f in fundamentos_base:
            calcular_pct(times[time]["geral"][f])

        for atleta in times[time]["por_atleta"].values():
            for f in fundamentos_base:
                calcular_pct(atleta["fundamentos"][f])

        times[time]["por_atleta"] = sorted(
            times[time]["por_atleta"].values(), key=lambda a: a["pontos"], reverse=True
        )

    return times


@relatorio_bp.route("/api/partidas/<int:partida_id>/estatisticas", methods=["GET"])
@jwt_required()
def obter_estatisticas(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    stats = montar_estatisticas(partida_id)
    return {"time1": stats["1"], "time2": stats["2"]}, 200


@relatorio_bp.route("/api/partidas/<int:partida_id>/parcial", methods=["GET"])
@jwt_required()
def obter_estatisticas_parciais(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    escalacao = Escalacao.query.filter_by(partida_id=partida_id).all()
    time_do_atleta = {item.atleta_id: item.time for item in escalacao}
    eventos = Scout.query.filter_by(partida_id=partida_id).all()
    por_atleta = {}

    for evento in eventos:
        atleta = evento.atleta
        dados = por_atleta.setdefault(atleta.id, {
            "id": atleta.id,
            "numero": atleta.numero,
            "nome": atleta.nome,
            "time": time_do_atleta.get(atleta.id, "1"),
            "ataques": 0,
            "defesas": 0,
            "levantamentos": 0,
            "pontos": 0,
            "erros": 0,
            "fundamentos": {
                fundamento: {"total": 0, "ponto": 0, "acerto": 0, "erro": 0}
                for fundamento in NOMES_FUNDAMENTO
            },
        })

        estatistica_fundamento = dados["fundamentos"].get(evento.fundamento)
        if estatistica_fundamento:
            estatistica_fundamento["total"] += 1
            estatistica_fundamento[evento.resultado] += 1

        if evento.fundamento == "ataque":
            dados["ataques"] += 1
        elif evento.fundamento == "defesa":
            dados["defesas"] += 1
        elif evento.fundamento == "levantamento":
            dados["levantamentos"] += 1
        if evento.resultado == "ponto":
            dados["pontos"] += 1
        elif evento.resultado == "erro":
            dados["erros"] += 1

    sets = Set.query.filter_by(partida_id=partida_id).all()
    return jsonify({
        "placar_time1": sum(item.pontos_equipe or 0 for item in sets),
        "placar_time2": sum(item.pontos_adversario or 0 for item in sets),
        "estatisticas": sorted(por_atleta.values(), key=lambda item: item["pontos"], reverse=True),
    }), 200


# relatorio.html -> botão "Gerar PDF" (e "PDF Partida" no scout.html)
@relatorio_bp.route("/api/partidas/<int:partida_id>/relatorio-pdf", methods=["GET"])
@jwt_required()
def gerar_relatorio_pdf(partida_id):
    partida = Partida.query.get_or_404(partida_id)
    verificar_dono(partida.usuario_id)

    stats = montar_estatisticas(partida_id)

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2 * cm, bottomMargin=2 * cm)
    estilos = getSampleStyleSheet()
    elementos = []

    titulo_estilo = ParagraphStyle("Titulo", parent=estilos["Title"], fontSize=18)
    elementos.append(Paragraph(f"{partida.equipe} x {partida.adversario}", titulo_estilo))
    elementos.append(Paragraph(
        f"Campeonato: {partida.campeonato or '—'} | "
        f"Data: {partida.data_partida.strftime('%d/%m/%Y')} | "
        f"Status: {'Finalizada' if partida.status == 'finalizada' else 'Em andamento'}",
        estilos["Normal"],
    ))
    elementos.append(Spacer(1, 0.8 * cm))

    nomes_time = {"1": partida.equipe, "2": partida.adversario}

    for time in ("1", "2"):
        elementos.append(Paragraph(f"Time {time} — {nomes_time[time]}", estilos["Heading2"]))
        elementos.append(Spacer(1, 0.2 * cm))

        # Tabela geral da equipe
        linhas = [["Fundamento", "Total", "Pontos", "Erros", "% Acerto"]]
        for f, dados in stats[time]["geral"].items():
            linhas.append([NOMES_FUNDAMENTO[f], dados["total"], dados["ponto"], dados["erro"], f"{dados['pct_acerto']}%"])

        tabela = Table(linhas, colWidths=[5 * cm, 2.3 * cm, 2.3 * cm, 2.3 * cm, 2.8 * cm])
        tabela.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#16294F")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCCCCC")),
            ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))
        elementos.append(tabela)
        elementos.append(Spacer(1, 0.5 * cm))

        # Raio-X detalhado por atleta
        elementos.append(Paragraph("<b>Raio-X Individual por Atleta:</b>", estilos["Heading3"]))
        elementos.append(Spacer(1, 0.2 * cm))

        if stats[time]["por_atleta"]:
            for atleta in stats[time]["por_atleta"]:
                detalhes = []
                for fundamento, dados in atleta["fundamentos"].items():
                    if dados["total"] > 0:
                        detalhes.append(
                            f"{NOMES_FUNDAMENTO[fundamento]}: {dados['total']} "
                            f"(Pts: {dados['ponto']}, Erros: {dados['erro']}, "
                            f"{dados['pct_acerto']}%)"
                        )

                texto_atleta = (
                    f"<b>{atleta['nome']}</b> — Total de Pontos: {atleta['pontos']}<br/>"
                    + (
                        "<br/>".join(f"&nbsp;&nbsp;&bull; {detalhe}" for detalhe in detalhes)
                        if detalhes
                        else "&nbsp;&nbsp;<i>Sem ações registradas</i>"
                    )
                )
                elementos.append(Paragraph(texto_atleta, estilos["Normal"]))
                elementos.append(Spacer(1, 0.2 * cm))
        else:
            elementos.append(Paragraph("Nenhum evento registrado para esta equipe.", estilos["Normal"]))

        elementos.append(Spacer(1, 0.6 * cm))

    doc.build(elementos)
    buffer.seek(0)

    nome_arquivo = f"relatorio_{partida.equipe}_x_{partida.adversario}.pdf".replace(" ", "_")

    return send_file(
        buffer,
        mimetype="application/pdf",
        as_attachment=True,
        download_name=nome_arquivo,
    )
