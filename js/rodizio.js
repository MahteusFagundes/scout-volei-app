// Rodízio automático do Scout Vôlei.
//
// Regra do vôlei: o time só gira quando ganha o ponto no saque do adversário.
// Este arquivo observa o placar, lembra quem está sacando e aperta o botão
// "Girar" na hora certa. O botão manual continua funcionando.
//
// Também destaca o jogador da vez no saque (posição 1) e impede que um
// saque seja registrado para outro jogador.
(function () {
    const painel = document.getElementById('painel-rodizio');
    const botaoGirar = document.getElementById('btn-girar-rodizio');
    const placarEquipe = document.getElementById('placar-equipe');
    const placarAdversario = document.getElementById('placar-adversario');
    if (!painel || !botaoGirar || !placarEquipe || !placarAdversario) return;

    const partidaId = sessionStorage.getItem('partida_id') || 'sem-partida';
    const CHAVE = `rodizio_auto_${partidaId}`;

    // ---------- Estado salvo ----------
    function estadoNovo() {
        return { set: setAtual(), equipe: 0, adversario: 0, saque: null, historico: [] };
    }

    function carregar() {
        try {
            return JSON.parse(sessionStorage.getItem(CHAVE)) || estadoNovo();
        } catch (erro) {
            return estadoNovo();
        }
    }

    function salvar() {
        sessionStorage.setItem(CHAVE, JSON.stringify(estado));
    }

    function setAtual() {
        return Number(sessionStorage.getItem('set_atual') || 1);
    }

    function titularesDefinidos() {
        return sessionStorage.getItem(`titulares_confirmadas_${partidaId}`) === 'true';
    }

    let estado = carregar();

    // ---------- Aviso de quem está sacando ----------
    const aviso = document.createElement('div');
    aviso.id = 'aviso-saque';
    aviso.innerHTML = `
        <p id="texto-saque" aria-live="polite"></p>
        <div class="opcoes-saque">
            <button type="button" data-saque="equipe">Seu time</button>
            <button type="button" data-saque="adversario">Adversário</button>
        </div>`;
    painel.insertBefore(aviso, painel.querySelector('.grid-quadra'));

    aviso.querySelectorAll('button').forEach(botao => {
        botao.addEventListener('click', () => {
            estado.saque = botao.dataset.saque;
            salvar();
            mostrarSaque();
        });
    });

    function mostrarSaque(mensagem) {
        const texto = document.getElementById('texto-saque');
        texto.textContent = mensagem || (estado.saque ? '🏐 Sacando agora' : 'Quem começa sacando?');
        aviso.classList.toggle('pendente', !estado.saque);
        aviso.querySelectorAll('button').forEach(botao => {
            const ativo = botao.dataset.saque === estado.saque;
            botao.classList.toggle('ativo', ativo);
            botao.setAttribute('aria-pressed', String(ativo));
        });
        destacarSacador();
    }

    // ---------- Jogador da vez no saque ----------
    const gridJogadores = document.getElementById('grid-jogadoras');
    const gridFundamentos = document.getElementById('grid-fundamentos');
    const gridResultados = document.getElementById('grid-resultados');

    // Devolve { id, num } de quem está na posição 1, ou null se não der para saber
    function jogadorNaPosicao1() {
        if (!titularesDefinidos()) return null;
        try {
            const posicoes = JSON.parse(sessionStorage.getItem('posicoes_quadra')) || [];
            return posicoes[5] || null; // a lista segue a ordem 4, 3, 2, 5, 6, 1
        } catch (erro) {
            return null;
        }
    }

    function sacador() {
        return estado.saque === 'equipe' ? jogadorNaPosicao1() : null;
    }

    function botaoDoJogador(id) {
        return gridJogadores.querySelector(`.btn-atleta[data-id="${Number(id)}"]`);
    }

    function nomeCurto(jogador) {
        if (jogador.num && jogador.num !== '-') return `o número ${jogador.num}`;
        const botao = botaoDoJogador(jogador.id);
        return botao ? botao.childNodes[0].textContent.trim() : 'outro jogador';
    }

    function destacarSacador() {
        const daVez = sacador();
        gridJogadores.querySelectorAll('.btn-atleta').forEach(botao => {
            const saca = Boolean(daVez) && Number(botao.dataset.id) === daVez.id;
            botao.classList.toggle('sacando', saca);
            if (saca) botao.title = 'Está sacando';
            else botao.removeAttribute('title');
        });
        document.getElementById('pos-1').classList.toggle('sacando', Boolean(daVez));
    }

    // ---------- Aviso rápido na tela ----------
    const recado = document.createElement('div');
    recado.id = 'recado-saque';
    recado.setAttribute('role', 'status');
    document.body.appendChild(recado);
    let tempoRecado;

    function avisar(texto) {
        recado.textContent = texto;
        recado.classList.add('visivel');
        clearTimeout(tempoRecado);
        tempoRecado = setTimeout(() => recado.classList.remove('visivel'), 3500);
    }

    // ---------- Proteção do saque ----------
    function jogadorEscolhido() {
        return gridJogadores.querySelector('.btn-atleta.selecionado');
    }

    function saqueEscolhido() {
        return Boolean(gridFundamentos.querySelector('[data-val="saque"].selecionado'));
    }

    // Explica por que este jogador não pode sacar agora. Vazio = pode.
    function motivoParaNaoSacar(botao) {
        if (!titularesDefinidos()) return ''; // sem titulares não há como conferir
        if (!estado.saque) return 'Marque primeiro quem está sacando: seu time ou o adversário.';
        if (!botao) return '';
        const time = botao.dataset.time === '1' ? 'equipe' : 'adversario';
        if (time !== estado.saque) {
            return estado.saque === 'equipe' ? 'Quem está sacando é o seu time.' : 'Quem está sacando é o adversário.';
        }
        const daVez = sacador();
        if (daVez && Number(botao.dataset.id) !== daVez.id) return `Quem saca agora é ${nomeCurto(daVez)}.`;
        return '';
    }

    function impedir(evento, motivo) {
        evento.preventDefault();
        evento.stopPropagation();
        avisar(motivo);
    }

    // Tocou em "Saque": se é a vez do seu time, já escolhe o jogador certo
    gridFundamentos.addEventListener('click', evento => {
        if (!evento.target.closest('[data-val="saque"]')) return;
        const motivo = motivoParaNaoSacar(jogadorEscolhido());
        const daVez = sacador();
        const botaoDaVez = daVez && botaoDoJogador(daVez.id);

        if (botaoDaVez) {
            if (jogadorEscolhido() !== botaoDaVez) {
                const trocou = Boolean(jogadorEscolhido());
                botaoDaVez.click();
                avisar(trocou ? `Troquei: quem saca agora é ${nomeCurto(daVez)}.` : `Sacando: ${nomeCurto(daVez)}.`);
            }
        } else if (motivo) {
            impedir(evento, motivo);
        }
    }, true);

    // Com "Saque" já escolhido, não deixa trocar para quem não está na vez
    gridJogadores.addEventListener('click', evento => {
        const botao = evento.target.closest('.btn-atleta');
        if (!botao || !saqueEscolhido()) return;
        const motivo = motivoParaNaoSacar(botao);
        if (motivo) impedir(evento, `${motivo} Para outra jogada, troque o fundamento primeiro.`);
    }, true);

    // Última conferência antes de salvar
    gridResultados.addEventListener('click', evento => {
        if (!evento.target.closest('.btn-resultado') || !saqueEscolhido()) return;
        const motivo = motivoParaNaoSacar(jogadorEscolhido());
        if (motivo) impedir(evento, motivo);
    }, true);

    // A lista de jogadores é redesenhada em substituições e novas escalações
    new MutationObserver(destacarSacador).observe(gridJogadores, { childList: true });
    botaoGirar.addEventListener('click', destacarSacador);

    // ---------- Regras ----------
    function girar(vezes) {
        for (let i = 0; i < vezes; i++) botaoGirar.click();
    }

    function marcarPonto(time) {
        const deveGirar = time === 'equipe' && estado.saque === 'adversario' && titularesDefinidos();
        estado.historico.push({ time, saqueAntes: estado.saque, girou: deveGirar });
        estado.saque = time; // quem faz o ponto saca
        if (deveGirar) girar(1);
        mostrarSaque(deveGirar ? '🔄 Girou! Seu time saca' : '');
    }

    function desfazerPonto(time) {
        const ultimo = estado.historico[estado.historico.length - 1];
        if (!ultimo || ultimo.time !== time) return; // só desfaz o último ponto
        estado.historico.pop();
        estado.saque = ultimo.saqueAntes;
        if (ultimo.girou && titularesDefinidos()) girar(5); // 6 giros dão uma volta, então 5 voltam um
        mostrarSaque();
    }

    function conferirPlacar() {
        const equipe = Number(placarEquipe.textContent) || 0;
        const adversario = Number(placarAdversario.textContent) || 0;

        if (setAtual() !== estado.set) {
            estado = estadoNovo(); // set novo: pergunta de novo quem saca
            mostrarSaque();
        } else {
            const mudouEquipe = equipe - estado.equipe;
            const mudouAdversario = adversario - estado.adversario;
            if (mudouEquipe === 1 && mudouAdversario === 0) marcarPonto('equipe');
            else if (mudouEquipe === 0 && mudouAdversario === 1) marcarPonto('adversario');
            else if (mudouEquipe === -1 && mudouAdversario === 0) desfazerPonto('equipe');
            else if (mudouEquipe === 0 && mudouAdversario === -1) desfazerPonto('adversario');
            else if (mudouEquipe !== 0 || mudouAdversario !== 0) {
                estado.historico = [];
                if (equipe === 0 && adversario === 0) estado.saque = null; // set zerado
                mostrarSaque();
            }
        }

        estado.equipe = equipe;
        estado.adversario = adversario;
        salvar();
    }

    const observador = new MutationObserver(conferirPlacar);
    [placarEquipe, placarAdversario].forEach(elemento => {
        observador.observe(elemento, { childList: true, characterData: true, subtree: true });
    });

    mostrarSaque();
})();
