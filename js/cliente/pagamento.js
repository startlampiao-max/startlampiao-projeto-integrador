"use strict";

document.addEventListener("DOMContentLoaded", async () => {
    const Storage = window.StartLampiaoStorage;
    const Utils = window.StartLampiaoUtils;
    const Auth = window.StartLampiaoAuth;
    const api = "http://localhost:3000";

    const form = document.getElementById("formPagamento");
    const mensagem = document.getElementById("mensagem");
    const areaTroco = document.getElementById("areaTroco");
    const trocoPara = document.getElementById("trocoPara");
    const nomeRestaurante = document.getElementById("nomeRestaurante");
    const totalItens = document.getElementById("totalItens");
    const totalPedido = document.getElementById("totalPedido");
    const btnConfirmar = document.getElementById("btnConfirmar");

    if (!Storage || !Utils || !Auth || !form || !mensagem || !areaTroco ||
        !trocoPara || !nomeRestaurante || !totalItens || !totalPedido || !btnConfirmar) {
        console.error("O pagamento está sem um módulo ou elemento obrigatório.");
        return;
    }

    function mostrarErro(texto) {
        Utils.mostrarMensagem(mensagem, texto, "erro");
    }

    function voltarAoLogin() {
        sessionStorage.setItem(
            "startlampiao_retorno_login",
            "cliente/pagamento.html"
        );
        window.location.href = "../login.html";
    }

    const sessao = Auth.obterSessao();

    if (sessao?.tipo !== Auth.TIPOS.CLIENTE || !sessao.token) {
        voltarAoLogin();
        return;
    }

    let endereco;

    try {
        endereco = JSON.parse(
            sessionStorage.getItem("startlampiao_endereco_pedido")
        );
    } catch (erro) {
        console.error("Erro ao ler o endereço do pedido:", erro);
    }

    if (!endereco) {
        window.location.href = "endereco.html";
        return;
    }

    function obterFormaPagamento() {
        return form.querySelector('input[name="formaPagamento"]:checked')?.value || "";
    }

    function atualizarTroco() {
        const emDinheiro = obterFormaPagamento() === "dinheiro";
        areaTroco.classList.toggle("oculto", !emDinheiro);

        if (!emDinheiro) {
            trocoPara.value = "";
        }
    }

    form.querySelectorAll('input[name="formaPagamento"]').forEach((radio) => {
        radio.addEventListener("change", atualizarTroco);
    });

    atualizarTroco();
    Utils.esconderMensagem(mensagem);
    btnConfirmar.disabled = true;

    const carrinho = Storage.obterCarrinho();

    if (!Array.isArray(carrinho) || carrinho.length === 0) {
        mostrarErro("Seu carrinho está vazio.");
        return;
    }

    const restauranteId = Number(carrinho[0].restauranteId);

    if (!Number.isInteger(restauranteId) || restauranteId <= 0 ||
        carrinho.some((item) => Number(item.restauranteId) !== restauranteId)) {
        mostrarErro("Volte ao carrinho e confira o restaurante dos itens.");
        return;
    }

    const quantidade = carrinho.reduce((soma, item) => soma + Number(item.quantidade), 0);
    const total = carrinho.reduce(
        (soma, item) => soma + Number(item.preco) * Number(item.quantidade),
        0
    );

    totalItens.textContent = String(quantidade);
    totalPedido.textContent = Utils.formatarMoeda(total);

    let restaurante;

    try {
        const resposta = await fetch(`${api}/restaurantes`);
        const dados = await resposta.json();

        if (!resposta.ok || dados?.sucesso !== true || !Array.isArray(dados.restaurantes)) {
            throw new Error("A API não retornou a lista de restaurantes.");
        }

        restaurante = dados.restaurantes.find((item) =>
            Number(item.id) === restauranteId &&
            Number(item.aprovado) === 1 &&
            Number(item.ativo) === 1
        );
    } catch (erro) {
        console.error("Erro ao buscar o restaurante:", erro);
        mostrarErro("Não foi possível consultar o restaurante. Confira se o backend está rodando.");
        return;
    }

    if (!restaurante) {
        mostrarErro("O restaurante do pedido está indisponível.");
        return;
    }

    const restauranteNome =
        restaurante.nome_fantasia || restaurante.razao_social || "Restaurante";

    nomeRestaurante.textContent = restauranteNome;
    btnConfirmar.disabled = false;

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (btnConfirmar.disabled) {
            return;
        }

        Utils.esconderMensagem(mensagem);

        const forma = obterFormaPagamento();

        if (!["dinheiro", "pix_whatsapp", "pix"].includes(forma)) {
            mostrarErro("Selecione uma forma de pagamento.");
            return;
        }

        const formaAPI = forma === "dinheiro" ? "dinheiro" : "pix";
        const textoTroco = trocoPara.value.trim();
        let valorTroco = null;

        if (formaAPI === "dinheiro" && textoTroco) {
            valorTroco = Number(textoTroco.replace(",", "."));

            if (!Number.isFinite(valorTroco) || valorTroco <= 0 || valorTroco < total) {
                mostrarErro("Informe um valor para troco igual ou maior que o total do pedido.");
                return;
            }
        }

        const enderecoEntrega = [
            [endereco.logradouro, endereco.numero].filter(Boolean).join(", "),
            endereco.complemento,
            endereco.bairro,
            [endereco.cidade, endereco.estado].filter(Boolean).join(" - "),
            endereco.cep && `CEP ${endereco.cep}`
        ].filter(Boolean).join(", ");

        const observacao = [
            endereco.referencia && `Referência: ${endereco.referencia}`,
            valorTroco !== null && `Troco para ${Utils.formatarMoeda(valorTroco)}`
        ].filter(Boolean).join(". ");

        if (enderecoEntrega.length > 255 || observacao.length > 255) {
            mostrarErro("Volte ao endereço e reduza o complemento ou a referência.");
            return;
        }

        btnConfirmar.disabled = true;

        let resposta;
        let dados;

        try {
            resposta = await fetch(`${api}/pedidos`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${sessao.token}`
                },
                body: JSON.stringify({
                    restaurante_id: restauranteId,
                    endereco_entrega: enderecoEntrega,
                    forma_pagamento: formaAPI,
                    observacao: observacao || null,
                    itens: carrinho.map((item) => ({
                        produto_id: Number(item.produtoId),
                        quantidade: Number(item.quantidade)
                    }))
                })
            });

            dados = await resposta.json();
        } catch (erro) {
            console.error("Erro ao confirmar o pedido:", erro);
            mostrarErro("Não foi possível verificar se o pedido foi gravado. Confira o banco antes de tentar novamente.");
            return;
        }

        if (resposta.status === 401) {
            Auth.logout();
            voltarAoLogin();
            return;
        }

        if (!resposta.ok || dados?.sucesso !== true || !dados.pedido?.id) {
            mostrarErro(dados?.mensagem || "Não foi possível confirmar o pedido.");
            btnConfirmar.disabled = resposta.status >= 500 || resposta.ok;
            return;
        }

        const pedidoAPI = dados.pedido;
        const pedidoId = String(pedidoAPI.id);

        try {
            const itensConfirmados = pedidoAPI.itens.map((item) => {
                const original = carrinho.find(
                    (registro) => Number(registro.produtoId) === Number(item.produto_id)
                );

                return {
                    ...original,
                    produtoId: item.produto_id,
                    nome: original?.nome || `Produto ${item.produto_id}`,
                    preco: Number(item.preco_unitario),
                    quantidade: Number(item.quantidade),
                    subtotal: Number(item.subtotal)
                };
            });

            const pedido = {
                id: pedidoId,
                clienteId: pedidoAPI.cliente_id,
                clienteNome: sessao.usuario?.nome || "",
                clienteEmail: sessao.usuario?.email || "",
                restauranteId,
                restauranteNome,
                itens: itensConfirmados,
                quantidadeItens: quantidade,
                subtotal: Number(pedidoAPI.total),
                total: Number(pedidoAPI.total),
                endereco,
                pagamento: {
                    forma: formaAPI === "pix" ? "pix_whatsapp" : "dinheiro",
                    descricao: formaAPI === "pix" ? "Pix pelo WhatsApp" : "Dinheiro na entrega",
                    trocoPara: valorTroco
                },
                status: pedidoAPI.status,
                criadoEm: Utils.agoraISO()
            };

            sessionStorage.setItem("startlampiao_dados_pedido_confirmado", JSON.stringify(pedido));
            sessionStorage.setItem("startlampiao_pedido_confirmado", pedidoId);

            if (!Storage.limparCarrinho()) {
                mostrarErro(`O pedido nº ${pedidoId} foi gravado, mas o carrinho não pôde ser limpo.`);
                return;
            }

            sessionStorage.removeItem("startlampiao_endereco_pedido");
            sessionStorage.removeItem("startlampiao_restaurante_selecionado");
            window.location.href = "confirmacao.html";
        } catch (erro) {
            console.error("Erro ao preparar a tela de confirmação:", erro);
            mostrarErro(`O pedido nº ${pedidoId} foi gravado. Anote o número para conferência.`);
        }
    });
});