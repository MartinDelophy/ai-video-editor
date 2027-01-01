# Timeline Studio — ブラウザ AI 動画エディター

[English](README.md) | [中文](README.zh-CN.md) | **日本語** | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Português](README.pt-BR.md) | [ไทย](README.th.md) | [Tiếng Việt](README.vi.md) | [Русский](README.ru.md) | [العربية](README.ar.md) | [Bahasa Indonesia](README.id.md) | [Italiano](README.it.md)

[![skills.sh](https://skills.sh/b/MartinDelophy/ai-video-editor)](https://skills.sh/MartinDelophy/ai-video-editor)
[![貢献者一覧](https://img.shields.io/github/contributors/MartinDelophy/ai-video-editor?style=flat-square)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md) [![LINUX DO](https://shorturl.at/ggSqS)](https://linux.do)

❤️ [Timeline Studio を支援する](SPONSORS.md)

## Anna で広がる動画制作

Anna 版では、AI による編集支援とプロジェクトの継続を利用できます。

- Anna に編集内容を伝え、要望と素材メタデータに基づく計画を確認してから、対応するクリップの並べ替えや通常速度（1×）での簡単な動画トリミングを適用できます。
- プロジェクトと素材は Anna のクラウドに自動保存され、同じアカウントなら別のブラウザーでも再開できます。ローカルのチェックポイントも保存できます。
- 編集可能なマルチトラックタイムラインで調整し、AI ナレーションや手動字幕を追加して、ブラウザーで利用可能なエンコーダーで MP4 を書き出せます。

現在はデスクトップ向けプレビュー版です。計画は映像や音声の解析を行わず、ローカル AI 機能は Anna コンテナの対応状況に依存します。

→ [Anna で Timeline Studio を体験](https://anna.partners/store/@martindelophy/timeline-studio)

## ディープシンセシス技術の責任ある利用

本ツールはディープシンセシス技術を使用しており、技術研究および学習のみを目的としています。

利用者は、以下の事項を必ず遵守してください。

- 本人、または適法な許可を得た人物の顔画像・動画のみを使用すること。
- 違法、権利侵害、虚偽、または誤解を招くコンテンツを作成・拡散しないこと。
- 生成コンテンツを実際の映像として提示せず、本人の同意なく他人になりすまさないこと。

上記の要件に違反したことにより生じる一切の法的責任は、利用者自身が負うものとします。

## プロジェクト更新

- **2026-12-30** — [v1.2.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.2.0)ではデスクトップの作業スペースを調整できます。境界線をドラッグしてパネルの幅やタイムラインの高さを変更し、ダブルクリックで既定の位置に戻せます。
  - ステッカーをスクロールしてもカテゴリは表示されたままです。矢印キーでタブを切り替えられます。動きを減らす設定では、選択中のツールとプレビューボタンの波紋がオフになります。
  - お使いの LiteLLM プロキシで画像や動画を生成できます。Hojo の読み上げでは数値の範囲と英語の曲線型アポストロフィが保持されます。
- **2026-12-29** — 自分の API キーで HaryAI に接続すると、テキストや画像から動画を生成できます。Studio Router では画像と動画を生成できます。8 つのクラウドプラグインで[動画参照](docs/video-reference.md)を使い、カメラワークや動きを取り入れられます。Puter では動画を編集でき、ComfyUI ではワークフローに動画を読み込めます。
  - [スマート構図](docs/smart-framing.md)にトーク、ダンス、対談、スポーツのプリセットを追加しました。縦・横・正方形のどの画面比率でも人物を追い、大きな動作で画角を広げます。見切れの警告からキーフレームを調整できます。追跡モザイクではシーク中も映像を表示し、指を離すと元映像のフレームに切り替わります。
  - 「スマート → 追跡モザイク」で顔を検出するか、ナンバーやチャットを囲むと、モザイク、ぼかし、塗りつぶしが対象を追跡します。端末内で処理し、見失った区間はクリップ全体を隠します。必要に応じて囲み直し、共有前に書き出した動画を確認してください。
- **2026-12-28** — デジタルヒューマンのまばたきと口の動きがオプティカルフローで滑らかになりました。WebGPU が中断すると自動で再試行します。「高品質」では、ページを再読み込みしても同じブラウザーで同じ素材と設定を使えば途中から再開できます。
  - 顔の動きに追従する人物エフェクト「ガラスの蝶」「月の王冠」「サイバーバイザー」を追加しました。
  - loopling でテキストや画像から動画を生成できます。WebVTT 字幕の読み込み時に引用符と数値文字参照が正しく表示されます。
- **2026-12-27** — 一時的な通信エラーが起きると、生成プラグインはジョブを再送せずに進捗の確認やファイルのダウンロードを再試行します。
- **2026-12-24** — MartLLM に対応しました。ナレーションの分割時に時刻や比率をひとまとまりに保ち、英語の曲線型アポストロフィとダッシュも正しく扱います。
- **2026-12-22** — ImagineArt、Atlas Cloud、Magic Hour に対応しました。Claude チャットは 13 言語に対応し、設定済みのサーバーが利用できる場合にのみ表示されます。書き出した動画の字幕がカットと同じフレームで切り替わります。
- **2026-12-21** — [v1.1.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.1.0) ではブラウザーでの自動保存、字幕全体の検索と置換、YouTube のタイムスタンプや WebVTT を使ったチャプターの読み込みと書き出しに対応しました。

[main の最新コミット](https://github.com/MartinDelophy/ai-video-editor/commits/main/)

<details>
<summary>過去の更新情報</summary>

- **2026-11-13** — 動画の読み込み時にタイムラインのサムネイルをまとめて抽出します。再生ヘッドをドラッグするとプレビューがより素早く追従し、フレームの時刻は変わりません。 再生ヘッドのドラッグ時に重複計算を減らし、クリップが多いプロジェクトでも操作しやすくなりました。
- **2026-11-10** — メディアライブラリに、検索・試聴してタイムラインに追加できる効果音を120種類用意しました。効果音と音楽は共通のカーブで編集できます。中央を上下にドラッグして音量を、両端の点を左右にドラッグしてフェードを調整できます。「記憶の渦のビート編集」では要所のビートに効果音を追加します。 複数のクリップをまとめてドラッグすると整列ガイドが表示され、クリップ間の間隔を保ったままスナップします。
- **2026-11-09** — 編集できるビートテンプレートを2種類追加しました。「3Dパースのビート編集」は4本の帯と、個別に差し替えられる16枚のピクチャーインピクチャーカードを使います。「記憶の渦のビート編集」は48の素材枠の写真や動画フレームでガラスのトンネルを組み、その後に各カットを再生します。 デスクトップ版のカラーホイールに、色調整後の SDR レベルを確認できる RGB パレードを追加しました。4K のオフライン書き出しでは、必要な素材だけを読み込み、大容量の MP4 や MOV を生成する際のメモリ負荷を軽減します。
- **2026-11-08** — クリップ差し替えダイアログでは、両端のハンドルで開始点と終了点を個別に調整し、選択範囲の中央をドラッグすると長さと再生速度を保ったまま移動できます。閉じるアイコンをデスクトップとモバイルで中央に揃えました。 プロパティパネルはタイムラインやプレビューで選んだクリップに切り替わり、ピクチャーインピクチャーの設定は空き領域いっぱいに表示され、スクロールできます。 タイムラインで選んだメイン映像やピクチャーインピクチャーをプレビューで強調し、キーフレームの位置をひし形で表示します。特殊効果トラック名を欄内に収め、再生ヘッドをドラッグ中はエフェクトプレビューの負荷を抑えます。 ネオンの4スートのイントロ、差し替え可能な10カット、BPMに合わせた音楽を収録した正方形の「回転トランプ」テンプレートを追加しました。タイムラインのひし形を横にドラッグして映像やピクチャーインピクチャーのキーフレーム時刻を変えられます。 回転トランプの表面にスート別の写真や動画を設定できます。7分割オープニング、ネオンフィルム、波紋マスク、段違いマスクの4種類の編集可能なテンプレートを追加しました。 WebMCP でビートテンプレートの確認と追加、タイムラインエフェクトの確認、マスクトランジションの設定ができます。Timeline Studio Skill に手順を追加しました。
- **2026-11-07** — 特殊効果の次にテンプレートを追加。3分割モンタージュに画像・動画・任意の音楽を入れ、テンポを調整して編集可能なタイムラインに追加できます。網点と複数パネルのプレビューを高速化しました。 テンプレート設定は右側に移動し、内蔵の音楽は BPM に同期します。メイン映像やピクチャーインピクチャーを右クリックし、元の位置と長さを保ったまま指定した素材の区間に差し替えられます。 次のカットとピクチャーインピクチャーを事前にデコードして、切り替え時のプレビューを滑らかにしました。 差し替え画面にはサムネイルとファイル名が並び、素材が4件を超える場合は横スクロールバーが表示されます。選択範囲に必要な再生速度も確認できます。

</details>

計画中の作業は [Roadmap](ROADMAP.md)、公開済みの変更は [Releases](https://github.com/MartinDelophy/ai-video-editor/releases)、個別タスクは [Issues](https://github.com/MartinDelophy/ai-video-editor/issues) を参照してください。

## 何を制作できますか？

再現可能なビフォー・アフター例と編集レシピをご覧ください：

→ [AI Video Editing Skills Handbook](https://github.com/MartinDelophy/timeline-studio-handbook)

<p align="center">
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/daily?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/weekly?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
</p>

Timeline Studio はブラウザで動作するローカルファーストの AI 動画エディターです。CapCut のようなマルチトラックタイムラインに、AI 音声、字幕自動生成、画像解析、トーキングアバター、決定論的なオフライン書き出しを統合しています。

[エディターを開く](https://video-editor.ai-creator.top/) · [デモを見る](https://youtu.be/LMbinQvsBzU) · [Hugging Face Space](https://huggingface.co/spaces/haixin/timeline-studio)

![Timeline Studio エディター](docs/screenshots/editor-timeline.png)

## 主な機能

- Piper/VITS ONNX と Kokoro 82M による多言語音声。
- Stable Audio 3 Small Q4 ONNX と WebGPU によるローカル AI 音楽生成。自由入力プロンプトの翻訳、30/60/90/120 秒、波形解析による長尺ループ、モデルの永続キャッシュ、マイ素材への自動追加に対応。
- Whisper small q8 ONNX による字幕自動生成。
- YOLOS tiny と MODNet によるスマートフレーミング。
- ボーカル分離、JoyVASA と LivePortrait によるアバター生成。
- オーバーレイ、マスク、フィルター、アニメーション、キーフレーム対応のマルチトラック編集。
- WebCodecs と音声ミックスを使ったブラウザ内 MP4/WebM 書き出し。
- インストール可能な PWA、モデルのローカルキャッシュ、`.timeline` プロジェクト。

## AI 音声デモ

https://github.com/user-attachments/assets/304a744e-d620-4380-9c17-19af3726f5a4

## Agent Skill

このリポジトリには、編集可能な動画タイムラインの計画、操作、検証を行う [`edit-timeline-studio`](skills/edit-timeline-studio/SKILL.md) Agent Skill が含まれています。GitHub CLI 2.90.0 以降でインストールできます。

[skills.sh](https://skills.sh/MartinDelophy/ai-video-editor) からインストールする場合は Node.js 22.20.0 以降が必要です。

```bash
npx skills add MartinDelophy/ai-video-editor --skill edit-timeline-studio
```

```bash
# Claude Code
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent claude-code --scope user

# Codex
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent codex --scope user
```

検証済みのリリースに固定するには `--pin v1.0.8` を追加します。インストール前の確認には `gh skill preview MartinDelophy/ai-video-editor edit-timeline-studio` を使用してください。

## ロードマップ

- **現在：** 決定論的オフライン書き出しの安定化、タイムライン編集の信頼性向上、ブラウザ E2E テストの拡充。
- **次：** ヘッドレス描画とブラウザ出力の対応範囲を広げ、確認可能な WebMCP 編集コマンドと共有しやすいプロジェクトテンプレートを充実させます。
- **将来：** 共同レビュー、プラグイン拡張基盤、ローカルで検証済みの AI モデルの追加。

優先順位は [GitHub Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions) で話し合います。

## コントリビューター募集

ブラウザメディア、WebCodecs、WebGPU/ONNX、タイムライン UX、翻訳、テスト、ドキュメントへの協力を歓迎します。再現可能な不具合は [Issues](https://github.com/MartinDelophy/ai-video-editor/issues) へ、提案や作品は [Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions) へお寄せください。小さな修正、テスト、翻訳、サンプルも歓迎します。

## クイックスタート

Node.js 20+ と最新の Chromium ブラウザが必要です。WebGPU を推奨します。

```bash
git clone https://github.com/MartinDelophy/ai-video-editor.git
cd ai-video-editor
npm install
npm run dev
```

## 検証

```bash
npm run build
npm run check
```

## サポートとフィードバック

このプロジェクトが役に立ったら、ぜひ ⭐ Star をお願いします。問題が発生した場合は、[Issue を作成してください](https://github.com/MartinDelophy/ai-video-editor/issues)。

質問やフィードバックの共有、ほかのユーザーやコントリビューターとの交流には、[Discord コミュニティ](https://discord.gg/uq2uvUTBr)へご参加ください。

## ライセンス

[MIT](LICENSE)

## ❤️ 貢献してくださった皆さんへ

コードの開発やバグ修正、翻訳、ドキュメントの改善、不具合の報告、アイデアの提案など、さまざまな形で Timeline Studio を支えてくださる皆さんに感謝します。皆さんのおかげで、より多くの人が気軽に動画編集を楽しめるようになりました。

[![貢献者一覧](docs/images/contributors.svg)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)

[貢献者一覧](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors) · [貢献ガイド](CONTRIBUTING.md)

## Star History

<a href="https://www.star-history.com/?repos=MartinDelophy/ai-video-editor">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
    <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
  </picture>
</a>
