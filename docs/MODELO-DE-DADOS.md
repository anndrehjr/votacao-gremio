# Modelo de dados e auditabilidade

## Tabelas

- `usuarios`: operadores `DEV` e `PROFESSOR`, sem dados de estudantes. DEV gerencia contas; ambos administram eleições.
- `sessoes_login`: tokens de sessão armazenados somente como SHA-256.
- `eleicoes`: configuração e estado global da eleição.
- `urnas`: computadores/sessões participantes e seus responsáveis.
- `credenciais_voto`: HMAC do código, lote e indicador de uso. Não contém voto, urna, pessoa ou horário de uso.
- `votos`: opção (`SIM`, `NAO` ou `BRANCO`), urna, recibo e horário. Não contém credencial ou aluno. A ação ANULAR não grava voto; ela apenas limpa a escolha antes da confirmação.
- `auditoria`: somente eventos administrativos; o ato de votar não é registrado nesse log.

## Invariantes esperadas

- `COUNT(votos) = SUM(credenciais_voto.utilizado)` para a eleição.
- Cada `recibo` e cada `codigo_hash` são únicos.
- Uma credencial passa de não utilizada para utilizada no mesmo commit que insere exatamente um voto.
- Somente a transição `RASCUNHO → ABERTA → ENCERRADA` é aceita.
- Depois de `ENCERRADA`, nenhuma urna registra votos.

## Ameaças consideradas

- Voto duplicado: código de alta entropia, único e bloqueado durante a transação.
- Adivinhação de código: aproximadamente 50 bits de espaço e limitação de tentativas por urna/IP.
- Associação aluno-voto: não há identificador pessoal nem chave entre credencial e voto.
- Corrida entre urnas: `SELECT ... FOR UPDATE` serializa o uso da mesma credencial.
- Acesso público à urna: URL com identificador UUID aleatório; o ID sequencial não é exposto para registrar votos.
- Resultado parcial influenciando eleitores: API e interface não exibem totais durante estado `ABERTA`.
- Fechamento inconsistente: o estado global é bloqueado e alterado em uma única transação.

## Decisões que a escola deve formalizar

- Quem prepara e distribui as credenciais e como evita perda ou transferência.
- Quantidade de códigos reserva e tratamento dos não utilizados.
- Quais pessoas podem encerrar e homologar a eleição.
- Tempo de retenção de recibos, votos, auditoria e backups.
- Procedimento de contingência para queda de rede ou energia.
