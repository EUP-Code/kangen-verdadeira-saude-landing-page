# IVM RH — Instituto Viva Melhor

Sistema web de gestão de RH e colaboradores (Next.js + Supabase + JWT), com onboarding obrigatório, assinatura eletrônica, informes e gestão documental.

## 1. Configurar o Supabase

1. Crie um projeto no [Supabase](https://supabase.com).
2. No SQL Editor, execute `supabase/schema.sql` (idempotente — inclui onboarding, informes, documentos, auditoria e buckets de Storage).
3. Copie `.env.example` para `.env.local` e preencha URL, anon key, **service_role** e `JWT_SECRET`.

## 2. Instalar e iniciar

```bash
npm install
npm run docs
npm run seed
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000).

### Conta MASTER (RH)

- E-mail: `master@ivm.org.br`
- Senha: `IVM@Master2026!`

### Portal do colaborador (demo)

- E-mail: `colaborador@ivm.org.br`
- Senha: `IVM@Colab2026!`
- O primeiro acesso exige aceite dos termos (Sala Segura, Código de Conduta, Saúde e Bem-Estar) e assinatura eletrônica.

## Perfis de RH

- **MASTER:** CRUD completo de colaboradores, gestão de contas do RH, informes, documentos e exportação de ficha em PDF.
- **ADMIN:** inclusão e edição (sem exclusão permanente e sem gestão de usuários).
- **OPERADOR:** visualização e inclusão; edição sem campos financeiros; sem exclusão.

## Módulos desta etapa

- Onboarding bloqueante no primeiro acesso do colaborador
- Assinatura por canvas (PNG no bucket `assinaturas-digitais`) ou nome digitado
- Feed de informes (`informes_rh`) no portal e publicação no painel do RH
- Repositório `documentos_colaborador` com upload no Storage e aprovação pelo RH
- Exportação da ficha em PDF com aceites, data/hora e imagem da assinatura
