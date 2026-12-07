# Fase 1 — checkpoint 07/12/2026

Base: PR #13, commit cefc7fcf5008f5b50d1c2c516e7b29a79f5c2461. Versão candidata: 0.9.3.

- Preferir cargo estruturado da experiência profissional atual ao headline quando há vínculo de empresa e intervalo de datas vigente.
- Priorizar experiência da empresa identificada no cabeçalho quando há mais de uma experiência atual.
- Resolver a URL da empresa diretamente quando o cabeçalho não contém href, mas a experiência vigente contém o link.
- Preservar títulos com preposição, como Especialista em Crédito.
- Exigir intervalo de datas terminando em Presente/Present/etc.; uma menção em texto descritivo não basta.
- Regressões locais do extrator e validador da extensão passaram antes do ajuste de versão; a CI do novo SHA ainda deve ser confirmada.
- PR #13 permanece sem merge. PRs #14/#15 não são promovidas nesta rodada; integrar as correções após homologação sequencial.
- Gate issue #16: 30–50 perfis reais distintos, métricas por campo, persistência e sincronização real. Fixtures sintéticas não são aceite factual.
- Não foram alteradas infraestrutura, credenciais ou produção.
