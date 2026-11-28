# Decisões do projeto

Registro das decisões tomadas pelo agente, a pedido do dono do projeto, em 2026-11-28. Onde houve pesquisa, a fonte está ao lado. Onde a fonte não confirmou um ponto, isso está marcado.

## Referências usadas

| Tema | Referência | Uso |
|---|---|---|
| Sequência diária, streak e meta | [Duolingo: dicas para manter a sequência](https://blog.duolingo.com/tips-for-maintaining-streak) | Meta em XP; streak separado da meta |
| Intervalos de revisão | [Anki: qual algoritmo de repetição espaçada](https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm) e [Leitner vs Anki](https://leitnerbox.pages.dev/blog/leitner-vs-anki/) | Caixas com intervalos fixos |
| Recuperação ativa | [Karpicke & Roediger (2008), Science](https://www.brucehayes.org/Teaching/papers/2008_Roediger_Karpicke_Science.pdf) e [release da Washington University](https://source.washu.edu/2008/02/practicing-information-retrieval-is-key-to-memory-retention-study-finds/) | Bandeira digitada de memória; revisão por teste, não por releitura |
| Proxy e autenticação no Next.js | [Next.js: proxy](https://nextjs.org/docs/app/getting-started/proxy), [guia de migração (dev.to)](https://dev.to/beyondit/nextjs-161-migration-refactoring-middlewarets-to-proxyts-without-breaking-auth-3kbh) | Proxy como primeira barreira; checagem em cada ação |
| Falha de bypass em middleware | [NVD: CVE-2025-29927](https://nvd.nist.gov/vuln/detail/CVE-2025-29927) | Motivo da checagem em profundidade |
| PWA com Turbopack | [Serwist: guia Turbopack](https://serwist.pages.dev/docs/next/turbo) | Serwist via `@serwist/turbopack` |

Limites da pesquisa: a fonte sobre Duolingo não confirmou o padrão de "uma pergunta por tela". Essa escolha vem do briefing. A evidência de Leitner contra SM-2 é fraca e vem majoritariamente de blogs. Os intervalos de 1, 3, 7, 14 e 30 dias são os do briefing.

## 1. Stack

- **Next.js 16 (App Router), React 19, TypeScript estrito, Tailwind CSS 4.** Versão atual. No Next 16, `proxy.ts` substitui `middleware.ts`.
- **Drizzle ORM e drizzle-kit, com `@neondatabase/serverless` no driver de pool.** O driver HTTP não tem transações interativas, e o registro de tentativa precisa de transação.
- **Zod 4** valida o conteúdo JSON. O mesmo schema gera os tipos.
- **Vitest** para testes. Os testes de banco usam **PGlite** (Postgres em WASM), com o mesmo dialeto, sem depender do Neon.
- **Serwist com `@serwist/turbopack`.** O build padrão do Next 16 usa Turbopack, e o caminho `withSerwist` depende do webpack.
- **Playwright** só no fim, para o fluxo ponta a ponta, se o ambiente permitir.
- **Fora do escopo:** Clerk, login, multiusuário, IA.

## 2. Acesso

- **Proxy (`proxy.ts`) como primeira barreira.** Bloqueia toda rota sem cookie válido. Liberados: `/entrar`, manifest, ícones e service worker.
- **Checagem em cada Server Action, route handler e carregamento de dados** via `requireAccess()`. Motivo: o proxy não deve ser o único controle, e já houve bypass de middleware no Next.js (CVE-2025-29927). A versão 16 não está entre as afetadas, mas a checagem em profundidade custa pouco.
- **Cookie `ptl_access`** guarda `HMAC-SHA256(APP_TOKEN, "ptlearning:access:v1")` em base64url. Não guarda o token em texto puro. Atributos: `httpOnly`, `secure` em produção, `sameSite=lax`, `path=/`, validade de 1 ano. Trocar `APP_TOKEN` invalida todos os acessos.
- **Comparação em tempo constante** com `timingSafeEqual`, sobre hashes SHA-256 dos dois lados, para igualar o tamanho.
- **Limite de tentativas:** 5 erros em 15 minutos bloqueiam novas tentativas por 15 minutos. O estado fica em `settings` (chave `access_lock`). Motivo: a URL é pública.
- **`APP_TOKEN` com no mínimo 32 caracteres**, validado na inicialização. Se faltar ou for curta, o app não sobe.
- **Botão "Sair"** remove o cookie.

## 3. Modelo de dados

Os nomes do briefing foram mantidos, com estes acréscimos:

- `tracks`: `id`, `slug` (único), `name`, `position`, `active`.
- `rooms`: `id`, `slug` (único), `track_id`, `position`, `title`, `rule_summary`, `flag_concept`, `active`. Único em (`track_id`, `position`).
- `exercises`: `id`, `key` (único, estável), `room_id`, `position`, `type`, `prompt`, `passage`, `options` (jsonb), `accepted_answers` (jsonb), `explanation`, `hint`, `difficulty` (1 a 3), `active`. Tipos: `multiple_choice`, `true_false`, `fill_blank`, `identify_error`, `rewrite`, `flag`.
- `attempts`: `id`, `exercise_id`, `room_id`, `session_kind` (`lesson` | `review` | `flag`), `answer`, `correct`, `time_ms`, `created_at`.
  - Índice único parcial em (`exercise_id`) quando `session_kind = 'lesson'`. Uma pergunta da lição só é respondida uma vez, e o duplo envio é barrado pelo banco.
- `review_queue`: `exercise_id` (PK), `box` (0 a 4), `due_on` (data), `updated_at`.
- `room_progress`: `room_id` (PK), `lesson_completed_at`, `flag_captured_at`, `completed_at`, `score` (0 a 100).
- `study_days`: `day` (PK, data), `xp`, `exercises_done`.
- `settings`: `key` (PK), `value` (jsonb). Chaves: `daily_goal_xp`, `access_lock`.
- **Bandeira é um exercício do tipo `flag`** na última posição da sala. Usa a mesma tabela e a mesma correção.
- **Chave estável em todo conteúdo.** O seed faz upsert por `key` e `slug`. Itens removidos ficam com `active = false`, e nada é apagado, para não quebrar tentativas.

## 4. Regras de estudo

- **Sala = 1 lição + 1 bandeira.** A lição tem 5 perguntas no lote inicial, dentro da faixa de 5 a 10 do briefing. A bandeira fica na última posição.
- **Erro na lição não bloqueia.** Mostra a explicação, o usuário continua, e a pergunta entra na fila de revisão.
- **Lição concluída** = todas as perguntas respondidas. Acertar não é exigido. Dá bônus de XP uma única vez.
- **Bandeira:** tentativas ilimitadas, todas gravadas. Erro não entra na fila de revisão. Acerto captura a bandeira.
- **Sala concluída** = lição concluída + bandeira capturada. Bônus de sala uma única vez.
- **Sala concluída não é refeita no MVP.** O reforço vem da revisão espaçada e do caderno de erros. Essa escolha simplifica o estado. Pode entrar na fase 2.
- **Trilhas em paralelo; salas em sequência dentro de cada trilha.** "Continuar" leva à primeira sala liberada e não concluída, seguindo a ordem das trilhas (Língua, Gramática, Literatura).
- **Recuperação ativa:** as perguntas exigem escolha ou digitação, nunca só releitura. A bandeira é digitada sem ver a regra, seguindo a linha de Karpicke & Roediger.

## 5. Revisão espaçada

- **Caixas 0 a 4, intervalos de 1, 3, 7, 14 e 30 dias** (briefing). Funciona como Leitner.
- **Erro:** caixa 0, vence amanhã.
- **Acerto:** caixa + 1 (máximo 4). Vence em `intervalo[nova caixa]` a partir do dia da revisão. Na caixa 4, acerto mantém a caixa e vence em 30 dias.
- **Entrada na fila:** só por erro em lição ou revisão. Acerto de item que não está na fila não cria item.
- **Fila do dia:** todos os itens vencidos, do mais atrasado para o mais recente. Sem limite diário no MVP.
- **Por que intervalos fixos e não SM-2 ou FSRS:** o briefing pede intervalos fixos. A tabela `attempts` guarda o histórico, então migrar para FSRS depois fica possível.

## 6. XP, meta e dias seguidos

- **XP:** acerto = 10; bônus de lição = 20; bônus de sala = 50; erro = 0. Valores em `config/xp.ts`.
- **Meta diária em XP**, padrão 50, opções 30, 50, 100 e 150. Duolingo também usa meta em XP com faixas.
- **Dias seguidos:** um dia conta com pelo menos 1 resposta (lição ou revisão). A meta não quebra a sequência; ela aparece à parte. Duolingo separou streak e meta, e a crítica de que sessões mínimas viram "farming" de sequência motivou a exibição da taxa de acerto junto.
- **Dia** = data no fuso `America/Sao_Paulo`, fixo na configuração.

## 7. Correção

- **Escolha, verdadeiro ou falso, lacuna e toque no erro:** comparação exata do identificador da opção ou do índice do toque.
- **Reescrita e bandeira:** remove espaços no início e no fim; normaliza Unicode para NFC (o teclado do celular pode separar acento em dois caracteres); a primeira letra não diferencia maiúscula; o restante é comparado exatamente. Acentos, pontuação e espaços internos continuam contando.
- **Lista de respostas aceitas por exercício.**
- **Toda tentativa é gravada** com exercício, resposta, acerto, tempo e data.

## 8. Lacuna: banco de palavras

Lacuna usa botões com palavras, não digitação. Motivo: digitar acento no celular atrapalha, e a dificuldade de recuperação já está na reescrita e na bandeira.

## 9. Conteúdo

- **Arquivos:** `content/tracks.json` e `content/rooms/<trilha>/<sala>.json`. Validados por Zod.
- **Lote inicial (3 salas):**
  1. Língua: acentuação após o Acordo Ortográfico de 2009.
  2. Gramática: crase.
  3. Literatura: Realismo e Machado de Assis, com *Dom Casmurro* (1899), obra em domínio público.
- **Revisão humana:** o conteúdo foi escrito pelo agente. Antes de uso sério, o dono deve revisar cada sala. Pode haver erro de regra ou de exemplo.

## 10. Rotas

| Rota | Função |
|---|---|
| `/entrar` | Chave de acesso |
| `/` | Início: meta do dia, dias seguidos, "Continuar", revisões do dia |
| `/trilhas`, `/trilhas/[slug]` | Trilhas e mapa de salas |
| `/salas/[slug]` | Card "regra em 1 minuto" |
| `/salas/[slug]/licao` | Lição, uma pergunta por tela |
| `/salas/[slug]/bandeira` | Bandeira |
| `/revisao` | Fila de revisão do dia |
| `/caderno`, `/caderno/[id]` | Erros e "Refazer" |
| `/progresso` | Taxas, XP total e calendário |
| `/configuracoes` | Meta, exportar JSON, resetar, sair |
| `/api/exportar` | Download do JSON (protegido) |

Progresso das telas vem do banco a cada carregamento. Recarregar a página não perde nada, porque cada resposta é gravada no envio.

## 11. Testes

- **Unitários (Vitest):** correção, caixas e intervalos, XP, fuso, HMAC e comparação de acesso, validação de conteúdo.
- **Integração (Vitest + PGlite):** migrações, lição completa levando à sala concluída, erro entrando na revisão no dia certo, limite de tentativas, reset.
- **Aceite:** requisição sem chave é rejeitada (teste HTTP); manifest e service worker presentes no build.
- **Não verificado pelo agente:** instalação no iPhone e uso com o banco Neon real. Dependem de `DATABASE_URL`, `APP_TOKEN` e da conta na Vercel.

## 12. Respostas às perguntas do briefing

| Pergunta | Decisão |
|---|---|
| Espaços e acentos na reescrita | Só pontas removidas, NFC, primeira letra sem caixa. Espaço interno e acento contam. |
| Revisão depois do 30º dia | Continua a cada 30 dias. |
| Bandeira errada entra na revisão? | Não. |
| Refazer sala concluída | Não no MVP. |
| Meta diária | XP, padrão 50. |
| Dias seguidos | Qualquer resposta no dia. |
| XP | 10 por acerto, 20 por lição, 50 por sala. |
| Validade da sessão | 1 ano, com botão "Sair". |
| Três salas iniciais | Acentuação, crase e Machado de Assis. |
| Credenciais | `DATABASE_URL` e `APP_TOKEN` ficam em `.env.local` e nas variáveis da Vercel. Nunca no git. |
| Dependências extras | Zod, Vitest, PGlite, Serwist e Playwright. |
| Licença | Mantida a que está no repositório. |

## 13. Ajustes feitos durante a construção

- **`cacheComponents` desligado** no `next.config.ts` do template. O app é dinâmico e por usuário; o modo de cache exige `Suspense` em volta de `cookies()`, sem ganho aqui.
- **Fonte do sistema** em vez de Geist via `next/font/google`. Assim o build não depende de download de fontes externas.
- **Serwist pelo caminho do Turbopack:** rota `app/serwist/[path]/route.ts` com `createSerwistRoute`, `SerwistProvider` no layout e `defaultCache` **não** usado. O service worker só guarda o build estático. Páginas e respostas ficam sempre na rede.
- **Service worker só em produção** (`disable` no provider), para o desenvolvimento não ficar preso em cache.
- **Acesso em três camadas:** `proxy.ts` (redireciona páginas, responde 401 em `/api`), `requireAccess()` em cada página, ação e rota, e cookie com HMAC. Trocar `APP_TOKEN` derruba todos os acessos.
- **Postgres local para desenvolvimento:** se `DATABASE_URL` apontar para `localhost`, a conexão usa o driver `pg`; qualquer outro host usa o Neon. Só muda o transporte, as regras são as mesmas.
- **Meta diária em XP** com opções 30, 50, 100 e 150; padrão 50.
- **Reset:** duas etapas, com a digitação da palavra `APAGAR` na segunda.
- **Ícones** gerados sem dependências (`npm run icons`). São um desenho simples, para trocar por uma arte final quando houver.

## 14. Verificação feita pelo agente

- **Unitários e integração (Vitest, 70 testes):** correção, caixas e intervalos, sequência de dias, salas em sequência, fuso, cookie de acesso, limite de tentativas, validação do conteúdo, e o fluxo completo contra Postgres 16 real.
- **Tipos, lint e build de produção:** passam.
- **HTTP:** sem chave, páginas vão para `/entrar` e `/api/*` respondem 401; cookie falso é recusado; manifest, service worker e ícones respondem 200.
- **Navegador (Playwright, celular 390 px):** 19 verificações de ponta a ponta (entrar, concluir a sala, recarregar no meio da lição, bandeira, progresso, caderno, exportação, reset com dupla confirmação, sair), e um roteiro de revisão em que as datas de vencimento foram conferidas no banco. Nenhum erro de console.
- **Não verificado:** banco Neon real, instalação no iPhone e no Android, e o conteúdo, que precisa da revisão do dono.
