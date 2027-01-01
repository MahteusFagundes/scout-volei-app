// Cópia de segurança da partida em andamento.
//
// O app guarda a partida só na aba aberta (sessionStorage). Se a aba fecha, o
// placar do set e o rodízio se perdem. Este arquivo mantém uma cópia no
// aparelho (localStorage) e a devolve quando a pessoa volta ao Dashboard.
// A cópia tem apenas placar, números e posições: nenhuma senha e nenhum nome.
//
// Precisa ser carregado ANTES do script.js.
(function () {
    const CHAVE_COPIA = 'scout_partida_em_andamento';
    const VALIDADE = 12 * 60 * 60 * 1000; // 12 horas
    const CAMPOS = [
        'partida_id', 'partida_em_andamento', 'set_atual', 'sets_dono', 'sets_equipe', 'sets_adversario',
        'time1_ids', 'time2_ids', 'atletas_quadras_ids', 'posicoes_quadra', 'posicoes_quadras',
        'placar_local_time1', 'placar_local_time2'
    ];

    // Número do usuário logado, lido do token, para não misturar contas
    function usuarioLogado() {
        try {
            const miolo = sessionStorage.getItem('token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            return String(JSON.parse(atob(miolo)).sub);
        } catch (erro) {
            return null;
        }
    }

    function camposDaPartida(id) {
        return [...CAMPOS, `titulares_confirmadas_${id}`, `rodizio_auto_${id}`, `jogadas_${id}`];
    }

    function apagarCopia() {
        try { localStorage.removeItem(CHAVE_COPIA); } catch (erro) { /* sem espaço ou bloqueado */ }
    }

    function guardarCopia() {
        const id = sessionStorage.getItem('partida_id');
        const usuario = usuarioLogado();
        if (!id || !usuario) return;
        if (sessionStorage.getItem('partida_finalizada') === 'true') { apagarCopia(); return; }
        if (sessionStorage.getItem('partida_em_andamento') !== 'true') return;

        const dados = {};
        camposDaPartida(id).forEach(campo => {
            const valor = sessionStorage.getItem(campo);
            if (valor !== null) dados[campo] = valor;
        });
        try {
            localStorage.setItem(CHAVE_COPIA, JSON.stringify({ usuario, quando: Date.now(), dados }));
        } catch (erro) { /* sem espaço ou bloqueado: segue sem a cópia */ }
    }

    function recuperarCopia() {
        if (sessionStorage.getItem('partida_id')) return;
        let copia = null;
        try { copia = JSON.parse(localStorage.getItem(CHAVE_COPIA)); } catch (erro) { return; }
        if (!copia || !copia.dados) return;
        if (Date.now() - copia.quando > VALIDADE) { apagarCopia(); return; }
        if (copia.usuario !== usuarioLogado()) return;
        Object.entries(copia.dados).forEach(([campo, valor]) => sessionStorage.setItem(campo, valor));
    }

    const naTelaDeJogo = Boolean(document.getElementById('main-scout'));

    if (!naTelaDeJogo) {
        recuperarCopia(); // o próprio Dashboard mostra o aviso "Partida em andamento"
        return;
    }

    // ---------- Tela de jogo ----------
    const id = sessionStorage.getItem('partida_id');

    // Os sets ganhos precisam ser desta partida, e não da anterior
    if (id && sessionStorage.getItem('sets_dono') !== id) {
        sessionStorage.removeItem('sets_equipe');
        sessionStorage.removeItem('sets_adversario');
        sessionStorage.setItem('sets_dono', id);
    }
    // Mostra o placar salvo mesmo quando os titulares não foram definidos
    [['placar-equipe', 'placar_local_time1'], ['placar-adversario', 'placar_local_time2']].forEach(([elemento, campo]) => {
        const valor = Number(sessionStorage.getItem(campo));
        if (valor > 0) document.getElementById(elemento).textContent = String(valor);
    });

    ['equipe', 'adversario'].forEach(time => {
        const elemento = document.getElementById(`sets-${time}`);
        new MutationObserver(() => {
            sessionStorage.setItem(`sets_${time}`, elemento.textContent.trim() || '0');
        }).observe(elemento, { childList: true, characterData: true, subtree: true });
    });

    // Se o servidor disser que a partida não existe mais, o app apaga o
    // partida_id. Nesse caso a cópia também não serve.
    function conferir() {
        if (id && usuarioLogado() && !sessionStorage.getItem('partida_id')) apagarCopia();
        else guardarCopia();
    }
    setInterval(conferir, 2000);
    window.addEventListener('pagehide', conferir);
    document.addEventListener('visibilitychange', conferir);
})();
