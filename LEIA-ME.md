# Central JC — versão independente

Funciona sem o Claude: login próprio, banco na nuvem grátis (Supabase), dados cifrados de ponta a ponta e app instalável no Windows, Mac e iPhone.

## Segurança
- Sua senha nunca sai do aparelho. Dela saem três chaves (PBKDF2-SHA256, 600.000 iterações): uma para o login, uma para cifrar (AES-256-GCM) e uma para esconder o nome de cada documento (HMAC-SHA256).
- O banco guarda só texto cifrado. Regras do banco (RLS) impedem que outra conta sequer leia o texto cifrado.
- Se esquecer a senha, os dados não podem ser recuperados. Guarde-a num gerenciador de senhas.
- "Sair" (canto inferior direito) apaga as chaves daquele aparelho.

## Colocar no ar (uma vez, ~10 min)
1. **Banco:** em supabase.com, crie um projeto (região São Paulo). Abra *SQL Editor*, cole o conteúdo de `supabase.sql` e clique *Run*.
2. **Chaves:** em *Project Settings → API*, copie a *Project URL* e a *publishable/anon key* para `config.js`.
3. **Hospedagem grátis:** envie a pasta inteira para um repositório no GitHub e ative *Settings → Pages* (branch `main`, pasta `/`). Ou arraste a pasta em app.netlify.com/drop.
4. Abra o endereço, toque em **Criar conta**, confirme pelo e-mail e entre.

## Instalar
- **Windows e Mac:** abra no Chrome ou Edge → ícone de instalar na barra de endereço → *Instalar Central JC*.
- **iPhone:** abra no Safari → Compartilhar → *Adicionar à Tela de Início*.
Todos usam o mesmo login e sincronizam em tempo real.

## Mudar coisas sem o Claude
- Rotina do Meu Dia: no próprio app (editar, criar, apagar tarefas).
- Textos e roteiros: `apps/estudio.html` (procure o bloco `ROTEIROS`).
- Trilha de estudo: `apps/plataforma.html` (array `MODS`).
Depois de editar, envie o arquivo de novo para o GitHub; o app atualiza sozinho.
