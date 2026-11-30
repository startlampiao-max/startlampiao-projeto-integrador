"use strict";

document.addEventListener("DOMContentLoaded", async () => {
    const Storage = window.StartLampiaoStorage;
    const Utils = window.StartLampiaoUtils;
    const Auth = window.StartLampiaoAuth;
    const api = "http://localhost:3000";

    const nomeRestaurante = document.getElementById("nomeRestaurante");
    const descricaoRestaurante = document.getElementById("descricaoRestaurante");
    const listaCategorias = document.getElementById("listaCategorias");
    const listaProdutos = document.getElementById("listaProdutos");
    const mensagem = document.getElementById("mensagem");
    const areaAcessoCliente = document.getElementById("areaAcessoCliente");

    if (!Storage || !Utils || !Auth || !nomeRestaurante || !descricaoRestaurante ||
        !listaCategorias || !listaProdutos || !mensagem || !areaAcessoCliente) {
        console.error("O cardápio está sem um módulo ou elemento obrigatório.");
        return;
    }

    const restauranteId = sessionStorage.getItem(
        "startlampiao_restaurante_selecionado"
    );

    if (!restauranteId) {
        window.location.href = "restaurantes.html";
        return;
    }

    Utils.esconderMensagem(mensagem);

    const clienteLogado = Auth.obterSessao()?.tipo === Auth.TIPOS.CLIENTE;
    areaAcessoCliente.innerHTML = clienteLogado
        ? '<button type="button" class="btn btn-primario" id="btnSairCliente">Sair</button>'
        : '<a href="../login.html" class="btn btn-primario">Entrar</a>';

    document.getElementById("btnSairCliente")?.addEventListener("click", () => {
        Auth.logout();
        window.location.href = "../login.html";
    });

    async function consultarLista(caminho, campo) {
        const resposta = await fetch(`${api}${caminho}`);
        const dados = await resposta.json();
        const lista = Array.isArray(dados) ? dados : dados?.[campo];

        if (!resposta.ok || dados?.sucesso === false || !Array.isArray(lista)) {
            throw new Error(dados?.mensagem || `Resposta inválida ao consultar ${campo}.`);
        }

        return lista;
    }

    function mostrarEstado(elemento, texto) {
        const paragrafo = document.createElement("p");
        paragrafo.className = "estado-vazio";
        paragrafo.textContent = texto;
        elemento.replaceChildren(paragrafo);
    }

    function adicionarAoCarrinho(produto) {
        const carrinhoSalvo = Storage.obterCarrinho();
        let carrinho = Array.isArray(carrinhoSalvo) ? carrinhoSalvo : [];

        if (carrinho.length > 0 && String(carrinho[0].restauranteId) !== restauranteId) {
            const confirmou = window.confirm(
                "Seu carrinho possui produtos de outro restaurante. Deseja limpar o carrinho e adicionar este produto?"
            );

            if (!confirmou) {
                return;
            }

            carrinho = [];
        }

        const item = carrinho.find(
            (registro) => String(registro.produtoId) === String(produto.id)
        );

        if (item) {
            item.quantidade = Number(item.quantidade) + 1;
        } else {
            carrinho.push({
                produtoId: produto.id,
                restauranteId,
                categoriaId: produto.categoria_id,
                nome: produto.nome,
                descricao: produto.descricao || "",
                preco: Number(produto.preco) || 0,
                quantidade: 1
            });
        }

        if (!Storage.salvarCarrinho(carrinho)) {
            Utils.mostrarMensagem(
                mensagem,
                "Não foi possível adicionar o produto ao carrinho.",
                "erro"
            );
            return;
        }

        Utils.mostrarMensagem(
            mensagem,
            `${produto.nome} foi adicionado ao carrinho.`,
            "sucesso"
        );
    }

    function criarCardProduto(produto) {
        const card = document.createElement("article");
        card.className = "produto-card";

        const nome = document.createElement("h3");
        nome.textContent = produto.nome;

        const descricao = document.createElement("p");
        descricao.textContent = produto.descricao || "Sem descrição.";

        const preco = document.createElement("strong");
        preco.className = "produto-preco";
        preco.textContent = Utils.formatarMoeda(Number(produto.preco));

        const acoes = document.createElement("div");
        acoes.className = "produto-acoes";

        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "btn btn-primario btn-adicionar";
        botao.textContent = "Adicionar";
        botao.addEventListener("click", () => adicionarAoCarrinho(produto));

        acoes.appendChild(botao);
        card.append(nome, descricao, preco, acoes);
        return card;
    }

    function renderizarProdutos(produtos, categoriaId) {
        const filtrados = produtos.filter(
            (produto) => String(produto.categoria_id) === String(categoriaId)
        );

        if (filtrados.length === 0) {
            mostrarEstado(listaProdutos, "Nenhum produto disponível nesta categoria.");
            return;
        }

        listaProdutos.replaceChildren(...filtrados.map(criarCardProduto));
    }

    function renderizarCategorias(categorias, produtos) {
        listaCategorias.replaceChildren();

        if (categorias.length === 0) {
            mostrarEstado(
                listaCategorias,
                "Este restaurante ainda não possui categorias disponíveis."
            );
            mostrarEstado(listaProdutos, "Nenhum produto disponível.");
            return;
        }

        categorias.forEach((categoria, indice) => {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "btn-categoria";
            botao.textContent = categoria.nome;
            botao.classList.toggle("ativa", indice === 0);

            botao.addEventListener("click", () => {
                listaCategorias.querySelectorAll(".btn-categoria").forEach((item) => {
                    item.classList.toggle("ativa", item === botao);
                });

                renderizarProdutos(produtos, categoria.id);
            });

            listaCategorias.appendChild(botao);
        });

        renderizarProdutos(produtos, categorias[0].id);
    }

    mostrarEstado(listaCategorias, "Carregando cardápio...");

    try {
        const restaurantes = await consultarLista("/restaurantes", "restaurantes");
        const restaurante = restaurantes.find((item) =>
            String(item.id) === restauranteId &&
            Number(item.aprovado) === 1 &&
            Number(item.ativo) === 1
        );

        if (!restaurante) {
            nomeRestaurante.textContent = "Restaurante indisponível";
            mostrarEstado(listaCategorias, "Volte à vitrine e selecione outro restaurante.");
            listaProdutos.replaceChildren();
            return;
        }

        nomeRestaurante.textContent =
            restaurante.nome_fantasia || restaurante.razao_social || "Restaurante";

        descricaoRestaurante.textContent =
            restaurante.descricao || "Conheça os produtos disponíveis neste restaurante.";

        const [categorias, produtos] = await Promise.all([
            consultarLista(
                `/categorias?restaurante_id=${encodeURIComponent(restauranteId)}`,
                "categorias"
            ),
            consultarLista("/produtos", "produtos")
        ]);

        const categoriasAtivas = categorias.filter(
            (categoria) => Number(categoria.ativo ?? 1) === 1
        );

        const produtosAtivos = produtos.filter((produto) =>
            String(produto.restaurante_id) === restauranteId &&
            Number(produto.ativo ?? 1) === 1 &&
            Number(produto.disponivel ?? 1) === 1
        );

        renderizarCategorias(categoriasAtivas, produtosAtivos);
    } catch (erro) {
        console.error("Erro ao carregar o cardápio:", erro);
        mostrarEstado(listaCategorias, "Não foi possível carregar o cardápio.");
        listaProdutos.replaceChildren();
        Utils.mostrarMensagem(
            mensagem,
            erro.message || "Confira se o backend está rodando e atualize a página.",
            "erro"
        );
    }
});