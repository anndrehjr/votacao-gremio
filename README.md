<div align="center">

# 🗳️ Votação do Grêmio

### Urna eletrônica escolar com voto secreto, várias urnas ao mesmo tempo e recibo por voto.

Eleição de **chapa única** (SIM, NÃO ou BRANCO) para grêmios estudantis: o aluno vota numa tela que imita uma urna eletrônica, sem se identificar, e a escola apura tudo em um relatório consolidado.

![Urna eletrônica](docs/screenshots/02-urna-confirmar-voto.png)

</div>

> A eleição das capturas de tela é **fictícia** ("Eleição do Grêmio 2026 (demonstração)"), criada por `scripts/semear-demo.py`. Nenhum voto ou dado de aluno real aparece neste repositório.

## O problema que resolve

Votações escolares em papel são lentas de apurar e difíceis de auditar; formulários online comuns misturam identificação e voto. Este sistema separa **quem pode votar** de **o que foi votado**: o aluno recebe uma credencial anônima de uso único, vota na urna e a escola confere os totais sem nunca ligar uma pessoa a uma escolha.

## O que ele faz

| | |
|---|---|
| ![Credencial](docs/screenshots/01-urna-credencial.png) | **Urna pública.** Cada urna tem um link aleatório (`/votar/<token>`), sem login e sem nenhum controle administrativo. O aluno digita a credencial de 5 dígitos, escolhe **SIM**, **NÃO** ou **BRANCO**, confere e pressiona **CONFIRMAR** (ou **ANULAR** para corrigir). |
| ![Painel](docs/screenshots/03-painel-admin.png) | **Painel de gestão.** Cria a eleição e a chapa, gera os códigos anônimos, abre e encerra a votação e acompanha votos registrados, códigos utilizados e urnas participantes. |
| ![Relatório](docs/screenshots/04-relatorio-final.png) | **Relatório final.** Só depois do encerramento: totais por opção, por urna e conferência de que *votos = credenciais utilizadas*. Exporta CSV com os recibos e permite imprimir. |

### Fluxo de uso

1. O `DEV` cria os acessos dos professores. `DEV` ou professor configura a eleição e a chapa e **gera as credenciais** (impressas ou salvas na hora; depois não podem ser consultadas).
2. O administrador **abre** a eleição.
3. Em cada computador, um professor entra e gera o **link da sua urna** (várias urnas com o mesmo login, em computadores diferentes).
4. O link é aberto numa aba destinada aos alunos. Cada aluno digita a credencial, escolhe a opção e confirma. O **recibo** aparece por alguns segundos e a urna volta para a próxima credencial.
5. O administrador **encerra** a eleição (global e definitivo para todas as urnas) e obtém o relatório e o CSV.

<img src="docs/screenshots/06-urna-no-celular.png" width="240" alt="Urna no celular" />

## Regras e garantias

- Uma eleição ativa por vez, com estados `RASCUNHO → ABERTA → ENCERRADA`.
- Perfis `DEV` (administra eleições e contas) e `PROFESSOR` (administra eleições, códigos, urnas e relatórios, sem criar contas).
- Credencial aleatória de uso único; o sistema **não guarda nome, matrícula ou turma**. A credencial é armazenada só como HMAC-SHA-256 e, depois do voto, apenas como `utilizado = true`, **sem relação com o voto e sem horário de uso**.
- O voto, a marcação da credencial e a atualização da urna acontecem em **uma única transação** com bloqueio de linha.
- O **recibo** comprova a inclusão do voto no relatório, mas não revela a opção.
- O resultado fica **oculto enquanto a eleição está aberta**.
- Modelo de dados e auditabilidade: [`docs/MODELO-DE-DADOS.md`](docs/MODELO-DE-DADOS.md).

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Aplicação | Next.js 16 (App Router), React 19, TypeScript |
| Banco | MySQL 8.4 (`mysql2`) |
| Segurança | bcrypt (senhas), HMAC-SHA-256 (credenciais), validação com Zod |
| Execução | Docker Compose (aplicação + MySQL em rede interna) |

## Executar localmente

Requisitos: **Node.js 22** e **MySQL 8.4**. Testado no Windows com Node 22 e MySQL 8.4.

```bash
# 1) Banco: crie um banco e um usuário (exemplo no cliente mysql)
#    CREATE DATABASE votacao CHARACTER SET utf8mb4;
#    CREATE USER 'votacao_app'@'%' IDENTIFIED BY 'troque-esta-senha';
#    GRANT ALL ON votacao.* TO 'votacao_app'@'%';

# 2) Configuração
cp .env.example .env
#    edite: DATABASE_URL (host 127.0.0.1), SEGREDO_CODIGOS (openssl rand -hex 32),
#    ADMIN_EMAIL, ADMIN_PASSWORD (mínimo 12 caracteres) e ORIGEM_PUBLICA (http://localhost:3000)

# 3) Instalar, criar as tabelas e a conta DEV, e rodar
npm install
npm run migrar        # cria as tabelas e a conta DEV com ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev           # http://localhost:3000
```

No PowerShell, use `Copy-Item .env.example .env` e `$env:VAR='valor'` no lugar de `VAR=valor`.

Para uma versão de produção local: `npm run build && npm start`.

### Eleição fictícia para testar

Com o app no ar:

```bash
BASE_URL=http://127.0.0.1:3000 DEMO_ADMIN_EMAIL=<ADMIN_EMAIL> DEMO_ADMIN_PASSWORD=<ADMIN_PASSWORD> python scripts/semear-demo.py
# acrescente --encerrar para fechar a eleição e já ver o relatório
```

Cria a eleição de demonstração com 40 credenciais, 2 urnas e 28 votos fictícios, e grava os links das urnas em `demo-dados.json` (ignorado pelo Git). O script recusa endereços que não sejam locais.

### Verificações

```bash
npm run typecheck                         # TypeScript
npm run build                             # build de produção
BASE_URL=http://127.0.0.1:3000 TEST_ADMIN_EMAIL=... TEST_ADMIN_PASSWORD=... python scripts/teste-ciclo-completo.py
```

O `teste-ciclo-completo.py` percorre o ciclo inteiro (login, eleição, códigos, abertura, urna, voto, reuso rejeitado, encerramento, relatório com recibo e limpeza). Rode-o apenas em banco de desenvolvimento ou homologação.

## Executar com Docker Compose

> Não executado no ambiente de desenvolvimento deste repositório (sem Docker).

```bash
cp .env.example .env    # troque todos os valores; ORIGEM_PUBLICA deve ser o endereço HTTPS público
docker compose up -d --build
curl http://127.0.0.1:3006/api/saude
```

A aplicação é publicada só em `127.0.0.1:3006`; termine o HTTPS em um proxy reverso. O MySQL fica em rede interna, sem porta pública, e a migração roda na inicialização.

## Antes de uma votação real

- Troque a senha inicial do administrador no `.env` e gere um `SEGREDO_CODIGOS` próprio.
- Faça um teste completo: professor de teste, 3 códigos, votos SIM/NÃO/BRANCO em duas urnas, código reutilizado rejeitado, resultado oculto até o encerramento e `votos = credenciais utilizadas = recibos`.
- Teste a impressão dos códigos e do relatório; confirme HTTPS e backup restaurável.
- Faça backup (`mysqldump --single-transaction`) antes de abrir e logo após encerrar a votação, e guarde cópia criptografada fora do servidor. `SEGREDO_CODIGOS` e `.env` nunca vão para o Git.

## Limites e controles de segurança

O sigilo é protegido no nível da aplicação: credenciais e votos não têm relacionamento. Como em qualquer sistema eletrônico, quem tiver acesso irrestrito ao servidor, a logs de proxy ou a backups brutos pode observar padrões de uso; por isso o acesso à infraestrutura deve ser restrito.

Sessões com cookie `HttpOnly`, `SameSite=Strict` e `Secure` em produção, validação de origem nas operações que alteram dados, limitação básica por IP em login e votos. O link da urna usa um UUID aleatório, e mesmo com o link cada voto exige uma credencial anônima válida e de uso único.
