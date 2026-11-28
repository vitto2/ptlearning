# App pessoal de estudo de português

## Contexto
Sou o único usuário deste app, e não haverá login. Estou começando do zero em português, gramática e literatura, e quero aprender de verdade, não apenas acumular pontos. O formato deve combinar as lições curtas e a sequência diária do Duolingo, os desafios em níveis do HackerRank e as salas guiadas com bandeiras do TryHackMe.

## Como você deve trabalhar
Antes de escrever código, leia este briefing e me apresente: estrutura de pastas, decisões de arquitetura, riscos e perguntas em aberto. Se algo estiver ambíguo, pergunte em vez de assumir. Só implemente depois da minha aprovação, em etapas pequenas, deixando o app rodando e testado a cada etapa.

## Stack (pode sugerir alternativas, com justificativa)
- Next.js (App Router) com TypeScript e Tailwind CSS
- Drizzle ORM com Neon (PostgreSQL serverless) e drizzle-kit para migrações
- PWA instalável (manifest e service worker, por exemplo com Serwist)
- Deploy na Vercel
- Sem login e sem Clerk

## Regras gerais
- Mobile-first: projete primeiro para a tela do celular, com botões grandes e uma pergunta por tela.
- Interface inteira em português do Brasil.
- A string de conexão do Neon fica só no servidor, na variável DATABASE_URL, nunca no código do cliente.
- Acesso sem login: na primeira abertura, o app pede a chave de acesso, que deve ser igual à variável APP_TOKEN do servidor, e guarda o resultado em cookie httpOnly. Um middleware valida o cookie em todas as rotas e ações do servidor.
- Código, tabelas e variáveis em inglês. Textos da interface e conteúdo em português.

## Conteúdo
- Trilhas: Língua (ortografia, acentuação, interpretação de texto), Gramática (morfologia, sintaxe, concordância, regência, crase, pontuação) e Literatura (períodos, autores e obras).
- Conteúdo em arquivos JSON versionados em /content, validados por schema. Um script de seed carrega tudo no Neon.
- Cada exercício tem: tipo, enunciado, texto-base (opcional, para interpretação), opções quando houver, respostas aceitas, explicação, dica opcional e dificuldade de 1 a 3.
- Textos literários: use apenas obras em domínio público, como Machado de Assis, José de Alencar e Camões. Para autores ainda protegidos, use apenas trechos curtos com citação.
- Comece com um lote de exemplo de 3 salas, com 5 exercícios cada, para testarmos o fluxo.

## MVP (Fase 1)
1. Início: meta diária, dias seguidos, botão "Continuar" e quantidade de itens de revisão do dia.
2. Trilhas e salas: salas liberadas em sequência, com estados bloqueada, liberada e concluída.
3. Sala: card "regra em 1 minuto" antes das lições.
4. Lição: de 5 a 10 perguntas, uma por tela, com barra de progresso, verificação, feedback imediato, explicação e botão de continuar.
5. Tipos de exercício: múltipla escolha, verdadeiro ou falso, preencher lacuna, identificar o erro (a pessoa toca na palavra errada) e reescrever a frase digitando.
6. Bandeira: ao final da sala, a pessoa digita de memória o conceito-chave, sem ver a regra. Acertar registra a bandeira. A sala só é concluída com todas as lições feitas e a bandeira capturada.
7. Revisão espaçada: cada erro entra na fila de revisão. Intervalos de 1, 3, 7, 14 e 30 dias. Erro volta ao primeiro intervalo; acerto avança um.
8. Caderno de erros: lista dos erros com a explicação e botão para refazer.
9. XP: valor fixo por acerto, com bônus por lição e sala concluídas, definidos em um arquivo de configuração.
10. Progresso: taxa de acerto por trilha e sala, XP total e calendário de dias estudados.
11. Configurações: meta diária, exportar progresso em JSON e resetar, com dupla confirmação.

## Correção
- Múltipla escolha, verdadeiro ou falso, lacuna e identificação do erro: comparação exata.
- Reescrita e bandeira: ignore espaços no início e no fim e diferenças de maiúsculas na primeira letra. Não ignore acentos nem pontuação, porque são justamente o que se estuda. Aceite uma lista de respostas válidas por exercício.
- Toda tentativa é gravada (exercício, resposta, acerto, tempo), para alimentar estatísticas e revisão.

## Modelo de dados inicial (ajuste se necessário)
- tracks: id, slug, name, position
- rooms: id, track_id, position, title, rule_summary, flag_concept
- exercises: id, room_id, position, type, prompt, passage, options (jsonb), accepted_answers (jsonb), explanation, hint, difficulty
- attempts: id, exercise_id, answer, correct, time_ms, created_at
- review_queue: exercise_id, box, due_on
- room_progress: room_id, completed_at, flag_captured_at, score
- study_days: day, xp, exercises_done
- settings: key, value (jsonb)

## Critérios de aceite do MVP
- Instalo o app na tela inicial do celular e ele abre em tela cheia.
- Concluo uma sala do início ao fim, capturo a bandeira, recarrego a página e o progresso continua.
- Um erro aparece na revisão no intervalo correto.
- Requisições sem a chave são rejeitadas.
- Testes automatizados cobrem a correção das respostas e o cálculo dos intervalos de revisão.

## Fora do escopo agora
Login, multiusuário, ranking, geração de questões por IA, correção de redação, notificações e modo offline completo.
