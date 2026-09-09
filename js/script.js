// Scout Vôlei — interações de UI + conexão com a API

const API_URL = "https://scout-volei.onrender.com/api";

// ---------- DETECTAR SESSÃO EXPIRADA ----------
// "Embrulha" o fetch nativo: toda vez que a API responder 401 (token
// expirado/inválido), limpa a sessão e manda a pessoa pro login, com aviso.
// Assim não precisamos checar isso em cada chamada da API espalhada pelo código.
const fetchOriginal = window.fetch;
window.fetch = async function (...args) {
    const resposta = await fetchOriginal(...args);
    const url = args[0];

    const chamandoApi = typeof url === 'string' && url.startsWith(API_URL);
    const eLogin = typeof url === 'string' && url.includes('/api/login');

    if (resposta.status === 401 && chamandoApi && !eLogin) {
        sessionStorage.clear();
        alert('Sua sessão expirou. Faça login novamente.');
        window.location.href = 'index.html';
    }

    return resposta;
};

function authHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${sessionStorage.getItem('token')}`
    };
}

function irParaPartidaAtual() {
    window.location.href = 'scout.html';
}

function criarBannerRetomarPartida() {
    const caminhoAtual = window.location.pathname;
    const partidaId = sessionStorage.getItem('partida_id');
    const partidaFinalizada = sessionStorage.getItem('partida_finalizada') === 'true';
    const partidaEmAndamento = sessionStorage.getItem('partida_em_andamento') === 'true';
    if (!partidaId || !partidaEmAndamento || partidaFinalizada || !caminhoAtual.includes('dashboard')) return;

    const banner = document.createElement('div');
    banner.id = 'banner-retomar-partida';
    banner.innerHTML = `
        <span>⚠️ Partida em andamento!</span>
        <button type="button" id="btn-retomar-banner">Voltar para a Quadra</button>
    `;
    document.body.prepend(banner);
    document.getElementById('btn-retomar-banner')?.addEventListener('click', irParaPartidaAtual);
}

document.addEventListener('DOMContentLoaded', criarBannerRetomarPartida);

let saidaDoScoutAutorizada = false;

function confirmarSaidaDoScout(destino) {
    if (saidaDoScoutAutorizada || sessionStorage.getItem('partida_em_andamento') !== 'true') {
        return true;
    }
    const confirmou = window.confirm('Tem certeza que deseja sair da partida sem finalizar? O placar ficará salvo e você poderá continuar depois.');
    if (confirmou) {
        saidaDoScoutAutorizada = true;
        window.location.href = destino;
    }
    return confirmou;
}

window.addEventListener('beforeunload', evento => {
    if (window.location.pathname.includes('scout') && !saidaDoScoutAutorizada && sessionStorage.getItem('partida_em_andamento') === 'true') {
        evento.preventDefault();
        evento.returnValue = '';
    }
});

document.addEventListener('DOMContentLoaded', () => {
    if (!window.location.pathname.includes('scout')) return;
    document.querySelectorAll('.bottom-nav a').forEach(link => {
        link.addEventListener('click', evento => {
            evento.preventDefault();
            confirmarSaidaDoScout(link.href);
        });
    });
});

const NOMES_FUNDAMENTO = {
    saque: 'Saque',
    ataque: 'Ataque',
    recepcao: 'Recepção',
    bloqueio: 'Bloqueio',
    levantamento: 'Levantamento',
    defesa: 'Defesa'
};

const NOMES_RESULTADO = { ponto: 'Ponto', acerto: 'Acerto', erro: 'Erro' };

// Subtipos disponíveis por fundamento (aparecem no select "Tipo" do scout.html)
const TIPOS_POR_FUNDAMENTO = {
    saque: [
        { valor: 'flutuante', texto: 'Flutuante' },
        { valor: 'viagem', texto: 'Viagem' },
        { valor: 'por_baixo', texto: 'Por baixo' },
        { valor: 'suspensao', texto: 'Em suspensão' },
        { valor: 'curto', texto: 'Curto' },
        { valor: 'profundo', texto: 'Profundo' },
    ],
    ataque: [
        { valor: 'paralela', texto: 'Paralela' },
        { valor: 'diagonal', texto: 'Diagonal' },
        { valor: 'diagonal_curta', texto: 'Diagonal curta' },
        { valor: 'diagonal_longa', texto: 'Diagonal longa' },
        { valor: 'exploracao_bloqueio', texto: 'Exploração do bloqueio' },
        { valor: 'largada', texto: 'Largada' },
        { valor: 'meio_bloqueio', texto: 'Meio do bloqueio' },
    ],
};

// Nomes de exibição dos tipos, usados nas estatísticas
const NOMES_TIPO = {};
Object.values(TIPOS_POR_FUNDAMENTO).flat().forEach(t => { NOMES_TIPO[t.valor] = t.texto; });

function classePct(pct) {
    if (pct >= 70) return '';
    if (pct >= 40) return 'medio';
    return 'baixo';
}

function desenharCardsGerais(container, geral) {
    if (!container) return;
    container.innerHTML = Object.entries(geral).map(([fundamento, dados]) => `
        <div class="stat-fundamento">
            <div class="nome">${NOMES_FUNDAMENTO[fundamento] || fundamento}</div>
            <div class="pct ${classePct(dados.pct_acerto)}">${dados.pct_acerto}%</div>
            <div class="detalhe">${dados.total} eventos · ${dados.ponto} pontos · ${dados.erro} erros</div>
        </div>
    `).join('');
}

// ---------- GUARDA DE LOGIN ----------
// Roda em toda página. Se não tiver token e não for o login, manda pro login.
(function guardarLogin() {
    const paginaAtual = window.location.pathname.split('/').pop();
    const paginasPublicas = ['index.html', 'esqueci-senha.html', 'cadastro.html', ''];

    if (!paginasPublicas.includes(paginaAtual) && !sessionStorage.getItem('token')) {
        window.location.href = 'index.html';
    }
})();


// ---------- LOGIN (index.html) ----------
const formLogin = document.getElementById('form-login');

formLogin?.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const email = document.getElementById('email').value;
    const senha = document.getElementById('senha').value;

    try {
        const resposta = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, senha })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'E-mail ou senha inválidos');
            return;
        }

        sessionStorage.setItem('token', dados.token);
        sessionStorage.setItem('nome', dados.nome);

        window.location.href = 'dashboard.html';

    } catch (erro) {
        alert('Não foi possível conectar ao servidor. A API está rodando?');
        console.error(erro);
    }
});


// ---------- CADASTRO DE USUÁRIO (cadastro.html) ----------
const formCadastroUsuario = document.getElementById('form-cadastro');

formCadastroUsuario?.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const nome = document.getElementById('cadastro-nome').value;
    const email = document.getElementById('cadastro-email').value;
    const senha = document.getElementById('cadastro-senha').value;
    const confirmarSenha = document.getElementById('cadastro-confirmar-senha').value;
    const pergunta_seguranca = document.getElementById('cadastro-pergunta').value;
    const resposta_seguranca = document.getElementById('cadastro-resposta').value;

    if (senha !== confirmarSenha) {
        alert('As senhas digitadas não são iguais.');
        return;
    }

    try {
        const resposta = await fetch(`${API_URL}/cadastro`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome, email, senha, pergunta_seguranca, resposta_seguranca })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'Não foi possível criar a conta.');
            return;
        }

        alert('Conta criada com sucesso! Faça login.');
        window.location.href = 'index.html';

    } catch (erro) {
        alert('Não foi possível conectar ao servidor. A API está rodando?');
        console.error(erro);
    }
});


// ---------- RECUPERAR SENHA (esqueci-senha.html) ----------
const formBuscarPergunta = document.getElementById('form-buscar-pergunta');
const formRedefinirSenha = document.getElementById('form-redefinir-senha');
const textoPerguntaEl = document.getElementById('texto-pergunta');

let emailRecuperacao = ''; // guarda o e-mail entre o passo 1 e o passo 2

formBuscarPergunta?.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const email = document.getElementById('email-recuperacao').value;

    try {
        const resposta = await fetch(`${API_URL}/recuperar-senha`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'Não foi possível recuperar a senha para este e-mail.');
            return;
        }

        emailRecuperacao = email;
        textoPerguntaEl.textContent = dados.pergunta;

        formBuscarPergunta.classList.add('is-hidden');
        formRedefinirSenha.classList.remove('is-hidden');

    } catch (erro) {
        alert('Não foi possível conectar ao servidor. A API está rodando?');
        console.error(erro);
    }
});

formRedefinirSenha?.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const resposta_seguranca = document.getElementById('resposta-seguranca').value;
    const nova_senha = document.getElementById('nova-senha').value;

    try {
        const resposta = await fetch(`${API_URL}/redefinir-senha`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: emailRecuperacao,
                resposta: resposta_seguranca,
                nova_senha
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'Não foi possível redefinir a senha.');
            return;
        }

        alert('Senha redefinida com sucesso! Faça login com a nova senha.');
        window.location.href = 'index.html';

    } catch (erro) {
        alert('Não foi possível conectar ao servidor. A API está rodando?');
        console.error(erro);
    }
});


// ---------- DASHBOARD (dashboard.html) ----------
const totalPartidasEl = document.getElementById('total-partidas');
const totalAtletasEl = document.getElementById('total-atletas');

async function carregarResumoDashboard() {
    if (!totalPartidasEl && !totalAtletasEl) return;

    try {
        const [respPartidas, respAtletas] = await Promise.all([
            fetch(`${API_URL}/partidas`, { headers: authHeaders() }),
            fetch(`${API_URL}/atletas`, { headers: authHeaders() })
        ]);

        const partidas = await respPartidas.json();
        const atletas = await respAtletas.json();

        if (totalPartidasEl) totalPartidasEl.textContent = respPartidas.ok ? partidas.length : '—';
        if (totalAtletasEl) totalAtletasEl.textContent = respAtletas.ok ? atletas.length : '—';

    } catch (erro) {
        console.error(erro);
    }
}

carregarResumoDashboard();

function mostrarAvisoPartidaEmAndamento() {
    // O banner global já é criado no carregamento de qualquer página.
}

mostrarAvisoPartidaEmAndamento();


// ---------- NOVA PARTIDA (nova-partida.html) ----------
const formNovaPartida = document.getElementById('form-nova-partida');

formNovaPartida?.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const equipe = document.getElementById('equipe').value;
    const adversario = document.getElementById('adversario').value;
    const campeonato = document.getElementById('campeonato').value;
    const data = document.getElementById('data').value;

    try {
        const resposta = await fetch(`${API_URL}/partidas`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ equipe, adversario, campeonato, data })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'Não foi possível criar a partida');
            return;
        }

        sessionStorage.setItem('partida_id', dados.id);
        sessionStorage.setItem('set_atual', 1);
        sessionStorage.removeItem('partida_em_andamento');
        sessionStorage.removeItem('partida_finalizada');
        sessionStorage.removeItem('posicoes_quadra');
        sessionStorage.removeItem('posicoes_quadras');
        sessionStorage.removeItem('placar_local_time1');
        sessionStorage.removeItem('placar_local_time2');
        window.location.href = 'escalacao.html';

    } catch (erro) {
        alert('Não foi possível conectar ao servidor. A API está rodando?');
        console.error(erro);
    }
});


// ---------- ESCALAÇÃO (escalacao.html) ----------
const listaJogadoras = document.getElementById('lista-jogadoras');
const formCadastroAtleta = document.getElementById('form-cadastro-atleta');
const formEscalacao = document.getElementById('form-escalacao');

async function carregarJogadoras() {
    if (!listaJogadoras) return;

    try {
        const resposta = await fetch(`${API_URL}/atletas`, {
            headers: authHeaders()
        });
        const atletas = await resposta.json();

        if (!resposta.ok) {
            listaJogadoras.innerHTML = '<p>Não foi possível carregar os jogadores.</p>';
            return;
        }

        if (atletas.length === 0) {
            listaJogadoras.innerHTML = '<p>Nenhum jogador cadastrado ainda. Cadastre acima.</p>';
            return;
        }

        listaJogadoras.innerHTML = atletas.map(atleta => `
            <div class="jogadora-time-row">
                <span class="nome-jogadora">${atleta.nome}${atleta.numero ? ' — nº ' + atleta.numero : ''}${atleta.funcao ? ' · ' + atleta.funcao : ''}</span>
                <div class="opcoes-time">
                    <label><input type="radio" name="time_${atleta.id}" value="1"> Time 1</label>
                    <label><input type="radio" name="time_${atleta.id}" value="2"> Time 2</label>
                    <label><input type="radio" name="time_${atleta.id}" value="" checked> —</label>
                </div>
                <button type="button" class="btn-excluir btn-remover-atleta" data-id="${atleta.id}" data-nome="${atleta.nome}" title="Remover jogador (não treina mais)">🗑</button>
            </div>
        `).join('');

        // Remover (desativar) um jogador que não treina mais
        document.querySelectorAll('.btn-remover-atleta').forEach(botao => {
            botao.addEventListener('click', async () => {
                const id = botao.dataset.id;
                const nome = botao.dataset.nome;

                if (!confirm(`Remover "${nome}" da lista de jogadores? O histórico dele em partidas antigas continua salvo.`)) {
                    return;
                }

                try {
                    const resposta = await fetch(`${API_URL}/atletas/${id}`, {
                        method: 'DELETE',
                        headers: authHeaders()
                    });

                    if (!resposta.ok) {
                        alert('Não foi possível remover o jogador.');
                        return;
                    }

                    carregarJogadoras(); // atualiza a lista sem ela

                } catch (erro) {
                    alert('Não foi possível conectar ao servidor.');
                    console.error(erro);
                }
            });
        });

    } catch (erro) {
        listaJogadoras.innerHTML = '<p>Não foi possível conectar ao servidor.</p>';
        console.error(erro);
    }
}

carregarJogadoras();

formCadastroAtleta?.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const nome = document.getElementById('atleta-nome').value;
    const numero = document.getElementById('atleta-numero').value;
    const funcao = document.getElementById('atleta-funcao').value;

    try {
        const resposta = await fetch(`${API_URL}/atletas`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                nome,
                numero: numero ? Number(numero) : null,
                posicao: funcao || null,
                funcao: funcao || null
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'Não foi possível cadastrar o jogador');
            return;
        }

        formCadastroAtleta.reset();
        carregarJogadoras();

    } catch (erro) {
        alert('Não foi possível conectar ao servidor. A API está rodando?');
        console.error(erro);
    }
});

formEscalacao?.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const partidaId = sessionStorage.getItem('partida_id');
    if (!partidaId) {
        alert('Nenhuma partida em andamento. Crie uma partida antes de escalar.');
        window.location.href = 'nova-partida.html';
        return;
    }

    const time1 = [];
    const time2 = [];

    // Cada jogador tem um grupo de radio chamado "time_<id>"
    document.querySelectorAll('#lista-jogadoras input[type="radio"]:checked').forEach(input => {
        if (!input.value) return; // opção "—" (não joga)
        const atletaId = Number(input.name.replace('time_', ''));
        if (input.value === '1') time1.push(atletaId);
        if (input.value === '2') time2.push(atletaId);
    });

    if (time1.length === 0 && time2.length === 0) {
        alert('Marque ao menos um jogador em algum dos times.');
        return;
    }

    sessionStorage.setItem('time1_ids', JSON.stringify(time1));
    sessionStorage.setItem('time2_ids', JSON.stringify(time2));

    try {
        const resposta = await fetch(`${API_URL}/partidas/${partidaId}/escalacao`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                time1,
                time2,
                atletas_ids: time1
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'Não foi possível salvar a escalação');
            return;
        }

        sessionStorage.setItem('partida_em_andamento', 'true');
        window.location.href = 'scout.html';

    } catch (erro) {
        alert('Não foi possível conectar ao servidor. A API está rodando?');
        console.error(erro);
    }
});


// ---------- NOVO SCOUT RÁPIDO (scout.html) ----------
const placarEquipeEl = document.getElementById('placar-equipe');
const placarAdversarioEl = document.getElementById('placar-adversario');
const gridJogadoras = document.getElementById('grid-jogadoras');
const setAtualVisor = document.getElementById('set-atual-visor');

// Verifica se estamos na tela de scout antes de rodar
if (placarEquipeEl) {
    let atletaSelecionada = null;
    let fundamentoSelecionado = null;
    let listaAtletas = [];
    let atletasEquipe = [];
    let atletaParaSair = null;
    let atletasNaQuadra = [];
    let arquivoPdfGlobal = null;
    let posicoesQuadra = [null, null, null, null, null, null];
    let modoEscalacao = false;

    function getSetAtual() { return Number(sessionStorage.getItem('set_atual') || 1); }
    function setSetAtual(numero) {
        const valor = Number(numero) || 1;
        sessionStorage.setItem('set_atual', String(valor));
        if (setAtualVisor) setAtualVisor.textContent = `Set ${valor}`;
    }

    function getSetVencidos(time) {
        return Number(sessionStorage.getItem(`sets_${time}`) || 0);
    }

    function setSetVencidos(time, valor) {
        const numero = Number(valor) || 0;
        sessionStorage.setItem(`sets_${time}`, String(numero));
        const el = document.getElementById(time === 'equipe' ? 'sets-equipe' : 'sets-adversario');
        if (el) el.textContent = String(numero);
    }

    const setsEquipeEl = document.getElementById('sets-equipe');
    const setsAdversarioEl = document.getElementById('sets-adversario');
    if (setsEquipeEl) setsEquipeEl.textContent = String(getSetVencidos('equipe'));
    if (setsAdversarioEl) setsAdversarioEl.textContent = String(getSetVencidos('adversario'));
    if (setAtualVisor) setAtualVisor.textContent = `Set ${getSetAtual()}`;

    function formatarAtleta(atleta) {
        return `${atleta.numero ? atleta.numero + ' - ' : ''}${atleta.nome}<small>${atleta.posicao || 'Posição não definida'}</small>`;
    }

    function salvarAtletasNaQuadra() {
        sessionStorage.setItem(
            'atletas_quadras_ids',
            JSON.stringify(atletasEquipe.filter(atleta => atleta.emQuadra).map(atleta => atleta.id))
        );
        sessionStorage.setItem('posicoes_quadras', JSON.stringify(posicoesQuadra));
        salvarEstadoNoNavegador();
    }

    function chaveTitularesConfirmadas() {
        return `titulares_confirmadas_${sessionStorage.getItem('partida_id') || 'sem-partida'}`;
    }

    function objetoPosicao(atletaId) {
        const atleta = listaAtletas.find(item => item.id === Number(atletaId));
        return atleta ? {
            id: atleta.id,
            num: atleta.numero ? String(atleta.numero) : '-',
            funcao: atleta.funcao || null
        } : null;
    }

    function atualizarVisorRodizio() {
        const idsVisuais = ['pos-4', 'pos-3', 'pos-2', 'pos-5', 'pos-6', 'pos-1'];
        idsVisuais.forEach((id, index) => {
            const posicao = document.getElementById(id);
            if (posicao) posicao.textContent = posicoesQuadra[index]?.num || '-';
        });
    }

    function salvarEstadoNoNavegador() {
        sessionStorage.setItem('posicoes_quadra', JSON.stringify(posicoesQuadra));
        sessionStorage.setItem('placar_local_time1', placarEquipeEl?.innerText || '0');
        sessionStorage.setItem('placar_local_time2', placarAdversarioEl?.innerText || '0');
    }

    function carregarEstadoSalvo() {
        const titularesConfirmadas = sessionStorage.getItem(chaveTitularesConfirmadas()) === 'true';
        if (!titularesConfirmadas) return;

        const quadraSalva = JSON.parse(sessionStorage.getItem('posicoes_quadra') || 'null');
        if (Array.isArray(quadraSalva) && quadraSalva.length === 6) {
            posicoesQuadra = quadraSalva;
            atualizarVisorRodizio();
        }

        const p1 = sessionStorage.getItem('placar_local_time1');
        const p2 = sessionStorage.getItem('placar_local_time2');
        if (p1 !== null && p2 !== null) {
            placarEquipeEl.innerText = String(Number(p1) || 0);
            placarAdversarioEl.innerText = String(Number(p2) || 0);
        }
    }

    function clicarBotaoEscalacao() {
        const botao = document.getElementById('btn-escalacao');
        if (!botao) return;

        if (!modoEscalacao) {
            modoEscalacao = true;
            posicoesQuadra = [null, null, null, null, null, null];
            atletasEquipe.forEach(atleta => { atleta.emQuadra = false; });
            atletasNaQuadra = [];
            sessionStorage.removeItem(chaveTitularesConfirmadas());
            salvarAtletasNaQuadra();
            atualizarVisorRodizio();
            renderizarAtletasNaTela();
            botao.style.background = '#dc3545';
            botao.textContent = '🛑 Escolha as 6 na lista...';
            return;
        }

        if (!posicoesQuadra.includes(null)) {
            finalizarModoEscalacao();
            botao.style.background = '#6c757d';
            botao.textContent = '📋 Redefinir Titulares';
        } else {
            alert('Ainda faltam jogadores! Selecione os 6 titulares.');
        }
    }

    function finalizarModoEscalacao() {
        modoEscalacao = false;
        atletasEquipe.forEach(atleta => {
            atleta.emQuadra = posicoesQuadra.some(posicao => posicao?.id === atleta.id);
        });
        atletasNaQuadra = atletasEquipe.filter(atleta => atleta.emQuadra).map(atleta => atleta.id);
        sessionStorage.setItem(chaveTitularesConfirmadas(), 'true');
        salvarAtletasNaQuadra();
        const botao = document.getElementById('btn-escalacao');
        if (botao) {
            botao.style.background = '#28a745';
            botao.textContent = '📋 Titulares Definidas';
        }
        renderizarAtletasNaTela();
    }

    function girarRodizio() {
        if (posicoesQuadra.includes(null)) {
            alert('Defina as 6 titulares primeiro clicando no botão verde!');
            return;
        }
        posicoesQuadra = [
            posicoesQuadra[3],
            posicoesQuadra[0],
            posicoesQuadra[1],
            posicoesQuadra[4],
            posicoesQuadra[5],
            posicoesQuadra[2]
        ];
        salvarAtletasNaQuadra();
        atualizarVisorRodizio();
    }

    function renderizarAtletasNaTela() {
        const time2Ids = JSON.parse(sessionStorage.getItem('time2_ids') || '[]');
        let htmlBotoes = '';
        const time1 = modoEscalacao ? atletasEquipe : atletasEquipe.filter(a => a.emQuadra);
        if (time1.length > 0) {
            htmlBotoes += '<div class="titulo-time">SEU TIME</div>';
            htmlBotoes += time1.map(a => `
                <button type="button" class="btn-selecao btn-time1 btn-atleta" data-id="${a.id}" data-time="1">
                    ${formatarAtleta(a)}
                </button>
            `).join('');
        }

        const time2 = listaAtletas.filter(a => time2Ids.includes(a.id));
        if (time2.length > 0) {
            htmlBotoes += '<div class="titulo-time">ADVERSÁRIO</div>';
            htmlBotoes += time2.map(a => `
                <button type="button" class="btn-selecao btn-time2 btn-atleta" data-id="${a.id}" data-time="2">
                    ${formatarAtleta(a)}
                </button>
            `).join('');
        }

        gridJogadoras.innerHTML = htmlBotoes || '<p>Nenhuma atleta escalada.</p>';
        document.getElementById('btn-substituicao').hidden = time1.length !== 6;

        document.querySelectorAll('.btn-atleta').forEach(botao => {
            botao.addEventListener('click', () => {
                document.querySelectorAll('.btn-atleta').forEach(b => b.classList.remove('selecionado'));
                botao.classList.add('selecionado');
                if (modoEscalacao && botao.dataset.time === '1') {
                    const atletaId = Number(botao.dataset.id);
                    if (!posicoesQuadra.some(posicao => posicao?.id === atletaId)) {
                        const indexVazio = posicoesQuadra.indexOf(null);
                        if (indexVazio !== -1) {
                            const atleta = atletasEquipe.find(item => item.id === atletaId);
                            posicoesQuadra[indexVazio] = {
                                id: atletaId,
                                num: atleta?.numero ? String(atleta.numero) : '-',
                                funcao: atleta?.funcao || null
                            };
                            atualizarVisorRodizio();
                        }
                    }
                    if (!posicoesQuadra.includes(null)) {
                        const botaoEscalacao = document.getElementById('btn-escalacao');
                        if (botaoEscalacao) {
                            botaoEscalacao.style.background = '#28a745';
                            botaoEscalacao.textContent = '✅ Confirmar Titulares';
                        }
                    }
                    return;
                }
                atletaSelecionada = botao.dataset.id;
            });
        });

    }

    function abrirModalSubstituicao() {
        const quadra = atletasEquipe.filter(atleta => atleta.emQuadra);
        const banco = atletasEquipe.filter(atleta => !atleta.emQuadra);
        if (banco.length === 0) {
            alert('Não há atletas no banco para esta troca.');
            return;
        }

        const selectQuadra = document.getElementById('select-quadra');
        selectQuadra.innerHTML = '<option value="">Selecione uma atleta...</option>';
        quadra.forEach(atleta => {
            selectQuadra.insertAdjacentHTML(
                'beforeend',
                `<option value="${atleta.id}">${atleta.nome} (${atleta.posicao || 'Posição não definida'})</option>`
            );
        });

        const selectBanco = document.getElementById('select-banco');
        selectBanco.innerHTML = '<option value="">Selecione uma atleta...</option>';
        banco.forEach(atleta => {
            selectBanco.insertAdjacentHTML(
                'beforeend',
                `<option value="${atleta.id}">${atleta.nome} (${atleta.posicao || 'Posição não definida'})</option>`
            );
        });
        document.getElementById('modal-substituicao').style.display = 'flex';
    }

    function fecharModalSubstituicao() {
        document.getElementById('modal-substituicao').style.display = 'none';
        atletaParaSair = null;
    }

    function confirmarSubstituicao() {
        atletaParaSair = Number(document.getElementById('select-quadra').value);
        const atletaQueEntra = Number(document.getElementById('select-banco').value);
        if (!atletaParaSair || !atletaQueEntra) {
            alert('Selecione alguém do banco para entrar.');
            return;
        }

        atletasEquipe.forEach(atleta => {
            if (atleta.id === atletaParaSair) atleta.emQuadra = false;
            if (atleta.id === atletaQueEntra) atleta.emQuadra = true;
        });
        const atletaQueEntraObj = atletasEquipe.find(atleta => atleta.id === atletaQueEntra);
        if (!atletaQueEntraObj) {
            alert('Erro ao identificar o jogador reserva.');
            return;
        }
        const indiceNaQuadra = posicoesQuadra.findIndex(posicao => posicao?.id === atletaParaSair);
        if (indiceNaQuadra !== -1) {
            posicoesQuadra[indiceNaQuadra] = {
                id: atletaQueEntra,
                num: atletaQueEntraObj?.numero ? String(atletaQueEntraObj.numero) : '-',
                funcao: atletaQueEntraObj.funcao ? String(atletaQueEntraObj.funcao).toUpperCase() : null
            };
        }
        atletasNaQuadra = atletasEquipe.filter(atleta => atleta.emQuadra).map(atleta => atleta.id);
        salvarAtletasNaQuadra();
        renderizarAtletasNaTela();
        atualizarVisorRodizio();
        fecharModalSubstituicao();
    }

    function abrirModalEscalacaoInicial() {
        const listaTitulares = document.getElementById('lista-titulares');
        listaTitulares.innerHTML = atletasEquipe.map(atleta => `
            <label class="opcao-titular">
                <input type="checkbox" value="${atleta.id}" ${atleta.emQuadra ? 'checked' : ''}>
                <span>${atleta.nome}<small>${atleta.posicao || 'Posição não definida'}</small></span>
            </label>
        `).join('');
        document.getElementById('modal-escalacao-inicial').style.display = 'flex';
    }

    function fecharModalEscalacaoInicial() {
        document.getElementById('modal-escalacao-inicial').style.display = 'none';
    }

    function confirmarTitulares() {
        const selecionadas = [...document.querySelectorAll('#lista-titulares input:checked')]
            .map(input => Number(input.value));
        if (selecionadas.length !== 6) {
            alert('Por favor, selecione exatamente 6 titulares!');
            return;
        }

        atletasEquipe.forEach(atleta => {
            atleta.emQuadra = selecionadas.includes(atleta.id);
        });
        atletasNaQuadra = selecionadas;
        sessionStorage.setItem(chaveTitularesConfirmadas(), 'true');
        salvarAtletasNaQuadra();
        fecharModalEscalacaoInicial();
        renderizarAtletasNaTela();
    }

    document.getElementById('btn-substituicao')?.addEventListener('click', abrirModalSubstituicao);
    document.getElementById('btn-cancelar-substituicao')?.addEventListener('click', fecharModalSubstituicao);
    document.getElementById('btn-confirmar-substituicao')?.addEventListener('click', confirmarSubstituicao);
    document.getElementById('btn-confirmar-titulares')?.addEventListener('click', confirmarTitulares);

    // Carrega as atletas e mantém a escalação de quadra mesmo após substituições.
    async function carregarJogadorasPainel() {
        try {
            const resposta = await fetch(`${API_URL}/atletas`, { headers: authHeaders() });
            const dadosDaApi = await resposta.json();
            listaAtletas = dadosDaApi.map(atleta => ({ ...atleta, emQuadra: false }));
            if (!resposta.ok) { gridJogadoras.innerHTML = '<p>Erro ao carregar</p>'; return; }

            let time1Ids = JSON.parse(sessionStorage.getItem('time1_ids') || '[]');
            const time2Ids = JSON.parse(sessionStorage.getItem('time2_ids') || '[]');
            if (time1Ids.length === 0 && time2Ids.length === 0) time1Ids = listaAtletas.map(a => a.id);

            atletasEquipe = listaAtletas.filter(atleta => time1Ids.includes(atleta.id));
            const titularesConfirmadas = sessionStorage.getItem(chaveTitularesConfirmadas()) === 'true';
            const quadraSalva = JSON.parse(sessionStorage.getItem('atletas_quadras_ids') || 'null');
            const posicoesSalvas = JSON.parse(sessionStorage.getItem('posicoes_quadras') || 'null');
            if (titularesConfirmadas && Array.isArray(posicoesSalvas) && posicoesSalvas.length === 6) {
                const posicoesConvertidas = posicoesSalvas.map(posicao => (
                    typeof posicao === 'object' && posicao !== null
                        ? { ...posicao, funcao: posicao.funcao || objetoPosicao(posicao.id)?.funcao || null }
                        : objetoPosicao(posicao)
                ));
                posicoesQuadra = posicoesConvertidas.every(posicao => posicao && time1Ids.includes(posicao.id))
                    ? posicoesConvertidas
                    : [null, null, null, null, null, null];
            }
            if (titularesConfirmadas && posicoesQuadra.includes(null) && Array.isArray(quadraSalva) && quadraSalva.length === 6) {
                posicoesQuadra = quadraSalva
                    .filter(id => time1Ids.includes(id))
                    .map(id => objetoPosicao(id));
            }
            if (Array.isArray(quadraSalva) && quadraSalva.length === 6) {
                atletasEquipe.forEach(atleta => { atleta.emQuadra = quadraSalva.includes(atleta.id); });
            }
            atletasNaQuadra = atletasEquipe.filter(atleta => atleta.emQuadra).map(atleta => atleta.id);
            renderizarAtletasNaTela();
            atualizarVisorRodizio();
        } catch (erro) {
            console.error(erro);
        }
    }
    carregarJogadorasPainel();

    document.getElementById('btn-escalacao')?.addEventListener('click', clicarBotaoEscalacao);
    document.getElementById('btn-girar-rodizio')?.addEventListener('click', girarRodizio);
    carregarEstadoSalvo();

    document.querySelectorAll('.btn-fundamento').forEach(botao => {
        botao.addEventListener('click', () => {
            document.querySelectorAll('.btn-fundamento').forEach(b => b.classList.remove('selecionado'));
            botao.classList.add('selecionado');
            fundamentoSelecionado = botao.dataset.val;
        });
    });

    document.querySelectorAll('.btn-resultado').forEach(botao => {
        botao.addEventListener('click', async () => {
            const resultado = botao.dataset.val;
            const partidaId = sessionStorage.getItem('partida_id');

            if (!partidaId) { alert('Nenhuma partida em andamento.'); return; }
            if (!atletaSelecionada || !fundamentoSelecionado) {
                alert('Faltou algo! Selecione 1 Jogador e 1 Fundamento primeiro.');
                return;
            }

            const botaoAtleta = document.querySelector(`.btn-atleta[data-id="${atletaSelecionada}"]`);
            const timeDaJogadora = botaoAtleta ? botaoAtleta.dataset.time : '1';

            const dadosEnvio = {
                jogadora: Number(atletaSelecionada),
                fundamento: fundamentoSelecionado,
                tipo: null,
                resultado,
                set_numero: getSetAtual()
            };

            try {
                const resposta = await fetch(`${API_URL}/partidas/${partidaId}/scout`, {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify(dadosEnvio)
                });

                const dadosResposta = await resposta.json().catch(() => ({}));
                if (!resposta.ok) {
                    throw new Error(dadosResposta.erro || `Não foi possível salvar o scout (HTTP ${resposta.status})`);
                }

                if (resultado === 'ponto') {
                    if (timeDaJogadora === '1') placarEquipeEl.innerText = parseInt(placarEquipeEl.innerText) + 1;
                    else placarAdversarioEl.innerText = parseInt(placarAdversarioEl.innerText) + 1;
                } else if (resultado === 'erro') {
                    if (timeDaJogadora === '1') placarAdversarioEl.innerText = parseInt(placarAdversarioEl.innerText) + 1;
                    else placarEquipeEl.innerText = parseInt(placarEquipeEl.innerText) + 1;
                }

                atletaSelecionada = null;
                fundamentoSelecionado = null;
                document.querySelectorAll('.selecionado').forEach(b => b.classList.remove('selecionado'));
            } catch (erro) {
                console.error('Erro de conexão ao salvar evento:', erro);
                alert(erro.message || 'Não foi possível salvar o scout. Tente novamente.');
                return;
            }
            salvarEstadoNoNavegador();
        });
    });

    document.querySelectorAll('.btn-ajuste').forEach(botao => {
        botao.addEventListener('click', () => {
            const alvo = document.getElementById(botao.dataset.alvo);
            const valor = parseInt(alvo.innerText);
            if (botao.dataset.acao === 'mais') alvo.innerText = valor + 1;
            if (botao.dataset.acao === 'menos' && valor > 0) alvo.innerText = valor - 1;
            salvarEstadoNoNavegador();
        });
    });

    document.getElementById('btn-erro-adversario')?.addEventListener('click', marcarPontoAdversario);

    function marcarPontoAdversario() {
        placarEquipeEl.innerText = parseInt(placarEquipeEl.innerText) + 1;
        salvarEstadoNoNavegador();
    }

    const btnMaisAcoes = document.getElementById('btn-mais-acoes');
    const sheetMaisAcoes = document.getElementById('sheet-mais-acoes');
    const btnFecharSheet = document.getElementById('btn-fechar-sheet');
    const btnProximoSet = document.getElementById('btn-proximo-set');
    const btnFinalizar = document.getElementById('btn-finalizar-jogo');
    const modalFinalizar = document.getElementById('modal-finalizar');
    const telaFimJogo = document.getElementById('tela-fim-jogo');
    const btnVerEstatisticas = document.getElementById('btn-ver-estatisticas');

    async function abrirEstatisticasParciais() {
        const partidaId = sessionStorage.getItem('partida_id');
        const modal = document.getElementById('modal-parcial');
        const conteudo = document.getElementById('conteudo-estatisticas-parciais');
        if (!partidaId || !modal || !conteudo) {
            alert('Nenhuma partida ativa.');
            return;
        }

        modal.style.display = 'flex';
        conteudo.textContent = 'Carregando...';

        try {
            const resposta = await fetch(`${API_URL}/partidas/${partidaId}/parcial`, {
                headers: authHeaders()
            });
            if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

            const dados = await resposta.json();
            const estatisticas = dados.estatisticas || [];
            const placarTime1 = Number(dados.placar_time1 || 0) + Number(placarEquipeEl.innerText || 0);
            const placarTime2 = Number(dados.placar_time2 || 0) + Number(placarAdversarioEl.innerText || 0);
            const totalFundamento = (est, fundamento) => est.fundamentos?.[fundamento]?.total || 0;

            conteudo.innerHTML = `
                <style>
                    .tabela-scout { width: 100%; border-collapse: collapse; text-align: center; font-size: 14px; margin-top: 15px; }
                    .tabela-scout th { background: #343a40; color: white; padding: 10px 5px; }
                    .tabela-scout td { padding: 10px 5px; border-bottom: 1px solid #dee2e6; color: #1e293b; }
                    .tabela-scout tr:nth-child(even) { background-color: #f8f9fa; }
                    .tabela-scout tr:hover { background-color: #e2e6ea; }
                    .placar-destaque { font-size: 24px; font-weight: bold; text-align: center; color: #007bff; margin-bottom: 10px; }
                </style>
                <div class="placar-destaque">Placar: ${placarTime1} x ${placarTime2}</div>
                <h4 style="text-align: center; margin-bottom: 5px;">Desempenho das Atletas</h4>
                <div style="overflow-x: auto;">
                    <table class="tabela-scout">
                        <thead>
                            <tr>
                                <th style="text-align: left;">Atleta</th>
                                <th>Ataques</th>
                                <th>Bloqueios</th>
                                <th>Saques</th>
                                <th>Recepções</th>
                                <th>Defesas</th>
                                <th>Levantamentos</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${estatisticas.length ? estatisticas.map(est => `
                                <tr>
                                    <td style="text-align: left; font-weight: bold;">${est.numero ? `#${est.numero} - ` : ''}${est.nome}</td>
                                    <td>${totalFundamento(est, 'ataque')}</td>
                                    <td>${totalFundamento(est, 'bloqueio')}</td>
                                    <td>${totalFundamento(est, 'saque')}</td>
                                    <td>${totalFundamento(est, 'recepcao')}</td>
                                    <td>${totalFundamento(est, 'defesa')}</td>
                                    <td>${totalFundamento(est, 'levantamento')}</td>
                                </tr>
                            `).join('') : `
                                <tr><td colspan="7">Nenhum scout registrado ainda.</td></tr>
                            `}
                        </tbody>
                    </table>
                </div>
            `;
        } catch (erro) {
            console.error('Erro ao buscar estatísticas parciais:', erro);
            conteudo.textContent = 'Não foi possível carregar as estatísticas parciais.';
        }
    }

    function fecharEstatisticasParciais() {
        const modal = document.getElementById('modal-parcial');
        if (modal) modal.style.display = 'none';
    }

    btnMaisAcoes?.addEventListener('click', () => sheetMaisAcoes.classList.remove('is-hidden'));
    btnFecharSheet?.addEventListener('click', () => sheetMaisAcoes.classList.add('is-hidden'));
    btnVerEstatisticas?.addEventListener('click', () => {
        sheetMaisAcoes.classList.add('is-hidden');
        abrirEstatisticasParciais();
    });
    document.getElementById('btn-fechar-parcial')?.addEventListener('click', fecharEstatisticasParciais);

    btnProximoSet?.addEventListener('click', async () => {
        const partidaId = sessionStorage.getItem('partida_id');
        if (!partidaId) return;

        const setNumero = getSetAtual();
        const ptsEquipe = parseInt(placarEquipeEl.innerText);
        const ptsAdversario = parseInt(placarAdversarioEl.innerText);

        if (ptsEquipe === 0 && ptsAdversario === 0) {
            alert('O placar está 0 a 0. Não há nada para fechar.');
            return;
        }

        try {
            const resposta = await fetch(`${API_URL}/partidas/${partidaId}/sets`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({ numero: setNumero, pontos_equipe: ptsEquipe, pontos_adversario: ptsAdversario })
            });

            if (!resposta.ok) { alert('Erro ao salvar o set no banco de dados.'); return; }

            if (ptsEquipe > ptsAdversario) {
                const sEq = document.getElementById('sets-equipe');
                if (sEq) sEq.innerText = parseInt(sEq.innerText) + 1;
            } else {
                const sAdv = document.getElementById('sets-adversario');
                if (sAdv) sAdv.innerText = parseInt(sAdv.innerText) + 1;
            }

            placarEquipeEl.innerText = '0';
            placarAdversarioEl.innerText = '0';
            salvarEstadoNoNavegador();
            setSetAtual(setNumero + 1);
            if (setAtualVisor) setAtualVisor.textContent = `Set ${setNumero + 1}`;
            sheetMaisAcoes.classList.add('is-hidden');
            alert(`Set ${setNumero} encerrado com sucesso! Pode iniciar o próximo.`);
        } catch (erro) {
            console.error('Erro ao fechar o set:', erro);
        }
    });

    async function gerarPdfDaPartida() {
        const partidaId = sessionStorage.getItem('partida_id');
        const botaoPdf = document.getElementById('btn-gerar-pdf-final');
        const botaoWhatsapp = document.getElementById('btn-whatsapp');
        if (!partidaId || !botaoPdf) return;

        botaoPdf.disabled = true;
        botaoPdf.textContent = 'Gerando PDF...';

        try {
            const resposta = await fetch(`${API_URL}/partidas/${partidaId}/relatorio-pdf`, {
                headers: authHeaders()
            });
            if (!resposta.ok) {
                alert('Não foi possível gerar o PDF.');
                return;
            }

            const blobPdf = await resposta.blob();
            arquivoPdfGlobal = new File([blobPdf], `Scout_Partida_${partidaId}.pdf`, {
                type: 'application/pdf'
            });

            const urlDownload = URL.createObjectURL(blobPdf);
            const linkDownload = document.createElement('a');
            linkDownload.href = urlDownload;
            linkDownload.download = arquivoPdfGlobal.name;
            document.body.appendChild(linkDownload);
            linkDownload.click();
            linkDownload.remove();
            URL.revokeObjectURL(urlDownload);

            sessionStorage.setItem('partida_visualizada', partidaId);
            botaoWhatsapp.style.display = 'block';
            botaoPdf.textContent = '📄 PDF Gerado';
        } catch (erro) {
            console.error('Erro ao gerar PDF:', erro);
            alert('Não foi possível gerar o PDF.');
        } finally {
            botaoPdf.disabled = false;
        }
    }

    async function compartilharWhatsApp() {
        if (!arquivoPdfGlobal) {
            alert('O PDF ainda não foi gerado!');
            return;
        }

        if (navigator.canShare && navigator.canShare({ files: [arquivoPdfGlobal] })) {
            try {
                await navigator.share({
                    title: 'Relatório de Scout',
                    text: 'Aqui estão as estatísticas da nossa partida!',
                    files: [arquivoPdfGlobal]
                });
            } catch (erro) {
                console.log('Compartilhamento cancelado ou falhou', erro);
            }
            return;
        }

        alert('Seu dispositivo não suporta o envio direto de arquivos. O PDF já foi salvo nos seus downloads; basta enviá-lo pelo WhatsApp Web.');
    }

    function voltarParaInicio() {
        sessionStorage.removeItem('partida_id');
        sessionStorage.removeItem('partida_em_andamento');
        sessionStorage.removeItem('partida_finalizada');
        sessionStorage.removeItem('partida_visualizada');
        window.location.href = 'dashboard.html';
    }

    btnFinalizar?.addEventListener('click', () => {
        sheetMaisAcoes.classList.add('is-hidden');
        modalFinalizar.classList.remove('is-hidden');
    });

    document.getElementById('btn-cancelar-finalizar')?.addEventListener('click', () => {
        modalFinalizar.classList.add('is-hidden');
    });

    document.getElementById('btn-confirmar-finalizar')?.addEventListener('click', async () => {
        const partidaId = sessionStorage.getItem('partida_id');
        if (!partidaId) return;

        try {
            const resposta = await fetch(`${API_URL}/partidas/${partidaId}/finalizar`, {
                method: 'PATCH',
                headers: authHeaders()
            });
            if (!resposta.ok) {
                if (resposta.status === 404) {
                    alert('Esta partida não foi encontrada ou não pertence ao usuário atual. Inicie uma nova partida.');
                    sessionStorage.removeItem('partida_id');
                    sessionStorage.removeItem('partida_em_andamento');
                    sessionStorage.removeItem('partida_finalizada');
                } else {
                    alert('Não foi possível finalizar a partida. Tente novamente.');
                }
                return;
            }

            sessionStorage.setItem('partida_finalizada', 'true');
            sessionStorage.removeItem('partida_em_andamento');
            modalFinalizar.classList.add('is-hidden');
            document.getElementById('sheet-mais-acoes').classList.add('is-hidden');
            document.getElementById('main-scout').hidden = true;
            telaFimJogo.hidden = false;
        } catch (erro) {
            console.error('Erro ao finalizar partida:', erro);
        }
    });

    document.getElementById('btn-gerar-pdf-final')?.addEventListener('click', gerarPdfDaPartida);
    document.getElementById('btn-whatsapp')?.addEventListener('click', compartilharWhatsApp);
    document.getElementById('btn-voltar-inicio-final')?.addEventListener('click', voltarParaInicio);
}

// ---------- HISTÓRICO (historico.html) ----------
const listaPartidas = document.getElementById('lista-partidas');

async function carregarHistorico() {
    if (!listaPartidas) return;

    try {
        const resposta = await fetch(`${API_URL}/partidas`, {
            headers: authHeaders()
        });
        const partidas = await resposta.json();

        if (!resposta.ok) {
            listaPartidas.innerHTML = '<li>Não foi possível carregar o histórico.</li>';
            return;
        }

        if (partidas.length === 0) {
            listaPartidas.innerHTML = '<li>Nenhuma partida registrada ainda.</li>';
            return;
        }

        listaPartidas.innerHTML = partidas.map(partida => `
            <li data-id="${partida.id}" class="item-partida">
                <span class="info-partida" data-id="${partida.id}">
                    ${partida.equipe} x ${partida.adversario}
                    — ${partida.data} —
                    ${partida.status === 'finalizada' ? '✅ Finalizada' : '🟡 Em andamento'}
                </span>
                ${partida.status === 'finalizada'
                ? `<button type="button" class="btn-reabrir" data-id="${partida.id}" title="Reabrir esta partida">↩ Reabrir</button>`
                : ''
            }
                <button type="button" class="btn-editar" data-id="${partida.id}"
                    data-equipe="${partida.equipe}" data-adversario="${partida.adversario}"
                    data-campeonato="${partida.campeonato || ''}" data-data="${partida.data}"
                    title="Editar partida">✏️</button>
                <button type="button" class="btn-excluir" data-id="${partida.id}" title="Excluir partida">🗑</button>
            </li>
        `).join('');

        // Clicar no texto leva pras estatísticas dessa partida
        document.querySelectorAll('.info-partida').forEach(item => {
            item.addEventListener('click', () => {
                sessionStorage.setItem('partida_visualizada', item.dataset.id);
                window.location.href = 'estatisticas.html';
            });
        });

        // Reabrir uma partida finalizada por engano
        document.querySelectorAll('.btn-reabrir').forEach(botao => {
            botao.addEventListener('click', async (evento) => {
                evento.stopPropagation();

                if (!confirm('Reabrir esta partida? Ela volta a ficar "Em andamento" e você poderá continuar registrando pontos.')) {
                    return;
                }

                try {
                    const resposta = await fetch(`${API_URL}/partidas/${botao.dataset.id}/reabrir`, {
                        method: 'PATCH',
                        headers: authHeaders()
                    });

                    if (!resposta.ok) {
                        alert('Não foi possível reabrir a partida.');
                        return;
                    }

                    // Deixa essa partida como a "ativa" e vai direto pro scout
                    sessionStorage.setItem('partida_id', botao.dataset.id);
                    sessionStorage.setItem('set_atual', 1);
                    sessionStorage.setItem('partida_em_andamento', 'true');
                    sessionStorage.removeItem('partida_finalizada');
                    window.location.href = 'scout.html';

                } catch (erro) {
                    alert('Não foi possível conectar ao servidor.');
                    console.error(erro);
                }
            });
        });

        // Editar os dados da partida
        document.querySelectorAll('.btn-editar').forEach(botao => {
            botao.addEventListener('click', async (evento) => {
                evento.stopPropagation();

                const novaEquipe = prompt('Nome do seu time:', botao.dataset.equipe);
                if (novaEquipe === null) return;

                const novoAdversario = prompt('Nome do adversário:', botao.dataset.adversario);
                if (novoAdversario === null) return;

                const novoCampeonato = prompt('Campeonato (pode deixar em branco):', botao.dataset.campeonato);
                if (novoCampeonato === null) return;

                const novaData = prompt('Data (formato AAAA-MM-DD):', botao.dataset.data);
                if (novaData === null) return;

                try {
                    const resposta = await fetch(`${API_URL}/partidas/${botao.dataset.id}`, {
                        method: 'PATCH',
                        headers: authHeaders(),
                        body: JSON.stringify({
                            equipe: novaEquipe,
                            adversario: novoAdversario,
                            campeonato: novoCampeonato,
                            data: novaData
                        })
                    });

                    if (!resposta.ok) {
                        alert('Não foi possível salvar as alterações.');
                        return;
                    }

                    carregarHistorico();

                } catch (erro) {
                    alert('Não foi possível conectar ao servidor.');
                    console.error(erro);
                }
            });
        });

        // Clicar na lixeira exclui a partida (com confirmação)
        document.querySelectorAll('.btn-excluir').forEach(botao => {
            botao.addEventListener('click', async (evento) => {
                evento.stopPropagation(); // não deixa clicar também no item
                const partidaId = botao.dataset.id;

                if (!confirm('Excluir esta partida? Essa ação apaga também a escalação e os pontos registrados, e não pode ser desfeita.')) {
                    return;
                }

                try {
                    const resposta = await fetch(`${API_URL}/partidas/${partidaId}`, {
                        method: 'DELETE',
                        headers: authHeaders()
                    });

                    if (!resposta.ok) {
                        alert('Não foi possível excluir a partida.');
                        return;
                    }

                    carregarHistorico(); // atualiza a lista sem a partida excluída

                } catch (erro) {
                    alert('Não foi possível conectar ao servidor.');
                    console.error(erro);
                }
            });
        });

    } catch (erro) {
        listaPartidas.innerHTML = '<li>Não foi possível conectar ao servidor.</li>';
        console.error(erro);
    }
}

carregarHistorico();


// ---------- ESTATÍSTICAS (estatisticas.html) ----------
const tituloPartidaEl = document.getElementById('titulo-partida');

async function abrirHistoricoPartidas() {
    const modal = document.getElementById('modal-historico');
    const container = document.getElementById('lista-partidas');
    if (!modal || !container) return;

    modal.style.display = 'flex';
    container.innerHTML = '<p style="text-align: center; color: #666;">Carregando...</p>';

    try {
        const resposta = await fetch(`${API_URL}/partidas`, { headers: authHeaders() });
        const partidas = await resposta.json();

        if (!resposta.ok) {
            throw new Error('Não foi possível carregar o histórico.');
        }

        if (partidas.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #666;">Nenhuma partida encontrada.</p>';
            return;
        }

        container.innerHTML = '';
        partidas.forEach(partida => {
            const botao = document.createElement('button');
            botao.type = 'button';
            
            // CORREÇÃO DE COR APLICADA AQUI (#000):
            botao.innerHTML = `<strong style="color: #000;">🆚 ${partida.adversario}</strong><br><span style="font-size: 12px; color: #555;">ID: ${partida.id}</span>`;
            
            botao.style.cssText = 'width: 100%; padding: 12px; background: #f8f9fa; border: 1px solid #dee2e6; border-radius: 6px; text-align: left; cursor: pointer; font-size: 16px; margin-bottom: 8px;';
            botao.addEventListener('click', () => {
                sessionStorage.setItem('partida_id', partida.id);
                sessionStorage.setItem('partida_visualizada', partida.id);
                fecharHistorico();
                carregarEstatisticas();
            });
            container.appendChild(botao);
        });
    } catch (erro) {
        console.error('Erro ao buscar histórico:', erro);
        container.innerHTML = '<p style="color: red; text-align: center;">Erro ao carregar os jogos.</p>';
    }
}

function fecharHistorico() {
    const modal = document.getElementById('modal-historico');
    if (modal) modal.style.display = 'none';
}

// Mostra o detalhamento por subtipo (ex: Saque Flutuante, Ataque Paralela...)
function desenharDetalheTipos(container, porTipo) {
    if (!container) return;

    const fundamentosComTipo = Object.keys(porTipo || {});
    if (fundamentosComTipo.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = fundamentosComTipo.map(fundamento => `
        <div class="bloco-tipos">
            <h4>${NOMES_FUNDAMENTO[fundamento] || fundamento} — por tipo</h4>
            ${Object.entries(porTipo[fundamento]).map(([tipo, dados]) => `
                <div class="linha-tipo">
                    <span>${NOMES_TIPO[tipo] || tipo} (${dados.total})</span>
                    <span class="pct">${dados.pct_acerto}%</span>
                </div>
            `).join('')}
        </div>
    `).join('');
}

function desenharCardsAtletas(container, porAtleta) {
    if (porAtleta.length === 0) {
        container.innerHTML = '<p class="detalhe">Nenhum evento registrado ainda.</p>';
        return;
    }

    container.innerHTML = porAtleta.map(atleta => `
        <div class="atleta-card">
            <div class="cabecalho">
                <span class="nome">${atleta.nome}</span>
                <span class="pontos">${atleta.pontos} pts</span>
            </div>
            ${Object.entries(atleta.fundamentos)
            .filter(([, dados]) => dados.total > 0)
            .map(([fundamento, dados]) => `
                    <div class="linha-fundamento">
                        <span>${NOMES_FUNDAMENTO[fundamento] || fundamento} (${dados.total})</span>
                        <span class="pct">${dados.pct_acerto}%</span>
                    </div>
                `).join('') || '<p class="detalhe">Sem eventos registrados</p>'
        }
        </div>
    `).join('');
}

async function carregarEstatisticas() {
    if (!tituloPartidaEl) return;

    const partidaId = sessionStorage.getItem('partida_visualizada') || sessionStorage.getItem('partida_id');

    if (!partidaId) {
        tituloPartidaEl.textContent = 'Nenhuma partida selecionada. Escolha uma no histórico.';
        return;
    }

    try {
        const [respPartida, respStats] = await Promise.all([
            fetch(`${API_URL}/partidas/${partidaId}`, { headers: authHeaders() }),
            fetch(`${API_URL}/partidas/${partidaId}/estatisticas`, { headers: authHeaders() })
        ]);

        const partida = await respPartida.json();
        const stats = await respStats.json();

        if (!respPartida.ok || !respStats.ok) {
            tituloPartidaEl.textContent = 'Não foi possível carregar essa partida.';
            return;
        }

        tituloPartidaEl.textContent = `${partida.equipe} x ${partida.adversario} — ${partida.data}`;
        const nomePartidaAtualEl = document.getElementById('nome-partida-atual');
        if (nomePartidaAtualEl) nomePartidaAtualEl.textContent = tituloPartidaEl.textContent;

        const nomeTime1El = document.getElementById('nome-time1');
        const nomeTime2El = document.getElementById('nome-time2');
        if (nomeTime1El) nomeTime1El.textContent = `Time 1 — ${partida.equipe}`;
        if (nomeTime2El) nomeTime2El.textContent = `Time 2 — ${partida.adversario}`;

        desenharCardsGerais(document.getElementById('stats-gerais-1'), stats.time1.geral);
        desenharDetalheTipos(document.getElementById('tipos-1'), stats.time1.por_tipo);
        desenharCardsAtletas(document.getElementById('stats-atletas-1'), stats.time1.por_atleta);

        desenharCardsGerais(document.getElementById('stats-gerais-2'), stats.time2.geral);
        desenharDetalheTipos(document.getElementById('tipos-2'), stats.time2.por_tipo);
        desenharCardsAtletas(document.getElementById('stats-atletas-2'), stats.time2.por_atleta);

    } catch (erro) {
        tituloPartidaEl.textContent = 'Não foi possível conectar ao servidor.';
        console.error(erro);
    }
}

carregarEstatisticas();


// ---------- RELATÓRIO (relatorio.html) ----------
const resumoPartidaEl = document.getElementById('resumo-partida');
const btnGerarPdf = document.getElementById('btn-gerar-pdf');

async function carregarRelatorio() {
    if (!resumoPartidaEl) return;

    const partidaId = sessionStorage.getItem('partida_visualizada') || sessionStorage.getItem('partida_id');

    if (!partidaId) {
        resumoPartidaEl.innerHTML = '<p>Nenhuma partida selecionada. Escolha uma no histórico.</p>';
        return;
    }

    try {
        const [respPartida, respStats] = await Promise.all([
            fetch(`${API_URL}/partidas/${partidaId}`, { headers: authHeaders() }),
            fetch(`${API_URL}/partidas/${partidaId}/estatisticas`, { headers: authHeaders() })
        ]);

        const partida = await respPartida.json();
        const stats = await respStats.json();

        if (!respPartida.ok || !respStats.ok) {
            resumoPartidaEl.innerHTML = '<p>Não foi possível carregar essa partida.</p>';
            return;
        }

        // Função auxiliar para detalhar cada atleta
        const detalheAtletas = (atletas) => {
            if (atletas.length === 0) return '<p>Sem dados registrados.</p>';

            return atletas.map(a => {
                const txt = `<strong>${a.nome} (${a.pontos} pts totais):</strong>`;
                const fundamentos = [];

                if (a.fundamentos.saque && a.fundamentos.saque.total > 0) {
                    fundamentos.push(`${a.fundamentos.saque.total} saques`);
                }
                if (a.fundamentos.ataque && a.fundamentos.ataque.total > 0) {
                    fundamentos.push(`${a.fundamentos.ataque.total} ataques`);
                }
                if (a.fundamentos.recepcao && a.fundamentos.recepcao.total > 0) {
                    fundamentos.push(`${a.fundamentos.recepcao.total} passes`);
                }
                if (a.fundamentos.bloqueio && a.fundamentos.bloqueio.total > 0) {
                    fundamentos.push(`${a.fundamentos.bloqueio.total} bloqueios`);
                }

                return `<div style="margin-bottom: 5px;">${txt} <span style="color: #64748b;">[ ${fundamentos.join(' · ') || 'Sem ações'} ]</span></div>`;
            }).join('');
        };

        const resumoTime = (dadosTime, nomeEquipe) => `
            <div style="margin-bottom: 30px; background: #1e293b; padding: 20px; border-radius: 10px; color: white;">
                <h3 style="color: #f97316;">${nomeEquipe}</h3>
                <p>
                    <strong>Totais da Equipe:</strong><br>
                    Saques: ${dadosTime.geral.saque.total} (${dadosTime.geral.saque.pct_acerto}%) ·
                    Ataques: ${dadosTime.geral.ataque.total} (${dadosTime.geral.ataque.pct_acerto}%) ·
                    Recepções: ${dadosTime.geral.recepcao.total} (${dadosTime.geral.recepcao.pct_acerto}%) ·
                    Bloqueios: ${dadosTime.geral.bloqueio.total} (${dadosTime.geral.bloqueio.pct_acerto}%)
                </p>

                <div style="margin-top: 15px; background: #334155; padding: 15px; border-radius: 8px;">
                    <h4 style="margin-top: 0; margin-bottom: 10px; color: #e2e8f0;">Raio-X Individual:</h4>
                    ${detalheAtletas(dadosTime.por_atleta)}
                </div>
            </div>
        `;

        resumoPartidaEl.innerHTML = `
            <h2>${partida.equipe} x ${partida.adversario}</h2>
            <p style="color: #64748b;">Data: ${partida.data} | Status: ${partida.status === 'finalizada' ? 'Finalizada' : 'Em andamento'}</p>
            <hr style="border: 1px solid #334155; margin: 20px 0;">
            ${resumoTime(stats.time1, `Time 1 — ${partida.equipe}`)}
            ${resumoTime(stats.time2, `Time 2 — ${partida.adversario}`)}
        `;

    } catch (erro) {
        resumoPartidaEl.innerHTML = '<p>Não foi possível conectar ao servidor.</p>';
        console.error(erro);
    }
}

carregarRelatorio();

// Baixa o PDF de verdade, gerado pelo backend (mais confiável que a
// impressão do navegador, que nem sempre funciona igual em todo aparelho)
btnGerarPdf?.addEventListener('click', async () => {
    const partidaId = sessionStorage.getItem('partida_visualizada') || sessionStorage.getItem('partida_id');

    if (!partidaId) {
        alert('Nenhuma partida selecionada. Escolha uma no histórico.');
        return;
    }

    btnGerarPdf.disabled = true;
    btnGerarPdf.textContent = 'Gerando PDF...';

    try {
        const resposta = await fetch(`${API_URL}/partidas/${partidaId}/relatorio-pdf`, {
            headers: authHeaders()
        });

        if (!resposta.ok) {
            alert('Não foi possível gerar o PDF.');
            return;
        }

        const blob = await resposta.blob();
        const url = window.URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = 'relatorio-partida.pdf';
        document.body.appendChild(link);
        link.click();
        link.remove();

        window.URL.revokeObjectURL(url);

    } catch (erro) {
        alert('Não foi possível conectar ao servidor. A API está rodando?');
        console.error(erro);
    } finally {
        btnGerarPdf.disabled = false;
        btnGerarPdf.textContent = 'Gerar PDF';
    }
});


// ---------- LOGOUT (opcional — chame sendLogout() em qualquer botão "Sair") ----------
function sendLogout() {
    sessionStorage.clear();
    window.location.href = 'index.html';
}