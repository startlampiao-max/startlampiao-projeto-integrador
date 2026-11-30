"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const Storage = window.StartLampiaoStorage;
    const Utils = window.StartLampiaoUtils;
    const Auth = window.StartLampiaoAuth;

    if (!Storage || !Utils || !Auth) {
        console.error("Os módulos centrais do StartLampião não foram carregados.");
        return;
    }

    const mensagem = document.getElementById("mensagem");
    const numeroPedido = document.getElementById("numeroPedido");
    const nomeRestaurante = document.getElementById("nomeRestaurante");
    const formaPagamento = document.getElementById("formaPagamento");
    const statusPedido = document.getElementById("statusPedido");
    const totalPedido = document.getElementById("totalPedido");
    const nomeCliente = document.getElementById("nomeCliente");
    const enderecoEntrega = document.getElementById("enderecoEntrega");
    const totalItens = document.getElementById("totalItens");
    const areaPix = document.getElementById("areaPix");
    const areaDinheiro = document.getElementById("areaDinheiro");
    const textoTroco = document.getElementById("textoTroco");
    const btnWhatsapp = document.getElementById("btnWhatsapp");

    if (!mensagem || !numeroPedido || !nomeRestaurante || !formaPagamento ||
        !statusPedido || !totalPedido || !nomeCliente || !enderecoEntrega ||
        !totalItens || !areaPix || !areaDinheiro || !textoTroco || !btnWhatsapp) {
        console.error("A página confirmacao.html está sem elementos obrigatórios.");
        return;
    }

    const sessao = Auth.obterSessao();

    if (sessao?.tipo !== Auth.TIPOS.CLIENTE) {
        sessionStorage.setItem(
            "startlampiao_retorno_login",
            "cliente/confirmacao.html"
        );
        window.location.href = "../login.html";
        return;
    }

    Utils.esconderMensagem(mensagem);

    const pedidoId = sessionStorage.getItem("startlampiao_pedido_confirmado");

    if (!pedidoId) {
        Utils.mostrarMensagem(
            mensagem,
            "Nenhum pedido confirmado foi encontrado.",
            "erro"
        );
        return;
    }

    let pedidoDaAPI = null;

    try {
        pedidoDaAPI = JSON.parse(
            sessionStorage.getItem("startlampiao_dados_pedido_confirmado")
        );
    } catch (erro) {
        console.error("Erro ao ler os dados da confirmação:", erro);
    }

    let pedido;

    if (pedidoDaAPI && String(pedidoDaAPI.id) === pedidoId) {
        const clienteId = sessao.contaId ?? sessao.usuario?.id ?? sessao.id;

        if (String(pedidoDaAPI.clienteId) !== String(clienteId)) {
            Utils.mostrarMensagem(
                mensagem,
                "Não foi possível localizar esse pedido para a conta atual.",
                "erro"
            );
            return;
        }

        pedido = pedidoDaAPI;
    } else {
        const pedidos = Storage.listarPedidos();

        if (Array.isArray(pedidos)) {
            pedido = pedidos.find((item) => String(item.id) === pedidoId);
        }
    }

    if (!pedido) {
        Utils.mostrarMensagem(
            mensagem,
            "Não foi possível localizar os dados do pedido.",
            "erro"
        );
        return;
    }

    function formatarStatus(status) {
        const rotulos = {
            novo: "Aguardando confirmação",
            pendente: "Aguardando confirmação",
            aguardando_confirmacao: "Aguardando confirmação",
            confirmado: "Confirmado",
            preparando: "Em preparo",
            pronto: "Pronto para entrega",
            saiu_para_entrega: "Saiu para entrega",
            entregue: "Entregue",
            cancelado: "Cancelado"
        };

        return rotulos[status] || status || "Aguardando confirmação";
    }

    function formatarEndereco(endereco) {
        if (!endereco || typeof endereco !== "object") {
            return "Endereço não informado.";
        }

        const rua = endereco.logradouro
            ? [endereco.logradouro, endereco.numero].filter(Boolean).join(", ")
            : "";

        const cidadeEstado = [endereco.cidade, endereco.estado]
            .filter(Boolean)
            .join(" - ");

        const partes = [
            rua,
            endereco.complemento,
            endereco.bairro,
            cidadeEstado,
            endereco.cep && `CEP ${endereco.cep}`,
            endereco.referencia && `Referência: ${endereco.referencia}`
        ].filter(Boolean);

        return partes.join(" • ") || "Endereço não informado.";
    }

    function abrirWhatsapp(event) {
        event.preventDefault();

        const restaurante = Storage.buscarRestaurantePorId(pedido.restauranteId);

        if (!restaurante) {
            Utils.mostrarMensagem(
                mensagem,
                "Não foi possível localizar os dados do restaurante.",
                "erro"
            );
            return;
        }

        const telefone = String(restaurante.telefone || "").replace(/\D/g, "");

        if (!telefone) {
            Utils.mostrarMensagem(
                mensagem,
                "O restaurante ainda não possui telefone cadastrado para pagamento via WhatsApp.",
                "erro"
            );
            return;
        }

        const telefoneBrasil = telefone.startsWith("55") && telefone.length >= 12
            ? telefone
            : `55${telefone}`;

        const texto = [
            "Olá! Quero realizar o pagamento via Pix do meu pedido no StartLampião.",
            "",
            `Pedido: ${pedido.id}`,
            `Restaurante: ${pedido.restauranteNome}`,
            `Total: ${Utils.formatarMoeda(pedido.total)}`
        ].join("\n");

        const url = `https://wa.me/${telefoneBrasil}?text=${encodeURIComponent(texto)}`;
        window.open(url, "_blank", "noopener,noreferrer");
    }

    numeroPedido.textContent = String(pedido.id);
    nomeRestaurante.textContent = pedido.restauranteNome || "Restaurante";
    nomeCliente.textContent = pedido.clienteNome || sessao.usuario?.nome || sessao.nome || "Cliente";
    totalItens.textContent = String(pedido.quantidadeItens ?? 0);
    totalPedido.textContent = Utils.formatarMoeda(pedido.total ?? 0);
    statusPedido.textContent = formatarStatus(pedido.status);
    enderecoEntrega.textContent = formatarEndereco(pedido.endereco);

    const pagamento = pedido.pagamento || {};
    const viaPix = pagamento.forma === "pix_whatsapp" || pagamento.forma === "pix";
    const emDinheiro = pagamento.forma === "dinheiro";

    const rotulosPagamento = {
        pix: "Pix pelo WhatsApp",
        pix_whatsapp: "Pix pelo WhatsApp",
        dinheiro: "Dinheiro na entrega"
    };

    formaPagamento.textContent =
        pagamento.descricao || rotulosPagamento[pagamento.forma] || "Não informado";

    areaPix.classList.toggle("oculto", !viaPix);
    areaDinheiro.classList.toggle("oculto", !emDinheiro);

    if (emDinheiro) {
        textoTroco.textContent = pagamento.trocoPara
            ? `Pagamento na entrega. Troco para ${Utils.formatarMoeda(pagamento.trocoPara)}.`
            : "O pagamento será realizado no momento da entrega. Não foi solicitado troco.";
    }

    btnWhatsapp.addEventListener("click", abrirWhatsapp);
});