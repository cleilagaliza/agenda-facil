# Agenda Fácil

Agenda de atendimentos para profissionais autônomos (manicure, cabeleireira, personal, aulas particulares e outros).
Projeto da disciplina **Desenvolvimento de Sistemas Web (EECP0036)** · UFMA · Turma 24N12 · 2026.2 · Prof. Renan Sousa Freire.

**Autora:** Cleila Monteiro Dutra Galiza

## O problema

Profissionais autônomos costumam marcar horários pelo WhatsApp e anotar num caderno.
Com isso, acontecem horários duplicados, esquecimentos e falta de controle do quanto vão receber no dia.

## Quem usa

A própria profissional (dona do negócio), no celular ou no computador. O cliente não acessa o sistema nesta versão.

## O que o sistema faz (versão 1.0, entrega final)

Os 6 requisitos essenciais estão funcionando (100%).

| RF | Descrição | Tela | Prioridade |
|----|-----------|------|------------|
| RF01 | Cadastrar cliente (nome e telefone) | Clientes | essencial |
| RF02 | Listar clientes cadastrados | Clientes | essencial |
| RF03 | Agendar atendimento (cliente, um ou mais serviços, data e horário) | Novo horário | essencial |
| RF04 | Ver a agenda do dia, com resumo e busca | Agenda | essencial |
| RF05 | Cancelar atendimento, com confirmação | Agenda | essencial |
| RF06 | Confirmar atendimento | Agenda | essencial |
| RF07 | Cadastrar serviços com nome, duração e preço | Serviços | importante |
| RF08 | Somar valor e duração quando o agendamento tem vários serviços | Novo horário | importante |
| RF09 | Cadastrar horário de funcionamento por dia da semana | Configurações | importante |
| RF10 | Cadastrar ausências e férias (inclusive feriados, se a profissional quiser) | Configurações | importante |
| RF11 | Excluir um cliente e os atendimentos dele | Clientes | importante |
| RF12 | Baixar e restaurar backup dos dados | Configurações | importante |

Regras e casos de borda: campos obrigatórios, telefone com DDD, telefone repetido, preço maior que zero,
data passada, agendamento fora do horário de funcionamento, em dia sem atendimento ou com ausência,
atendimentos que se sobrepõem (considerando a duração), lista vazia (mensagem em vez de tela em branco),
backup inválido (recusado sem alterar nada) e armazenamento indisponível ou corrompido (aviso na tela, sem travar).

## Como usar

1. Baixe ou clone este repositório.
2. Abra o arquivo `index.html` no navegador (Chrome, Edge ou Firefox).
3. Em **Serviços**, cadastre os serviços com duração e preço.
4. Em **Configurações**, confira o horário de funcionamento e cadastre ausências, se houver.
5. Em **Clientes**, cadastre os clientes.
6. Em **Novo horário**, escolha o cliente, um ou mais serviços, a data e o horário.
7. Na **Agenda**, confirme ou cancele os atendimentos do dia.

Não é preciso instalar nada.

## Tecnologias e onde ficam os dados

- HTML, CSS e JavaScript puro, sem bibliotecas.
- Os dados ficam no **localStorage** do navegador. Nada é enviado para servidores.
- Por que localStorage: o sistema é usado por uma única profissional, no próprio aparelho, e funciona sem internet e sem custo de servidor. A limitação é que os dados não passam sozinhos de um aparelho para outro; para isso existe o **backup** (Configurações).

## Segurança e privacidade (LGPD)

- O sistema guarda só o necessário do cliente: **nome e telefone**. Não pede endereço nem outros dados.
- Todo dado digitado é exibido com `textContent`, nunca com `innerHTML`, o que evita a execução de código injetado (XSS).
- Na lista, o telefone aparece mascarado: só o DDD e os 4 últimos dígitos.
- A profissional pode **excluir** um cliente e todos os atendimentos dele.
- O arquivo de **backup** contém nome e telefone dos clientes: o sistema avisa para guardá-lo em local seguro e não compartilhar. Ao restaurar, o arquivo é validado e nada muda se ele for inválido.
- Nenhuma chave ou senha no repositório.

## Acessibilidade

- Cada campo tem um `label` ligado.
- Navegação completa pelo teclado, com foco visível.
- Cores com contraste de pelo menos 4,5:1.
- Mensagens de sucesso e erro anunciadas para leitores de tela (`aria-live`); a marca de erro some quando o campo é corrigido.
- Funciona em tela de celular e de computador.

## Estrutura dos arquivos

```
index.html          tela Agenda do dia
novo.html           tela Novo horário
clientes.html       tela Clientes
servicos.html       tela Serviços
configuracoes.html  tela Configurações (horário, ausências e backup)
estilo.css          visual de todas as telas
app.js              toda a lógica do sistema
```

## Versão

- **v1.0** (entrega final): 6 requisitos essenciais e 6 importantes funcionando.

## Uso de IA

Usei o Claude (Anthropic) para gerar a primeira versão do código e deste README.
Revisei, testei cada requisito no navegador e ajustei o que foi necessário.
