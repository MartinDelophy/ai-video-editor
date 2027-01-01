# Timeline Studio — Editor video con IA nel browser

[English](README.md) | [中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Português](README.pt-BR.md) | [ไทย](README.th.md) | [Tiếng Việt](README.vi.md) | [Русский](README.ru.md) | [العربية](README.ar.md) | [Bahasa Indonesia](README.id.md) | **Italiano**

[![Demo online](https://img.shields.io/badge/Live_Demo-Timeline_Studio-35ead9?style=flat-square)](https://video-editor.ai-creator.top/)
[![Licenza MIT](https://img.shields.io/github/license/MartinDelophy/ai-video-editor?style=flat-square)](LICENSE)
[![skills.sh](https://skills.sh/b/MartinDelophy/ai-video-editor)](https://skills.sh/MartinDelophy/ai-video-editor)
[![Tutte le persone che hanno contribuito](https://img.shields.io/github/contributors/MartinDelophy/ai-video-editor?style=flat-square)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)
[![Le pull request sono benvenute](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md)

❤️ [Sostieni Timeline Studio](SPONSORS.md)

Timeline Studio è un editor video che privilegia l’elaborazione locale nel browser. Disponi le clip su una timeline multitraccia, crea la voce narrante e i sottotitoli, quindi esporta il video senza installare un’applicazione desktop.

[Apri l’editor](https://video-editor.ai-creator.top/) · [Guarda la demo](https://youtu.be/LMbinQvsBzU) · [Guida completa in inglese](README.md)

![Interfaccia di Timeline Studio](docs/screenshots/editor-timeline.png)

## Uso responsabile dei contenuti sintetici

Questo strumento è destinato esclusivamente alla ricerca tecnica e all’apprendimento. Usa solo foto o video del tuo volto o di persone che ti hanno dato una valida autorizzazione. Non creare né diffondere contenuti illegali, falsi, ingannevoli o lesivi dei diritti altrui. Non presentare i contenuti generati come riprese autentiche e non impersonare altre persone senza il loro consenso. Chi utilizza lo strumento si assume ogni responsabilità legale derivante dalla violazione di queste regole.

## Novità del progetto

- **2026-12-30** — [v1.2.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.2.0) permette di personalizzare lo spazio di lavoro sul computer. Trascina i divisori per regolare la larghezza dei pannelli o l’altezza della timeline. Fai doppio clic per ripristinare la posizione iniziale.
  - Le categorie restano visibili mentre scorri gli adesivi. Puoi cambiare scheda con i tasti freccia. Se attivi la riduzione del movimento, le increspature sullo strumento attivo e sull’anteprima si disattivano.
  - Collega il tuo proxy LiteLLM per generare immagini e video. Le voci Hojo mantengono gli intervalli numerici e gli apostrofi tipografici.
- **2026-12-29** — Collega HaryAI con la tua chiave API per generare video da un testo o da un’immagine. Studio Router consente di generare sia immagini sia video. Otto plugin cloud accettano un [video di riferimento](docs/video-reference.md) per riprodurre i movimenti della telecamera o l’azione. Puter permette di modificare i video e ComfyUI di caricarli in un flusso di lavoro.
  - [Inquadratura smart](docs/smart-framing.md) offre profili per parlato, danza, interviste e sport. Segue la persona e allarga il campo per i gesti ampi. Gli avvisi portano ai fotogrammi chiave da regolare. L’anteprima dell’oscuramento resta visibile quando trascini il cursore.
  - In **Oscuramento smart**, rileva un volto o racchiudi una targa o un messaggio. Mosaico, sfocatura e tinta unita seguono il soggetto sul dispositivo. Se il tracciamento si interrompe, viene coperto tutto il fotogramma della clip. Seleziona di nuovo il soggetto e controlla il video esportato prima di condividerlo.
- **2026-12-28** — Il flusso ottico rende più fluidi i battiti delle palpebre e i movimenti delle labbra dell’avatar. Se WebGPU si interrompe, l’editor riprova in automatico. In modalità «Alta qualità» puoi riprendere dopo aver ricaricato la pagina usando gli stessi file e le stesse impostazioni nello stesso browser.
  - Tre nuovi effetti seguono i movimenti del viso — Farfalle di vetro, Corona lunare e Visiera cyber.
  - Con loopling puoi generare video da testi o immagini. I sottotitoli WebVTT importati mostrano correttamente le virgolette e i caratteri codificati con riferimenti numerici.
- **2026-12-27** — In caso di problemi di rete temporanei, i plugin di generazione riprovano a verificare lo stato o a scaricare il file senza avviare un nuovo processo di generazione.
- **2026-12-24** — Aggiunto il supporto per MartLLM. La voce narrante mantiene orari e proporzioni nello stesso segmento e riconosce gli apostrofi tipografici e le lineette nei testi inglesi.
- **2026-12-22** — Aggiunto il supporto per ImagineArt, Atlas Cloud e Magic Hour. La chat di Claude è disponibile in 13 lingue e compare solo quando il server configurato è raggiungibile. In fase di esportazione, i sottotitoli cambiano sul fotogramma esatto del taglio.
- **2026-12-21** — [v1.1.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.1.0) introduce il salvataggio automatico nel browser, la ricerca e sostituzione in tutti i sottotitoli e l’importazione e l’esportazione dei capitoli tramite i timestamp di YouTube o il formato WebVTT.

[Ultimi commit su main](https://github.com/MartinDelophy/ai-video-editor/commits/main/)

<details>
<summary>Aggiornamenti precedenti</summary>

- **2026-11-13** — Il caricamento in blocco delle miniature rende più fluido lo scorrimento della timeline nei progetti con molte clip.
- **2026-11-10** — La libreria offre 120 effetti sonori con ricerca e anteprima. Volume e dissolvenze si regolano sulla timeline.
- **2026-11-09** — Due nuovi modelli a ritmo di musica usano immagini e video personalizzati. L’esportazione offline in 4K richiede meno memoria.
- **2026-11-08** — Puoi sostituire una clip scegliendo l’intervallo della sorgente e trascinare i fotogrammi chiave per regolarne la posizione.
- **2026-11-07** — Nella sezione Modelli puoi creare un montaggio a tre pannelli con i tuoi file e regolarne il tempo in BPM.

</details>

## Funzionalità principali

- Crea voci narranti in più lingue con Piper e Kokoro e genera sottotitoli automatici con Whisper.
- Anima un ritratto a tempo con la voce narrante grazie a JoyVASA e LivePortrait. Guarda un’anteprima di massimo quattro secondi o genera il video per l’intera durata dell’audio in modalità «Alta qualità».
- Monta video su più tracce con sovrapposizioni, maschere, filtri, animazioni e fotogrammi chiave.
- Salva i progetti in formato `.timeline` ed esporta video MP4 o WebM con WebCodecs.

## Guida rapida

Usa Node.js 20 o una versione successiva e un browser aggiornato basato su Chromium. Alcune funzioni di IA richiedono WebGPU.

```bash
git clone https://github.com/MartinDelophy/ai-video-editor.git
cd ai-video-editor
npm install
npm run dev
```

## Compilazione e verifiche

```bash
npm run build
npm run check
```

## Assistenza e suggerimenti

[Segnala un problema](https://github.com/MartinDelophy/ai-video-editor/issues) · [Unisciti alla community su Discord](https://discord.gg/uq2uvUTBr) · [Piano di sviluppo](ROADMAP.md)

## Licenza

Il codice sorgente originale di Timeline Studio è distribuito con [licenza MIT](LICENSE). I modelli di terze parti, i relativi pesi, i set di dati, i caratteri e le altre risorse sono soggetti alle rispettive licenze e condizioni d’uso. Prima di ridistribuirli o di usarli a fini commerciali, consulta [MODEL_LICENSES.md](MODEL_LICENSES.md).

## ❤️ Grazie a chi contribuisce

Grazie a chi scrive codice, corregge bug, migliora le traduzioni e la documentazione, segnala problemi o condivide idee. Il vostro lavoro rende il montaggio video con Timeline Studio più accessibile a tutti.

[![Tutte le persone che hanno contribuito](docs/images/contributors.svg)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)

[Scopri chi ha contribuito](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors) · [Come contribuire](CONTRIBUTING.md)

## Star History

<a href="https://www.star-history.com/?repos=MartinDelophy/ai-video-editor">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
    <img alt="Andamento delle stelle su GitHub" src="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
  </picture>
</a>
