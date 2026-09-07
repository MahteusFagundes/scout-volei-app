# Scout Vôlei — Backend (Flask + MySQL)

## 1. Instalar dependências
```bash
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## 2. Criar o banco
```bash
mysql -u root -p < schema.sql
```

## 3. Configurar variáveis de ambiente
```bash
cp .env.example .env
# edite .env com usuário/senha do seu MySQL
```

## 4. Criar o primeiro usuário (login)
```bash
python criar_usuario.py "Seu Nome" tecnico@exemplo.com senha123
```

## 5. Rodar a API
```bash
python app.py
```
API sobe em `http://localhost:5000`.

## Rotas disponíveis

| Tela do front       | Método | Rota                                        |
|----------------------|--------|----------------------------------------------|
| index.html            | POST   | `/api/login`                                  |
| nova-partida.html     | POST   | `/api/partidas`                               |
| historico.html        | GET    | `/api/partidas`                               |
| escalacao.html        | POST   | `/api/partidas/<id>/escalacao`                |
| scout.html (registrar)| POST   | `/api/partidas/<id>/scout`                    |
| scout.html (finalizar)| PATCH  | `/api/partidas/<id>/finalizar`                |
| estatisticas.html     | GET    | `/api/partidas/<id>/estatisticas`             |
| (elenco)              | GET    | `/api/atletas`                                |

Todas as rotas, exceto `/api/login`, exigem o header:
```
Authorization: Bearer <token recebido no login>
```

## Próximo passo
Conectar o front: no `js/script.js`, trocar os `TODO` por chamadas `fetch()`
para essas rotas, guardando o token do login em memória (ou `sessionStorage`).
