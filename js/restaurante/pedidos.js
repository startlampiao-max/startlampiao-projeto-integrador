"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const Utils = window.StartLampiaoUtils;
    const Auth = window.StartLampiaoAuth;
    const api = "http://localhost:3000";

    const nomeRestaurante = document.getElementById("nomeRestaurante");
    const mensagem = document.getElementById("mensagem");
    const totalPedidos = document.getElementById("totalPedidos");
    const totalAguardando = document.getElementById("totalAguardando");
    const totalPreparo = document.getElementById("totalPreparo");
    const totalProntos = document.getElementById("totalProntos");
    const filtroStatus = document.getElementById("filtroStatus");
    const listaPedidos = document.getElementById("listaPedidos");
    const estadoVazio = document.getElementById("estadoVazio");
    const btnAtualizar = document.getElementById("btnAtualizar");
    const btnSair = document.getElementById("btnSair");

    if (!Utils || !Auth || !nomeRestaurante || !mensagem || !totalPedidos ||
        !totalAguardando || !totalPreparo || !totalProntos || !filtroStatus ||
        !listaPedidos || !estadoVazio || !btnAtualizar || !btnSair) {
        console.error("A página de pedidos do restaurante está sem um elemento obrigatório.");
        return;
    }

    const sessao = Auth.obterSessao();

    if (sessao?.tipo !== Auth.TIPOS.RESTAURANTE || !sessao.token) {
        window.location.href = "../login.html";
        return;
    }

    nomeRestaurante.textContent = "Pedidos recebidos";

    const statusAguardando = ["pendente", "novo", "aguardando_confirmacao"];
    const rotulosStatus = {
        pendente: ["Aguardando confirmação", "status-aguardando"],
        confirmado: ["Pedido confirmado", "status-confirmado"],
        preparando: ["Em preparo", "status-preparando"],
        pronto: ["Pronto para entrega", "status-pronto"],
        saiu_para_entrega: ["Saiu para entrega", "status-entrega"],
        entregue: ["Entregue", "status-entregue"],
        cancelado: ["Cancelado", "status-cancelado"]
    };

    const acoesPorStatus = {
        pendente: [
            ["confirmado", "Aceitar pedido", "btn-aceitar"],
            ["cancelado", "Cancelar pedido", "btn-cancelar"]
        ],
        confirmado: [
            ["preparando", "Iniciar preparo", "btn-preparar"],
            ["cancelado", "Cancelar pedido", "btn-cancelar"]
        ],
        preparando: [
            ["pronto", "Marcar como pronto", "btn-pronto"]
        ],
        pronto: [
            ["saiu_para_entrega", "Marcar como saiu para entrega", "btn-pronto"]
        ],
        saiu_para_entrega: [
            ["entregue", "Marcar como entregue", "btn-pronto"]
        ]
    };

    const formasPagamento = {
        pix: "Pix pelo WhatsApp",
        dinheiro: "Dinheiro na entrega"
    };

    let pedidos = [];
    let ocupado = false;

    function escaparHTML(valor) {
        return String(valor ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    function moeda(valor) {
        return Utils.formatarMoeda(Number(valor) || 0);
    }

    function normalizarStatus(status) {
        return statusAguardando.includes(status) ? "pendente" : status;
    }

    function criarHTMLItens(itens) {
        if (!Array.isArray(itens) || itens.length === 0) {
            return "<p>Nenhum item informado.</p>";
        }

        return itens.map((item) => {
            const nome = item.nome || `Produto ${item.produto_id}`;

            return `
                <div class="item-pedido">
                    <strong>${escaparHTML(item.quantidade)}× ${escaparHTML(nome)}</strong>
                    <span>${escaparHTML(moeda(item.subtotal))}</span>
                </div>
            `;
        }).join("");
    }

    function criarHTMLPedido(pedido) {
        const status = normalizarStatus(pedido.status);
        const [rotulo, classe] = rotulosStatus[status] ||
            [status || "Status não informado", "status-aguardando"];

        const data = pedido.criado_em
            ? Utils.formatarDataHora(pedido.criado_em)
            : "Data não informada";

        const botoes = (acoesPorStatus[status] || []).map(([acao, texto, estilo]) => `
            <button type="button" class="${estilo}"
                data-acao="${acao}" data-pedido="${escaparHTML(pedido.id)}">
                ${texto}
            </button>
        `).join("");

        const endereco = pedido.endereco_entrega || "";
        const mapa = endereco
            ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`
            : "";

        return `
            <article class="pedido-card" data-id="${escaparHTML(pedido.id)}">
                <div class="pedido-cabecalho">
                    <div>
                        <h3 class="pedido-numero">Pedido ${escaparHTML(pedido.id)}</h3>
                        <p class="pedido-data">${escaparHTML(data)}</p>
                    </div>
                    <span class="status ${classe}">${escaparHTML(rotulo)}</span>
                </div>

                <div class="pedido-corpo">
                    <section class="bloco-pedido">
                        <h3>Itens</h3>
                        <div class="lista-itens">${criarHTMLItens(pedido.itens)}</div>
                        <div class="valor-total">
                            <span>Total</span>
                            <strong>${escaparHTML(moeda(pedido.total))}</strong>
                        </div>
                    </section>

                    <section class="bloco-pedido">
                        <h3>Cliente e entrega</h3>
                        <p><strong>Cliente</strong> ${escaparHTML(pedido.cliente_nome || "Cliente")}</p>
                        <p>${escaparHTML(endereco || "Endereço não informado.")}</p>
                        ${mapa
                            ? `<p><a href="${escaparHTML(mapa)}" target="_blank" rel="noopener noreferrer">Abrir no Google Maps</a></p>`
                            : ""}

                        <h3>Pagamento</h3>
                        <p>${escaparHTML(formasPagamento[pedido.forma_pagamento] || "Não informado")}</p>
                        ${pedido.observacao
                            ? `<p><strong>Observação</strong> ${escaparHTML(pedido.observacao)}</p>`
                            : ""}
                    </section>
                </div>

                ${botoes ? `<div class="acoes-pedido">${botoes}</div>` : ""}
            </article>
        `;
    }

    function renderizarPedidos() {
        totalPedidos.textContent = String(pedidos.length);
        totalAguardando.textContent = String(
            pedidos.filter((pedido) => normalizarStatus(pedido.status) === "pendente").length
        );
        totalPreparo.textContent = String(
            pedidos.filter((pedido) => pedido.status === "preparando").length
        );
        totalProntos.textContent = String(
            pedidos.filter((pedido) => pedido.status === "pronto").length
        );

        const filtro = filtroStatus.value;
        const filtrados = !filtro || filtro === "todos"
            ? pedidos
            : pedidos.filter((pedido) =>
                normalizarStatus(pedido.status) === normalizarStatus(filtro)
            );

        listaPedidos.innerHTML = filtrados.map(criarHTMLPedido).join("");
        estadoVazio.classList.toggle("oculto", filtrados.length > 0);
    }

    async function chamarAPI(caminho, metodo = "GET", corpo) {
        const headers = { Authorization: `Bearer ${sessao.token}` };

        if (corpo) {
            headers["Content-Type"] = "application/json";
        }

        const resposta = await fetch(`${api}${caminho}`, {
            method: metodo,
            headers,
            body: corpo ? JSON.stringify(corpo) : undefined,
            cache: "no-store"
        });

        const dados = await resposta.json().catch(() => null);

        if (!resposta.ok || dados?.sucesso !== true) {
            const erro = new Error(dados?.mensagem || `Falha na consulta (HTTP ${resposta.status}).`);
            erro.status = resposta.status;
            throw erro;
        }

        return dados;
    }

    async function consultarPedidos() {
        const dados = await chamarAPI("/pedidos/recebidos");

        if (!Array.isArray(dados.pedidos)) {
            throw new Error("A API não retornou a lista de pedidos.");
        }

        pedidos = dados.pedidos;
        renderizarPedidos();
    }

    function tratarErro(erro) {
        if (erro.status === 401) {
            Auth.logout();
            window.location.href = "../login.html";
            return;
        }

        Utils.mostrarMensagem(
            mensagem,
            erro.message || "Não foi possível comunicar com o servidor.",
            "erro"
        );
    }

    async function executar(acao) {
        if (ocupado) {
            return;
        }

        ocupado = true;
        btnAtualizar.disabled = true;
        Utils.esconderMensagem(mensagem);

        try {
            await acao();
        } catch (erro) {
            tratarErro(erro);
        } finally {
            ocupado = false;
            btnAtualizar.disabled = false;
        }
    }

    listaPedidos.addEventListener("click", (event) => {
        const botao = event.target.closest("button[data-acao][data-pedido]");

        if (!botao || ocupado) {
            return;
        }

        const pedidoId = botao.dataset.pedido;
        const status = botao.dataset.acao;

        if (status === "cancelado" && !window.confirm(`Cancelar o pedido nº ${pedidoId}?`)) {
            return;
        }

        executar(async () => {
            const dados = await chamarAPI(
                `/pedidos/${encodeURIComponent(pedidoId)}/status`,
                "PATCH",
                { status }
            );

            pedidos = pedidos.map((pedido) =>
                String(pedido.id) === pedidoId
                    ? { ...pedido, status: dados.pedido.status_atual }
                    : pedido
            );

            renderizarPedidos();
            Utils.mostrarMensagem(mensagem, dados.mensagem, "sucesso");
        });
    });

    filtroStatus.addEventListener("change", renderizarPedidos);

    btnAtualizar.addEventListener("click", () => {
        executar(async () => {
            await consultarPedidos();
            Utils.mostrarMensagem(mensagem, "Pedidos atualizados.", "sucesso");
        });
    });

    btnSair.addEventListener("click", () => {
        Auth.logout();
        window.location.href = "../login.html";
    });

    executar(consultarPedidos);
});