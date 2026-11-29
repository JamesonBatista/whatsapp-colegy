# Conversas

App de conversas para a Sophia e as amigas da escola, no estilo do WhatsApp. Funciona no navegador e pode ser instalado na tela inicial do Android e do iPhone (PWA). Feito com React, TypeScript e Firebase.

## O que já faz

- Conversas 1 a 1 e em grupo, em tempo real
- Mensagens de texto, fotos e mensagens de voz (tudo no plano gratuito do Firebase, sem Storage)
- Foto de perfil, plano de fundo da conversa (cores prontas ou uma foto da galeria), emojis, figurinhas (prontas ou feitas de uma foto) e GIFs animados
- Status de enviada e lida (dois tracinhos azuis), contador de não lidas, "online" e "visto por último"
- Chamadas de voz e de vídeo 1 a 1 (WebRTC)
- Login com nome de usuário e senha, sem e-mail
- Todo cadastro novo fica **aguardando aprovação**: só o administrador (você) libera ou bloqueia contas
- Tema claro e escuro automático, layout de celular e de computador

Não é o WhatsApp de verdade: não usa o nome, o logotipo nem a criptografia dele. As mensagens ficam no Firebase do seu projeto, protegidas pelas regras de segurança deste repositório.

## Como colocar no ar

Projeto Firebase: `whatsapp-sophia-colegy` (configuração em `src/firebase.ts`).

1. No [console do Firebase](https://console.firebase.google.com/project/whatsapp-sophia-colegy):
   - **Authentication > Método de login**: ative **E-mail/senha** (o app usa um e-mail interno `usuario@colegy.app`, as meninas só digitam o nome de usuário).
   - **Firestore Database**: crie o banco (modo produção).
2. No computador, com Node 20 ou mais novo:

   ```bash
   npm install
   npx firebase login
   npm run build
   npx firebase deploy --only firestore:rules,hosting
   ```

3. Abra o endereço mostrado no final (`https://whatsapp-sophia-colegy.web.app`).
4. **Antes de passar o link para qualquer pessoa**, crie a sua conta. Como ainda não existe administrador, o app mostra "Configuração inicial": toque em **Tornar-me administrador**. Quem fizer isso primeiro vira administrador para sempre.
5. Passe o link para as amigas. Cada uma cria a conta e espera. Em **menu (três pontinhos) > Administração** você aprova ou recusa.

### Instalar no celular

- **Android (Chrome)**: menu do navegador > **Instalar app**.
- **iPhone (Safari)**: botão Compartilhar > **Adicionar à Tela de Início**.

## Desenvolvimento

```bash
npm install
npm run dev            # usa o Firebase real
npm test               # testes unitários
npm run test:rules     # testa as regras de segurança no emulador do Firestore (precisa de Java)
npm run build
```

Para desenvolver sem tocar nos dados reais, use os emuladores:

```bash
npm run emulators                       # em um terminal (Auth + Firestore)
VITE_USE_EMULATORS=true npm run dev     # em outro
```

## Limites conhecidos

- **Sem notificação com o app fechado.** O aviso de mensagem e o toque de chamada só funcionam com o app aberto (ou em segundo plano no navegador). Notificação push de verdade exige Cloud Functions e FCM, que precisam do plano Blaze.
- **Chamadas em algumas redes móveis podem não conectar**, porque só há servidores STUN públicos. Se acontecer, configure um servidor TURN em `.env.local`:

  ```
  VITE_TURN_URL=turn:seu-servidor:3478
  VITE_TURN_USERNAME=usuario
  VITE_TURN_CREDENTIAL=senha
  ```

- Chamadas são apenas 1 a 1 (sem chamada em grupo).
- **Fotos e áudios ficam dentro da mensagem no Firestore**, que tem limite de 1 MiB por documento. Por isso as fotos são reduzidas e os áudios têm no máximo 60 segundos. Quando o app ficar grande, a alternativa é migrar a mídia para o Storage, que exige o plano Blaze.
- O administrador consegue ver o nome e o usuário de todas as contas, e o dono do projeto Firebase tem acesso técnico aos dados. Não há criptografia ponta a ponta.
- **GIFs** são enviados a partir do aparelho (arquivo .gif de até 680 KB, porque GIF animado não pode ser recomprimido). Não há busca de GIFs na internet, que exigiria chave de API de terceiros.
- Foto de perfil, plano de fundo e figurinhas próprias também ficam no Firestore e são reduzidos antes de salvar. O plano de fundo vale só para quem o escolheu.
- Sem apagar ou editar mensagens e sem adicionar pessoas a um grupo depois de criado.

## Segurança

- A configuração do Firebase em `src/firebase.ts` é pública por natureza (identifica o projeto); quem protege os dados são as regras em `firestore.rules`.
- Contas novas só têm acesso ao próprio perfil. Conversas, mensagens, fotos, áudios e chamadas só ficam visíveis para os participantes, e só para contas aprovadas.
- Bloquear uma conta no painel de administração corta o acesso na hora.
- No console do Google Cloud, em **APIs e serviços > Credenciais**, vale restringir a chave de API ao domínio do app (`whatsapp-sophia-colegy.web.app` e `localhost`).
- `npm run test:rules` verifica essas regras (contas pendentes, bloqueadas, intrusos, falsificação de remetente, chamadas e mídia).

## Estrutura

```
src/
  auth/        login, cadastro e papel de administrador
  call/        chamadas de voz e vídeo (WebRTC + sinalização pelo Firestore)
  components/  avatar e ícones
  lib/         regras de formatação, compressão de mídia, acesso às conversas
  pages/       telas (lista, conversa, nova conversa, grupo, administração, perfil)
firestore.rules                  regras de segurança
tests/rules/                     testes das regras nos emuladores
```
