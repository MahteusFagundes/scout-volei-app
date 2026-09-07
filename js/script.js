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

const NOMES_FUNDAMENTO = {
    saque: 'Saque',
    ataque: 'Ataque',
    recepcao: 'Recepção',
    bloqueio: 'Bloqueio'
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
            listaJogadoras.innerHTML = '<p>Não foi possível carregar as jogadoras.</p>';
            return;
        }

        if (atletas.length === 0) {
            listaJogadoras.innerHTML = '<p>Nenhuma jogadora cadastrada ainda. Cadastre acima.</p>';
            return;
        }

        listaJogadoras.innerHTML = atletas.map(atleta => `
            <div class="jogadora-time-row">
                <span class="nome-jogadora">${atleta.nome}${atleta.numero ? ' — nº ' + atleta.numero : ''}</span>
                <div class="opcoes-time">
                    <label><input type="radio" name="time_${atleta.id}" value="1"> Time 1</label>
                    <label><input type="radio" name="time_${atleta.id}" value="2"> Time 2</label>
                    <label><input type="radio" name="time_${atleta.id}" value="" checked> —</label>
                </div>
                <button type="button" class="btn-excluir btn-remover-atleta" data-id="${atleta.id}" data-nome="${atleta.nome}" title="Remover jogadora (não treina mais)">🗑</button>
            </div>
        `).join('');

        // Remover (desativar) uma jogadora que não treina mais
        document.querySelectorAll('.btn-remover-atleta').forEach(botao => {
            botao.addEventListener('click', async () => {
                const id = botao.dataset.id;
                const nome = botao.dataset.nome;

                if (!confirm(`Remover "${nome}" da lista de jogadoras? O histórico dela em partidas antigas continua salvo.`)) {
                    return;
                }

                try {
                    const resposta = await fetch(`${API_URL}/atletas/${id}`, {
                        method: 'DELETE',
                        headers: authHeaders()
                    });

                    if (!resposta.ok) {
                        alert('Não foi possível remover a jogadora.');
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
    const posicao = document.getElementById('atleta-posicao').value;

    try {
        const resposta = await fetch(`${API_URL}/atletas`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
                nome,
                numero: numero ? Number(numero) : null,
                posicao: posicao || null
            })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'Não foi possível cadastrar a jogadora');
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

    // Cada jogadora tem um grupo de radio chamado "time_<id>"
    document.querySelectorAll('#lista-jogadoras input[type="radio"]:checked').forEach(input => {
        if (!input.value) return; // opção "—" (não joga)
        const atletaId = Number(input.name.replace('time_', ''));
        if (input.value === '1') time1.push(atletaId);
        if (input.value === '2') time2.push(atletaId);
    });

    if (time1.length === 0 && time2.length === 0) {
        alert('Marque ao menos uma jogadora em algum dos times.');
        return;
    }

    sessionStorage.setItem('time1_ids', JSON.stringify(time1));
    sessionStorage.setItem('time2_ids', JSON.stringify(time2));

    try {
        const resposta = await fetch(`${API_URL}/partidas/${partidaId}/escalacao`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ time1, time2 })
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            alert(dados.erro || 'Não foi possível salvar a escalação');
            return;
        }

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

    // 1. Carregar as jogadoras SEPARADAS POR TIME E COR
    async function carregarJogadorasPainel() {
        try {
            const resposta = await fetch(`${API_URL}/atletas`, { headers: authHeaders() });
            const atletas = await resposta.json();
            
            if (!resposta.ok) { gridJogadoras.innerHTML = '<p>Erro ao carregar</p>'; return; }

            // Resgata os times da memória
            let time1Ids = JSON.parse(sessionStorage.getItem('time1_ids') || '[]');
            const time2Ids = JSON.parse(sessionStorage.getItem('time2_ids') || '[]');

            // Se o scout foi aberto diretamente, usa todas as atletas no seu time.
            if (time1Ids.length === 0 && time2Ids.length === 0) {
                time1Ids = atletas.map(a => a.id);
            }

            let htmlBotoes = '';

            const time1 = atletas.filter(a => time1Ids.includes(a.id));
            if (time1.length > 0) {
                htmlBotoes += `<div class="titulo-time">SEU TIME</div>`;
                htmlBotoes += time1.map(a => `
                    <button type="button" class="btn-selecao btn-time1 btn-atleta" data-id="${a.id}" data-time="1">
                        ${a.numero ? a.numero + ' - ' : ''}${a.nome}
                    </button>
                `).join('');
            }

            const time2 = atletas.filter(a => time2Ids.includes(a.id));
            if (time2.length > 0) {
                htmlBotoes += `<div class="titulo-time">ADVERSÁRIO</div>`;
                htmlBotoes += time2.map(a => `
                    <button type="button" class="btn-selecao btn-time2 btn-atleta" data-id="${a.id}" data-time="2">
                        ${a.numero ? a.numero + ' - ' : ''}${a.nome}
                    </button>
                `).join('');
            }

            gridJogadoras.innerHTML = htmlBotoes;

            document.querySelectorAll('.btn-atleta').forEach(botao => {
                botao.addEventListener('click', () => {
                    document.querySelectorAll('.btn-atleta').forEach(b => b.classList.remove('selecionado'));
                    botao.classList.add('selecionado');
                    atletaSelecionada = botao.dataset.id;
                });
            });
        } catch (erro) {
            console.error(erro);
        }
    }
    carregarJogadorasPainel();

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
                alert('Faltou algo! Selecione 1 Jogadora e 1 Fundamento primeiro.');
                return;
            }

            const botaoAtleta = document.querySelector(`.btn-atleta[data-id="${atletaSelecionada}"]`);
            const timeDaJogadora = botaoAtleta ? botaoAtleta.dataset.time : '1';

            if (resultado === 'ponto') {
                if (timeDaJogadora === '1') placarEquipeEl.innerText = parseInt(placarEquipeEl.innerText) + 1;
                else placarAdversarioEl.innerText = parseInt(placarAdversarioEl.innerText) + 1;
            } else if (resultado === 'erro') {
                if (timeDaJogadora === '1') placarAdversarioEl.innerText = parseInt(placarAdversarioEl.innerText) + 1;
                else placarEquipeEl.innerText = parseInt(placarEquipeEl.innerText) + 1;
            }

            const dadosEnvio = {
                jogadora: Number(atletaSelecionada),
                fundamento: fundamentoSelecionado,
                tipo: null,
                resultado,
                set_numero: getSetAtual()
            };

            atletaSelecionada = null;
            fundamentoSelecionado = null;
            document.querySelectorAll('.selecionado').forEach(b => b.classList.remove('selecionado'));

            try {
                await fetch(`${API_URL}/partidas/${partidaId}/scout`, {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify(dadosEnvio)
                });
            } catch (erro) {
                console.error('Erro de conexão ao salvar evento:', erro);
            }
        });
    });

    document.querySelectorAll('.btn-ajuste').forEach(botao => {
        botao.addEventListener('click', () => {
            const alvo = document.getElementById(botao.dataset.alvo);
            const valor = parseInt(alvo.innerText);
            if (botao.dataset.acao === 'mais') alvo.innerText = valor + 1;
            if (botao.dataset.acao === 'menos' && valor > 0) alvo.innerText = valor - 1;
        });
    });

    const btnMaisAcoes = document.getElementById('btn-mais-acoes');
    const sheetMaisAcoes = document.getElementById('sheet-mais-acoes');
    const btnFecharSheet = document.getElementById('btn-fechar-sheet');
    const btnProximoSet = document.getElementById('btn-proximo-set');
    const btnPdfPartida = document.getElementById('btn-pdf-partida');
    const btnFinalizar = document.getElementById('btn-finalizar-jogo');
    const modalFinalizar = document.getElementById('modal-finalizar');
    const btnWhatsapp = document.getElementById('btn-whatsapp');

    btnMaisAcoes?.addEventListener('click', () => sheetMaisAcoes.classList.remove('is-hidden'));
    btnFecharSheet?.addEventListener('click', () => sheetMaisAcoes.classList.add('is-hidden'));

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
            setSetAtual(setNumero + 1);
            if (setAtualVisor) setAtualVisor.textContent = `Set ${setNumero + 1}`;
            sheetMaisAcoes.classList.add('is-hidden');
            alert(`Set ${setNumero} encerrado com sucesso! Pode iniciar o próximo.`);
        } catch (erro) {
            console.error('Erro ao fechar o set:', erro);
        }
    });

    btnPdfPartida?.addEventListener('click', () => {
        const partidaId = sessionStorage.getItem('partida_id');
        if (partidaId) sessionStorage.setItem('partida_visualizada', partidaId);
        window.location.href = 'relatorio.html';
    });

    btnWhatsapp?.addEventListener('click', () => {
        const mensagem = encodeURIComponent(`Confira o scout da partida no Scout Vôlei! Set atual: ${getSetAtual()}`);
        window.open(`https://wa.me/?text=${mensagem}`, '_blank');
    });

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
            if (resposta.ok) {
                sessionStorage.removeItem('partida_id');
                window.location.href = 'historico.html';
            }
        } catch (erro) {
            console.error('Erro ao finalizar partida:', erro);
        }
    });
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
