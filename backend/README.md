# Scout Vôlei: servidor (Flask + PostgreSQL)

## 1. Instalar as bibliotecas

```bash
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## 2. Criar o banco

Crie no PostgreSQL um banco chamado `scout_volei`.

## 3. Configurar

Crie um arquivo `.env` dentro da pasta `backend`. Ele nunca deve ir para o GitHub.

```
SECRET_KEY=coloque-uma-chave-longa
JWT_SECRET_KEY=coloque-outra-chave-longa
DB_USER=postgres
DB_PASSWORD=sua-senha
DB_HOST=localhost
DB_NAME=scout_volei
```

## 4. Criar as tabelas

```bash
python criar_tabelas.py
```

O arquivo `schema.sql` é da primeira versão, feita para MySQL, e não é mais usado.

## 5. Ligar o servidor

```bash
python app.py
```

O endereço é `http://localhost:5000`. Para usar as telas com ele, troque o `API_URL` no início do `js/script.js`.

## Endereços principais

| Tela | Método | Endereço |
|---|---|---|
| index.html | POST | `/api/login` |
| cadastro.html | POST | `/api/cadastro` |
| escalacao.html | GET, POST | `/api/atletas` |
| nova-partida.html | POST | `/api/partidas` |
| historico.html | GET | `/api/partidas` |
| escalacao.html | POST | `/api/partidas/<id>/escalacao` |
| scout.html | POST | `/api/partidas/<id>/scout` |
| scout.html | PATCH | `/api/partidas/<id>/finalizar` |
| estatisticas.html | GET | `/api/partidas/<id>/estatisticas` |
| relatorio.html | GET | `/api/partidas/<id>/relatorio-pdf` |

Os endereços de jogadores e partidas exigem o cabeçalho `Authorization: Bearer <token>`, recebido no login.
