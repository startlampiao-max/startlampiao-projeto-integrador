"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const Utils = window.StartLampiaoUtils;

    if (!Utils) {
        console.error("O módulo de utilidades do StartLampião não foi carregado.");
        return;
    }

    const form = document.getElementById("formCadastroCliente");
    const nome = document.getElementById("nome");
    const cpf = document.getElementById("cpf");
    const telefone = document.getElementById("telefone");
    const email = document.getElementById("email");
    const senha = document.getElementById("senha");
    const confirmarSenha = document.getElementById("confirmarSenha");
    const mensagem = document.getElementById("mensagem");
    const btnCadastrar = document.getElementById("btnCadastrar");

    if (!form || !nome || !cpf || !telefone || !email ||
        !senha || !confirmarSenha || !mensagem || !btnCadastrar) {
        console.error("A página cadastro.html está sem elementos obrigatórios.");
        return;
    }

    cpf.addEventListener("input", () => {
        cpf.value = Utils.formatarCPF(cpf.value);
    });

    telefone.addEventListener("input", () => {
        telefone.value = Utils.formatarTelefone(telefone.value);
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (btnCadastrar.disabled) {
            return;
        }

        Utils.esconderMensagem(mensagem);

        const nomeInformado = Utils.limparTexto(nome.value);
        const cpfInformado = Utils.limparTexto(cpf.value);
        const telefoneInformado = Utils.limparTexto(telefone.value);
        const emailInformado = Utils.normalizarEmail(email.value);
        const senhaInformada = senha.value;
        const confirmacao = confirmarSenha.value;

        if (!nomeInformado || !cpfInformado || !telefoneInformado ||
            !emailInformado || !senhaInformada || !confirmacao) {
            Utils.mostrarMensagem(mensagem, "Preencha todos os campos obrigatórios.", "erro");
            return;
        }

        if (!Utils.emailValido(emailInformado)) {
            Utils.mostrarMensagem(mensagem, "Informe um e-mail válido.", "erro");
            return;
        }

        if (!Utils.senhaValida(senhaInformada)) {
            Utils.mostrarMensagem(
                mensagem,
                "A senha deve possuir pelo menos 6 caracteres.",
                "erro"
            );
            return;
        }

        if (senhaInformada !== confirmacao) {
            Utils.mostrarMensagem(mensagem, "As senhas não coincidem.", "erro");
            return;
        }

        btnCadastrar.disabled = true;

        let resposta;
        let resultado;

        try {
            resposta = await fetch("http://localhost:3000/usuarios", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    nome: nomeInformado,
                    email: emailInformado,
                    senha: senhaInformada,
                    tipo: "cliente",
                    telefone: telefoneInformado
                })
            });

            resultado = await resposta.json();
        } catch {
            btnCadastrar.disabled = false;
            Utils.mostrarMensagem(
                mensagem,
                "Não foi possível confirmar o cadastro. Verifique se o servidor está rodando.",
                "erro"
            );
            return;
        }

        if (!resposta.ok || resultado?.sucesso !== true) {
            btnCadastrar.disabled = false;
            Utils.mostrarMensagem(
                mensagem,
                resultado?.mensagem || "Não foi possível cadastrar o cliente.",
                "erro"
            );
            return;
        }

        Utils.mostrarMensagem(
            mensagem,
            "Cliente cadastrado com sucesso. Você será direcionado para o login.",
            "sucesso"
        );

        form.reset();

        setTimeout(() => {
            window.location.href = "../login.html";
        }, 1000);
    });

    Utils.esconderMensagem(mensagem);
});