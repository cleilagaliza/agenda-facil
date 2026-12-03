# Agenda Fácil

Agenda de atendimentos para profissionais autônomos (manicure, personal, aulas particulares e outros).
Projeto da disciplina **Desenvolvimento de Sistemas Web (EECP0036)** · UFMA · Turma 24N12 · 2026.2 · Prof. Renan Sousa Freire.

**Autora:** Cleila Monteiro

## O problema

Profissionais autônomos costumam marcar horários pelo WhatsApp e anotar num caderno.
Com isso, acontecem horários duplicados, esquecimentos e falta de controle do quanto vão receber no dia.

## O que o sistema faz (sprint 3)

Nesta sprint, 4 dos 6 requisitos essenciais estão funcionando (meta da S3: 60%).


| RF | Descrição | Tela | Situação |
|----|-----------|------|----------|
| RF01 | Cadastrar cliente (nome e telefone) | Clientes | funcionando |
| RF02 | Listar clientes cadastrados | Clientes | entrega final |
| RF03 | Agendar atendimento (cliente, serviço, data, horário e valor) | Novo horário | funcionando |
| RF04 | Ver a agenda do dia, com resumo e busca | Agenda | funcionando |
| RF05 | Cancelar atendimento, com confirmação | Agenda | funcionando |
| RF06 | Confirmar atendimento | Agenda | entrega final |

Validações: campos obrigatórios, telefone com DDD, telefone repetido, valor maior que zero,
data passada e dois atendimentos no mesmo dia e horário.

## Como usar

1. Baixe ou clone este repositório.
2. Abra o arquivo `index.html` no navegador (Chrome, Edge ou Firefox).
3. Cadastre um cliente em **Clientes** e depois agende um horário em **Novo horário**.

Não é preciso instalar nada.

## Tecnologias e onde ficam os dados

- HTML, CSS e JavaScript puro, sem bibliotecas.
- Os dados ficam no **localStorage** do navegador. Nada é enviado para servidores.

## Segurança e privacidade

- Todo dado digitado é exibido com `textContent`, nunca com `innerHTML`, o que evita a execução de código injetado (XSS).
- Na lista, o telefone aparece mascarado: só o DDD e os 4 últimos dígitos.
- Nenhuma chave ou senha no repositório.
- Se os dados salvos estiverem corrompidos, o sistema não trava: começa com a lista vazia.

## Acessibilidade

- Cada campo tem um `label` ligado.
- Navegação completa pelo teclado, com foco visível.
- Cores com contraste de pelo menos 4,5:1.
- Mensagens de sucesso e erro anunciadas para leitores de tela (`aria-live`).
- Funciona em tela de celular e de computador.

## Estrutura dos arquivos

```
index.html     tela Agenda do dia
novo.html      tela Novo horário
clientes.html  tela Clientes
estilo.css     visual de todas as telas
app.js         toda a lógica do sistema
```

## Uso de IA

Usei o Claude (Anthropic) para gerar a primeira versão do código e deste README.
Revisei, testei cada requisito no navegador e ajustei o que foi necessário.
