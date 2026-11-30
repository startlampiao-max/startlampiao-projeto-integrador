"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const Storage = window.StartLampiaoStorage;
    const Utils = window.StartLampiaoUtils;
    const Auth = window.StartLampiaoAuth;

    if (!Storage || !Utils || !Auth) {
        console.error("Os módulos centrais do StartLampião não foram carregados.");
        return;
    }

    const formLogin = document.getElementById("formLogin");
    const campoEmail = document.getElementById("email");
    const campoSenha = document.getElementById("senha");
    const mensagemLogin = document.getElementById("mensagemLogin");
    const btnCriarConta = document.getElementById("btnCriarConta");
    const btnMostrarSenha = document.getElementById("btnMostrarSenha");
    const btnExplorar = document.getElementById("btnExplorar");
    const btnInicio = document.getElementById("btnInicio");
    const btnEsqueciSenha = document.getElementById("btnEsqueciSenha");
    const modalSenha = document.getElementById("modalSenha");
    const btnFecharSenha = document.getElementById("btnFecharSenha");
    const btnEntendi = document.getElementById("btnEntendi");
    const avisoPerfil = document.getElementById("avisoPerfil");
    const anoAtual = document.getElementById("anoAtual");
    const botoesTipo = document.querySelectorAll("[data-tipo]");

    if (!formLogin || !campoEmail || !campoSenha || !mensagemLogin || !btnCriarConta) {
        console.error("A página login.html está sem elementos obrigatórios.");
        return;
    }

    const paginaRestaurantes = "cliente/restaurantes.html";
    const chaveRetornoLogin = "startlampiao_retorno_login";
    const perfis = {
        [Auth.TIPOS.CLIENTE]: {
            nome: "Cliente",
            textoCadastro: "Criar conta de cliente",
            aviso: "Clientes podem criar sua conta livremente.",
            cadastro: "cliente/cadastro.html",
            destino: paginaRestaurantes
        },
        [Auth.TIPOS.RESTAURANTE]: {
            nome: "Restaurante",
            textoCadastro: "Acessar cadastro do restaurante",
            aviso: "Restaurantes precisam do código de acesso fornecido pela administração.",
            cadastro: "restaurante/acesso.html",
            destino: "restaurante/dashboard.html"
        },
        [Auth.TIPOS.ADMIN]: {
            nome: "Administrador",
            textoCadastro: "Cadastrar administrador",
            aviso: "O acesso administrativo é destinado à gestão da plataforma.",
            cadastro: "cadastro_administrador.html",
            destino: "admin/dashboard.html"
        }
    };

    const classesMensagem = [
        "erro",
        "sucesso",
        "mensagem-erro",
        "mensagem-sucesso"
    ];

    let tipoSelecionado = Auth.TIPOS.CLIENTE;

    function esconderMensagem() {
        mensagemLogin.textContent = "";
        mensagemLogin.classList.add("oculto");
        mensagemLogin.classList.remove(...classesMensagem);
    }

    function mostrarMensagem(texto, tipo = "erro") {
        mensagemLogin.textContent = texto;
        mensagemLogin.classList.remove("oculto", ...classesMensagem);
        mensagemLogin.classList.add(tipo, `mensagem-${tipo}`);
    }

    function normalizarTipo(tipo) {
        return String(tipo || "").trim().toLowerCase();
    }

    function atualizarPerfil(tipo) {
        tipoSelecionado = normalizarTipo(tipo);

        botoesTipo.forEach((botao) => {
            const ativo = normalizarTipo(botao.dataset.tipo) === tipoSelecionado;
            botao.classList.toggle("ativo", ativo);
        });

        esconderMensagem();

        const perfil = perfis[tipoSelecionado];
        if (!perfil) {
            return;
        }

        btnCriarConta.textContent = perfil.textoCadastro;
        if (avisoPerfil) {
            avisoPerfil.textContent = perfil.aviso;
        }
    }

    function direcionarDepoisLogin(conta) {
        const tipo = normalizarTipo(conta.tipo);
        const perfil = perfis[tipo];

        if (!perfil) {
            mostrarMensagem("Tipo de conta inválido.");
            return;
        }

        const retorno = sessionStorage.getItem(chaveRetornoLogin);
        sessionStorage.removeItem(chaveRetornoLogin);

        window.location.href =
            tipo === Auth.TIPOS.CLIENTE && retorno ? retorno : perfil.destino;
    }

    botoesTipo.forEach((botao) => {
        botao.addEventListener("click", () => atualizarPerfil(botao.dataset.tipo));
    });

    btnMostrarSenha?.addEventListener("click", () => {
        const mostrando = campoSenha.type === "text";
        campoSenha.type = mostrando ? "password" : "text";
        btnMostrarSenha.setAttribute(
            "aria-label",
            mostrando ? "Mostrar senha" : "Ocultar senha"
        );
    });

    btnCriarConta.addEventListener("click", () => {
        const perfil = perfis[tipoSelecionado];
        if (perfil) {
            window.location.href = perfil.cadastro;
        }
    });

    formLogin.addEventListener("submit", async (event) => {
        event.preventDefault();
        esconderMensagem();

        const email = Utils.normalizarEmail(campoEmail.value);
        const senha = campoSenha.value;

        if (!email || !senha) {
            mostrarMensagem("Informe seu e-mail e sua senha.");
            return;
        }

        let resposta;
        let resultado;

        try {
            resposta = await fetch("http://localhost:3000/usuarios/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, senha })
            });
            resultado = await resposta.json();
        } catch {
            mostrarMensagem("Não foi possível comunicar com o servidor.");
            return;
        }

        if (!resposta.ok || resultado?.sucesso !== true) {
            mostrarMensagem(resultado?.mensagem || "E-mail ou senha inválidos.");
            return;
        }

        const conta = resultado.usuario;
        if (!conta?.id || !resultado.token) {
            mostrarMensagem("Não foi possível confirmar a sessão de acesso.");
            return;
        }

        const tipo = normalizarTipo(conta.tipo);
        const perfil = perfis[tipo];

        if (!perfil) {
            mostrarMensagem("Tipo de conta inválido.");
            return;
        }

        if (tipo !== tipoSelecionado) {
            mostrarMensagem(
                `Esta conta pertence ao perfil ${perfil.nome}. Selecione ${perfil.nome} acima para entrar.`
            );
            return;
        }

        const sessaoSalva = Storage.salvarSessao({
            contaId: conta.id,
            tipo,
            usuario: conta,
            token: resultado.token
        });

        if (!sessaoSalva) {
            mostrarMensagem("Não foi possível iniciar a sessão.");
            return;
        }

        mostrarMensagem("Login realizado com sucesso!", "sucesso");
        setTimeout(() => direcionarDepoisLogin(conta), 500);
    });

    function abrirRestaurantes() {
        window.location.href = paginaRestaurantes;
    }

    btnExplorar?.addEventListener("click", abrirRestaurantes);
    btnInicio?.addEventListener("click", abrirRestaurantes);

    function fecharModalSenha() {
        modalSenha?.classList.add("oculto");
    }

    btnEsqueciSenha?.addEventListener("click", () => {
        modalSenha?.classList.remove("oculto");
    });

    btnFecharSenha?.addEventListener("click", fecharModalSenha);
    btnEntendi?.addEventListener("click", fecharModalSenha);

    modalSenha?.addEventListener("click", (event) => {
        if (event.target === modalSenha) {
            fecharModalSenha();
        }
    });

    if (anoAtual) {
        anoAtual.textContent = new Date().getFullYear();
    }

    atualizarPerfil(Auth.TIPOS.CLIENTE);
});