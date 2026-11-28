# ptlearning

App pessoal de estudo de português: língua, gramática e literatura, com salas, lições curtas, bandeira de memória e revisão espaçada.

## Stack

Next.js 16 (App Router), TypeScript, Tailwind CSS 4, Drizzle ORM com Neon (PostgreSQL), Zod para validar o conteúdo, Serwist para o PWA, Vitest para testes. As decisões e as referências estão em [docs/DECISOES.md](docs/DECISOES.md).

## Rodar localmente

```bash
npm install
cp .env.example .env.local      # preencha DATABASE_URL e APP_TOKEN
npm run db:migrate              # cria as tabelas no banco
npm run seed                    # carrega as trilhas e salas de content/
npm run dev
```

Abra http://localhost:3000 e digite a chave `APP_TOKEN`.

O banco pode ser o Neon (`DATABASE_URL` com o host do Neon) ou um PostgreSQL local. Se o host for `localhost` ou `127.0.0.1`, a conexão usa o driver `pg`; em outros hosts, usa o Neon.

## Testes e checagens

```bash
npm test          # unitários e integração (PGlite, sem Neon)
npm run typecheck
npm run lint
npm run build
```

## Conteúdo

Trilhas em `content/tracks.json` e salas em `content/rooms/<trilha>/<sala>.json`. Cada sala tem de 5 a 10 perguntas de lição e uma bandeira no fim. Depois de editar, rode `npm run seed` de novo: o carregamento é idempotente.

## Gerar ícones

```bash
npm run icons
```

## Instalar no celular

Abra o app em HTTPS (a versão publicada na Vercel). No Android, use o menu do navegador e escolha "Instalar app". No iPhone, use o botão Compartilhar do Safari e escolha "Adicionar à Tela de Início".
