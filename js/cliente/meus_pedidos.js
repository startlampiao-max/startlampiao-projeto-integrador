"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const Utils = window.StartLampiaoUtils;
    const Auth = window.StartLampiaoAuth;
    const api = "http://localhost:3000";

    const nomeCliente = document.getElementById("nomeCliente");
    const mensagem = document.getElementById("mensagem");
    const totalPedidos = document.getElementById("totalPedidos");
    const totalEmAndamento = document.getElementById("totalEmAndamento");
    const totalEntregues = document.getElementById("totalEntregues");
    const filtroStatus = document.getElementById("filtroStatus");
    const listaPedidos = document.getElementById("listaPedidos");
    const estadoVazio = document.getElementById("estadoVazio");
    const btnAtualizar = document.getElementById("btnAtualizar");
    const btnSair = document.getElementById("btnSair");

    if (!Utils || !Auth || !nomeCliente || !mensagem || !totalPedidos ||
        !totalEmAndamento || !totalEntregues || !filtroStatus || !listaPedidos ||
        !estadoVazio || !btnAtualizar || !btnSair) {
        console.error("A página Meus Pedidos está sem um módulo ou elemento obrigatório.");
        return;
    }

    function abrirLogin() {
        sessionStorage.setItem(
            "startlampiao_retorno_login",
            "cliente/meus_pedidos.html"
        );
        window.location.href = "../login.html";
    }

    const sessao = Auth.obterSessao();

    if (sessao?.tipo !== Auth.TIPOS.CLIENTE || !sessao.token) {
        abrirLogin();
        return;
    }

    nomeCliente.textContent = sessao.usuario?.nome || sessao.nome || "Cliente";

    const statusPedido = {
        pendente: ["Aguardando confirmação", "status-aguardando"],
        novo: ["Aguardando confirmação", "status-aguardando"],
        aguardando_confirmacao: ["Aguardando confirmação", "status-aguardando"],
        confirmado: ["Pedido confirmado", "status-confirmado"],
        preparando: ["Em preparo", "status-preparando"],
        pronto: ["Pedido pronto", "status-pronto"],
        saiu_para_entrega: ["Saiu para entrega", "status-entrega"],
        entregue: ["Entregue", "status-entregue"],
        cancelado: ["Cancelado", "status-cancelado"]
    };

    const formasPagamento = {
        pix: "Pix pelo WhatsApp",
        pix_whatsapp: "Pix pelo WhatsApp",
        dinheiro: "Dinheiro na entrega"
    };

    let pedidos = [];
    let nomesRestaurantes = new Map();
    let consultaConcluida = false;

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

    function emAndamento(pedido) {
        return pedido.status !== "entregue" && pedido.status !== "cancelado";
    }

    function criarHTMLItens(itens) {
        if (!Array.isArray(itens) || itens.length === 0) {
            return "<p>Os itens não estão disponíveis nesta consulta.</p>";
        }

        return itens.map((item) => {
            const quantidade = Number(item.quantidade) || 0;
            const subtotal = item.subtotal ??
                Number(item.preco_unitario ?? item.preco) * quantidade;
            const nome = item.nome || item.nome_produto || `Produto ${item.produto_id}`;

            return `
                <div class="item-pedido">
                    <strong>${quantidade}× ${escaparHTML(nome)}</strong>
                    <span>${moeda(subtotal)}</span>
                </div>
            `;
        }).join("");
    }

    function criarHTMLPedido(pedido) {
        const [rotuloStatus, classeStatus] =
            statusPedido[pedido.status] || [pedido.status || "Status não informado", "status-aguardando"];

        const restaurante = pedido.restaurante_nome ||
            nomesRestaurantes.get(String(pedido.restaurante_id)) ||
            `Restaurante ${pedido.restaurante_id}`;

        const data = pedido.criado_em
            ? Utils.formatarDataHora(pedido.criado_em)
            : "Data não informada";

        const pagamento = formasPagamento[pedido.forma_pagamento] || "Não informado";

        return `
            <article class="pedido-card" data-id="${escaparHTML(pedido.id)}">
                <div class="pedido-cabecalho">
                    <div>
                        <h2>${escaparHTML(restaurante)}</h2>
                        <p class="pedido-data">
                            Pedido ${escaparHTML(pedido.id)} • ${escaparHTML(data)}
                        </p>
                    </div>
                    <span class="status ${classeStatus}">${escaparHTML(rotuloStatus)}</span>
                </div>

                <div class="pedido-corpo">
                    <section class="bloco-pedido">
                        <h3>Itens</h3>
                        <div class="lista-itens">${criarHTMLItens(pedido.itens)}</div>
                        <div class="valor-total">
                            <span>Total</span>
                            <strong>${moeda(pedido.total)}</strong>
                        </div>
                    </section>

                    <section class="bloco-pedido">
                        <h3>Entrega</h3>
                        <p>${escaparHTML(pedido.endereco_entrega || "Endereço não informado.")}</p>
                        <h3>Pagamento</h3>
                        <p>${escaparHTML(pagamento)}</p>
                        ${pedido.observacao
                            ? `<p><strong>Observação</strong> ${escaparHTML(pedido.observacao)}</p>`
                            : ""}
                    </section>
                </div>
            </article>
        `;
    }

    function renderizarPedidos() {
        totalPedidos.textContent = String(pedidos.length);
        totalEmAndamento.textContent = String(pedidos.filter(emAndamento).length);
        totalEntregues.textContent = String(
            pedidos.filter((pedido) => pedido.status === "entregue").length
        );

        const filtro = filtroStatus.value;
        let filtrados = pedidos;

        if (filtro === "em_andamento") {
            filtrados = pedidos.filter(emAndamento);
        } else if (filtro && filtro !== "todos") {
            const statusAguardando = ["pendente", "novo", "aguardando_confirmacao"];
            filtrados = pedidos.filter((pedido) =>
                pedido.status === filtro ||
                (statusAguardando.includes(filtro) && statusAguardando.includes(pedido.status))
            );
        }

        listaPedidos.innerHTML = filtrados.map(criarHTMLPedido).join("");
        estadoVazio.classList.toggle("oculto", !consultaConcluida || filtrados.length > 0);
    }

    async function buscarNomesRestaurantes() {
        try {
            const resposta = await fetch(`${api}/restaurantes`);
            const dados = await resposta.json();

            if (!resposta.ok || !Array.isArray(dados?.restaurantes)) {
                return;
            }

            nomesRestaurantes = new Map(dados.restaurantes.map((restaurante) => [
                String(restaurante.id),
                restaurante.nome_fantasia || restaurante.razao_social
            ]));
        } catch (erro) {
            console.warn("Não foi possível consultar os nomes dos restaurantes:", erro);
        }
    }

    async function carregarPedidos(mostrarSucesso = false) {
        if (btnAtualizar.disabled) {
            return;
        }

        btnAtualizar.disabled = true;
        estadoVazio.classList.add("oculto");
        Utils.esconderMensagem(mensagem);

        try {
            const resposta = await fetch(`${api}/pedidos`, {
                headers: { Authorization: `Bearer ${sessao.token}` },
                cache: "no-store"
            });

            if (resposta.status === 401) {
                Auth.logout();
                abrirLogin();
                return;
            }

            const dados = await resposta.json();

            if (!resposta.ok || dados?.sucesso !== true || !Array.isArray(dados.pedidos)) {
                throw new Error(dados?.mensagem || "A API não retornou a lista de pedidos.");
            }

            pedidos = dados.pedidos;
            consultaConcluida = true;
            renderizarPedidos();

            if (pedidos.length > 0) {
                await buscarNomesRestaurantes();
                renderizarPedidos();
            }

            if (mostrarSucesso) {
                Utils.mostrarMensagem(mensagem, "Pedidos atualizados.", "sucesso");
            }
        } catch (erro) {
            console.error("Erro ao consultar pedidos:", erro);
            Utils.mostrarMensagem(
                mensagem,
                "Não foi possível atualizar os pedidos. Confira se o backend está rodando.",
                "erro"
            );
        } finally {
            btnAtualizar.disabled = false;
        }
    }

    filtroStatus.addEventListener("change", renderizarPedidos);
    btnAtualizar.addEventListener("click", () => carregarPedidos(true));

    btnSair.addEventListener("click", () => {
        Auth.logout();
        window.location.href = "../login.html";
    });

    carregarPedidos();
});