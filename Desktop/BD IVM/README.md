# IVM RH — Instituto Viva Melhor

Sistema web de gestão de RH e colaboradores (Next.js + Supabase + JWT).

## 1. Configurar o Supabase

1. Crie um projeto no [Supabase](https://supabase.com).
2. No SQL Editor, execute `supabase/schema.sql`.
3. Copie `.env.example` para `.env.local` e preencha URL, anon key, **service_role** e `JWT_SECRET`.

## 2. Instalar e iniciar

```bash
npm install
npm run seed
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000).

Conta MASTER padrão (criada pelo seed, se ainda não existir):

- E-mail: `master@ivm.org.br`
- Senha: `IVM@Master2026!`

## Perfis

- **MASTER:** CRUD completo de colaboradores e gestão de contas do RH.
- **ADMIN:** inclusão e edição (sem exclusão permanente e sem gestão de usuários).
- **OPERADOR:** visualização e inclusão; edição sem campos financeiros; sem exclusão.
