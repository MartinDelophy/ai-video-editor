export const AVATAR_COPY = {
  zh: {
    avatarPreviewLength: "最多预览 4 秒",
    avatarFullLength: "完整配音",
    avatarLipSyncDescription: "选一张正脸照和一段配音，自动对齐口型、眼神和头部动作。无需字幕。",
    avatarGenerationNote:
      "照片和配音留在本机。首次使用需下载约 750 MB 模型，生成期间请保持页面打开。",
    avatarSavedToAssets: "视频已保存到我的素材，原时间线保持不变。",
    avatarReducedMotion: "部分画面使用了相邻帧",
    avatarUnsupported: "浏览器或设备不支持生成，请检查 WebGPU、FP16 和视频编码。",
    avatarProgressKeyframe: "正在渲染第 {current}/{total} 个关键帧",
    avatarProgressMotionStep: "正在生成口型动作 {current}/{total}",
    avatarProgressResuming: "从断点继续 · {current}/{total}",
    avatarProgressRecovering: "WebGPU 中断，正在重试 · {current}/{total}",
    avatarResumeAvailable: "进度已保存在此浏览器。用相同的照片和配音再次生成即可继续。",
    avatarStorageUnavailable: "浏览器存储不可用，无法保存新断点。",
    avatarCheckpointHint:
      "此浏览器会暂存长视频的生成进度。用相同的素材和设置再次生成即可继续，完成后自动清除进度。",
    avatarTrackReplaced: "数字人视频已添加到画面轨",
    avatarLoadingModels: "加载模型",
    avatarPreparing: "正在准备人像",
    avatarProgressRetryCorruptFrame: "正在重试 · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "跳过异常帧 · {current}/{total}",
  },
  en: {
    avatarPreviewLength: "First 4 seconds",
    avatarFullLength: "Full voice clip",
    avatarLipSyncDescription:
      "Choose a front-facing portrait and a voice clip to animate the lips, eyes and head. Captions are optional.",
    avatarGenerationNote:
      "Media stays on this device. The first run downloads about 750 MB of models. Keep this tab open while generating.",
    avatarSavedToAssets: "Saved to My assets. The timeline is unchanged.",
    avatarReducedMotion: "Some frames used nearby images",
    avatarUnsupported: "Check browser and device support for WebGPU, FP16 and video encoding.",
    avatarProgressKeyframe: "Rendering keyframe {current}/{total}",
    avatarProgressMotionStep: "Generating lip motion {current}/{total}",
    avatarProgressResuming: "Resuming from checkpoint · {current}/{total}",
    avatarProgressRecovering: "WebGPU interrupted. Retrying · {current}/{total}",
    avatarResumeAvailable:
      "Progress saved in this browser. Generate again with the same photo and audio to resume.",
    avatarStorageUnavailable: "Browser storage is unavailable. New checkpoints can’t be saved.",
    avatarCheckpointHint:
      "This browser saves progress for long videos. Generate again with the same media and settings to resume. Checkpoints are cleared on completion.",
    avatarTrackReplaced: "Avatar added to the visual track",
    avatarLoadingModels: "Loading models",
    avatarPreparing: "Preparing portrait",
    avatarProgressRetryCorruptFrame: "Retrying · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Skipped invalid frame · {current}/{total}",
  },
  ja: {
    avatarPreviewLength: "冒頭の4秒",
    avatarFullLength: "音声全体",
    avatarLipSyncDescription:
      "正面の顔写真と音声を選ぶと、口元や目、頭の動きを音声に合わせます。字幕は不要です。",
    avatarGenerationNote:
      "写真と音声は端末内で処理します。初回は約750 MBのモデルをダウンロードします。生成中はタブを開いたままにしてください。",
    avatarSavedToAssets: "マイ素材に保存しました。タイムラインは変更していません。",
    avatarReducedMotion: "一部のフレームは前後の画像で補いました",
    avatarUnsupported: "WebGPU、FP16、動画エンコードに対応しているか確認してください。",
    avatarProgressKeyframe: "キーフレームを描画中 {current}/{total}",
    avatarProgressMotionStep: "口の動きを生成中 {current}/{total}",
    avatarProgressResuming: "保存した位置から再開中 · {current}/{total}",
    avatarProgressRecovering: "WebGPU が中断しました。再試行中 · {current}/{total}",
    avatarResumeAvailable:
      "このブラウザーに進捗を保存しました。同じ写真と音声でもう一度生成すると再開できます。",
    avatarStorageUnavailable: "ブラウザーのストレージが使えないため、新しい進捗を保存できません。",
    avatarCheckpointHint:
      "長い動画の生成中は進捗をこのブラウザーに一時保存します。同じ素材と設定で再び生成すると途中から再開でき、完了後に保存した進捗は自動で削除されます。",
    avatarTrackReplaced: "アバターを映像トラックに追加しました",
    avatarLoadingModels: "モデルを読み込み中",
    avatarPreparing: "顔写真を準備中",
    avatarProgressRetryCorruptFrame: "再試行中 · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "異常なフレームをスキップしました · {current}/{total}",
  },
  ko: {
    avatarPreviewLength: "처음 4초",
    avatarFullLength: "전체 음성",
    avatarLipSyncDescription:
      "정면 사진과 음성을 선택하면 입 모양과 눈, 고개 움직임이 음성에 맞춰집니다. 자막은 필요하지 않습니다.",
    avatarGenerationNote:
      "사진과 음성은 기기에서 처리됩니다. 처음에는 약 750MB의 모델을 다운로드합니다. 생성 중에는 탭을 열어 두세요.",
    avatarSavedToAssets: "내 에셋에 저장했습니다. 타임라인은 그대로 유지됩니다.",
    avatarReducedMotion: "일부 프레임에 인접 이미지를 사용했습니다",
    avatarUnsupported: "WebGPU, FP16 및 동영상 인코딩 지원 여부를 확인하세요.",
    avatarProgressKeyframe: "키프레임 렌더링 중 {current}/{total}",
    avatarProgressMotionStep: "입 모양 생성 중 {current}/{total}",
    avatarProgressResuming: "저장된 지점부터 재개 중 · {current}/{total}",
    avatarProgressRecovering: "WebGPU 중단으로 재시도 중 · {current}/{total}",
    avatarResumeAvailable:
      "이 브라우저에 진행 상황을 저장했습니다. 같은 사진과 음성으로 다시 생성하면 이어서 진행합니다.",
    avatarStorageUnavailable: "브라우저 저장소를 사용할 수 없어 새 진행 상황을 저장할 수 없습니다.",
    avatarCheckpointHint:
      "긴 동영상의 생성 진행 상황을 이 브라우저에 임시 저장합니다. 같은 미디어와 설정으로 다시 생성하면 이어서 진행하며, 완료 시 저장된 진행 상황은 자동으로 삭제됩니다.",
    avatarTrackReplaced: "화면 트랙에 아바타를 추가했습니다",
    avatarLoadingModels: "모델 로드 중",
    avatarPreparing: "인물 사진 준비 중",
    avatarProgressRetryCorruptFrame: "다시 시도 중 · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "잘못된 프레임 건너뜀 · {current}/{total}",
  },
  es: {
    avatarPreviewLength: "Primeros 4 s",
    avatarFullLength: "Voz completa",
    avatarLipSyncDescription:
      "Elige un retrato de frente y una voz para animar labios, ojos y cabeza. No hacen falta subtítulos.",
    avatarGenerationNote:
      "La foto y el audio se procesan en tu dispositivo. La primera vez se descargan unos 750 MB de modelos. Mantén esta pestaña abierta.",
    avatarSavedToAssets: "Guardado en Mis recursos. La línea de tiempo se mantiene intacta.",
    avatarReducedMotion: "Se usaron imágenes cercanas en algunos fotogramas",
    avatarUnsupported: "Comprueba la compatibilidad con WebGPU, FP16 y la codificación de vídeo.",
    avatarProgressKeyframe: "Procesando fotograma clave {current}/{total}",
    avatarProgressMotionStep: "Generando movimiento labial {current}/{total}",
    avatarProgressResuming: "Reanudando desde el último punto · {current}/{total}",
    avatarProgressRecovering: "WebGPU se interrumpió. Reintentando · {current}/{total}",
    avatarResumeAvailable:
      "Progreso guardado en este navegador. Vuelve a generar con la misma foto y el mismo audio para continuar.",
    avatarStorageUnavailable:
      "El almacenamiento del navegador no está disponible. No se pueden guardar nuevos puntos de control.",
    avatarCheckpointHint:
      "Este navegador guarda el progreso de los vídeos largos. Vuelve a generar con los mismos archivos y ajustes para continuar. El progreso se borra al terminar.",
    avatarTrackReplaced: "Avatar añadido a la pista de vídeo",
    avatarLoadingModels: "Cargando modelos",
    avatarPreparing: "Preparando retrato",
    avatarProgressRetryCorruptFrame: "Reintentando · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Fotograma no válido omitido · {current}/{total}",
  },
  fr: {
    avatarPreviewLength: "4 premières secondes",
    avatarFullLength: "Voix complète",
    avatarLipSyncDescription:
      "Choisissez un portrait de face et une voix pour animer les lèvres, les yeux et la tête. Les sous-titres sont facultatifs.",
    avatarGenerationNote:
      "La photo et la voix restent sur cet appareil. Le premier lancement télécharge environ 750 Mo de modèles. Gardez cet onglet ouvert.",
    avatarSavedToAssets: "Vidéo enregistrée dans Mes médias. La timeline reste inchangée.",
    avatarReducedMotion: "Certaines images ont été remplacées par des images voisines",
    avatarUnsupported: "Vérifiez la prise en charge de WebGPU, de FP16 et de l’encodage vidéo.",
    avatarProgressKeyframe: "Rendu de l’image clé {current}/{total}",
    avatarProgressMotionStep: "Génération des mouvements des lèvres {current}/{total}",
    avatarProgressResuming: "Reprise au dernier point enregistré · {current}/{total}",
    avatarProgressRecovering: "WebGPU interrompu. Nouvel essai · {current}/{total}",
    avatarResumeAvailable:
      "Progression enregistrée dans ce navigateur. Relancez la génération avec la même photo et le même son pour reprendre.",
    avatarStorageUnavailable:
      "Stockage du navigateur indisponible. Impossible de créer de nouveaux points de reprise.",
    avatarCheckpointHint:
      "Ce navigateur mémorise la progression des vidéos longues. Relancez la génération avec les mêmes fichiers et réglages pour reprendre. Les points de reprise sont effacés à la fin.",
    avatarTrackReplaced: "Avatar ajouté à la piste vidéo",
    avatarLoadingModels: "Chargement des modèles",
    avatarPreparing: "Préparation du portrait",
    avatarProgressRetryCorruptFrame: "Nouvel essai · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Image incorrecte ignorée · {current}/{total}",
  },
  de: {
    avatarPreviewLength: "Erste 4 Sekunden",
    avatarFullLength: "Gesamter Sprachclip",
    avatarLipSyncDescription:
      "Wähle ein Frontalporträt und einen Sprachclip, um Lippen, Augen und Kopf zu animieren. Untertitel sind optional.",
    avatarGenerationNote:
      "Foto und Stimme bleiben auf diesem Gerät. Beim ersten Start werden ca. 750 MB an Modellen geladen. Lass den Tab geöffnet.",
    avatarSavedToAssets: "In „Meine Medien“ gespeichert. Die Zeitleiste bleibt unverändert.",
    avatarReducedMotion: "Für einige Bilder wurden Nachbarbilder verwendet",
    avatarUnsupported: "Prüfe, ob WebGPU, FP16 und Videocodierung unterstützt werden.",
    avatarProgressKeyframe: "Schlüsselbild {current}/{total} wird gerendert",
    avatarProgressMotionStep: "Lippenbewegung wird erzeugt {current}/{total}",
    avatarProgressResuming: "Fortsetzung ab letztem Speicherpunkt · {current}/{total}",
    avatarProgressRecovering: "WebGPU unterbrochen. Neuer Versuch · {current}/{total}",
    avatarResumeAvailable:
      "Fortschritt in diesem Browser gespeichert. Starte die Erstellung mit demselben Foto und derselben Aufnahme erneut, um fortzufahren.",
    avatarStorageUnavailable:
      "Browserspeicher nicht verfügbar. Neue Speicherpunkte können nicht gesichert werden.",
    avatarCheckpointHint:
      "Bei langen Videos speichert dieser Browser den Fortschritt. Starte die Erstellung mit denselben Medien und Einstellungen erneut, um fortzufahren. Die Speicherpunkte werden nach Abschluss gelöscht.",
    avatarTrackReplaced: "Avatar zur Videospur hinzugefügt",
    avatarLoadingModels: "Modelle werden geladen",
    avatarPreparing: "Porträt wird vorbereitet",
    avatarProgressRetryCorruptFrame: "Neuer Versuch · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Ungültiges Bild übersprungen · {current}/{total}",
  },
  pt: {
    avatarPreviewLength: "Primeiros 4 s",
    avatarFullLength: "Áudio completo",
    avatarLipSyncDescription:
      "Selecione um retrato de frente e uma voz para animar os lábios, os olhos e a cabeça. As legendas são opcionais.",
    avatarGenerationNote:
      "A foto e a voz ficam no dispositivo. O primeiro uso baixa cerca de 750 MB de modelos. Mantenha esta aba aberta.",
    avatarSavedToAssets: "Salvo em Meus recursos. A linha do tempo permanece intacta.",
    avatarReducedMotion: "Alguns quadros usaram imagens próximas",
    avatarUnsupported: "Verifique o suporte a WebGPU, FP16 e codificação de vídeo.",
    avatarProgressKeyframe: "Renderizando quadro-chave {current}/{total}",
    avatarProgressMotionStep: "Gerando movimento dos lábios {current}/{total}",
    avatarProgressResuming: "Retomando do último ponto salvo · {current}/{total}",
    avatarProgressRecovering: "WebGPU interrompida. Nova tentativa · {current}/{total}",
    avatarResumeAvailable:
      "Progresso salvo neste navegador. Gere de novo com a mesma foto e o mesmo áudio para continuar.",
    avatarStorageUnavailable:
      "Armazenamento do navegador indisponível. Não é possível salvar novos pontos de retomada.",
    avatarCheckpointHint:
      "Este navegador salva o progresso de vídeos longos. Gere de novo com os mesmos arquivos e ajustes para continuar. O progresso é apagado ao concluir.",
    avatarTrackReplaced: "Avatar adicionado à faixa de vídeo",
    avatarLoadingModels: "Carregando modelos",
    avatarPreparing: "Preparando retrato",
    avatarProgressRetryCorruptFrame: "Tentando novamente · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Quadro inválido ignorado · {current}/{total}",
  },
  th: {
    avatarPreviewLength: "4 วินาทีแรก",
    avatarFullLength: "เสียงทั้งคลิป",
    avatarLipSyncDescription:
      "เลือกภาพหน้าตรงและเสียงพูดเพื่อให้ปาก ดวงตา และศีรษะขยับตามเสียง ไม่ต้องใช้คำบรรยาย",
    avatarGenerationNote:
      "ภาพและเสียงอยู่ในอุปกรณ์นี้ ครั้งแรกจะดาวน์โหลดโมเดลประมาณ 750 MB โปรดเปิดแท็บนี้ไว้ระหว่างสร้าง",
    avatarSavedToAssets: "บันทึกในสื่อของฉันแล้ว ไทม์ไลน์ยังเหมือนเดิม",
    avatarReducedMotion: "บางเฟรมใช้ภาพข้างเคียง",
    avatarUnsupported: "ตรวจสอบการรองรับ WebGPU, FP16 และการเข้ารหัสวิดีโอ",
    avatarProgressKeyframe: "กำลังเรนเดอร์คีย์เฟรม {current}/{total}",
    avatarProgressMotionStep: "กำลังสร้างการขยับปาก {current}/{total}",
    avatarProgressResuming: "กำลังทำต่อจากจุดที่บันทึกไว้ · {current}/{total}",
    avatarProgressRecovering: "WebGPU หยุดทำงาน กำลังลองอีกครั้ง · {current}/{total}",
    avatarResumeAvailable:
      "บันทึกความคืบหน้าไว้ในเบราว์เซอร์นี้แล้ว ใช้รูปและเสียงเดิมแล้วกดสร้างอีกครั้งเพื่อทำต่อ",
    avatarStorageUnavailable: "พื้นที่จัดเก็บของเบราว์เซอร์ไม่พร้อมใช้งาน จึงบันทึกจุดใหม่ไม่ได้",
    avatarCheckpointHint:
      "เบราว์เซอร์นี้จะบันทึกความคืบหน้าของวิดีโอยาวไว้ชั่วคราว ใช้ไฟล์และการตั้งค่าเดิมแล้วกดสร้างอีกครั้งเพื่อทำต่อ ระบบจะลบข้อมูลความคืบหน้าเมื่อสร้างเสร็จ",
    avatarTrackReplaced: "เพิ่มอวาตาร์ลงในแทร็กวิดีโอแล้ว",
    avatarLoadingModels: "กำลังโหลดโมเดล",
    avatarPreparing: "กำลังเตรียมภาพบุคคล",
    avatarProgressRetryCorruptFrame: "กำลังลองอีกครั้ง · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "ข้ามเฟรมที่ผิดปกติแล้ว · {current}/{total}",
  },
  vi: {
    avatarPreviewLength: "4 giây đầu",
    avatarFullLength: "Cả đoạn thoại",
    avatarLipSyncDescription:
      "Chọn ảnh chân dung chính diện và giọng nói để tạo chuyển động cho môi, mắt và đầu. Không cần phụ đề.",
    avatarGenerationNote:
      "Ảnh và âm thanh được xử lý trên thiết bị này. Lần đầu cần tải khoảng 750 MB mô hình. Giữ thẻ này mở khi tạo video.",
    avatarSavedToAssets: "Đã lưu vào Tài sản của tôi. Dòng thời gian không thay đổi.",
    avatarReducedMotion: "Một số khung hình dùng ảnh liền kề",
    avatarUnsupported: "Kiểm tra khả năng hỗ trợ WebGPU, FP16 và mã hóa video.",
    avatarProgressKeyframe: "Đang kết xuất khung hình chính {current}/{total}",
    avatarProgressMotionStep: "Đang tạo chuyển động môi {current}/{total}",
    avatarProgressResuming: "Đang tiếp tục từ điểm đã lưu · {current}/{total}",
    avatarProgressRecovering: "WebGPU bị gián đoạn. Đang thử lại · {current}/{total}",
    avatarResumeAvailable:
      "Đã lưu tiến độ trong trình duyệt này. Tạo lại với cùng ảnh và bản ghi âm để tiếp tục.",
    avatarStorageUnavailable: "Bộ nhớ trình duyệt không khả dụng. Không thể lưu thêm tiến độ.",
    avatarCheckpointHint:
      "Trình duyệt này tạm lưu tiến độ tạo video dài. Tạo lại với cùng tệp và cài đặt để tiếp tục. Tiến độ đã lưu sẽ tự xóa khi hoàn tất.",
    avatarTrackReplaced: "Đã thêm nhân vật vào rãnh hình ảnh",
    avatarLoadingModels: "Đang tải mô hình",
    avatarPreparing: "Đang chuẩn bị ảnh",
    avatarProgressRetryCorruptFrame: "Đang thử lại · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Đã bỏ qua khung hình lỗi · {current}/{total}",
  },
  ru: {
    avatarPreviewLength: "Первые 4 секунды",
    avatarFullLength: "Вся запись",
    avatarLipSyncDescription:
      "Выберите портрет анфас и запись голоса, чтобы оживить губы, глаза и движения головы. Субтитры не нужны.",
    avatarGenerationNote:
      "Фото и голос обрабатываются на устройстве. При первом запуске загрузится около 750 МБ моделей. Оставьте вкладку открытой.",
    avatarSavedToAssets: "Видео сохранено в разделе «Мои материалы». Монтаж не изменён.",
    avatarReducedMotion: "Для некоторых кадров использованы соседние изображения",
    avatarUnsupported: "Проверьте поддержку WebGPU, FP16 и кодирования видео.",
    avatarProgressKeyframe: "Рендеринг ключевого кадра {current}/{total}",
    avatarProgressMotionStep: "Создание движений губ {current}/{total}",
    avatarProgressResuming: "Продолжение с точки сохранения · {current}/{total}",
    avatarProgressRecovering: "Сбой WebGPU. Повторная попытка · {current}/{total}",
    avatarResumeAvailable:
      "Прогресс сохранён в этом браузере. Чтобы продолжить, запустите генерацию с тем же фото и той же аудиозаписью.",
    avatarStorageUnavailable:
      "Хранилище браузера недоступно. Новые точки сохранения создать не удастся.",
    avatarCheckpointHint:
      "Браузер сохраняет прогресс создания длинных видео. Чтобы продолжить, запустите генерацию с теми же файлами и настройками. По завершении точки сохранения удалятся автоматически.",
    avatarTrackReplaced: "Аватар добавлен на видеодорожку",
    avatarLoadingModels: "Загрузка моделей",
    avatarPreparing: "Подготовка портрета",
    avatarProgressRetryCorruptFrame: "Повторная попытка · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Пропущен повреждённый кадр · {current}/{total}",
  },
  it: {
    avatarPreviewLength: "Primi 4 secondi",
    avatarFullLength: "Voce completa",
    avatarLipSyncDescription:
      "Scegli un ritratto frontale e una voce per animare labbra, occhi e testa. I sottotitoli sono facoltativi.",
    avatarGenerationNote:
      "Foto e audio restano sul dispositivo. Al primo utilizzo si scaricano circa 750 MB di modelli. Tieni aperta questa scheda.",
    avatarSavedToAssets: "Salvato in Le mie risorse. La timeline rimane invariata.",
    avatarReducedMotion: "Per alcuni fotogrammi sono state usate immagini vicine",
    avatarUnsupported: "Verifica il supporto per WebGPU, FP16 e la codifica video.",
    avatarProgressKeyframe: "Rendering del fotogramma chiave {current}/{total}",
    avatarProgressMotionStep: "Generazione dei movimenti labiali {current}/{total}",
    avatarProgressResuming: "Ripresa dall’ultimo punto salvato · {current}/{total}",
    avatarProgressRecovering: "WebGPU interrotta. Nuovo tentativo · {current}/{total}",
    avatarResumeAvailable:
      "Avanzamento salvato in questo browser. Per riprendere, genera di nuovo con la stessa foto e lo stesso audio.",
    avatarStorageUnavailable:
      "Memoria del browser non disponibile. Impossibile salvare nuovi punti di ripresa.",
    avatarCheckpointHint:
      "Per i video lunghi, questo browser salva l’avanzamento. Per riprendere, genera di nuovo con gli stessi file e le stesse impostazioni. I punti di ripresa si eliminano automaticamente al termine.",
    avatarTrackReplaced: "Avatar aggiunto alla traccia video",
    avatarLoadingModels: "Caricamento modelli",
    avatarPreparing: "Preparazione del ritratto",
    avatarProgressRetryCorruptFrame: "Nuovo tentativo · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Fotogramma non valido ignorato · {current}/{total}",
  },
  id: {
    avatarPreviewLength: "4 detik pertama",
    avatarFullLength: "Seluruh klip suara",
    avatarLipSyncDescription:
      "Pilih potret menghadap depan dan klip suara untuk menggerakkan bibir, mata, dan kepala. Teks tidak diperlukan.",
    avatarGenerationNote:
      "Foto dan suara tetap di perangkat ini. Penggunaan pertama mengunduh model sekitar 750 MB. Biarkan tab ini terbuka.",
    avatarSavedToAssets: "Disimpan ke Aset saya. Linimasa tidak berubah.",
    avatarReducedMotion: "Beberapa bingkai memakai gambar terdekat",
    avatarUnsupported: "Periksa dukungan WebGPU, FP16, dan enkode video.",
    avatarProgressKeyframe: "Merender bingkai kunci {current}/{total}",
    avatarProgressMotionStep: "Membuat gerakan bibir {current}/{total}",
    avatarProgressResuming: "Melanjutkan dari titik tersimpan · {current}/{total}",
    avatarProgressRecovering: "WebGPU terputus. Mencoba lagi · {current}/{total}",
    avatarResumeAvailable:
      "Progres tersimpan di browser ini. Buat lagi dengan foto dan audio yang sama untuk melanjutkan.",
    avatarStorageUnavailable:
      "Penyimpanan browser tidak tersedia. Titik pemulihan baru tidak dapat disimpan.",
    avatarCheckpointHint:
      "Browser ini menyimpan sementara progres pembuatan video panjang. Buat lagi dengan media dan pengaturan yang sama untuk melanjutkan. Progres akan dihapus otomatis setelah selesai.",
    avatarTrackReplaced: "Avatar ditambahkan ke trek visual",
    avatarLoadingModels: "Memuat model",
    avatarPreparing: "Menyiapkan potret",
    avatarProgressRetryCorruptFrame: "Mencoba lagi · {current}/{total}",
    avatarProgressDroppedCorruptFrame: "Bingkai rusak dilewati · {current}/{total}",
  },
};
