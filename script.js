// Chaves do localStorage (mantenha v4 para preservar atividades já cadastradas)
const CHAVE_STORAGE = "atividades_salvas_v4";
const CHAVE_NAVEGACAO = "estado_navegacao_v1";
const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

// Estado em memória da aplicação
let atividades = [];
let editandoId = null;

// Controle do mês/ano e semana atualmente exibidos
const hoje = new Date();
const HOJE_ISO = toISO(hoje);
let anoAtual = hoje.getFullYear();
let mesAtual = hoje.getMonth(); // 0 = Janeiro ... 11 = Dezembro
let semanaSelecionada = 1;

// Converte objeto Date para "YYYY-MM-DD" (evita bugs de fuso horário)
function toISO(dataObj) {
    const ano = dataObj.getFullYear();
    const mes = String(dataObj.getMonth() + 1).padStart(2, "0");
    const dia = String(dataObj.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
}

// Converte "YYYY-MM-DD" para Date local
function fromISO(iso) {
    const [ano, mes, dia] = iso.split("-").map(Number);
    return new Date(ano, mes - 1, dia);
}

// Persiste mês, ano e semana selecionados no localStorage
function salvarNavegacao() {
    localStorage.setItem(
        CHAVE_NAVEGACAO,
        JSON.stringify({ anoAtual, mesAtual, semanaSelecionada })
    );
}

// Restaura a última navegação salva; se não houver, foca na semana de hoje
function carregarNavegacao() {
    const salvo = localStorage.getItem(CHAVE_NAVEGACAO);
    if (!salvo) {
        selecionarSemanaDaData(HOJE_ISO);
        return;
    }
    try {
        const estado = JSON.parse(salvo);
        if (
            typeof estado.anoAtual === "number" &&
            typeof estado.mesAtual === "number" &&
            typeof estado.semanaSelecionada === "number"
        ) {
            anoAtual = estado.anoAtual;
            mesAtual = estado.mesAtual;
            semanaSelecionada = estado.semanaSelecionada;
        } else {
            selecionarSemanaDaData(HOJE_ISO);
        }
    } catch {
        selecionarSemanaDaData(HOJE_ISO);
    }
}

// Gera as semanas (segunda a domingo) que cobrem os dias do mês informado
function obterSemanasDoMes(ano, mes) {
    const ultimoDia = new Date(ano, mes + 1, 0).getDate();
    const semanas = [];
    let dia = 1;

    while (dia <= ultimoDia) {
        const dataAtual = new Date(ano, mes, dia);
        const diaSemanaIdx = (dataAtual.getDay() + 6) % 7;

        const inicio = new Date(dataAtual);
        inicio.setDate(dataAtual.getDate() - diaSemanaIdx);

        const dias = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(inicio);
            d.setDate(inicio.getDate() + i);
            dias.push({
                iso: toISO(d),
                label: DIAS_SEMANA[i],
                dataCurta: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`
            });
        }

        semanas.push({
            numero: semanas.length + 1,
            dias
        });

        dia += 7 - diaSemanaIdx;
    }

    return semanas;
}

// Atualiza ano/mês/semana para conter uma data específica
function selecionarSemanaDaData(iso) {
    const data = fromISO(iso);
    anoAtual = data.getFullYear();
    mesAtual = data.getMonth();
    const semanas = obterSemanasDoMes(anoAtual, mesAtual);
    const encontrada = semanas.find((s) => s.dias.some((d) => d.iso === iso));
    if (encontrada) {
        semanaSelecionada = encontrada.numero;
    }
    salvarNavegacao();
}

// Avança (-1) ou retrocede (+1) o mês pelo rodapé
function mudarMes(delta) {
    const novaData = new Date(anoAtual, mesAtual + delta, 1);
    anoAtual = novaData.getFullYear();
    mesAtual = novaData.getMonth();
    semanaSelecionada = 1;
    editandoId = null;
    salvarNavegacao();
    renderizar();
}

// Carrega atividades salvas e inicializa a tela
function carregarAtividades() {
    const dados = localStorage.getItem(CHAVE_STORAGE);
    atividades = dados ? JSON.parse(dados) : [];
    carregarNavegacao();
    ordenarAtividades();
    renderizar();
}

// Salva o array completo de atividades no localStorage
function salvarAtividades() {
    localStorage.setItem(CHAVE_STORAGE, JSON.stringify(atividades));
}

function mostrarErro(mensagem) {
    document.getElementById("mensagem-erro").textContent = mensagem;
}

// Ordenação cronológica crescente por data + hora
function ordenarAtividades() {
    atividades.sort((a, b) => {
        const chaveA = `${a.data}T${a.hora}`;
        const chaveB = `${b.data}T${b.hora}`;
        if (chaveA === chaveB) return a.id - b.id;
        return chaveA.localeCompare(chaveB);
    });
}

// Cadastra nova atividade exigindo data, hora e texto
function adicionar(evento) {
    if (evento) evento.preventDefault();

    const inputData = document.getElementById("data-tarefa");
    const inputHora = document.getElementById("hora-tarefa");
    const inputTexto = document.getElementById("tarefa");

    const data = inputData.value;
    const hora = inputHora.value;
    const texto = inputTexto.value.trim();

    if (!data || !hora || texto === "") {
        mostrarErro("Preencha data, hora e atividade para cadastrar.");
        return;
    }

    mostrarErro("");

    atividades.push({
        id: Date.now(),
        data,
        hora,
        texto,
        feita: false
    });

    selecionarSemanaDaData(data);
    ordenarAtividades();
    salvarAtividades();
    renderizar();

    inputTexto.value = "";
    inputHora.value = "";
    inputTexto.focus();
}

// Reagenda via Drag & Drop apenas atividades ainda pendentes
function reagendarAtividade(id, novaDataISO) {
    const alvo = atividades.find((a) => a.id === id);
    if (!alvo) return;

    if (alvo.feita) {
        mostrarErro("Apenas atividades pendentes podem ser arrastadas para reagendar.");
        return;
    }

    alvo.data = novaDataISO;
    mostrarErro("");
    ordenarAtividades();
    salvarAtividades();
    renderizar();
}

function iniciarEdicao(id) {
    editandoId = id;
    mostrarErro("");
    renderizar();
}

function cancelarEdicao() {
    editandoId = null;
    mostrarErro("");
    renderizar();
}

function salvarEdicao(id, novaData, novaHora, novoTexto) {
    const textoLimpo = novoTexto.trim();
    if (!novaData || !novaHora || textoLimpo === "") {
        mostrarErro("Na edição, data, hora e atividade são obrigatórias.");
        return;
    }

    atividades = atividades.map((a) =>
        a.id === id
            ? { ...a, data: novaData, hora: novaHora, texto: textoLimpo }
            : a
    );

    editandoId = null;
    mostrarErro("");
    selecionarSemanaDaData(novaData);
    ordenarAtividades();
    salvarAtividades();
    renderizar();
}

function excluirAtividade(id) {
    atividades = atividades.filter((a) => a.id !== id);
    if (editandoId === id) editandoId = null;
    salvarAtividades();
    renderizar();
}

// Remove apenas atividades concluídas
function limparConcluidas() {
    atividades = atividades.filter((a) => !a.feita);
    salvarAtividades();
    renderizar();
}

function atualizarContador() {
    const pendentes = atividades.filter((a) => !a.feita).length;
    const contador = document.getElementById("contador");
    contador.textContent = pendentes === 1 ? "1 pendente" : `${pendentes} pendentes`;
}

// Renderiza o subtítulo do mês e os botões numéricos de semana
function renderizarSeletorSemanas(semanas) {
    const nav = document.getElementById("seletor-semanas");
    nav.innerHTML = "";

    const nomeMes = new Date(anoAtual, mesAtual, 1).toLocaleDateString("pt-BR", {
        month: "long",
        year: "numeric"
    });
    document.getElementById("subtitulo-mes").textContent =
        `${nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)} — Semana ${semanaSelecionada}`;

    semanas.forEach((semana) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `btn-semana ${semana.numero === semanaSelecionada ? "ativa" : ""}`;
        btn.textContent = `${semana.numero}`;
        btn.title = `Semana ${semana.numero}`;
        btn.onclick = () => {
            semanaSelecionada = semana.numero;
            editandoId = null;
            salvarNavegacao();
            renderizar();
        };
        nav.appendChild(btn);
    });
}

// Renderiza os 7 cartões da semana, eventos de Drag & Drop e itens
function renderizar() {
    const semanas = obterSemanasDoMes(anoAtual, mesAtual);
    if (semanaSelecionada > semanas.length) {
        semanaSelecionada = semanas.length;
        salvarNavegacao();
    }

    renderizarSeletorSemanas(semanas);

    const semanaAtual = semanas.find((s) => s.numero === semanaSelecionada) || semanas[0];
    const painel = document.getElementById("painel-semana");
    painel.innerHTML = "";

    semanaAtual.dias.forEach((diaInfo) => {
        const ehHoje = diaInfo.iso === HOJE_ISO;
        const cartao = document.createElement("article");
        cartao.className = `cartao-dia ${ehHoje ? "hoje" : ""}`;
        cartao.dataset.data = diaInfo.iso;

        // Eventos de destino para soltar atividade no dia
        cartao.addEventListener("dragover", (e) => {
            e.preventDefault();
            cartao.classList.add("drag-over");
        });

        cartao.addEventListener("dragleave", () => {
            cartao.classList.remove("drag-over");
        });

        cartao.addEventListener("drop", (e) => {
            e.preventDefault();
            cartao.classList.remove("drag-over");
            const idArrastado = Number(e.dataTransfer.getData("text/plain"));
            if (idArrastado) {
                reagendarAtividade(idArrastado, diaInfo.iso);
            }
        });

        // Cabeçalho do dia (com selo "Hoje" quando aplicável)
        const cabecalho = document.createElement("div");
        cabecalho.className = "cabecalho-dia";

        const cabecalhoTopo = document.createElement("div");
        cabecalhoTopo.className = "cabecalho-dia-topo";

        const nomeDia = document.createElement("div");
        nomeDia.className = "nome-dia";
        nomeDia.textContent = diaInfo.label;
        cabecalhoTopo.appendChild(nomeDia);

        if (ehHoje) {
            const seloHoje = document.createElement("span");
            seloHoje.className = "selo-hoje";
            seloHoje.textContent = "Hoje";
            cabecalhoTopo.appendChild(seloHoje);
        }

        const dataDia = document.createElement("div");
        dataDia.className = "data-dia";
        dataDia.textContent = diaInfo.dataCurta;

        cabecalho.append(cabecalhoTopo, dataDia);

        const lista = document.createElement("ul");
        lista.className = "lista-dia";

        const atividadesDoDia = atividades.filter((a) => a.data === diaInfo.iso);

        if (atividadesDoDia.length === 0) {
            const vazio = document.createElement("li");
            vazio.className = "vazio-dia";
            vazio.textContent = "Sem atividades";
            lista.appendChild(vazio);
        } else {
            atividadesDoDia.forEach((atividade) => {
                const li = document.createElement("li");
                li.className = "item-atividade";

                // Modo de edição inline dentro do cartão
                if (editandoId === atividade.id) {
                    const formEdicao = document.createElement("div");
                    formEdicao.className = "edicao-item";

                    const inputDataEdit = document.createElement("input");
                    inputDataEdit.type = "date";
                    inputDataEdit.value = atividade.data;

                    const inputHoraEdit = document.createElement("input");
                    inputHoraEdit.type = "time";
                    inputHoraEdit.value = atividade.hora;

                    const inputTextoEdit = document.createElement("input");
                    inputTextoEdit.type = "text";
                    inputTextoEdit.value = atividade.texto;

                    const acoesEdit = document.createElement("div");
                    acoesEdit.className = "edicao-acoes";

                    const btnSalvar = document.createElement("button");
                    btnSalvar.type = "button";
                    btnSalvar.className = "btn-acao-item";
                    btnSalvar.textContent = "Salvar";
                    btnSalvar.onclick = () =>
                        salvarEdicao(
                            atividade.id,
                            inputDataEdit.value,
                            inputHoraEdit.value,
                            inputTextoEdit.value
                        );

                    const btnCancelar = document.createElement("button");
                    btnCancelar.type = "button";
                    btnCancelar.className = "btn-acao-item btn-excluir";
                    btnCancelar.textContent = "Cancelar";
                    btnCancelar.onclick = cancelarEdicao;

                    acoesEdit.append(btnSalvar, btnCancelar);
                    formEdicao.append(inputDataEdit, inputHoraEdit, inputTextoEdit, acoesEdit);
                    li.appendChild(formEdicao);
                    lista.appendChild(li);
                    return;
                }

                // Arraste habilitado apenas para pendências
                li.draggable = !atividade.feita;
                li.addEventListener("dragstart", (e) => {
                    if (atividade.feita) {
                        e.preventDefault();
                        return;
                    }
                    li.classList.add("arrastando");
                    e.dataTransfer.setData("text/plain", String(atividade.id));
                });

                li.addEventListener("dragend", () => {
                    li.classList.remove("arrastando");
                });

                const topo = document.createElement("div");
                topo.className = "item-topo";

                const checkbox = document.createElement("input");
                checkbox.type = "checkbox";
                checkbox.checked = atividade.feita;

                const conteudo = document.createElement("div");
                conteudo.className = "conteudo-tarefa";

                const hora = document.createElement("span");
                hora.className = `hora-badge ${atividade.feita ? "feita" : ""}`;
                hora.textContent = atividade.hora;

                const titulo = document.createElement("span");
                titulo.className = `titulo-tarefa ${atividade.feita ? "feita" : ""}`;
                titulo.textContent = atividade.texto;

                conteudo.append(hora, titulo);

                const alternarFeita = () => {
                    atividade.feita = !atividade.feita;
                    salvarAtividades();
                    renderizar();
                };

                checkbox.onchange = alternarFeita;
                conteudo.onclick = alternarFeita;

                topo.append(checkbox, conteudo);

                const acoes = document.createElement("div");
                acoes.className = "acoes-item";

                const btnEditar = document.createElement("button");
                btnEditar.type = "button";
                btnEditar.className = "btn-acao-item";
                btnEditar.textContent = "Editar";
                btnEditar.onclick = () => iniciarEdicao(atividade.id);

                const btnExcluir = document.createElement("button");
                btnExcluir.type = "button";
                btnExcluir.className = "btn-acao-item btn-excluir";
                btnExcluir.textContent = "Excluir";
                btnExcluir.onclick = () => excluirAtividade(atividade.id);

                acoes.append(btnEditar, btnExcluir);
                li.append(topo, acoes);
                lista.appendChild(li);
            });
        }

        cartao.append(cabecalho, lista);
        painel.appendChild(cartao);
    });

    atualizarContador();
}

// Ponto de entrada do programa
carregarAtividades();