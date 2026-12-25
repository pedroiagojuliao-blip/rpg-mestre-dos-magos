# Multiplayer — RPG Mestre dos Magos

O projeto está configurado para o Supabase `ujfaugfucqavsfhqvdeu`. O esquema inicial foi aplicado diretamente ao banco e verificado.

- Autenticação: Supabase Auth (cadastro, confirmação por e-mail, login e logout).
- Dados: perfis, campanhas, participantes, fichas e eventos.
- Segurança: RLS em todas as cinco tabelas; funções auxiliares em schema privado; bucket de arquivos privado.
- Tempo real: campanhas, membros, fichas e eventos inscritos na publicação `supabase_realtime`.
- Dispositivos: interface responsiva e PWA.

Atenção: a instalação do banco foi verificada, mas ainda é necessário publicar o site em HTTPS, configurar as URLs de redirecionamento no Auth e testar com duas contas reais. Um aviso do linter permanece para a RPC autenticada de entrada por convite (`SECURITY DEFINER`), necessária para validar códigos sem expor a leitura pública das campanhas.
