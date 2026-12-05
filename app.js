/* =========================================================
   Agenda Fácil · app.js
   Toda a lógica do sistema. Os dados ficam no localStorage
   do navegador (nada é enviado para servidores).

   Essenciais:  RF01 cadastrar cliente · RF02 listar clientes
                RF03 agendar atendimento · RF04 ver a agenda do dia
                RF05 cancelar atendimento · RF06 confirmar atendimento
   Importantes: cadastrar serviços (nome, duração e preço),
                vários serviços por agendamento, horário de
                funcionamento, ausências, excluir cliente, backup.
   ========================================================= */

"use strict";

/* ---------- 1. Armazenamento (localStorage) ---------- */

const CHAVE_CLIENTES = "agendaFacil.clientes";
const CHAVE_ATENDIMENTOS = "agendaFacil.atendimentos";
const CHAVE_SERVICOS = "agendaFacil.servicos";
const CHAVE_HORARIOS = "agendaFacil.horarios";
const CHAVE_AUSENCIAS = "agendaFacil.ausencias";
const CHAVE_AVISO = "agendaFacil.aviso";

const DIAS_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

// Horário padrão, usado até a profissional salvar o dela: segunda a sábado, 08:00 às 18:00.
const HORARIOS_PADRAO = [
  { atende: false, inicio: "08:00", fim: "18:00" },
  { atende: true, inicio: "08:00", fim: "18:00" },
  { atende: true, inicio: "08:00", fim: "18:00" },
  { atende: true, inicio: "08:00", fim: "18:00" },
  { atende: true, inicio: "08:00", fim: "18:00" },
  { atende: true, inicio: "08:00", fim: "18:00" },
  { atende: true, inicio: "08:00", fim: "18:00" }
];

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

function lerHorarios() {
  const lista = lerLista(CHAVE_HORARIOS);
  return lista.length === 7 ? lista : HORARIOS_PADRAO.map(function (h) { return Object.assign({}, h); });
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

function avisarArmazenamentoIndisponivel(areaMensagem) {
  mostrarMensagem(areaMensagem, "Não foi possível acessar os dados salvos neste navegador. Saia do modo privado ou libere o armazenamento do site e recarregue a página.", "erro");
}

function gerarId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---------- 2. Funções de apoio (datas, horas, valores) ---------- */

function formatarISO(data) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return data.getFullYear() + "-" + mes + "-" + dia;
}

// Data de hoje no formato do input date: AAAA-MM-DD (no fuso do usuário).
function hojeISO() {
  return formatarISO(new Date());
}

function dataValida(iso) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(new Date(iso + "T00:00").getTime());
}

function somarDias(iso, quantidade) {
  const data = new Date(iso + "T00:00");
  data.setDate(data.getDate() + quantidade);
  return formatarISO(data);
}

function diaDaSemana(iso) {
  return new Date(iso + "T00:00").getDay();
}

// "2026-11-30" -> "segunda-feira, 30/11"
function formatarDataLonga(iso) {
  const data = new Date(iso + "T00:00");
  return data.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
}

// "2026-11-30" -> "30/11/2026"
function formatarDataCurta(iso) {
  const partes = iso.split("-");
  return partes[2] + "/" + partes[1] + "/" + partes[0];
}

// "14:30" -> 870 (minutos desde a meia-noite)
function paraMinutos(hora) {
  const partes = hora.split(":");
  return Number(partes[0]) * 60 + Number(partes[1]);
}

// 870 -> "14:30"
function paraHora(minutos) {
  const h = String(Math.floor(minutos / 60)).padStart(2, "0");
  const m = String(minutos % 60).padStart(2, "0");
  return h + ":" + m;
}

// 80 -> "1h20" ; 40 -> "40 min"
function formatarDuracao(minutos) {
  if (minutos < 60) return minutos + " min";
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h + "h" + (m > 0 ? String(m).padStart(2, "0") : "");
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

// Duração e horário de término de um atendimento (atendimentos antigos, sem duração, contam 30 min).
function duracaoDe(atendimento) {
  return typeof atendimento.duracao === "number" && atendimento.duracao > 0 ? atendimento.duracao : 30;
}

function fimDe(atendimento) {
  return paraMinutos(atendimento.hora) + duracaoDe(atendimento);
}

// Procura uma ausência cadastrada que cubra a data.
function ausenciaNaData(data) {
  return lerLista(CHAVE_AUSENCIAS).find(function (a) { return a.inicio <= data && data <= a.fim; });
}

/* ---------- 3. Mensagens na tela ---------- */

function mostrarMensagem(area, texto, tipo) {
  area.className = "mensagem mensagem-" + tipo;
  area.textContent = texto;
}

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

// Mostra os erros e leva o foco ao primeiro campo inválido. Devolve true se havia erro.
function tratarErros(formulario, areaMensagem, erros) {
  if (erros.length === 0) return false;
  mostrarErros(areaMensagem, erros);
  const primeiroInvalido = formulario.querySelector("[aria-invalid='true']");
  if (primeiroInvalido) primeiroInvalido.focus();
  return true;
}

// Quando a pessoa corrige um campo, tira a marca vermelha dele.
// Se não sobrar nenhum campo com erro, some também a caixa de erros.
function limparErrosAoCorrigir(formulario, areaMensagem) {
  function aoMudar(evento) {
    const campo = evento.target;
    if (campo.getAttribute("aria-invalid") !== "true") return;
    campo.removeAttribute("aria-invalid");
    const aindaComErro = formulario.querySelector("[aria-invalid='true']");
    if (!aindaComErro && areaMensagem.classList.contains("mensagem-erro")) {
      limparMensagem(areaMensagem);
    }
  }
  formulario.addEventListener("input", aoMudar);
  formulario.addEventListener("change", aoMudar);
}

function criarBotao(texto, classe, rotuloAcessivel, aoClicar) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = classe;
  botao.textContent = texto;
  if (rotuloAcessivel) botao.setAttribute("aria-label", rotuloAcessivel);
  botao.addEventListener("click", aoClicar);
  return botao;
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
    avisarArmazenamentoIndisponivel(areaMensagem);
    return;
  }

  // Data mostrada: vem do endereço (?data=AAAA-MM-DD) ou é hoje.
  const parametros = new URLSearchParams(window.location.search);
  let dataAtual = parametros.get("data");
  if (!dataAtual || !dataValida(dataAtual)) dataAtual = hojeISO();

  exibirAvisoGuardado(areaMensagem);

  function trocarDia(novaData) {
    dataAtual = novaData;
    // Aberto direto do computador (file://), o Chrome bloqueia a troca do endereço; ignoramos.
    try {
      history.replaceState(null, "", "?data=" + dataAtual);
    } catch (erro) {
      // sem problema: o dia continua mudando na tela
    }
    limparMensagem(areaMensagem);
    desenhar();
  }

  document.getElementById("dia-anterior").addEventListener("click", function () { trocarDia(somarDias(dataAtual, -1)); });
  document.getElementById("dia-hoje").addEventListener("click", function () { trocarDia(hojeISO()); });
  document.getElementById("dia-seguinte").addEventListener("click", function () { trocarDia(somarDias(dataAtual, 1)); });
  campoBusca.addEventListener("input", desenhar);

  function mudarStatus(id, novoStatus) {
    const atendimentos = lerLista(CHAVE_ATENDIMENTOS);
    const atendimento = atendimentos.find(function (a) { return a.id === id; });
    if (!atendimento) return;
    atendimento.status = novoStatus;
    salvarLista(CHAVE_ATENDIMENTOS, atendimentos);
  }

  // RF06: confirmar atendimento
  function confirmar(id, nomeCliente, hora) {
    mudarStatus(id, "confirmado");
    mostrarMensagem(areaMensagem, "Atendimento de " + nomeCliente + " às " + hora + " confirmado.", "sucesso");
    desenhar();
  }

  // RF05: cancelar atendimento (pede confirmação antes, para evitar engano)
  function cancelar(id, nomeCliente, hora) {
    if (!window.confirm("Cancelar o atendimento de " + nomeCliente + " às " + hora + "?")) return;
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
    hora.textContent = atendimento.hora + "–" + paraHora(fimDe(atendimento));

    const info = document.createElement("div");
    info.className = "info";
    const nome = document.createElement("h3");
    nome.textContent = nomeCliente;
    const detalhe = document.createElement("p");
    detalhe.textContent = atendimento.servico + " · " + formatarDuracao(duracaoDe(atendimento)) + " · " +
      formatarMoeda(atendimento.valor) + (cliente ? " · " + mascararTelefone(cliente.telefone) : "");
    info.appendChild(nome);
    info.appendChild(detalhe);

    const status = document.createElement("span");
    const nomesStatus = { aguardando: "Aguardando", confirmado: "Confirmado", cancelado: "Cancelado" };
    status.className = "status status-" + atendimento.status;
    status.textContent = nomesStatus[atendimento.status];

    const acoes = document.createElement("div");
    acoes.className = "acoes-item";
    if (atendimento.status === "aguardando") {
      acoes.appendChild(criarBotao("Confirmar", "botao botao-secundario botao-pequeno",
        "Confirmar atendimento de " + nomeCliente + " às " + atendimento.hora,
        function () { confirmar(atendimento.id, nomeCliente, atendimento.hora); }));
    }
    if (atendimento.status !== "cancelado") {
      acoes.appendChild(criarBotao("Cancelar", "botao botao-perigo botao-pequeno",
        "Cancelar atendimento de " + nomeCliente + " às " + atendimento.hora,
        function () { cancelar(atendimento.id, nomeCliente, atendimento.hora); }));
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

    // Estado vazio (mostra o motivo quando o dia está fechado ou há ausência)
    if (visiveis.length === 0) {
      areaVazio.hidden = false;
      const ausencia = ausenciaNaData(dataAtual);
      const horario = lerHorarios()[diaDaSemana(dataAtual)];
      if (doDia.length > 0) {
        textoVazio.textContent = "Nenhum atendimento encontrado para “" + campoBusca.value.trim() + "”.";
      } else if (ausencia) {
        textoVazio.textContent = "Ausência marcada neste dia" + (ausencia.motivo ? " (" + ausencia.motivo + ")" : "") + ". Não há atendimentos.";
      } else if (!horario.atende) {
        textoVazio.textContent = "Você não atende nesse dia da semana (" + DIAS_SEMANA[diaDaSemana(dataAtual)] + "). Não há atendimentos.";
      } else {
        textoVazio.textContent = "Nenhum atendimento marcado para " + formatarDataLonga(dataAtual) + ".";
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
  const grupoServicos = document.getElementById("lista-servicos");
  const resumoServicos = document.getElementById("resumo-servicos");
  const campoData = document.getElementById("data");
  const campoHora = document.getElementById("hora");
  const botaoSalvar = document.getElementById("botao-salvar");

  if (!armazenamentoDisponivel()) {
    avisarArmazenamentoIndisponivel(areaMensagem);
    botaoSalvar.disabled = true;
    return;
  }

  const parametros = new URLSearchParams(window.location.search);
  const dataSugerida = parametros.get("data");
  const clienteSugerido = parametros.get("cliente");

  campoData.min = hojeISO();
  campoData.value = dataSugerida && dataValida(dataSugerida) && dataSugerida >= hojeISO() ? dataSugerida : hojeISO();

  const clientes = lerLista(CHAVE_CLIENTES).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
  const servicos = lerLista(CHAVE_SERVICOS).sort(function (a, b) { return a.nome.localeCompare(b.nome); });

  // Sem cliente ou sem serviço não dá para agendar: avisa e leva ao cadastro.
  const faltando = [];
  if (clientes.length === 0) faltando.push({ texto: "um cliente", link: "clientes.html", rotulo: "Ir para Clientes" });
  if (servicos.length === 0) faltando.push({ texto: "um serviço", link: "servicos.html", rotulo: "Ir para Serviços" });
  if (faltando.length > 0) {
    mostrarMensagem(areaMensagem, "Para agendar, cadastre antes " + faltando.map(function (f) { return f.texto; }).join(" e ") + ".", "aviso");
    faltando.forEach(function (f) {
      const link = document.createElement("a");
      link.href = f.link;
      link.textContent = f.rotulo;
      areaMensagem.appendChild(document.createTextNode(" "));
      areaMensagem.appendChild(link);
    });
    botaoSalvar.disabled = true;
  }

  clientes.forEach(function (cliente) {
    const opcao = document.createElement("option");
    opcao.value = cliente.id;
    opcao.textContent = cliente.nome;
    if (cliente.id === clienteSugerido) opcao.selected = true;
    campoCliente.appendChild(opcao);
  });

  // Uma caixa de marcar para cada serviço cadastrado
  servicos.forEach(function (servico) {
    const linha = document.createElement("div");
    linha.className = "opcao-servico";
    const caixa = document.createElement("input");
    caixa.type = "checkbox";
    caixa.id = "servico-" + servico.id;
    caixa.value = servico.id;
    caixa.name = "servicos";
    const rotulo = document.createElement("label");
    rotulo.htmlFor = caixa.id;
    rotulo.textContent = servico.nome + " · " + formatarDuracao(servico.duracao) + " · " + formatarMoeda(servico.preco);
    linha.appendChild(caixa);
    linha.appendChild(rotulo);
    grupoServicos.appendChild(linha);
  });

  function servicosMarcados() {
    const ids = Array.from(grupoServicos.querySelectorAll("input:checked")).map(function (c) { return c.value; });
    return servicos.filter(function (s) { return ids.includes(s.id); });
  }

  // Mostra na hora o total, a duração e o horário de término
  function atualizarResumo() {
    const marcados = servicosMarcados();
    if (marcados.length === 0) {
      resumoServicos.textContent = "Nenhum serviço escolhido.";
      return;
    }
    const total = marcados.reduce(function (s, x) { return s + x.preco; }, 0);
    const duracao = marcados.reduce(function (s, x) { return s + x.duracao; }, 0);
    let texto = "Total: " + formatarMoeda(total) + " · duração: " + formatarDuracao(duracao);
    if (/^\d{2}:\d{2}$/.test(campoHora.value)) texto += " · termina às " + paraHora(paraMinutos(campoHora.value) + duracao);
    resumoServicos.textContent = texto;
  }

  grupoServicos.addEventListener("change", function () {
    grupoServicos.removeAttribute("aria-invalid");
    atualizarResumo();
  });
  campoHora.addEventListener("input", atualizarResumo);
  atualizarResumo();
  limparErrosAoCorrigir(formulario, areaMensagem);

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    const erros = [];

    const clienteId = campoCliente.value;
    const marcados = servicosMarcados();
    const data = campoData.value;
    const hora = campoHora.value;

    const clienteInvalido = clienteId === "";
    const servicosInvalidos = marcados.length === 0;
    const dataInvalida = !dataValida(data) || data < hojeISO();
    const horaInvalida = !/^\d{2}:\d{2}$/.test(hora);

    if (clienteInvalido) erros.push("Escolha o cliente.");
    if (servicosInvalidos) erros.push("Escolha pelo menos um serviço.");
    if (dataInvalida) erros.push("Escolha uma data de hoje em diante.");
    if (horaInvalida) erros.push("Informe o horário de início.");

    const duracao = marcados.reduce(function (s, x) { return s + x.duracao; }, 0);
    const valor = Math.round(marcados.reduce(function (s, x) { return s + x.preco; }, 0) * 100) / 100;
    const atendimentos = lerLista(CHAVE_ATENDIMENTOS);
    let problemaAgenda = false;

    // Regras da agenda: dia de atendimento, ausência, horário de funcionamento e conflito
    if (!dataInvalida && !horaInvalida && !servicosInvalidos) {
      const inicio = paraMinutos(hora);
      const fim = inicio + duracao;
      const horario = lerHorarios()[diaDaSemana(data)];
      const ausencia = ausenciaNaData(data);

      if (ausencia) {
        erros.push("Você marcou ausência nesse dia" + (ausencia.motivo ? " (" + ausencia.motivo + ")" : "") + ". Escolha outra data.");
        problemaAgenda = true;
      } else if (!horario.atende) {
        erros.push("Você não atende nesse dia da semana (" + DIAS_SEMANA[diaDaSemana(data)] + "). Escolha outra data.");
        problemaAgenda = true;
      } else if (inicio < paraMinutos(horario.inicio) || fim > paraMinutos(horario.fim)) {
        erros.push("O atendimento vai das " + hora + " às " + paraHora(fim) + ", fora do seu horário nesse dia (" +
          horario.inicio + " às " + horario.fim + ").");
        problemaAgenda = true;
      } else {
        const conflito = atendimentos.find(function (a) {
          return a.data === data && a.status !== "cancelado" &&
            inicio < fimDe(a) && paraMinutos(a.hora) < fim;
        });
        if (conflito) {
          erros.push("Esse horário (" + hora + " às " + paraHora(fim) + ") bate com outro atendimento, das " +
            conflito.hora + " às " + paraHora(fimDe(conflito)) + ". Escolha outro horário.");
          problemaAgenda = true;
        }
      }
    }

    marcarCampo(campoCliente, clienteInvalido);
    marcarCampo(grupoServicos, servicosInvalidos);
    marcarCampo(campoData, dataInvalida);
    marcarCampo(campoHora, horaInvalida || problemaAgenda);

    if (tratarErros(formulario, areaMensagem, erros)) return;

    atendimentos.push({
      id: gerarId(),
      clienteId: clienteId,
      // Guarda uma cópia dos serviços: se o preço mudar depois, o agendamento não muda.
      servicos: marcados.map(function (s) { return { nome: s.nome, duracao: s.duracao, preco: s.preco }; }),
      servico: marcados.map(function (s) { return s.nome; }).join(" + "),
      duracao: duracao,
      valor: valor,
      data: data,
      hora: hora,
      status: "aguardando",
      criadoEm: new Date().toISOString()
    });
    salvarLista(CHAVE_ATENDIMENTOS, atendimentos);

    const nomeCliente = campoCliente.options[campoCliente.selectedIndex].textContent;
    guardarAviso("Horário de " + nomeCliente + " agendado para " + formatarDataLonga(data) + ", das " + hora +
      " às " + paraHora(paraMinutos(hora) + duracao) + " (" + formatarMoeda(valor) + ").");
    window.location.href = "index.html?data=" + data;
  });
}

/* ---------- 6. Tela Clientes (clientes.html) · RF01, RF02 e excluir cliente ---------- */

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
    avisarArmazenamentoIndisponivel(areaMensagem);
    botaoSalvar.disabled = true;
    return;
  }

  // Exclui o cliente e todos os atendimentos dele (direito de exclusão, LGPD)
  function excluir(cliente) {
    const certeza = window.confirm("Excluir " + cliente.nome + " e todos os atendimentos dele(a)? Essa ação não pode ser desfeita.");
    if (!certeza) return;
    salvarLista(CHAVE_CLIENTES, lerLista(CHAVE_CLIENTES).filter(function (c) { return c.id !== cliente.id; }));
    salvarLista(CHAVE_ATENDIMENTOS, lerLista(CHAVE_ATENDIMENTOS).filter(function (a) { return a.clienteId !== cliente.id; }));
    mostrarMensagem(areaMensagem, "Cliente " + cliente.nome + " e os atendimentos dele(a) foram excluídos.", "sucesso");
    desenhar();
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
      acoes.appendChild(criarBotao("Excluir", "botao botao-perigo botao-pequeno", "Excluir " + cliente.nome,
        function () { excluir(cliente); }));

      item.appendChild(info);
      item.appendChild(acoes);
      lista.appendChild(item);
    });

    areaVazio.hidden = clientes.length > 0;
  }

  limparErrosAoCorrigir(formulario, areaMensagem);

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

    if (tratarErros(formulario, areaMensagem, erros)) return;

    clientes.push({ id: gerarId(), nome: nome, telefone: telefone, criadoEm: new Date().toISOString() });
    salvarLista(CHAVE_CLIENTES, clientes);

    formulario.reset();
    mostrarMensagem(areaMensagem, "Cliente " + nome + " cadastrado.", "sucesso");
    campoNome.focus();
    desenhar();
  });

  desenhar();
}

/* ---------- 7. Tela Serviços (servicos.html) · cadastrar serviço ---------- */

function iniciarServicos() {
  const formulario = document.getElementById("form-servico");
  const areaMensagem = document.getElementById("mensagem");
  const campoNome = document.getElementById("nome-servico");
  const campoDuracao = document.getElementById("duracao");
  const campoPreco = document.getElementById("preco");
  const lista = document.getElementById("lista-servicos");
  const areaVazio = document.getElementById("estado-vazio");
  const contador = document.getElementById("contador-servicos");
  const botaoSalvar = document.getElementById("botao-salvar");

  if (!armazenamentoDisponivel()) {
    avisarArmazenamentoIndisponivel(areaMensagem);
    botaoSalvar.disabled = true;
    return;
  }

  function excluir(servico) {
    if (!window.confirm("Excluir o serviço " + servico.nome + "? Os atendimentos já marcados não mudam.")) return;
    salvarLista(CHAVE_SERVICOS, lerLista(CHAVE_SERVICOS).filter(function (s) { return s.id !== servico.id; }));
    mostrarMensagem(areaMensagem, "Serviço " + servico.nome + " excluído.", "sucesso");
    desenhar();
  }

  function desenhar() {
    const servicos = lerLista(CHAVE_SERVICOS).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    contador.textContent = "(" + servicos.length + ")";
    lista.textContent = "";

    servicos.forEach(function (servico) {
      const item = document.createElement("li");
      item.className = "item";
      const info = document.createElement("div");
      info.className = "info";
      const nome = document.createElement("h3");
      nome.textContent = servico.nome;
      const detalhe = document.createElement("p");
      detalhe.textContent = formatarDuracao(servico.duracao) + " · " + formatarMoeda(servico.preco);
      info.appendChild(nome);
      info.appendChild(detalhe);

      const acoes = document.createElement("div");
      acoes.className = "acoes-item";
      acoes.appendChild(criarBotao("Excluir", "botao botao-perigo botao-pequeno", "Excluir o serviço " + servico.nome,
        function () { excluir(servico); }));

      item.appendChild(info);
      item.appendChild(acoes);
      lista.appendChild(item);
    });

    areaVazio.hidden = servicos.length > 0;
  }

  limparErrosAoCorrigir(formulario, areaMensagem);

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    const erros = [];

    const nome = campoNome.value.trim().replace(/\s+/g, " ");
    const duracao = Number(campoDuracao.value);
    const preco = validarValor(campoPreco.value);
    const servicos = lerLista(CHAVE_SERVICOS);

    const nomeInvalido = nome.length < 2 || nome.length > 60;
    const nomeRepetido = !nomeInvalido && servicos.some(function (s) { return s.nome.toLowerCase() === nome.toLowerCase(); });
    const duracaoInvalida = !Number.isInteger(duracao) || duracao < 5 || duracao > 600;
    const precoInvalido = preco === null;

    if (nomeInvalido) erros.push("Informe o nome do serviço (de 2 a 60 caracteres).");
    if (nomeRepetido) erros.push("Já existe um serviço com esse nome.");
    if (duracaoInvalida) erros.push("Informe a duração em minutos, de 5 a 600 (ex.: 40).");
    if (precoInvalido) erros.push("Informe um preço maior que zero, por exemplo 35,00.");

    marcarCampo(campoNome, nomeInvalido || nomeRepetido);
    marcarCampo(campoDuracao, duracaoInvalida);
    marcarCampo(campoPreco, precoInvalido);

    if (tratarErros(formulario, areaMensagem, erros)) return;

    servicos.push({ id: gerarId(), nome: nome, duracao: duracao, preco: preco });
    salvarLista(CHAVE_SERVICOS, servicos);

    formulario.reset();
    mostrarMensagem(areaMensagem, "Serviço " + nome + " cadastrado.", "sucesso");
    campoNome.focus();
    desenhar();
  });

  desenhar();
}

/* ---------- 8. Tela Configurações (configuracoes.html) ---------- */
/* Horário de funcionamento, ausências/férias e backup dos dados */

function iniciarConfiguracoes() {
  const areaMensagem = document.getElementById("mensagem");
  const formHorarios = document.getElementById("form-horarios");
  const tabelaDias = document.getElementById("dias-semana");
  const formAusencia = document.getElementById("form-ausencia");
  const campoInicio = document.getElementById("ausencia-inicio");
  const campoFim = document.getElementById("ausencia-fim");
  const campoMotivo = document.getElementById("ausencia-motivo");
  const listaAusencias = document.getElementById("lista-ausencias");
  const vazioAusencias = document.getElementById("ausencias-vazio");
  const botaoExportar = document.getElementById("botao-exportar");
  const campoArquivo = document.getElementById("arquivo-backup");
  const botaoImportar = document.getElementById("botao-importar");

  if (!armazenamentoDisponivel()) {
    avisarArmazenamentoIndisponivel(areaMensagem);
    return;
  }

  // ----- Horário de funcionamento: uma linha por dia da semana -----
  const horarios = lerHorarios();
  const ordem = [1, 2, 3, 4, 5, 6, 0]; // começa na segunda-feira

  ordem.forEach(function (dia) {
    const linha = document.createElement("tr");

    const celulaDia = document.createElement("th");
    celulaDia.scope = "row";
    celulaDia.textContent = DIAS_SEMANA[dia];

    const celulaAtende = document.createElement("td");
    const caixa = document.createElement("input");
    caixa.type = "checkbox";
    caixa.id = "atende-" + dia;
    caixa.checked = horarios[dia].atende;
    const rotuloCaixa = document.createElement("label");
    rotuloCaixa.htmlFor = caixa.id;
    rotuloCaixa.textContent = " Atende";
    celulaAtende.appendChild(caixa);
    celulaAtende.appendChild(rotuloCaixa);

    function campoHora(sufixo, valor, rotulo) {
      const celula = document.createElement("td");
      const campo = document.createElement("input");
      campo.type = "time";
      campo.id = sufixo + "-" + dia;
      campo.value = valor;
      campo.setAttribute("aria-label", rotulo + " de " + DIAS_SEMANA[dia]);
      celula.appendChild(campo);
      return celula;
    }

    linha.appendChild(celulaDia);
    linha.appendChild(celulaAtende);
    linha.appendChild(campoHora("inicio", horarios[dia].inicio, "Início"));
    linha.appendChild(campoHora("fim", horarios[dia].fim, "Fim"));
    tabelaDias.appendChild(linha);
  });

  limparErrosAoCorrigir(formHorarios, areaMensagem);

  formHorarios.addEventListener("submit", function (evento) {
    evento.preventDefault();
    const erros = [];
    const novos = [];

    for (let dia = 0; dia < 7; dia++) {
      const atende = document.getElementById("atende-" + dia).checked;
      const campoIni = document.getElementById("inicio-" + dia);
      const campoFi = document.getElementById("fim-" + dia);
      const invalido = atende && (campoIni.value === "" || campoFi.value === "" || campoIni.value >= campoFi.value);
      if (invalido) erros.push((dia === 0 || dia === 6 ? "No " : "Na ") + DIAS_SEMANA[dia] + ", o início precisa ser antes do fim.");
      marcarCampo(campoIni, invalido);
      marcarCampo(campoFi, invalido);
      novos.push({ atende: atende, inicio: campoIni.value || "08:00", fim: campoFi.value || "18:00" });
    }

    if (tratarErros(formHorarios, areaMensagem, erros)) return;
    salvarLista(CHAVE_HORARIOS, novos);
    mostrarMensagem(areaMensagem, "Horário de funcionamento salvo. Os novos agendamentos já seguem esse horário.", "sucesso");
  });

  // ----- Ausências e férias -----
  function desenharAusencias() {
    const ausencias = lerLista(CHAVE_AUSENCIAS).sort(function (a, b) { return a.inicio.localeCompare(b.inicio); });
    listaAusencias.textContent = "";

    ausencias.forEach(function (ausencia) {
      const item = document.createElement("li");
      item.className = "item";
      const info = document.createElement("div");
      info.className = "info";
      const periodo = document.createElement("h3");
      periodo.textContent = ausencia.inicio === ausencia.fim
        ? formatarDataCurta(ausencia.inicio)
        : formatarDataCurta(ausencia.inicio) + " a " + formatarDataCurta(ausencia.fim);
      const motivo = document.createElement("p");
      motivo.textContent = ausencia.motivo || "Sem motivo informado";
      info.appendChild(periodo);
      info.appendChild(motivo);

      const acoes = document.createElement("div");
      acoes.className = "acoes-item";
      acoes.appendChild(criarBotao("Remover", "botao botao-perigo botao-pequeno", "Remover ausência de " + periodo.textContent,
        function () {
          salvarLista(CHAVE_AUSENCIAS, lerLista(CHAVE_AUSENCIAS).filter(function (a) { return a.id !== ausencia.id; }));
          mostrarMensagem(areaMensagem, "Ausência removida.", "sucesso");
          desenharAusencias();
        }));

      item.appendChild(info);
      item.appendChild(acoes);
      listaAusencias.appendChild(item);
    });

    vazioAusencias.hidden = ausencias.length > 0;
  }

  limparErrosAoCorrigir(formAusencia, areaMensagem);

  formAusencia.addEventListener("submit", function (evento) {
    evento.preventDefault();
    const erros = [];
    const inicio = campoInicio.value;
    const fim = campoFim.value || inicio;
    const motivo = campoMotivo.value.trim().slice(0, 60);

    const inicioInvalido = !dataValida(inicio);
    const fimInvalido = !inicioInvalido && (!dataValida(fim) || fim < inicio);
    if (inicioInvalido) erros.push("Informe a data de início da ausência.");
    if (fimInvalido) erros.push("A data final precisa ser igual ou depois da inicial.");
    marcarCampo(campoInicio, inicioInvalido);
    marcarCampo(campoFim, fimInvalido);

    if (tratarErros(formAusencia, areaMensagem, erros)) return;

    const ausencias = lerLista(CHAVE_AUSENCIAS);
    ausencias.push({ id: gerarId(), inicio: inicio, fim: fim, motivo: motivo });
    salvarLista(CHAVE_AUSENCIAS, ausencias);

    // Avisa se já havia atendimentos marcados no período (eles não são apagados)
    const marcados = lerLista(CHAVE_ATENDIMENTOS).filter(function (a) {
      return a.status !== "cancelado" && a.data >= inicio && a.data <= fim;
    }).length;
    formAusencia.reset();
    mostrarMensagem(areaMensagem, "Ausência cadastrada." + (marcados > 0
      ? " Atenção: há " + marcados + " atendimento(s) já marcado(s) nesse período. Confira na Agenda e cancele se precisar."
      : ""), marcados > 0 ? "aviso" : "sucesso");
    desenharAusencias();
  });

  desenharAusencias();

  // ----- Backup: exportar e importar todos os dados -----
  botaoExportar.addEventListener("click", function () {
    const dados = {
      app: "agenda-facil",
      versao: 1,
      exportadoEm: new Date().toISOString(),
      clientes: lerLista(CHAVE_CLIENTES),
      servicos: lerLista(CHAVE_SERVICOS),
      atendimentos: lerLista(CHAVE_ATENDIMENTOS),
      horarios: lerHorarios(),
      ausencias: lerLista(CHAVE_AUSENCIAS)
    };
    const arquivo = new Blob([JSON.stringify(dados, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(arquivo);
    link.download = "agenda-facil-backup-" + hojeISO() + ".json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
    mostrarMensagem(areaMensagem, "Backup baixado. O arquivo tem nome e telefone dos seus clientes: guarde em local seguro e não compartilhe.", "aviso");
  });

  function listaValida(lista, campos) {
    return Array.isArray(lista) && lista.every(function (item) {
      return item && typeof item === "object" && campos.every(function (c) { return c in item; });
    });
  }

  botaoImportar.addEventListener("click", function () {
    const arquivo = campoArquivo.files[0];
    if (!arquivo) {
      mostrarMensagem(areaMensagem, "Escolha o arquivo de backup (.json) antes de importar.", "erro");
      campoArquivo.focus();
      return;
    }
    if (arquivo.size > 5 * 1024 * 1024) {
      mostrarMensagem(areaMensagem, "Arquivo grande demais para ser um backup da Agenda Fácil.", "erro");
      return;
    }

    arquivo.text().then(function (texto) {
      let dados;
      try {
        dados = JSON.parse(texto);
      } catch (erro) {
        mostrarMensagem(areaMensagem, "Esse arquivo não é um backup válido (não é um JSON). Nada foi alterado.", "erro");
        return;
      }

      const valido = dados && dados.app === "agenda-facil" &&
        listaValida(dados.clientes, ["id", "nome", "telefone"]) &&
        listaValida(dados.servicos, ["id", "nome", "duracao", "preco"]) &&
        listaValida(dados.atendimentos, ["id", "clienteId", "servico", "data", "hora", "valor", "status"]) &&
        listaValida(dados.horarios, ["atende", "inicio", "fim"]) && dados.horarios.length === 7 &&
        listaValida(dados.ausencias, ["id", "inicio", "fim"]);

      if (!valido) {
        mostrarMensagem(areaMensagem, "Esse arquivo não é um backup da Agenda Fácil ou está incompleto. Nada foi alterado.", "erro");
        return;
      }

      if (!window.confirm("Importar o backup vai SUBSTITUIR todos os dados atuais deste navegador. Continuar?")) return;

      salvarLista(CHAVE_CLIENTES, dados.clientes);
      salvarLista(CHAVE_SERVICOS, dados.servicos);
      salvarLista(CHAVE_ATENDIMENTOS, dados.atendimentos);
      salvarLista(CHAVE_HORARIOS, dados.horarios);
      salvarLista(CHAVE_AUSENCIAS, dados.ausencias);
      guardarAviso("Backup importado: " + dados.clientes.length + " cliente(s), " + dados.servicos.length +
        " serviço(s) e " + dados.atendimentos.length + " atendimento(s).");
      window.location.reload();
    });
  });

  exibirAvisoGuardado(areaMensagem);
}

/* ---------- 9. Início: cada página chama a sua função ---------- */

document.addEventListener("DOMContentLoaded", function () {
  const pagina = document.body.dataset.pagina;
  if (pagina === "agenda") iniciarAgenda();
  if (pagina === "novo") iniciarNovoHorario();
  if (pagina === "clientes") iniciarClientes();
  if (pagina === "servicos") iniciarServicos();
  if (pagina === "configuracoes") iniciarConfiguracoes();
});
