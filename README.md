# Cargas Rápidas

Plataforma de anúncios de frete: empresas publicam cargas, motoristas autônomos com veículo próprio se candidatam, a empresa escolhe quem leva e o WhatsApp dos dois é liberado. Sem custódia e sem comissão: empresa e motorista combinam e pagam direto.

Fase 1 (validação com motoristas e empresas parceiras). App web instalável no celular (PWA).

## O que já funciona

**Motorista**
- Cadastro em duas etapas (conta e depois CPF, CNH, RNTRC, veículo, carroceria e placa)
- Lista de cargas abertas com busca, filtros (origem, destino, veículo, carroceria, "compatíveis com meu veículo") e ordenação por valor, R$/km e coleta; atualiza sozinha quando uma carga entra ou sai
- Detalhe da carga com valor, R$/km e piso ANTT
- Candidatar-se, desistir, aceitar ou recusar convites
- Quando escolhido: WhatsApp da empresa com mensagem pronta
- "Meus fretes": convites, escolhidos, aguardando e histórico

**Empresa**
- Cadastro com CNPJ, responsável e segmento
- Publicar carga com cálculo do piso mínimo da ANTT na hora (bloqueia abaixo do piso)
- Ver interessados (Pro aparece primeiro com selo Verificado), escolher motorista e chamar no WhatsApp
- Convidar motoristas (motorista no plano grátis pode aceitar convite)
- Marcar como entregue, reabrir ou cancelar

**Administrador (dono)**
- Visão geral: cadastros, cargas, candidaturas, contatos liberados, média de candidatos por carga, assinantes, receita recorrente, gráficos por mês, funil, rotas e veículos, histórico de ações
- Anúncios: remover e restaurar
- Cadastros: aprovar, bloquear, ver documentos, ativar plano manualmente (depois de receber o Pix)
- Planos: chave Validação/Cobrança, aprovação automática, dias de teste grátis, WhatsApp do suporte, preços e recursos de cada plano
- Piso ANTT: coeficientes editáveis quando a ANTT reajustar

**Regras de plano (valem só na fase Cobrança)**
- Empresa Grátis: 3 cargas por mês. Pro R$ 119 (ilimitado, 2 destaques). Plus R$ 249 (10 destaques)
- Motorista Grátis vê todas as cargas e aceita convites; para se candidatar precisa do Pro (R$ 19,90/mês) ou do passe semanal (R$ 7,90)
- Conta nova ganha teste grátis do Pro (30 dias motorista, 90 dias empresa, ajustável)
- Pagamento online ainda não está ligado: o usuário pede o plano, o admin recebe o Pix e ativa em Cadastros

## Tecnologia

- React + TypeScript + Vite, PWA com `vite-plugin-pwa`
- Supabase: banco Postgres, login por e-mail e senha, Realtime
- Hospedagem: Vercel (arquivo `vercel.json` já pronto)

Toda regra de negócio fica no banco (`supabase/migrations/0001_inicial.sql`): as tabelas são protegidas por RLS e as ações (publicar, candidatar, escolher, moderar) passam por funções que conferem permissão, plano e piso. Um usuário não consegue, por exemplo, ver o WhatsApp de alguém antes de fechar negócio, publicar abaixo do piso ou virar admin, mesmo chamando a API direto.

## Colocar no ar (passo a passo)

1. **Supabase**: crie um projeto em supabase.com (região São Paulo). Em *SQL Editor*, cole e rode todo o conteúdo de `supabase/migrations/0001_inicial.sql`.
2. Em *Authentication > URL Configuration*, coloque o endereço do site (ex.: `https://cargas.vercel.app`) em *Site URL* e também em *Redirect URLs* (`https://cargas.vercel.app/**`).
3. Opcional para o teste com amigos: em *Authentication > Providers > Email*, desligue *Confirm email* para entrar sem confirmar o e-mail. O envio de e-mail grátis do Supabase é limitado a poucas mensagens por hora; para produção, configure um SMTP próprio.
4. **Vercel**: importe este repositório, e em *Environment Variables* adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Supabase > Project Settings > API). Faça o deploy.
5. **Virar administrador**: crie sua conta pelo site (como empresa ou motorista) e rode no SQL Editor:
   ```sql
   update public.profiles set papel = 'admin', status = 'ativo', cadastro_completo = true
   where id = (select id from auth.users where email = 'SEU-EMAIL');
   ```
   Saia e entre de novo.

## Rodar no computador

```bash
npm install
cp .env.example .env.local   # preencha com os dados do Supabase
npm run dev
```

Com Docker, dá para subir um Supabase local: `npx supabase start` (aplica a migração) e usar a URL e a chave que ele mostrar.

## Testes do banco

`supabase/tests/rodar.sh` cria um Postgres de teste, aplica a migração e confere os fluxos e bloqueios principais (piso, contato oculto, limites de plano, convites, admin).

## Próximos passos (fase 2)

- Pagamento online das assinaturas (Pix/cartão recorrente)
- Alertas de carga nova na rota do motorista Pro (push/WhatsApp)
- Avaliação entre empresa e motorista
- Upload de foto da CNH e documentos
- Distância calculada automaticamente pela rota
