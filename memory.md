# AceTrack — Memória de Auditoria de Segurança e Histórico de Correções (`memory.md`)

> **Projeto:** AceTrack (`/Users/flaviogorodscy/Documents/AceTrack`)
> **Produção:** `https://acetrack-skln.vercel.app` (React + Vite + Firebase Auth/Firestore + Vercel Serverless Functions)
> **Política de Segredos:** Nenhum valor de chave, token ou senha é registrado neste arquivo (`[REDACTED]`).

---

## 1. Resumo da Auditoria Inicial (Baseline: commit `29a6610` em 02/01/2027)

A auditoria inicial (100% somente-leitura) avaliou os 27 controles de segurança adaptados à stack real do AceTrack:
- **Pontos fortes já existentes:** `default deny` no final do `firestore.rules`, proteção contra auto-promoção de `plan`/`subscriptionStatus`/`featureOverrides` no perfil, uso de `linkWithCredential` no upgrade de conta convidado, escape de XML/SVG (`escapeSvg`) nos Match Cards, matriz numérica pura no QR Code (`uqr`), e chaves das integrações de tênis (`LIVETENNIS_API_KEY`, `ACESAPI_API_KEY`) lidas exclusivamente no servidor.
- **Problemas encontrados para correção:** 3 achados **P0** (urgentes antes do lançamento), 6 achados **P1** (alta prioridade) e 4 achados **P2** (defesa em profundidade e manutenção).

---

## 2. Registro Completo de Achados (P0, P1 e P2)

### P0 — Críticos / Urgentes antes do lançamento

| ID | Título | Evidência Original | Impacto Real | Status |
| --- | --- | --- | --- | --- |
| **P0-1** | Open Redirect / Roubo de `oobCode`, injeção de HTML e ausência de rate limit em `/api/auth-email` | `api/auth-email.js:62-73, 83-85, 129-135, 171-200` | `appOrigin` não confiável vindo do body permitia reescrever o domínio do link de reset de senha contendo o `oobCode` real do Firebase; `email`/`actionUrl` entravam sem escape no HTML; sem rate limit nem auth em `verify`. | **CORRIGIDO** |
| **P0-2** | Chave NVIDIA em commit histórico (`fb7519b`) e leitura de chaves `VITE_*` / `EXPO_PUBLIC_*` no cliente | Git `commit fb7519b` (`.env:L1-L2`, `[REDACTED]`); `src/config/nvidiaEnv.ts:26`; `src/lib/nvidiaAi.ts:10-15`; `src/lib/metaAiPoster.ts:15` | Chave antiga no histórico do GitHub precisa ser revogada manualmente no painel NVIDIA; qualquer chave com prefixo `VITE_` ou `EXPO_PUBLIC_` seria exposta no bundle JS do navegador. | **CÓDIGO CORRIGIDO** *(pendente revogação manual da chave antiga no painel NVIDIA)* |
| **P0-3** | Escrita/sobrescrita cruzada de partidas no histórico de terceiros via `canWriteSharedMatchFor` | `firestore.rules:200-206, 568-573` | Qualquer sessão (inclusive anônima) podia criar ou sobrescrever (`update`) documentos em `users/{outroUid}/matches/{id}` bastando incluir ambos os UIDs em `participantUserIds`, sem checar `resource.data`. | **CORRIGIDO** |

### P1 — Alta Prioridade

| ID | Título | Evidência Original | Impacto Real | Status |
| --- | --- | --- | --- | --- |
| **P1-1** | Adulteração de `standings` nas Flex Ladders por qualquer usuário autenticado/anônimo | `firestore.rules:397-408, 855-862` | Não-criadores podiam alterar `standings` de todos os membros da ladder; além disso, `wins`/`losses`/`points` em `members` não estavam declarados no validador. | **CORRIGIDO** |
| **P1-2** | Regra `isAdmin()` sem exigir `email_verified == true` / suporte a Custom Claims | `firestore.rules:188-191` | Se provedores OAuth sem verificação de e-mail fossem habilitados, depender apenas de `token.email` sem `email_verified == true` abriria brecha de privilégio admin. | **CORRIGIDO** |
| **P1-3** | Stripe Checkout sem validação de Firebase ID Token, `origin` aberto para qualquer `https://` e ausência de webhook assinado | `api/stripe-checkout.js:16-27, 45-50, 89-98`; `src/components/ProUpgradeCard.tsx:31-41` | Redirecionamento pós-checkout aceitava qualquer domínio HTTPS, `userId` não era autenticado via token, e faltava `api/stripe-webhook.js` validando `Stripe-Signature` para ativar o plano no Firestore. | **CORRIGIDO** |
| **P1-4** | Cloud Functions legadas em `functions/index.ts` com `firebase-admin` sem autenticação | `functions/index.ts:50-115, 217-255` | Caso publicadas, rotas HTTP (`createTournament`, `addParticipant`, `updateRating`) escreveriam via Admin SDK (ignorando regras) sem validar `Bearer <idToken>`. | **CORRIGIDO** *(verificar também no console se há functions antigas publicadas)* |
| **P1-5** | Pareamento remoto de 6 dígitos sem rate limit em `GET ?pairCode=` e `rtc-answer` / `rtcOffers` permissivos | `api/live-broadcast.js:125-149, 213, 295-315`; `firestore.rules:664-667, 714-718` | Permitia enumeração rápida de códigos de 6 dígitos via `GET`, injeção de `rtc-answer` sem `writeToken` no relay e deleção de `rtcOffers` de terceiros por qualquer usuário autenticado. | **CORRIGIDO** |
| **P1-6** | Ausência de limites de tamanho/esquema em coleções sociais/perfil e criação unilateral de `friendships` | `firestore.rules:581-635, 692-696` | Coleções antigas aceitavam payloads até 1 MiB sem validação de campos, `socialRequests` podia ser aceito pelo próprio remetente e `friendships` podia ser criado sem pedido aceito. | **CORRIGIDO** |

### P2 — Melhorias e Defesa em Profundidade

| ID | Título | Evidência Original | Impacto Real | Status |
| --- | --- | --- | --- | --- |
| **P2-1** | Cabeçalhos HTTP de segurança ausentes em `vercel.json` | `vercel.json:1-19` | Faltavam `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` e CSP compatível com Firebase + MediaPipe. | **CORRIGIDO** |
| **P2-2** | 86 alertas no `npm audit` (árvore Expo/dev) e 17 pacotes mobile não usados no bundle web | `package.json:17-58` | Aumenta superfície de dependências de dev/CLI; requer janela dedicada de atualização/separação web vs mobile para não quebrar build. | **REGISTRADO P/ JANELA DE UPGRADE** |
| **P2-3** | Exclusão de conta (`deleteCurrentAccount`) limpava apenas parte dos documentos sociais | `src/backend/authRepository.ts:246-289` | Deixava resíduos em `socialRequests`, `friendships`, `socialActions`, `courtVotes`, `courtCheckIns`, `openMatches` e `flexLadders`. | **CORRIGIDO** |
| **P2-4** | Falta de rate limiting nas rotas `api/coach-chat.js`, `api/turn-credentials.js` e `api/discover.js` | `api/coach-chat.js`, `api/turn-credentials.js`, `api/discover.js` | Chamadas repetidas de um mesmo IP podiam consumir cotas externas sem freio por instância. | **CORRIGIDO** |

---

## 3. Checklist Completo dos 27 Itens

| # | Controle | Status Inicial | Status Pós-Correção | Notas |
| :-: | --- | :---: | :---: | --- |
| 1 | Upgrade de convidado para conta (`linkWithCredential`) | OK | **OK** | Preserva `uid` e histórico. |
| 2 | Verificação de e-mail e reset de senha (`/api/auth-email`) | RISCO | **OK** | Allowlist estrita de origem, escape HTML, ID Token em `verify` e rate limit. |
| 3 | Sessão, logout e exclusão de conta | RISCO | **OK** | Limpeza ampliada para coleções sociais, votos, check-ins, open matches e storage local. |
| 4 | Rotas protegidas (UI + enforcement real no Firestore) | OK | **OK** | Regras bloqueiam leitura/escrita não-admin no banco. |
| 5 | Hash manual de senhas | NÃO SE APLICA | **NÃO SE APLICA** | Gerenciado nativamente pelo Firebase Authentication. |
| 6 | Firestore: `default deny` global | OK | **OK** | `match /{document=**} { allow read, write: if false; }`. |
| 7 | Firestore: isolamento por `request.auth.uid` | RISCO | **OK** | `matches` de terceiros agora são *create-only* com conta registrada + escrita espelhada atômica; `flexLadders` bloqueia edição de `standings` por não-criadores. |
| 8 | Firestore: dados públicos/sociais vs exposição acidental | RISCO | **OK** | `remotePairCodes` validado (6 dígitos) e rate-limited no servidor; `rtcOffers` delete restrito ao dono/admin. |
| 9 | Firestore: acesso Admin | RISCO | **OK** | Exige `email_verified == true` ou Custom Claim `admin == true`. |
| 10 | Firestore: validação de tipos, campos e tamanhos | RISCO | **OK** | Limites adicionados em `profile`, `matches`, `publicProfiles`, `publicLocations`, `social*` e `tournamentParticipants`. |
| 11 | Firebase App Check / anti-abuso de criação anônima | NÃO CONSEGUI VERIFICAR | **VERIFICAR NO CONSOLE** | Opcional habilitar reCAPTCHA Enterprise no console Firebase. |
| 12 | SQL parametrizado | NÃO SE APLICA | **NÃO SE APLICA** | Stack usa Cloud Firestore (NoSQL). |
| 13 | Firebase Storage rules (uploads) | NÃO SE APLICA | **NÃO SE APLICA** | Fotos são salvas como JPEG `480x480` redimensionado em `<canvas>` no perfil com limite de tamanho. |
| 14 | Bucket Storage público no console | NÃO CONSEGUI VERIFICAR | **VERIFICAR NO CONSOLE** | Confirmar em Firebase Console → Storage que não há bucket aberto. |
| 15 | Variáveis `VITE_*` / `EXPO_PUBLIC_*` no navegador | RISCO | **OK** | Removida leitura de chaves secretas de IA no cliente; IA roda apenas via `/api/coach-chat` no servidor. |
| 16 | `.env`, `.gitignore` e árvore atual | OK | **OK** | `.env*` ignorado; zero segredos na árvore atual. |
| 17 | Histórico do Git (`commit fb7519b`) | RISCO | **AÇÃO MANUAL** | Revogar a chave antiga no painel NVIDIA e restringir chave Maps antiga no Google Cloud. |
| 18 | Restrições de domínio/API na `apiKey` Web do Firebase | NÃO CONSEGUI VERIFICAR | **VERIFICAR NO CONSOLE** | Restringir HTTP Referrers e APIs no Google Cloud Console. |
| 19 | XSS, `dangerouslySetInnerHTML`, SVG e links externos | OK | **OK** | `escapeSvg`, `uqr` numérico, filtro `http(s):` nos feeds RSS e `escapeHtml` no e-mail transacional. |
| 20 | Validação e auth nas rotas serverless (`api/*` e `functions/*`) | RISCO | **OK** | ID Token verificado em `auth-email` (`verify`), `stripe-checkout` e `functions/index.ts`; `writeToken` exigido em `rtc-answer`. |
| 21 | CORS nas rotas serverless | OK | **OK** | Same-origin por padrão (sem `Access-Control-Allow-Origin: *`). |
| 22 | Rate limiting nas APIs serverless | RISCO | **OK** | Rate limit por IP aplicado em `auth-email`, `GET/POST live-broadcast`, `coach-chat`, `turn-credentials` e `discover`, além de cache compartilhado em tênis/clima. |
| 23 | Pagamentos Stripe (preço + origem + webhook) | RISCO | **OK** | Origem restrita por allowlist, ID Token verificado e `api/stripe-webhook.js` com verificação HMAC `Stripe-Signature`. |
| 24 | Vercel: HTTPS, cabeçalhos de segurança e CSP | RISCO | **OK** | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` e CSP compatível com Firebase/MediaPipe adicionados em `vercel.json`. |
| 25 | Cookies e CSRF | NÃO SE APLICA | **NÃO SE APLICA** | Autenticação baseada em tokens Firebase (sem cookies de sessão automáticos). |
| 26 | Dependências (`npm audit`) | RISCO | **PENDENTE UPGRADE** | Não atualizado automaticamente para respeitar estabilidade; planejar upgrade separado de `vite`/`firebase` e limpeza de pacotes Expo. |
| 27 | Logs e monitoramento | RISCO | **PARCIAL / OK** | Logs não vazam tokens/senhas; recomenda-se ativar alertas de erro/cota no painel da Vercel e Firebase. |

---

## 4. Ações Manuais Obrigatórias nos Painéis (Checklist do Proprietário)

- [ ] **NVIDIA Build / NGC (`https://build.nvidia.com` → API Keys):** Revogar/excluir imediatamente a chave antiga presente no `commit fb7519b` (`.env:L2`). Se usar IA na Vercel, gerar uma chave nova e salvá-la **apenas** na Vercel como `NVIDIA_API_KEY` (nunca com `VITE_` ou `EXPO_PUBLIC_`).
- [ ] **Google Cloud Console (`console.cloud.google.com/apis/credentials` → projeto `acetrack-flavio`):**
  - Revogar ou restringir a chave antiga de Google Maps (`commit fb7519b`, `.env:L1`).
  - Na **Browser key** do Firebase Web, restringir **Websites (HTTP referrers)** a `https://acetrack-skln.vercel.app/*`, `https://acetrack-flavio.firebaseapp.com/*`, `https://acetrack-flavio.web.app/*`, `http://localhost:5173/*` e `http://127.0.0.1:5173/*`.
- [ ] **Firebase Console (`console.firebase.google.com` → projeto `acetrack-flavio`):**
  - Publicar a nova versão endurecida do `firestore.rules` (ou autorizar o deploy via CLI).
  - Em **Functions**, verificar se existem funções antigas publicadas e removê-las ou atualizá-las.
  - Em **Storage**, confirmar que não há bucket público aberto.
  - Em **Authentication → Settings → Authorized domains**, manter apenas os domínios oficiais.
- [ ] **Vercel (`acetrack-skln` → Settings → Environment Variables):**
  - Confirmar que nenhuma chave secreta usa prefixo `VITE_` ou `EXPO_PUBLIC_`.
  - Quando ativar Stripe, configurar `STRIPE_SECRET_KEY`, `STRIPE_PRO_PRICE_ID`, `STRIPE_ELITE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` e `FIREBASE_SERVICE_ACCOUNT_JSON`, apontando o webhook da Stripe para `https://acetrack-skln.vercel.app/api/stripe-webhook`.

---

## 5. Histórico de Resoluções (Changelog de Segurança)

- **02/01/2027 — Auditoria Inicial & Pacote Completo de Correções (P0 + P1 + P2):**
  - **P0-1 resolvido (`api/auth-email.js`, `src/backend/authRepository.ts`):** Removida confiança em `body.appOrigin` (substituída por allowlist estrita `resolveTrustedAppOrigin`), aplicado `escapeHtml` em todo o template HTML do e-mail, adicionada validação estrita de e-mail, exigido `Authorization: Bearer <Firebase ID Token>` para `type === "verify"` e aplicado rate limit por IP (5/10min) e por e-mail (3/10min).
  - **P0-2 resolvido no código (`src/config/nvidiaEnv.ts`, `src/lib/nvidiaAi.ts`, `src/lib/metaAiPoster.ts`, `src/vite-env.d.ts`, `api/coach-chat.js`, `vite.config.ts`, `.env.example`):** Eliminada toda leitura de segredos `VITE_NVIDIA_API_KEY`, `EXPO_PUBLIC_NVIDIA_API_KEY` e `VITE_META_AI_API_KEY` no bundle do navegador; chamadas de IA passam exclusivamente pelo servidor (`process.env.NVIDIA_API_KEY`). *(Ação manual restante: revogar a chave antiga de `commit fb7519b` no painel da NVIDIA.)*
  - **P0-3, P1-1, P1-2, P1-5 e P1-6 resolvidos nas regras (`firestore.rules` via especialista `firestore-rules-author`):**
    - `isAdmin()` agora exige `email_verified == true` ou Custom Claim `admin == true`.
    - `users/{userId}/matches/{matchId}` separou `create` de `update`/`delete` (terceiros nunca podem sobrescrever ou apagar partidas; escrita espelhada exige conta não-anônima, `publicProfiles/{userId}` existente, escrita atômica `existsAfter` na própria conta e validação `isValidMatchRecord`).
    - `flexLadders/{ladderId}` bloqueia alteração de `standings` por não-criadores e valida `wins`/`losses`/`points` iniciais dos membros.
    - `remotePairCodes/{pairCode}` exige formato `^[0-9]{6}$` e limites de tamanho; `rtcOffers/{viewerId}` restringe `delete` ao dono da transmissão ou admin.
    - Limites de tamanho/chaves adicionados em `profile`, `publicProfiles`, `publicLocations`, `socialRequests` (apenas destinatário aceita/recusa), `friendships` (exige `socialRequests` aceito via `getAfter`), `socialActions`, `socialMessages` e `tournamentParticipants`.
  - **P1-3 resolvido (`api/stripe-checkout.js`, `api/stripe-webhook.js`, `src/components/ProUpgradeCard.tsx`):** `sanitizeOrigin` fechado com allowlist estrita, `POST /api/stripe-checkout` autenticado com Firebase ID Token + rate limit, e criado receptor `api/stripe-webhook.js` com verificação HMAC-SHA256 (`Stripe-Signature` + janela anti-replay de 300s) para atualizar `plan`/`subscriptionStatus` no Firestore via Service Account.
  - **P1-4 resolvido (`functions/index.ts`):** Todas as Cloud Functions de escrita/ranking agora validam `admin.auth().verifyIdToken(...)` e permissões de organizador/admin.
  - **P1-5 e P2-4 resolvidos no servidor (`api/live-broadcast.js`, `src/lib/liveVideoStream.ts`, `api/coach-chat.js`, `api/turn-credentials.js`, `api/discover.js`):** Rate limit estrito (`10 req/min/IP`) em `GET /api/live-broadcast?pairCode=`, verificação obrigatória de `writeToken` em `rtc-answer`, e rate limits por IP adicionados em `coach-chat`, `turn-credentials` e `discover`.
  - **P2-1 resolvido (`vercel.json`):** Adicionados `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` e `Content-Security-Policy` calibrada para Firebase Auth/Firestore, MediaPipe WASM/Camera, Open-Meteo/OSM e Stripe Checkout.
  - **P2-3 resolvido (`src/backend/authRepository.ts`):** `deleteCurrentAccount()` agora também remove documentos do usuário em `courtVotes`, `courtCheckIns`, `socialRequests`, `socialActions`, `friendships`, `openMatches` e `flexLadders`, além de limpar chaves locais no `localStorage`.
  - **Verificação automatizada:** `vitest run` passou com **20/20 suítes (80/80 testes)** — incluindo os novos testes de regressão em `src/lib/securityFixes.test.ts` — e `npm run build` (`tsc --noEmit && vite build`) compilou sem erros em **5.38s**.

- **02/01/2027 — Revisão pós-correção (segunda passada) — 7 melhorias aplicadas:**
  1. **Stripe Checkout agora falha fechado (`api/stripe-checkout.js`):** a versão anterior aceitava `userId`/`email` do corpo da requisição quando o servidor não tinha `FIREBASE_WEB_API_KEY`/`VITE_FIREBASE_API_KEY` para validar o token. Agora a identidade vem **somente** do ID Token verificado; sem chave → `503`, token inválido → `401`, e nenhuma sessão Stripe é criada.
  2. **Webhook Stripe lê o corpo bruto de forma robusta (`api/stripe-webhook.js`):** lê o stream **antes** de tocar em `req.body` (cujo parser preguiçoso poderia consumir o stream e quebrar a assinatura), com fallback para `rawBody`/Buffer e rejeição de corpos já convertidos em objeto.
  3. **CSP corrigida para não quebrar transmissões HLS (`vercel.json`):** `connect-src` passou a `'self' https: wss://*.firebaseio.com`, porque o `hls.js` (AI Camera/Spectator) busca URLs de stream informadas pelo usuário via XHR; a lista fixa anterior bloquearia esses streams.
  4. **Regressão corrigida em `socialRequests` (`firestore.rules`):** reenviar um pedido de amizade após recusa (mesmo ID determinístico `getPairId`, `setDoc` com novo `createdAt`/remetente trocado) estava bloqueado; agora é permitido reabrir um pedido `declined` como `pending` pelo próprio remetente, mantendo a regra de que só o destinatário aceita/recusa.
  5. **Folga de campos no perfil (`firestore.rules`):** limite de chaves em `users/{uid}/profile` subiu de 35 para 45 para evitar rejeitar saves legítimos.
  6. **Códigos de pareamento expiram no próprio Firestore (`firestore.rules` + `src/backend/matchRemoteRepository.ts`):** o gravador agora salva `expiresAtTs` (Timestamp, +2h, inserido após `stripUndefined` para não virar mapa comum); a regra só libera `get` enquanto `request.time < expiresAtTs` e impede criar códigos com validade > 3h.
  7. **Bug funcional encontrado na revisão (`src/backend/playerDirectoryRepository.ts`):** `skillLevel: undefined` fazia o Firestore rejeitar o `setDoc` do perfil público, deixando jogadores sem nível NTRP invisíveis na busca; o campo agora é omitido quando vazio.
  - **Testes adicionados:** Checkout sem token verificável retorna `503` sem chamar a Stripe; webhook aceita assinatura válida do corpo bruto e rejeita payload adulterado. Total: **20/20 suítes, 82/82 testes**.

### Riscos residuais e validações que ainda dependem de você
- **Regras do Firestore não foram compiladas/emuladas localmente** (não há Java instalado para o Firebase Emulator). Antes de publicar: instalar Java (`brew install openjdk`) e rodar `npx firebase emulators:start --only firestore`, ou publicar primeiro num projeto de teste.
- **Pareamento de 6 dígitos:** mesmo com rate limit no relay e expiração no Firestore, códigos ativos ainda podem ser adivinhados via `get` direto no Firestore durante a janela de 2h. Mitigação recomendada: ativar **Firebase App Check** (reCAPTCHA Enterprise).
- **Webhook Stripe:** validar com um evento real (`stripe trigger checkout.session.completed` via Stripe CLI) num preview da Vercel; se a assinatura falhar por corpo pré-processado, definir `NODEJS_HELPERS=0` nas variáveis da Vercel.
- **CSP:** fazer um smoke test num preview da Vercel (login, AI Camera/MediaPipe, HLS, transmissão ao vivo, Stripe) antes de promover para produção.
- **`functions/`:** as dependências (`firebase-functions`, `firebase-admin`) não estão instaladas e `firebase.json` não tem bloco `functions`, então esse código não é implantado por este repositório; confirme no console se existem functions antigas publicadas.
- **Manuais já listados na seção 4:** revogar a chave NVIDIA do `commit fb7519b`, restringir a chave Maps antiga e a Browser key do Firebase, e planejar o upgrade de dependências (P2-2).
