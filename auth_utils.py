from flask import abort
from flask_jwt_extended import get_jwt_identity


def verificar_dono(usuario_id_do_recurso):
    """
    Bloqueia o acesso (404) se o recurso (partida, atleta...) não pertencer
    ao usuário que está logado agora. Usar em toda rota que recebe um id
    de algo que tem dono (partida_id, atleta_id, etc).
    """
    if usuario_id_do_recurso != int(get_jwt_identity()):
        abort(404)
