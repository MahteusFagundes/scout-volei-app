// Rodízio automático do Scout Vôlei.
//
// Regra do vôlei: o time só gira quando ganha o ponto no saque do adversário.
// Este arquivo observa o placar, lembra quem está sacando e aperta o botão
// "Girar" na hora certa. O botão manual continua funcionando.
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
    }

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
