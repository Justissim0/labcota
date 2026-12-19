# LabCota

Vitrine e comparador de orçamentos de **reagentes, biologia molecular, vidraria, insumos, equipamentos e serviços laboratoriais** voltado a pesquisadores no Brasil.

🔗 **Acesse online:** https://justissim0.github.io/labcota/

## Funcionalidades principais
- **Busca com sugestões ao vivo** por nome, marca ou número CAS (ex.: `75-05-8`)
- **60 produtos e serviços** divididos em 6 departamentos (`Reagentes`, `Biologia Molecular`, `Vidraria`, `Insumos`, `Equipamentos` e `Serviços`) com ≥ 3 ofertas por item
- **Comparação lado a lado** com dados verificados do PubChem (fórmula molecular, massa molar, CID e alertas GHS)
- **Cadastrar Produto**: adicione novos itens e até 3 fornecedores diretamente pela interface (salvo localmente no navegador)
- **Colar Lista**: importe listas de reagentes em texto livre (ex.: do WhatsApp ou protocolos)
- **Carrinho deslizante e fechamento em 2 colunas**:
  - Cenários automáticos (*Mais barato*, *Mais rápido* e *1 só fornecedor*)
  - Cálculo de frete grátis, taxa de cadeia fria e pedido mínimo
  - Alertas regulatórios (`PF`, `EB`, `ANVISA`, `ISO 17025 / RBC`, `CADRI / PGRSS`)
  - Exportação do **Mapa de 3 Orçamentos (PDF A4)**, **Planilha CSV (Excel Brasil)** e mensagens prontas de **RFQ (WhatsApp e E-mail)**
- **Guia FAPESP / CNPq / CAPES / FINEP / Lei 14.133** com checklist e calculadora de verba

## Como rodar localmente ou validar os testes
O site é 100% estático (HTML, CSS e JavaScript puro, sem dependências externas). Basta abrir `index.html` ou servir a pasta com qualquer servidor HTTP local.

Para executar a suíte de testes automatizados:

```bash
node scripts/test_engine.mjs
```

> **Aviso:** Os preços, estoques, prazos, CNPJs e distribuidores exibidos neste protótipo são dados de referência demonstrativos para validação do fluxo e coleta de feedback.
