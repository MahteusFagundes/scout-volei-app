# Scout Vôlei

Aplicativo web para registrar e analisar partidas de vôlei em tempo real.

**[Abrir o site](https://scout-front-r2nt.onrender.com/index.html)** (o primeiro acesso pode demorar um pouco, porque o servidor gratuito dorme quando ninguém usa)

## Por que existe

Anotar estatísticas no papel durante o jogo é difícil. O aplicativo faz as contas na hora. Uma professora testou e pediu ajustes, que entraram no projeto.

## O que faz

- Cadastra jogadores e monta a escalação de cada partida
- Registra saque, ataque, recepção, bloqueio, levantamento e defesa, com o resultado de cada jogada
- Controla placar, sets e substituições, com rodízio automático
- Mostra quem está sacando e impede saque de jogador fora da vez
- Desfaz a última jogada e recupera a partida se a aba for fechada
- Mostra estatísticas por time e por jogador
- Guarda o histórico e gera um relatório em PDF

## Como foi feito

- **Telas:** HTML, CSS e JavaScript
- **Servidor:** Python com Flask
- **Banco de dados:** PostgreSQL
- **Hospedagem:** Render

## Segurança

- As senhas ficam protegidas no banco, nunca em texto puro
- Cada pessoa vê apenas os próprios jogadores e partidas
- As chaves do sistema ficam fora do código
- O login tem limite de tentativas

## Próximos passos

- [ ] Recuperação de senha por e-mail
- [ ] Testes automáticos

Projeto de Mateus Henrique Fagundes, desenvolvido com apoio de inteligência artificial.

As instruções para rodar no computador estão em [backend/README.md](backend/README.md).
