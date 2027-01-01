# Timeline Studio — Éditeur vidéo IA dans le navigateur

[English](README.md) | [中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | **Français** | [Deutsch](README.de.md) | [Português](README.pt-BR.md) | [ไทย](README.th.md) | [Tiếng Việt](README.vi.md) | [Русский](README.ru.md) | [العربية](README.ar.md) | [Bahasa Indonesia](README.id.md) | [Italiano](README.it.md)

[![skills.sh](https://skills.sh/b/MartinDelophy/ai-video-editor)](https://skills.sh/MartinDelophy/ai-video-editor)
[![Voir toutes les personnes qui ont contribué](https://img.shields.io/github/contributors/MartinDelophy/ai-video-editor?style=flat-square)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md) [![LINUX DO](https://shorturl.at/ggSqS)](https://linux.do)

❤️ [Soutenir Timeline Studio](SPONSORS.md)

## Créez avec Anna

La version Anna associe montage assisté par IA et reprise de vos projets :

- Décrivez votre montage à Anna, examinez un plan fondé sur vos instructions et les métadonnées des médias, puis appliquez les réorganisations de clips et les découpes simples de vidéos à 1× prises en charge.
- Les projets et leurs médias sont enregistrés automatiquement dans le cloud Anna et peuvent être repris avec le même compte dans un autre navigateur. Des points de récupération locaux sont également disponibles.
- Affinez le montage dans la timeline multipiste modifiable, ajoutez des voix IA et des sous-titres manuels, puis exportez en MP4 avec un encodeur disponible dans le navigateur.

Cette préversion est destinée aux ordinateurs. La planification n’analyse ni les images ni le son ; les fonctions IA locales dépendent des capacités du conteneur Anna.

→ [Essayer Timeline Studio sur Anna](https://anna.partners/store/@martindelophy/timeline-studio)

## Utilisation responsable de la synthèse profonde

Cet outil repose sur une technologie de synthèse profonde et est destiné exclusivement à la recherche technique et à l’apprentissage.

Les utilisateurs doivent veiller à :

- utiliser uniquement des images ou vidéos de leur propre visage, ou celles de personnes ayant donné une autorisation légale ;
- ne créer ni diffuser aucun contenu illégal, contrefaisant, faux ou trompeur ;
- ne pas présenter le contenu généré comme une séquence authentique et ne pas usurper l’identité d’une autre personne sans son consentement.

L’utilisateur assume seul toute responsabilité juridique découlant du non-respect de ces exigences.

## Actualités du projet

- **2026-12-30** — [v1.2.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.2.0) permet de réorganiser l’espace de travail sur ordinateur. Faites glisser les séparateurs pour régler la largeur des panneaux et la hauteur de la timeline. Un double-clic rétablit la position initiale.
  - Les catégories restent visibles quand vous faites défiler les autocollants. Les flèches du clavier permettent de changer d’onglet. La réduction des animations désactive les ondulations sur l’outil actif et le bouton d’aperçu.
  - Connectez votre proxy LiteLLM pour générer des images et des vidéos. Les voix Hojo conservent les plages de nombres et les apostrophes typographiques.
- **2026-12-29** — Connectez HaryAI avec votre propre clé API pour créer des vidéos à partir de texte ou d’une image. Studio Router permet de générer des images et des vidéos. Huit extensions cloud acceptent une [vidéo de référence](docs/video-reference.md) pour reprendre les mouvements de caméra ou l’action. Puter permet de modifier une vidéo et ComfyUI de la charger dans un flux de travail.
  - [Cadrage intelligent](docs/smart-framing.md) propose quatre préréglages pour les discours, la danse, les entretiens et le sport. La caméra suit la personne et élargit le plan lors des grands gestes. Les alertes mènent aux images clés à ajuster. L’aperçu du masquage reste visible pendant le défilement. Au relâchement du curseur, le masque s’affiche sur l’image exacte de la vidéo source.
  - Dans **Masquage suivi**, détectez un visage ou encadrez une plaque ou un message. La mosaïque, le flou ou l’aplat suit la cible sur votre appareil. En cas de perte du suivi, toute l’image du clip est masquée. Recadrez la cible et vérifiez la vidéo exportée avant de la partager.
- **2026-12-28** — Le flux optique rend les clignements des yeux et les mouvements des lèvres de l’avatar plus fluides. Le rendu redémarre automatiquement si WebGPU s’interrompt. En mode « Haute qualité », vous pouvez reprendre après avoir rechargé la page avec les mêmes fichiers et réglages dans le même navigateur.
  - Trois nouveaux effets suivent les mouvements du visage — Papillons de verre, Couronne lunaire et Visière cyber.
  - Générez une vidéo à partir de texte ou d’images avec loopling. Les guillemets et les références numériques de caractères s’affichent correctement dans les sous-titres WebVTT importés.
- **2026-12-27** — En cas de panne réseau passagère, les modules de génération réessaient de vérifier l’état de la tâche ou de télécharger le fichier sans lancer une nouvelle génération.
- **2026-12-24** — Ajout de MartLLM. Les heures et les rapports numériques restent dans un même segment de voix off. Les apostrophes typographiques et les tirets sont mieux pris en charge en anglais.
- **2026-12-22** — Ajout d’ImagineArt, d’Atlas Cloud et de Magic Hour. Le chat Claude est disponible en 13 langues et ne s’affiche que si le serveur configuré est accessible. À l’export, les sous-titres changent à l’image exacte de la coupe.
- **2026-12-21** — [v1.1.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.1.0) ajoute la sauvegarde automatique dans le navigateur, la recherche et le remplacement dans tous les sous-titres ainsi que l’import et l’export de chapitres au format WebVTT ou avec des horodatages YouTube.

[Derniers commits sur main](https://github.com/MartinDelophy/ai-video-editor/commits/main/)

<details>
<summary>Mises à jour précédentes</summary>

- **2026-11-13** — Les vignettes de la timeline sont extraites par lot à l’importation. L’aperçu suit plus rapidement le déplacement de la tête de lecture et conserve les mêmes horodatages. Le déplacement de la tête de lecture évite des calculs répétés, surtout dans les projets contenant de nombreux clips.
- **2026-11-10** — La bibliothèque de médias propose 120 effets sonores à rechercher, écouter et ajouter à la timeline. Les effets et la musique partagent une courbe. Faites glisser le milieu pour régler le volume et les deux points pour régler les fondus. Tourbillon de souvenirs ajoute des effets sonores aux temps forts. Le déplacement d’une sélection affiche un repère d’alignement et conserve l’espacement entre les clips lors de l’aimantation.
- **2026-11-09** — Deux modèles rythmiques modifiables font leur arrivée. Perspective 3D combine quatre ouvertures en bande et 16 cartes en incrustation remplaçables. Tourbillon de souvenirs assemble les photos ou images vidéo des 48 emplacements en un tunnel de vitraux avant de montrer les plans entiers. Les roues chromatiques sur ordinateur intègrent une parade RVB pour contrôler les niveaux SDR après étalonnage. L’exportation 4K hors ligne charge les médias à la demande et réduit la pression sur la mémoire pour les gros fichiers MP4 et MOV.
- **2026-11-08** — Dans la fenêtre Remplacer le clip, faites glisser les poignées pour ajuster chaque extrémité, ou la plage sélectionnée pour la déplacer en conservant sa durée et sa vitesse de lecture. L’icône de fermeture est centrée sur ordinateur et mobile. Le panneau des propriétés suit le clip sélectionné dans la timeline ou l’aperçu. Les réglages d’incrustation occupent la hauteur disponible et défilent. L’aperçu met en évidence le clip visuel sélectionné et des losanges repèrent ses images clés. Les noms des pistes VFX tiennent dans la colonne et l’aperçu des effets est allégé pendant le déplacement de la tête de lecture. Ajout de Cartes tournantes, un modèle carré avec une intro néon, dix plans remplaçables et une musique calée sur le tempo. Faites glisser un losange sur un clip visuel ou incrusté pour déplacer son image clé dans le temps. Chaque enseigne des cartes tournantes accepte une photo ou une vidéo. Quatre modèles modifiables ont été ajoutés : sept volets, pellicule néon, ondulations concentriques et masques décalés. WebMCP permet de vérifier et d’ajouter des modèles rythmiques, d’inspecter les effets et de régler les transitions par masque. La Skill Timeline Studio décrit la procédure.
- **2026-11-07** — Ajout de l’espace Modèles après les effets spéciaux. Insérez vos images, vidéos et une musique facultative dans le montage à trois panneaux, puis réglez le tempo avant de l’ajouter à la timeline. L’aperçu de la trame et des panneaux est plus fluide. Les réglages du modèle sont à droite, avec une musique intégrée calée sur le BPM. Un clic droit sur un clip principal ou incrusté permet de le remplacer par un intervalle choisi sans modifier sa position ni sa durée. L’aperçu décode à l’avance le plan suivant et les incrustations à venir pour fluidifier les coupes. La fenêtre de remplacement affiche des vignettes, une barre horizontale au-delà de quatre médias et la vitesse requise pour ajuster la plage choisie.

</details>

Consultez la [Roadmap](ROADMAP.md) pour les travaux prévus, les [Releases](https://github.com/MartinDelophy/ai-video-editor/releases) pour les changements publiés et les [Issues](https://github.com/MartinDelophy/ai-video-editor/issues) pour les tâches et anomalies.

## Que peut-il produire ?

Découvrez des exemples avant/après reproductibles et des recettes de montage :

→ [AI Video Editing Skills Handbook](https://github.com/MartinDelophy/timeline-studio-handbook)

<p align="center">
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/daily?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/weekly?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
</p>

Timeline Studio est un éditeur vidéo IA local qui fonctionne dans le navigateur. Il associe une timeline multipiste inspirée de CapCut à la synthèse vocale, aux sous-titres automatiques, aux outils de vision, aux avatars parlants et à un export hors ligne déterministe.

[Ouvrir l’éditeur](https://video-editor.ai-creator.top/) · [Voir la démo](https://youtu.be/LMbinQvsBzU) · [Hugging Face Space](https://huggingface.co/spaces/haixin/timeline-studio)

![Éditeur Timeline Studio](docs/screenshots/editor-timeline.png)

## Fonctionnalités principales

- Voix multilingues avec Piper/VITS ONNX et Kokoro 82M.
- Musique IA locale avec Stable Audio 3 Small Q4 ONNX via WebGPU, traduction des descriptions libres, durées de 30/60/90/120 secondes, boucles longues guidées par la forme d’onde, cache persistant du modèle et ajout automatique à Mes ressources.
- Sous-titres automatiques avec Whisper small q8 ONNX.
- Cadrage intelligent avec YOLOS tiny et MODNet.
- Séparation voix/musique et avatars via JoyVASA et LivePortrait.
- Montage multipiste avec incrustations, masques, filtres, animations et images clés.
- Export MP4/WebM dans le navigateur avec WebCodecs et mixage audio.
- PWA installable, cache local des modèles et projets `.timeline`.

## Démo de voix off IA

https://github.com/user-attachments/assets/304a744e-d620-4380-9c17-19af3726f5a4

## Agent Skill

Ce dépôt comprend l’Agent Skill [`edit-timeline-studio`](skills/edit-timeline-studio/SKILL.md), conçu pour planifier, exécuter et vérifier des timelines vidéo modifiables. Son installation nécessite GitHub CLI 2.90.0 ou une version ultérieure.

L’installation via [skills.sh](https://skills.sh/MartinDelophy/ai-video-editor) nécessite Node.js 22.20.0 ou une version ultérieure.

```bash
npx skills add MartinDelophy/ai-video-editor --skill edit-timeline-studio
```

```bash
# Claude Code
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent claude-code --scope user

# Codex
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent codex --scope user
```

Ajoutez `--pin v1.0.8` pour installer la version vérifiée plutôt que de suivre la dernière release. Vous pouvez d’abord l’examiner avec `gh skill preview MartinDelophy/ai-video-editor edit-timeline-studio`.

## Feuille de route

- **Maintenant :** fiabiliser l’export hors ligne déterministe, améliorer la timeline et étendre les tests de bout en bout dans le navigateur.
- **Ensuite :** étendre la parité du rendu headless, les commandes WebMCP vérifiables et le partage de modèles de projet.
- **Plus tard :** ajouter la révision collaborative, une interface d’extension et davantage de modèles IA validés localement.

Les priorités sont discutées dans [GitHub Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions).

## Contributions recherchées

Nous recherchons de l’aide sur les médias web, WebCodecs, WebGPU/ONNX, l’UX de la timeline, la localisation, les tests et la documentation. Signalez les bugs reproductibles dans [Issues](https://github.com/MartinDelophy/ai-video-editor/issues), partagez vos idées dans [Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions), ou proposez des correctifs, tests, traductions et exemples ciblés.

## Démarrage rapide

Node.js 20+ et un navigateur Chromium récent sont requis. WebGPU est recommandé.

```bash
git clone https://github.com/MartinDelophy/ai-video-editor.git
cd ai-video-editor
npm install
npm run dev
```

## Validation

```bash
npm run build
npm run check
```

## Soutien et retours

Si ce projet vous est utile, n'hésitez pas à lui attribuer une ⭐ Star. Si vous rencontrez un problème, [ouvrez une Issue](https://github.com/MartinDelophy/ai-video-editor/issues).

Rejoignez notre [communauté Discord](https://discord.gg/uq2uvUTBr) pour poser des questions, partager vos retours et échanger avec d’autres utilisateurs et contributeurs.

## Licence

[MIT](LICENSE)

## ❤️ Merci à toutes et à tous

Merci à celles et ceux qui écrivent du code, corrigent des bugs, améliorent les traductions et la documentation, signalent des problèmes ou proposent des idées. Grâce à vous, le montage vidéo avec Timeline Studio devient accessible à davantage de personnes.

[![Voir toutes les personnes qui ont contribué](docs/images/contributors.svg)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)

[Voir toutes les personnes qui ont contribué](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors) · [Comment contribuer](CONTRIBUTING.md)

## Star History

<a href="https://www.star-history.com/?repos=MartinDelophy/ai-video-editor">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
    <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
  </picture>
</a>
