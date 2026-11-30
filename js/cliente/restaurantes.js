"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const Utils = window.StartLampiaoUtils;
    const Auth = window.StartLampiaoAuth;

    if (!Utils || !Auth) {
        console.error("Os módulos centrais do StartLampião não foram carregados.");
        return;
    }

    const campoBusca = document.getElementById("buscaRestaurante");
    const listaRestaurantes = document.getElementById("listaRestaurantes");
    const totalRestaurantes = document.getElementById("totalRestaurantes");
    const mensagem = document.getElementById("mensagem");
    const acoesCabecalho = document.querySelector(".acoes-cabecalho");

    if (!campoBusca || !listaRestaurantes || !totalRestaurantes ||
        !mensagem || !acoesCabecalho) {
        console.error("A página restaurantes.html está sem elementos obrigatórios.");
        return;
    }

    let restaurantes = [];

    function atualizarCabecalho() {
        const sessao = Auth.obterSessao();
        const clienteLogado = sessao?.tipo === Auth.TIPOS.CLIENTE;

        acoesCabecalho.innerHTML = `
            <a href="meus_pedidos.html" class="btn btn-secundario">Meus Pedidos</a>
            ${clienteLogado
                ? '<button type="button" class="btn btn-secundario" id="btnSairCliente">Sair</button>'
                : '<a href="../login.html" class="btn btn-secundario">Entrar</a>'}
        `;

        document.getElementById("btnSairCliente")?.addEventListener("click", () => {
            Auth.logout();
            window.location.href = "../login.html";
        });
    }

    function exibirEstado(texto) {
        const estado = document.createElement("div");
        estado.className = "estado-vazio";

        const paragrafo = document.createElement("p");
        paragrafo.textContent = texto;
        estado.appendChild(paragrafo);

        listaRestaurantes.replaceChildren(estado);
    }

    function criarCardRestaurante(restaurante) {
        const card = document.createElement("article");
        card.className = "restaurante-card";

        const nome = document.createElement("h3");
        nome.textContent = restaurante.nome_fantasia || restaurante.razao_social || "Restaurante";

        const descricao = document.createElement("p");
        descricao.textContent = restaurante.descricao || "Conheça o cardápio deste restaurante.";

        const detalhes = document.createElement("div");
        detalhes.className = "restaurante-detalhes";

        const local = [restaurante.cidade, restaurante.estado].filter(Boolean).join(" - ");

        for (const texto of [restaurante.categoria, local].filter(Boolean)) {
            const tag = document.createElement("span");
            tag.className = "tag-restaurante";
            tag.textContent = texto;
            detalhes.appendChild(tag);
        }

        const acoes = document.createElement("div");
        acoes.className = "restaurante-acoes";

        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "btn btn-primario btn-ver-cardapio";
        botao.textContent = "Ver cardápio";

        botao.addEventListener("click", () => {
            Utils.esconderMensagem(mensagem);

            try {
                sessionStorage.setItem(
                    "startlampiao_restaurante_selecionado",
                    String(restaurante.id)
                );
            } catch {
                Utils.mostrarMensagem(mensagem, "Não foi possível selecionar o restaurante.", "erro");
                return;
            }

            window.location.href = "cardapio.html";
        });

        acoes.appendChild(botao);
        card.append(nome, descricao, detalhes, acoes);
        return card;
    }

    function renderizarRestaurantes() {
        const termo = Utils.limparTexto(campoBusca.value).toLowerCase();

        const filtrados = restaurantes.filter((restaurante) =>
            [
                restaurante.nome_fantasia,
                restaurante.razao_social,
                restaurante.categoria,
                restaurante.cidade
            ].some((valor) => String(valor ?? "").toLowerCase().includes(termo))
        );

        totalRestaurantes.textContent = String(filtrados.length);

        if (restaurantes.length === 0) {
            exibirEstado("Nenhum restaurante aprovado e ativo está disponível no momento.");
            return;
        }

        if (filtrados.length === 0) {
            exibirEstado("Nenhum restaurante encontrado para essa busca.");
            return;
        }

        listaRestaurantes.replaceChildren(...filtrados.map(criarCardRestaurante));
    }

    async function carregarRestaurantes() {
        campoBusca.disabled = true;
        totalRestaurantes.textContent = "0";
        exibirEstado("Carregando restaurantes...");

        try {
            const resposta = await fetch("http://localhost:3000/restaurantes");
            const dados = await resposta.json();

            if (!resposta.ok || dados?.sucesso !== true || !Array.isArray(dados.restaurantes)) {
                throw new Error("A API não retornou uma lista de restaurantes.");
            }

            restaurantes = dados.restaurantes.filter(
                (restaurante) => Number(restaurante.aprovado) === 1 &&
                    Number(restaurante.ativo) === 1
            );

            campoBusca.disabled = false;
            renderizarRestaurantes();
        } catch (erro) {
            console.error("Erro ao carregar restaurantes:", erro);
            exibirEstado("Não foi possível carregar os restaurantes. Confira se o backend está rodando e atualize a página.");
        }
    }

    Utils.esconderMensagem(mensagem);
    campoBusca.addEventListener("input", renderizarRestaurantes);
    atualizarCabecalho();
    carregarRestaurantes();
});