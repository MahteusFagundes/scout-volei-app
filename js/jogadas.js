// Desfazer a última jogada e botão "Ponto do adversário".
//
// Guarda a lista de jogadas do set. Ao desfazer, apaga a jogada no servidor e
// tira o ponto do placar. O rodizio.js percebe o placar voltando e desfaz o giro.
(function () {
    const barra = document.getElementById('barra-jogada');
    const placar = { equipe: document.getElementById('placar-equipe'), adversario: document.getElementById('placar-adversario') };
    if (!barra || !placar.equipe || !placar.adversario) return;

    const partidaId = sessionStorage.getItem('partida_id') || 'sem-partida';
    const CHAVE = `jogadas_${partidaId}`;
    const texto = document.getElementById('ultima-jogada');
    const botaoDesfazer = document.getElementById('btn-desfazer');
    const NOMES = {
        saque: 'Saque', ataque: 'Ataque', recepcao: 'Recepção', bloqueio: 'Bloqueio',
        levantamento: 'Levantamento', defesa: 'Defesa', ponto: 'Ponto', acerto: 'Acerto', erro: 'Erro'
    };
    const NOME_TIME = { equipe: 'Seu time', adversario: 'Adversário' };

    let ajustando = false; // true quando é este arquivo que mexe no placar
    let desfazendo = false;
    let salvo = carregar();

    function setAtual() { return Number(sessionStorage.getItem('set_atual') || 1); }
    function outroTime(time) { return time === 'equipe' ? 'adversario' : 'equipe'; }

    function carregar() {
        try {
            const dados = JSON.parse(sessionStorage.getItem(CHAVE));
            if (dados && Array.isArray(dados.lista)) return dados;
        } catch (erro) { /* começa vazio */ }
        return { set: Number(sessionStorage.getItem('set_atual') || 1), lista: [] };
    }

    function salvarEMostrar() {
        sessionStorage.setItem(CHAVE, JSON.stringify(salvo));
        const ultima = salvo.lista[salvo.lista.length - 1];
        texto.textContent = ultima ? `Última: ${ultima.texto}` : 'Nenhuma jogada neste set';
        botaoDesfazer.disabled = !ultima || desfazendo;
    }

    function guardar(jogada) {
        if (salvo.set !== setAtual()) salvo = { set: setAtual(), lista: [] };
        salvo.lista.push(jogada);
        if (salvo.lista.length > 200) salvo.lista.shift();
        salvarEMostrar();
    }

    function limpar() {
        salvo = { set: setAtual(), lista: [] };
        salvarEMostrar();
    }

    // ---------- Jogadas salvas no servidor ----------
    const fetchAnterior = window.fetch;
    window.fetch = async function (...args) {
        const resposta = await fetchAnterior(...args);
        const url = String(args[0]);
        const metodo = (args[1]?.method || 'GET').toUpperCase();

        if (resposta.ok && metodo === 'POST' && /\/partidas\/\d+\/scout$/.test(url)) {
            try {
                const evento = await resposta.clone().json();
                const enviado = JSON.parse(args[1].body);
                const botao = document.querySelector(`.btn-atleta[data-id="${Number(enviado.jogadora)}"]`);
                const time = botao?.dataset.time === '2' ? 'adversario' : 'equipe';
                // Só o número da camisa: esta lista também vai para a cópia no
                // aparelho, que não deve guardar nomes
                const numero = botao?.childNodes[0].textContent.trim().match(/^(\d+) - /);
                const jogador = numero ? `Nº ${numero[1]}` : 'Jogador sem número';
                let ponto = null;
                if (enviado.resultado === 'ponto') ponto = time;
                if (enviado.resultado === 'erro') ponto = outroTime(time);
                guardar({ id: evento.id, ponto, texto: `${jogador} · ${NOMES[enviado.fundamento]} · ${NOMES[enviado.resultado]}` });
            } catch (erro) {
                console.warn('Jogada salva, mas não entrou na lista de desfazer.', erro);
            }
        }
        // "Zerar" apaga as jogadas no servidor: a lista também é esvaziada
        if (resposta.ok && metodo === 'DELETE' && /\/partidas\/\d+\/scout(\/set\/\d+)?$/.test(url)) limpar();
        return resposta;
    };

    // ---------- Pontos sem jogador ----------
    function botaoAjuste(time, acao) {
        return document.querySelector(`.btn-ajuste[data-alvo="placar-${time}"][data-acao="${acao}"]`);
    }

    function ajustar(time, acao) {
        ajustando = true;
        botaoAjuste(time, acao).click();
        ajustando = false;
    }

    document.getElementById('btn-erro-adversario')?.addEventListener('click', () => {
        guardar({ id: null, ponto: 'equipe', texto: 'Erro do adversário' });
    });

    document.getElementById('btn-ponto-adversario')?.addEventListener('click', () => {
        ajustar('adversario', 'mais');
        guardar({ id: null, ponto: 'adversario', texto: 'Ponto do adversário' });
    });

    ['equipe', 'adversario'].forEach(time => {
        botaoAjuste(time, 'mais').addEventListener('click', () => {
            if (!ajustando) guardar({ id: null, ponto: time, texto: `+1 ${NOME_TIME[time]}` });
        });

        // O botão "-" mexe só no placar. Se o último ponto veio de uma jogada,
        // pergunta se é para apagar a jogada também.
        botaoAjuste(time, 'menos').addEventListener('click', evento => {
            if (ajustando) return;
            if (desfazendo) { evento.stopImmediatePropagation(); return; }
            const ultima = salvo.lista[salvo.lista.length - 1];
            if (!ultima || ultima.ponto !== time) return;
            if (!ultima.id) {
                salvo.lista.pop();
                salvarEMostrar();
            } else if (window.confirm(`O último ponto foi "${ultima.texto}". Apagar também essa jogada das estatísticas?`)) {
                evento.stopImmediatePropagation();
                desfazer();
            } else {
                ultima.ponto = null; // a jogada fica, o ponto sai
                salvarEMostrar();
            }
        }, true);
    });

    // ---------- Desfazer ----------
    async function desfazer() {
        const ultima = salvo.lista[salvo.lista.length - 1];
        if (!ultima || desfazendo) return;
        desfazendo = true;
        salvarEMostrar();

        try {
            if (ultima.id) {
                const resposta = await fetch(`${API_URL}/scout/${ultima.id}`, { method: 'DELETE', headers: authHeaders() });
                if (!resposta.ok && resposta.status !== 404) throw new Error(`HTTP ${resposta.status}`);
            }
            salvo.lista = salvo.lista.filter(jogada => jogada !== ultima);
            if (ultima.ponto && salvo.set === setAtual()) ajustar(ultima.ponto, 'menos');
        } catch (erro) {
            console.error(erro);
            alert('Não foi possível desfazer. Confira a internet e tente de novo.');
        } finally {
            desfazendo = false;
            salvarEMostrar();
        }
    }
    botaoDesfazer.addEventListener('click', desfazer);

    // Set novo: a lista recomeça
    new MutationObserver(() => {
        if (salvo.set !== setAtual()) limpar();
    }).observe(document.getElementById('set-atual-visor'), { childList: true, characterData: true, subtree: true });

    if (salvo.set !== setAtual()) limpar();
    else salvarEMostrar();
})();
