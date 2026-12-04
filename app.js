/* =========================================================
   Agenda Fácil · app.js
   Toda a lógica do sistema. Os dados ficam no localStorage
   do navegador (nada é enviado para servidores).

   Requisitos essenciais atendidos (entrega final):
   RF01 cadastrar cliente      · RF02 listar clientes
   RF03 agendar atendimento    · RF04 ver a agenda do dia
   RF05 cancelar atendimento   · RF06 confirmar atendimento
   ========================================================= */

"use strict";

/* ---------- 1. Armazenamento (localStorage) ---------- */

const CHAVE_CLIENTES = "agendaFacil.clientes";
const CHAVE_ATENDIMENTOS = "agendaFacil.atendimentos";
const CHAVE_AVISO = "agendaFacil.aviso";

// Lê uma lista salva. Se o dado estiver ausente ou corrompido, devolve lista vazia.
function lerLista(chave) {
  const texto = localStorage.getItem(chave);
  if (texto === null) return [];
  try {
    const lista = JSON.parse(texto);
    return Array.isArray(lista) ? lista : [];
  } catch (erro) {
    return [];
  }
}

function salvarLista(chave, lista) {
  localStorage.setItem(chave, JSON.stringify(lista));
}

// Confere se o navegador permite usar o localStorage (modo privado ou bloqueio podem impedir).
function armazenamentoDisponivel() {
  try {
    const teste = "agendaFacil.teste";
    localStorage.setItem(teste, "1");
    localStorage.removeItem(teste);
    return true;
  } catch (erro) {
    return false;
  }
}

function gerarId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------- 2. Funções de apoio (formatação e validação) ---------- */

// Data de hoje no formato do input date: AAAA-MM-DD (no fuso do usuário).
function hojeISO() {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return agora.getFullYear() + "-" + mes + "-" + dia;
}

function dataValida(iso) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(new Date(iso + "T00:00").getTime());
}

function somarDias(iso, quantidade) {
  const data = new Date(iso + "T00:00");
  data.setDate(data.getDate() + quantidade);
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return data.getFullYear() + "-" + mes + "-" + dia;
}

// "2026-11-30" -> "segunda-feira, 30/11"
function formatarDataLonga(iso) {
  const data = new Date(iso + "T00:00");
  return data.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
}

function formatarMoeda(valor) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function somenteDigitos(texto) {
  return texto.replace(/\D/g, "");
}

// Mostra só o DDD e os 4 últimos dígitos: (98) *****-4521 (privacidade na lista).
function mascararTelefone(telefone) {
  const digitos = somenteDigitos(telefone);
  if (digitos.length < 10) return "telefone inválido";
  return "(" + digitos.slice(0, 2) + ") *****-" + digitos.slice(-4);
}

// "35,50" -> 35.5 ; vazio, letras, zero ou negativo -> null
function validarValor(texto) {
  let limpo = texto.trim().replace(/^R\$\s*/i, "");
  // Com vírgula, o ponto é separador de milhar (1.234,56); sem vírgula, o ponto é decimal (35.50).
  if (limpo.includes(",")) limpo = limpo.replace(/\./g, "").replace(",", ".");
  if (limpo === "") return null;
  const numero = Number(limpo);
  if (Number.isNaN(numero) || numero <= 0) return null;
  return Math.round(numero * 100) / 100;
}

/* ---------- 3. Mensagens na tela ---------- */

// Mostra uma mensagem simples (sucesso, erro ou aviso) numa área com aria-live.
function mostrarMensagem(area, texto, tipo) {
  area.className = "mensagem mensagem-" + tipo;
  area.textContent = texto;
}

// Mostra uma lista de erros de formulário.
function mostrarErros(area, erros) {
  area.className = "mensagem mensagem-erro";
  area.textContent = "";
  const titulo = document.createElement("strong");
  titulo.textContent = "Corrija os campos abaixo:";
  const lista = document.createElement("ul");
  erros.forEach(function (erro) {
    const item = document.createElement("li");
    item.textContent = erro;
    lista.appendChild(item);
  });
  area.appendChild(titulo);
  area.appendChild(lista);
}

function limparMensagem(area) {
  area.className = "mensagem";
  area.textContent = "";
}

// Aviso que atravessa uma troca de página (ex.: "Horário agendado.").
function guardarAviso(texto) {
  sessionStorage.setItem(CHAVE_AVISO, texto);
}

function exibirAvisoGuardado(area) {
  const texto = sessionStorage.getItem(CHAVE_AVISO);
  if (texto) {
    mostrarMensagem(area, texto, "sucesso");
    sessionStorage.removeItem(CHAVE_AVISO);
  }
}

function marcarCampo(campo, invalido) {
  if (invalido) {
    campo.setAttribute("aria-invalid", "true");
  } else {
    campo.removeAttribute("aria-invalid");
  }
}

/* ---------- 4. Tela Agenda do dia (index.html) · RF04, RF05, RF06 ---------- */

function iniciarAgenda() {
  const areaMensagem = document.getElementById("mensagem");
  const titulo = document.getElementById("titulo-dia");
  const lista = document.getElementById("lista-atendimentos");
  const areaVazio = document.getElementById("estado-vazio");
  const textoVazio = document.getElementById("texto-vazio");
  const campoBusca = document.getElementById("busca");
  const linkNovo = document.getElementById("link-novo");

  if (!armazenamentoDisponivel()) {
    mostrarMensagem(areaMensagem, "Não foi possível acessar os dados salvos neste navegador. Saia do modo privado ou libere o armazenamento do site e recarregue a página.", "erro");
    return;
  }

  // Data mostrada: vem do endereço (?data=AAAA-MM-DD) ou é hoje.
  const parametros = new URLSearchParams(window.location.search);
  let dataAtual = parametros.get("data");
  if (!dataAtual || !dataValida(dataAtual)) dataAtual = hojeISO();

  exibirAvisoGuardado(areaMensagem);

  function trocarDia(novaData) {
    dataAtual = novaData;
    // Atualiza o endereço com o dia. Aberto direto do computador (file://), o Chrome
    // bloqueia essa troca; nesse caso só ignoramos e a agenda troca de dia normalmente.
    try {
      history.replaceState(null, "", "?data=" + dataAtual);
    } catch (erro) {
      // sem problema: o dia continua mudando na tela
    }
    limparMensagem(areaMensagem);
    desenhar();
  }

  document.getElementById("dia-anterior").addEventListener("click", function () {
    trocarDia(somarDias(dataAtual, -1));
  });
  document.getElementById("dia-hoje").addEventListener("click", function () {
    trocarDia(hojeISO());
  });
  document.getElementById("dia-seguinte").addEventListener("click", function () {
    trocarDia(somarDias(dataAtual, 1));
  });
  campoBusca.addEventListener("input", desenhar);

  function mudarStatus(id, novoStatus) {
    const atendimentos = lerLista(CHAVE_ATENDIMENTOS);
    const atendimento = atendimentos.find(function (a) { return a.id === id; });
    if (!atendimento) return;
    atendimento.status = novoStatus;
    salvarLista(CHAVE_ATENDIMENTOS, atendimentos);
    return atendimento;
  }

  // RF06: confirmar atendimento
  function confirmar(id, nomeCliente, hora) {
    mudarStatus(id, "confirmado");
    mostrarMensagem(areaMensagem, "Atendimento de " + nomeCliente + " às " + hora + " confirmado.", "sucesso");
    desenhar();
  }

  // RF05: cancelar atendimento (pede confirmação antes, para evitar engano)
  function cancelar(id, nomeCliente, hora) {
    const certeza = window.confirm("Cancelar o atendimento de " + nomeCliente + " às " + hora + "?");
    if (!certeza) return;
    mudarStatus(id, "cancelado");
    mostrarMensagem(areaMensagem, "Atendimento de " + nomeCliente + " às " + hora + " cancelado.", "sucesso");
    desenhar();
  }

  function criarItem(atendimento, cliente) {
    const nomeCliente = cliente ? cliente.nome : "Cliente removido";
    const item = document.createElement("li");
    item.className = "item" + (atendimento.status === "cancelado" ? " item-cancelado" : "");

    const hora = document.createElement("span");
    hora.className = "hora";
    hora.textContent = atendimento.hora;

    const info = document.createElement("div");
    info.className = "info";
    const nome = document.createElement("h3");
    nome.textContent = nomeCliente;
    const detalhe = document.createElement("p");
    detalhe.textContent = atendimento.servico + " · " + formatarMoeda(atendimento.valor) +
      (cliente ? " · " + mascararTelefone(cliente.telefone) : "");
    info.appendChild(nome);
    info.appendChild(detalhe);

    const status = document.createElement("span");
    const nomesStatus = { aguardando: "Aguardando", confirmado: "Confirmado", cancelado: "Cancelado" };
    status.className = "status status-" + atendimento.status;
    status.textContent = nomesStatus[atendimento.status];

    const acoes = document.createElement("div");
    acoes.className = "acoes-item";

    if (atendimento.status === "aguardando") {
      const botaoConfirmar = document.createElement("button");
      botaoConfirmar.type = "button";
      botaoConfirmar.className = "botao botao-secundario botao-pequeno";
      botaoConfirmar.textContent = "Confirmar";
      botaoConfirmar.setAttribute("aria-label", "Confirmar atendimento de " + nomeCliente + " às " + atendimento.hora);
      botaoConfirmar.addEventListener("click", function () {
        confirmar(atendimento.id, nomeCliente, atendimento.hora);
      });
      acoes.appendChild(botaoConfirmar);
    }

    if (atendimento.status !== "cancelado") {
      const botaoCancelar = document.createElement("button");
      botaoCancelar.type = "button";
      botaoCancelar.className = "botao botao-perigo botao-pequeno";
      botaoCancelar.textContent = "Cancelar";
      botaoCancelar.setAttribute("aria-label", "Cancelar atendimento de " + nomeCliente + " às " + atendimento.hora);
      botaoCancelar.addEventListener("click", function () {
        cancelar(atendimento.id, nomeCliente, atendimento.hora);
      });
      acoes.appendChild(botaoCancelar);
    }

    item.appendChild(hora);
    item.appendChild(info);
    item.appendChild(status);
    item.appendChild(acoes);
    return item;
  }

  // RF04: desenha a agenda do dia escolhido
  function desenhar() {
    titulo.textContent = "Agenda de " + formatarDataLonga(dataAtual);
    linkNovo.href = "novo.html?data=" + dataAtual;

    const clientes = lerLista(CHAVE_CLIENTES);
    const doDia = lerLista(CHAVE_ATENDIMENTOS)
      .filter(function (a) { return a.data === dataAtual; })
      .sort(function (a, b) { return a.hora.localeCompare(b.hora); });

    // Resumo do dia (cancelados não contam)
    const ativos = doDia.filter(function (a) { return a.status !== "cancelado"; });
    const confirmados = ativos.filter(function (a) { return a.status === "confirmado"; });
    const previsto = ativos.reduce(function (soma, a) { return soma + a.valor; }, 0);
    document.getElementById("total-atendimentos").textContent = ativos.length;
    document.getElementById("total-confirmados").textContent = confirmados.length;
    document.getElementById("total-previsto").textContent = formatarMoeda(previsto);

    // Filtro da busca (nome do cliente ou serviço)
    const termo = campoBusca.value.trim().toLowerCase();
    const visiveis = doDia.filter(function (a) {
      if (termo === "") return true;
      const cliente = clientes.find(function (c) { return c.id === a.clienteId; });
      const nome = cliente ? cliente.nome.toLowerCase() : "";
      return nome.includes(termo) || a.servico.toLowerCase().includes(termo);
    });

    lista.textContent = "";
    visiveis.forEach(function (atendimento) {
      const cliente = clientes.find(function (c) { return c.id === atendimento.clienteId; });
      lista.appendChild(criarItem(atendimento, cliente));
    });

    // Estado vazio
    if (visiveis.length === 0) {
      areaVazio.hidden = false;
      if (doDia.length === 0) {
        textoVazio.textContent = "Nenhum atendimento marcado para " + formatarDataLonga(dataAtual) + ".";
      } else {
        textoVazio.textContent = "Nenhum atendimento encontrado para “" + campoBusca.value.trim() + "”.";
      }
    } else {
      areaVazio.hidden = true;
    }
  }

  desenhar();
}

/* ---------- 5. Tela Novo horário (novo.html) · RF03 ---------- */

function iniciarNovoHorario() {
  const formulario = document.getElementById("form-horario");
  const areaMensagem = document.getElementById("mensagem");
  const campoCliente = document.getElementById("cliente");
  const campoServico = document.getElementById("servico");
  const campoData = document.getElementById("data");
  const campoHora = document.getElementById("hora");
  const campoValor = document.getElementById("valor");
  const botaoSalvar = document.getElementById("botao-salvar");

  if (!armazenamentoDisponivel()) {
    mostrarMensagem(areaMensagem, "Não foi possível acessar os dados salvos neste navegador. Saia do modo privado ou libere o armazenamento do site e recarregue a página.", "erro");
    botaoSalvar.disabled = true;
    return;
  }

  const parametros = new URLSearchParams(window.location.search);
  const dataSugerida = parametros.get("data");
  const clienteSugerido = parametros.get("cliente");

  campoData.min = hojeISO();
  campoData.value = dataSugerida && dataValida(dataSugerida) && dataSugerida >= hojeISO() ? dataSugerida : hojeISO();

  // Preenche a lista de clientes cadastrados
  const clientes = lerLista(CHAVE_CLIENTES).sort(function (a, b) { return a.nome.localeCompare(b.nome); });

  if (clientes.length === 0) {
    mostrarMensagem(areaMensagem, "Cadastre um cliente antes de agendar um horário.", "aviso");
    const link = document.createElement("a");
    link.href = "clientes.html";
    link.textContent = " Ir para Clientes";
    areaMensagem.appendChild(link);
    botaoSalvar.disabled = true;
  }

  clientes.forEach(function (cliente) {
    const opcao = document.createElement("option");
    opcao.value = cliente.id;
    opcao.textContent = cliente.nome;
    if (cliente.id === clienteSugerido) opcao.selected = true;
    campoCliente.appendChild(opcao);
  });

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    const erros = [];

    const clienteId = campoCliente.value;
    const servico = campoServico.value.trim();
    const data = campoData.value;
    const hora = campoHora.value;
    const valor = validarValor(campoValor.value);

    const clienteInvalido = clienteId === "";
    const servicoInvalido = servico.length < 2;
    const dataInvalida = !dataValida(data) || data < hojeISO();
    const horaInvalida = !/^\d{2}:\d{2}$/.test(hora);
    const valorInvalido = valor === null;

    if (clienteInvalido) erros.push("Escolha o cliente.");
    if (servicoInvalido) erros.push("Informe o serviço (pelo menos 2 letras).");
    if (dataInvalida) erros.push("Escolha uma data de hoje em diante.");
    if (horaInvalida) erros.push("Informe o horário.");
    if (valorInvalido) erros.push("Informe um valor maior que zero, por exemplo 35,00.");

    // Não deixa marcar dois atendimentos ativos no mesmo dia e horário
    const atendimentos = lerLista(CHAVE_ATENDIMENTOS);
    let conflito = false;
    if (!dataInvalida && !horaInvalida) {
      conflito = atendimentos.some(function (a) {
        return a.data === data && a.hora === hora && a.status !== "cancelado";
      });
      if (conflito) erros.push("Já existe um atendimento às " + hora + " nesse dia. Escolha outro horário.");
    }

    marcarCampo(campoCliente, clienteInvalido);
    marcarCampo(campoServico, servicoInvalido);
    marcarCampo(campoData, dataInvalida);
    marcarCampo(campoHora, horaInvalida || conflito);
    marcarCampo(campoValor, valorInvalido);

    if (erros.length > 0) {
      mostrarErros(areaMensagem, erros);
      const primeiroInvalido = formulario.querySelector("[aria-invalid='true']");
      if (primeiroInvalido) primeiroInvalido.focus();
      return;
    }

    atendimentos.push({
      id: gerarId(),
      clienteId: clienteId,
      servico: servico,
      data: data,
      hora: hora,
      valor: valor,
      status: "aguardando",
      criadoEm: new Date().toISOString()
    });
    salvarLista(CHAVE_ATENDIMENTOS, atendimentos);

    const nomeCliente = campoCliente.options[campoCliente.selectedIndex].textContent;
    guardarAviso("Horário de " + nomeCliente + " agendado para " + formatarDataLonga(data) + " às " + hora + ".");
    window.location.href = "index.html?data=" + data;
  });
}

/* ---------- 6. Tela Clientes (clientes.html) · RF01, RF02 ---------- */

function iniciarClientes() {
  const formulario = document.getElementById("form-cliente");
  const areaMensagem = document.getElementById("mensagem");
  const campoNome = document.getElementById("nome");
  const campoTelefone = document.getElementById("telefone");
  const lista = document.getElementById("lista-clientes");
  const areaVazio = document.getElementById("estado-vazio");
  const contador = document.getElementById("contador-clientes");
  const botaoSalvar = document.getElementById("botao-salvar");

  if (!armazenamentoDisponivel()) {
    mostrarMensagem(areaMensagem, "Não foi possível acessar os dados salvos neste navegador. Saia do modo privado ou libere o armazenamento do site e recarregue a página.", "erro");
    botaoSalvar.disabled = true;
    return;
  }

  // RF02: lista os clientes em ordem alfabética
  function desenhar() {
    const clientes = lerLista(CHAVE_CLIENTES).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    const atendimentos = lerLista(CHAVE_ATENDIMENTOS);
    const hoje = hojeISO();

    contador.textContent = "(" + clientes.length + ")";
    lista.textContent = "";

    clientes.forEach(function (cliente) {
      const proximos = atendimentos.filter(function (a) {
        return a.clienteId === cliente.id && a.status !== "cancelado" && a.data >= hoje;
      }).length;

      const item = document.createElement("li");
      item.className = "item";

      const info = document.createElement("div");
      info.className = "info";
      const nome = document.createElement("h3");
      nome.textContent = cliente.nome;
      const detalhe = document.createElement("p");
      detalhe.textContent = mascararTelefone(cliente.telefone) + " · " +
        (proximos === 1 ? "1 atendimento marcado" : proximos + " atendimentos marcados");
      info.appendChild(nome);
      info.appendChild(detalhe);

      const acoes = document.createElement("div");
      acoes.className = "acoes-item";
      const agendar = document.createElement("a");
      agendar.className = "botao botao-secundario botao-pequeno";
      agendar.href = "novo.html?cliente=" + encodeURIComponent(cliente.id);
      agendar.textContent = "Agendar";
      agendar.setAttribute("aria-label", "Agendar horário para " + cliente.nome);
      acoes.appendChild(agendar);

      item.appendChild(info);
      item.appendChild(acoes);
      lista.appendChild(item);
    });

    areaVazio.hidden = clientes.length > 0;
  }

  // RF01: cadastrar cliente
  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    const erros = [];

    const nome = campoNome.value.trim().replace(/\s+/g, " ");
    const telefone = somenteDigitos(campoTelefone.value);
    const clientes = lerLista(CHAVE_CLIENTES);

    const nomeInvalido = nome.length < 2 || nome.length > 80;
    const telefoneInvalido = telefone.length < 10 || telefone.length > 11;
    const telefoneRepetido = !telefoneInvalido && clientes.some(function (c) { return c.telefone === telefone; });

    if (nomeInvalido) erros.push("Informe o nome do cliente (de 2 a 80 caracteres).");
    if (telefoneInvalido) erros.push("Informe o telefone com DDD, por exemplo (98) 98765-4321.");
    if (telefoneRepetido) erros.push("Já existe um cliente com esse telefone.");

    marcarCampo(campoNome, nomeInvalido);
    marcarCampo(campoTelefone, telefoneInvalido || telefoneRepetido);

    if (erros.length > 0) {
      mostrarErros(areaMensagem, erros);
      const primeiroInvalido = formulario.querySelector("[aria-invalid='true']");
      if (primeiroInvalido) primeiroInvalido.focus();
      return;
    }

    clientes.push({
      id: gerarId(),
      nome: nome,
      telefone: telefone,
      criadoEm: new Date().toISOString()
    });
    salvarLista(CHAVE_CLIENTES, clientes);

    formulario.reset();
    mostrarMensagem(areaMensagem, "Cliente " + nome + " cadastrado.", "sucesso");
    campoNome.focus();
    desenhar();
  });

  desenhar();
}

/* ---------- 7. Início: cada página chama a sua função ---------- */

document.addEventListener("DOMContentLoaded", function () {
  const pagina = document.body.dataset.pagina;
  if (pagina === "agenda") iniciarAgenda();
  if (pagina === "novo") iniciarNovoHorario();
  if (pagina === "clientes") iniciarClientes();
});
