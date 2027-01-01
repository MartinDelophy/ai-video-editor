# Timeline Studio — Editor de vídeo com IA no navegador

[English](README.md) | [中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | **Português** | [ไทย](README.th.md) | [Tiếng Việt](README.vi.md) | [Русский](README.ru.md) | [العربية](README.ar.md) | [Bahasa Indonesia](README.id.md) | [Italiano](README.it.md)

[![skills.sh](https://skills.sh/b/MartinDelophy/ai-video-editor)](https://skills.sh/MartinDelophy/ai-video-editor)
[![Ver todas as pessoas que contribuíram](https://img.shields.io/github/contributors/MartinDelophy/ai-video-editor?style=flat-square)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md) [![LINUX DO](https://shorturl.at/ggSqS)](https://linux.do)

❤️ [Patrocine o Timeline Studio](SPONSORS.md)

## Crie com Anna

A edição Anna combina edição assistida por IA e continuidade dos projetos:

- Descreva sua edição à Anna, revise um plano baseado nas suas instruções e nos metadados da mídia e aplique a ordenação de clipes e os cortes simples de vídeo a 1× compatíveis.
- Projetos e mídias são salvos automaticamente na nuvem da Anna e podem ser retomados com a mesma conta em outro navegador. Você também pode salvar pontos de recuperação locais.
- Refine a linha do tempo multifaixa editável, adicione vozes de IA e legendas manuais e exporte MP4 com um codificador disponível no navegador.

Esta versão de prévia é para desktop. O planejamento não analisa quadros de vídeo nem áudio; os recursos de IA local dependem do contêiner da Anna.

→ [Experimente o Timeline Studio na Anna](https://anna.partners/store/@martindelophy/timeline-studio)

## Uso responsável de síntese profunda

Esta ferramenta utiliza tecnologia de síntese profunda e destina-se exclusivamente à pesquisa técnica e ao aprendizado.

Os usuários devem garantir que:

- utilizem somente imagens ou vídeos do próprio rosto ou de pessoas que tenham concedido autorização legal;
- não criem nem divulguem conteúdo ilegal, infrator, falso ou enganoso;
- não apresentem conteúdo gerado como imagens reais nem se façam passar por outra pessoa sem o consentimento dela.

O usuário é o único responsável por quaisquer consequências legais decorrentes da violação destes requisitos.

## Novidades do projeto

- **2026-12-30** — [v1.2.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.2.0) permite ajustar a área de trabalho no computador. Arraste as divisórias para mudar a largura dos painéis ou a altura da linha do tempo. Clique duas vezes para restaurar a posição padrão.
  - As categorias permanecem visíveis ao rolar pelos adesivos. Use as setas para trocar de aba. A opção de reduzir o movimento desativa as ondulações na ferramenta ativa e na prévia.
  - Conecte seu proxy LiteLLM para gerar imagens e vídeos. As vozes Hojo preservam intervalos numéricos e apóstrofos tipográficos.
- **2026-12-29** — Conecte o HaryAI com sua própria chave de API para gerar vídeos a partir de texto ou de uma imagem. O Studio Router permite gerar imagens e vídeos. Oito plugins na nuvem aceitam um [vídeo de referência](docs/video-reference.md) para seguir a câmera ou a ação. O Puter permite editar clipes e o ComfyUI pode carregá-los em um fluxo de trabalho.
  - O [Enquadramento inteligente](docs/smart-framing.md) traz opções para fala, dança, entrevista e esporte. A câmera segue a pessoa e abre o plano em gestos amplos. Os avisos levam aos trechos em que você pode ajustar os quadros-chave. A prévia da ocultação continua visível ao arrastar o controle de tempo.
  - Em **Ocultação inteligente**, detecte um rosto ou marque uma placa ou conversa. O mosaico, o desfoque ou a máscara sólida acompanham o alvo no dispositivo. Se o rastreamento falhar, o quadro inteiro do clipe fica coberto. Marque o alvo novamente e confira o vídeo exportado antes de compartilhar.
- **2026-12-28** — O fluxo óptico suaviza as piscadas e os movimentos dos lábios do avatar. Se o WebGPU for interrompido, o editor tenta novamente. No modo “Alta qualidade”, você pode retomar a geração após recarregar a página usando os mesmos arquivos e ajustes no mesmo navegador.
  - Três novos efeitos acompanham os movimentos do rosto — Borboletas de vidro, Coroa lunar e Visor cibernético.
  - Com o loopling, você pode gerar vídeos a partir de textos ou imagens. As legendas WebVTT importadas agora exibem corretamente as aspas e as referências numéricas de caracteres.
- **2026-12-27** — Em caso de falha temporária na rede, os plugins de geração repetem a consulta de status ou o download sem enviar uma nova solicitação de geração.
- **2026-12-24** — Adicionamos o MartLLM. A narração mantém horários e proporções no mesmo segmento e reconhece apóstrofos tipográficos e travessões em inglês.
- **2026-12-22** — Adicionamos ImagineArt, Atlas Cloud e Magic Hour. O chat do Claude está disponível em 13 idiomas e só aparece quando o servidor configurado está acessível. Na exportação, as legendas mudam no quadro exato do corte.
- **2026-12-21** — [v1.1.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.1.0) traz salvamento automático no navegador, busca e substituição em todas as legendas e importação e exportação de capítulos com marcações de tempo do YouTube ou WebVTT.

[Últimos commits na main](https://github.com/MartinDelophy/ai-video-editor/commits/main/)

<details>
<summary>Atualizações anteriores</summary>

- **2026-11-13** — Na importação de vídeos, as miniaturas da linha do tempo são extraídas em lote. A prévia acompanha melhor o cursor de reprodução ao arrastá-lo e mantém os mesmos tempos dos quadros. Arrastar o cursor de reprodução exige menos cálculos repetidos, especialmente em projetos com muitos clipes.
- **2026-11-10** — A biblioteca de mídia agora tem 120 efeitos sonoros para buscar, ouvir e adicionar à linha do tempo. Efeitos e músicas usam a mesma curva. Arraste o centro para ajustar o volume e os dois pontos para ajustar a entrada e a saída graduais. Redemoinho de memórias adiciona efeitos sonoros nas batidas principais. Ao arrastar vários clipes selecionados, uma guia indica o alinhamento e o grupo encaixa sem alterar o espaçamento entre eles.
- **2026-11-09** — Adicionamos dois modelos rítmicos editáveis. Perspectiva 3D combina quatro faixas que abrem e fecham com 16 cartões de imagem sobre imagem substituíveis. Redemoinho de memórias monta um túnel de vitrais com fotos ou quadros dos 48 espaços e depois mostra as cenas completas. As rodas de cor no desktop agora têm uma parada RGB para conferir os níveis SDR após a correção. A exportação 4K offline carrega a mídia sob demanda e reduz o uso de memória ao gravar arquivos MP4 e MOV grandes.
- **2026-11-08** — Na janela Substituir clipe, arraste as alças para ajustar cada extremidade ou arraste o trecho selecionado para movê-lo mantendo a duração e a velocidade de reprodução. O ícone de fechar fica centralizado no computador e no celular. O painel de propriedades acompanha o clipe selecionado na linha do tempo ou na prévia. Os ajustes de imagem sobre imagem ocupam a altura disponível e podem ser rolados. A prévia destaca o clipe visual selecionado, e losangos marcam os quadros-chave nas faixas de imagem e sobreposição. Os nomes das faixas VFX cabem na coluna, e a prévia dos efeitos fica mais leve ao arrastar o cursor da linha do tempo. Adicionamos Cartas giratórias, um modelo quadrado com abertura neon, dez cortes substituíveis e trilha sincronizada com o BPM. Arraste um losango em um clipe de imagem ou sobreposição para mudar o tempo do quadro-chave. Cada naipe das cartas giratórias pode mostrar uma foto ou um vídeo. Quatro modelos editáveis foram adicionados: sete painéis, filme neon, ondas concêntricas e máscaras em degraus. O WebMCP permite revisar e anexar modelos rítmicos, inspecionar efeitos da linha do tempo e configurar transições de máscara. A Skill do Timeline Studio descreve o fluxo.
- **2026-11-07** — Adicionamos Modelos depois dos efeitos especiais. Insira suas imagens, vídeos e música opcional na montagem editável em três painéis e ajuste o tempo antes de adicionar à linha do tempo. A prévia de retícula e de vários painéis ficou mais fluida. As configurações do modelo ficam no painel direito, e a trilha integrada acompanha o BPM. Clique com o botão direito em um clipe principal ou sobreposto para substituí-lo por um trecho escolhido sem alterar sua posição nem duração. A prévia decodifica antes do corte o plano seguinte e os próximos clipes sobrepostos para suavizar a reprodução. A janela de substituição mostra miniaturas, uma barra horizontal quando há mais de quatro mídias e a velocidade necessária para ajustar o trecho selecionado.

</details>

Consulte o [Roadmap](ROADMAP.md) para o trabalho planejado, [Releases](https://github.com/MartinDelophy/ai-video-editor/releases) para mudanças publicadas e [Issues](https://github.com/MartinDelophy/ai-video-editor/issues) para tarefas e erros.

## O que ele pode produzir?

Explore exemplos reproduzíveis de antes e depois e receitas de edição:

→ [AI Video Editing Skills Handbook](https://github.com/MartinDelophy/timeline-studio-handbook)

<p align="center">
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/daily?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/weekly?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
</p>

O Timeline Studio é um editor de vídeo com IA, local e executado no navegador. Ele combina uma linha do tempo multifaixa no estilo CapCut com narração por IA, legendas automáticas, visão computacional, avatares falantes e exportação offline determinística.

[Abrir o editor](https://video-editor.ai-creator.top/) · [Ver a demonstração](https://youtu.be/LMbinQvsBzU) · [Hugging Face Space](https://huggingface.co/spaces/haixin/timeline-studio)

![Editor Timeline Studio](docs/screenshots/editor-timeline.png)

## Principais recursos

- Narração multilíngue com Piper/VITS ONNX e Kokoro 82M.
- Música local por IA com Stable Audio 3 Small Q4 ONNX via WebGPU, tradução de prompts livres, opções de 30/60/90/120 segundos, loops longos orientados pela forma de onda, cache persistente do modelo e inclusão automática em Meus recursos.
- Legendas automáticas com Whisper small q8 ONNX.
- Enquadramento inteligente com YOLOS tiny e MODNet.
- Separação de voz e música e avatares com JoyVASA e LivePortrait.
- Edição multifaixa com sobreposições, máscaras, filtros, animações e quadros-chave.
- Exportação MP4/WebM no navegador com WebCodecs e mixagem de áudio.
- PWA instalável, cache local de modelos e projetos `.timeline`.

## Demonstração de voz por IA

https://github.com/user-attachments/assets/304a744e-d620-4380-9c17-19af3726f5a4

## Agent Skill

Este repositório inclui o Agent Skill [`edit-timeline-studio`](skills/edit-timeline-studio/SKILL.md) para planejar, executar e verificar linhas do tempo de vídeo editáveis. A instalação requer o GitHub CLI 2.90.0 ou posterior.

A instalação pelo [skills.sh](https://skills.sh/MartinDelophy/ai-video-editor) requer Node.js 22.20.0 ou posterior.

```bash
npx skills add MartinDelophy/ai-video-editor --skill edit-timeline-studio
```

```bash
# Claude Code
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent claude-code --scope user

# Codex
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent codex --scope user
```

Adicione `--pin v1.0.8` para instalar a versão verificada em vez de acompanhar a release mais recente. Antes de instalar, você pode conferir o conteúdo com `gh skill preview MartinDelophy/ai-video-editor edit-timeline-studio`.

## Roteiro

- **Agora:** fortalecer a exportação offline determinística, melhorar a confiabilidade da linha do tempo e ampliar os testes de ponta a ponta no navegador.
- **Em seguida:** ampliar a paridade da renderização headless, os comandos WebMCP que podem ser revisados e o compartilhamento de modelos de projeto.
- **Mais adiante:** adicionar revisão colaborativa, uma interface de extensões e mais modelos de IA verificados localmente.

As prioridades são definidas em [GitHub Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions).

## Procuramos ajuda

Contribuições sobre mídia no navegador, WebCodecs, WebGPU/ONNX, UX da linha do tempo, localização, testes e documentação são bem-vindas. Relate bugs reproduzíveis em [Issues](https://github.com/MartinDelophy/ai-video-editor/issues), compartilhe ideias em [Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions) ou envie correções, testes, traduções e exemplos objetivos.

## Início rápido

Requer Node.js 20+ e um navegador Chromium moderno. WebGPU é recomendado.

```bash
git clone https://github.com/MartinDelophy/ai-video-editor.git
cd ai-video-editor
npm install
npm run dev
```

## Validação

```bash
npm run build
npm run check
```

## Apoio e feedback

Se este projeto for útil para você, considere dar uma ⭐ Star. Se encontrar algum problema, [abra uma Issue](https://github.com/MartinDelophy/ai-video-editor/issues).

Participe da nossa [comunidade no Discord](https://discord.gg/uq2uvUTBr) para tirar dúvidas, compartilhar feedback e conversar com outros usuários e colaboradores.

## Licença

[MIT](LICENSE)

## ❤️ Agradecimentos

Agradecemos a todas as pessoas que escrevem código, corrigem erros, melhoram as traduções e a documentação, relatam problemas ou compartilham ideias. Com a ajuda de vocês, cada vez mais pessoas conseguem editar vídeos com facilidade no Timeline Studio.

[![Ver todas as pessoas que contribuíram](docs/images/contributors.svg)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)

[Ver todas as pessoas que contribuíram](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors) · [Como contribuir](CONTRIBUTING.md)

## Star History

<a href="https://www.star-history.com/?repos=MartinDelophy/ai-video-editor">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
    <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
  </picture>
</a>
