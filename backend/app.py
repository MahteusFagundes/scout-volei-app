from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from config import Config
from models import db

from routes.auth import auth_bp
from routes.partidas import partidas_bp
from routes.atletas import atletas_bp
from routes.scout import scout_bp
from routes.relatorio import relatorio_bp


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)
    JWTManager(app)
    CORS(app)  # permite o front (arquivos estáticos) chamar a API

    app.register_blueprint(auth_bp)
    app.register_blueprint(partidas_bp)
    app.register_blueprint(atletas_bp)
    app.register_blueprint(scout_bp)
    app.register_blueprint(relatorio_bp)

    @app.route('/')
    def health_check():
        return {"status": "ok", "mensagem": "API do Scout Vôlei online!"}, 200

    @app.route('/reset-banco')
    def reset_banco():
        db.drop_all()
        db.create_all()
        return {"mensagem": "Banco de dados recriado com sucesso!"}, 200

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(debug=True, port=5000)
