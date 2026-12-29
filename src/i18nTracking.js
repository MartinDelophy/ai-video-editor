const languages = ["zh", "en", "ja", "ko", "es", "fr", "de", "pt", "th", "vi", "ru", "it", "id"];
const rows = {
  trackingTitle:
    "智能跟踪打码|Smart redaction|追跡モザイク|스마트 추적 가리기|Censura inteligente|Masquage suivi|Intelligent verdecken|Ocultação inteligente|ปิดบังแบบติดตาม|Che theo chuyển động|Умное скрытие|Oscuramento smart|Sensor pintar",
  trackingHint:
    "人脸识别与区域跟踪|Face and region tracking|顔と範囲を追跡|얼굴 및 영역 추적|Rastrea caras y zonas|Suivi de visages et de zones|Gesichter und Bereiche verfolgen|Rastreie rostos e áreas|ติดตามใบหน้าและพื้นที่|Theo dõi khuôn mặt và vùng|Отслеживание лиц и областей|Segui volti e aree|Lacak wajah dan area",
  trackingIntro:
    "让遮挡跟着目标移动|Follow a moving target|対象の動きに合わせて隠す|움직이는 대상 가리기|Oculta un objetivo en movimiento|Masquer une cible en mouvement|Bewegte Ziele verdecken|Oculte um alvo em movimento|ปิดบังเป้าหมายที่เคลื่อนไหว|Che đối tượng di chuyển|Скрытие движущихся объектов|Nascondi un soggetto in movimento|Samarkan objek bergerak",
  trackingGuide:
    "识别人脸，或框选车牌、聊天内容等区域。可为同一片段添加多个区域。|Detect a face or draw a box over a plate, chat or other detail. Add multiple areas per clip.|顔を検出するか、ナンバーやチャットなどを囲みます。1つのクリップに複数の範囲を追加できます。|얼굴을 찾거나 번호판, 채팅 등을 박스로 지정하세요. 한 클립에 여러 영역을 추가할 수 있어요.|Detecta una cara o encuadra una matrícula, un chat u otro detalle. Puedes añadir varias zonas por clip.|Détectez un visage ou encadrez une plaque, un message ou un autre détail. Ajoutez plusieurs zones par clip.|Erkenne Gesichter oder umrahme Kennzeichen, Chats und andere Details. Pro Clip sind mehrere Bereiche möglich.|Detecte um rosto ou marque uma placa, conversa ou outro detalhe. Adicione várias áreas por clipe.|ตรวจจับใบหน้าหรือลากกรอบรอบป้ายทะเบียน ข้อความ หรือจุดอื่น เพิ่มได้หลายพื้นที่ต่อคลิป|Nhận diện khuôn mặt hoặc khoanh biển số, tin nhắn hay chi tiết khác. Mỗi đoạn có thể thêm nhiều vùng.|Найдите лицо или обведите номер машины, сообщение или другую деталь. В клипе может быть несколько областей.|Rileva un volto o racchiudi una targa, un messaggio o un altro dettaglio. Puoi aggiungere più aree per clip.|Deteksi wajah atau tandai pelat nomor, obrolan, atau detail lain. Tambahkan beberapa area per klip.",
  trackingSelect:
    "请先选择主画面或画中画轨道上的视频。|Select a video on the main or overlay track.|メインまたはオーバーレイトラックの動画を選択してください。|메인 또는 오버레이 트랙에서 동영상을 선택하세요.|Selecciona un vídeo de la pista principal o superpuesta.|Sélectionnez une vidéo de la piste principale ou en incrustation.|Wähle ein Video auf der Haupt- oder Overlay-Spur.|Selecione um vídeo da faixa principal ou de sobreposição.|เลือกวิดีโอบนแทร็กหลักหรือแทร็กซ้อน|Chọn video trên rãnh chính hoặc lớp phủ.|Выберите видео на основной дорожке или дорожке наложения.|Seleziona un video sulla traccia principale o sovrapposta.|Pilih video di trek utama atau overlay.",
  trackingAdd:
    "添加打码区域|Add area|範囲を追加|가릴 영역 추가|Añadir zona|Ajouter une zone|Bereich hinzufügen|Adicionar área|เพิ่มพื้นที่|Thêm vùng che|Добавить область|Aggiungi area|Tambahkan area",
  trackingRegion:
    "区域 {n}|Area {n}|範囲 {n}|영역 {n}|Zona {n}|Zone {n}|Bereich {n}|Área {n}|พื้นที่ {n}|Vùng {n}|Область {n}|Area {n}|Area {n}",
  trackingEdit:
    "编辑区域|Edit area|範囲を編集|영역 편집|Editar zona|Modifier la zone|Bereich bearbeiten|Editar área|แก้ไขพื้นที่|Sửa vùng|Изменить область|Modifica area|Edit area",
  trackingLocal:
    "在本机处理。项目保留原片，分享前请检查导出的视频。|Processed locally. Projects retain the original media. Check the exported video before sharing.|端末内で処理します。プロジェクトには元の素材が残ります。共有前に書き出した動画を確認してください。|기기에서 처리합니다. 프로젝트에 원본이 남으니 공유 전 내보낸 영상을 확인하세요.|Procesamiento local. El proyecto conserva los originales. Revisa el vídeo exportado antes de compartirlo.|Traitement local. Le projet garde les originaux. Vérifiez la vidéo exportée avant de la partager.|Lokale Verarbeitung. Das Projekt enthält die Originale. Prüfe das exportierte Video vor dem Teilen.|Processamento local. O projeto mantém os originais. Confira o vídeo exportado antes de compartilhar.|ประมวลผลในอุปกรณ์ โปรเจกต์เก็บไฟล์ต้นฉบับไว้ ตรวจสอบวิดีโอที่ส่งออกก่อนแชร์|Xử lý trên thiết bị. Dự án giữ bản gốc. Hãy kiểm tra video đã xuất trước khi chia sẻ.|Обработка на устройстве. В проекте остаются исходники. Проверьте экспортированное видео перед публикацией.|Elaborazione locale. Il progetto conserva gli originali. Controlla il video esportato prima di condividerlo.|Diproses di perangkat. Proyek menyimpan media asli. Periksa video hasil ekspor sebelum membagikannya.",
  trackingTarget:
    "跟踪目标|Target|追跡対象|추적 대상|Objetivo|Cible|Ziel|Alvo|เป้าหมาย|Đối tượng|Объект|Soggetto|Target",
  trackingDetect:
    "识别人脸|Detect faces|顔を検出|얼굴 감지|Detectar caras|Détecter les visages|Gesichter erkennen|Detectar rostos|ตรวจจับใบหน้า|Tìm khuôn mặt|Найти лица|Rileva volti|Deteksi wajah",
  trackingRun:
    "开始跟踪|Start tracking|追跡を開始|추적 시작|Iniciar seguimiento|Lancer le suivi|Verfolgung starten|Iniciar rastreamento|เริ่มติดตาม|Bắt đầu theo dõi|Начать отслеживание|Avvia tracciamento|Mulai pelacakan",
  trackingFixed:
    "固定遮挡|Fixed mask|固定マスク|고정 가리기|Máscara fija|Masque fixe|Feste Maske|Máscara fixa|ปิดบังอยู่กับที่|Mặt nạ cố định|Статичная маска|Maschera fissa|Masker tetap",
  trackingComplete:
    "已跟踪|Tracked|追跡済み|추적 완료|Seguimiento listo|Suivi terminé|Verfolgt|Rastreado|ติดตามแล้ว|Đã theo dõi|Отслежено|Tracciato|Terlacak",
  trackingReview:
    "待复核|Needs review|要確認|검토 필요|Revisar|À vérifier|Prüfen|Revisão necessária|ต้องตรวจสอบ|Cần kiểm tra|Требует проверки|Da controllare|Perlu ditinjau",
  trackingCorrect:
    "在此帧重新框选|Redraw on this frame|このフレームで囲み直す|이 프레임에서 다시 지정|Redibujar en este fotograma|Recadrer sur cette image|Hier neu markieren|Remarcar neste quadro|วาดกรอบใหม่ในเฟรมนี้|Khoanh lại ở khung này|Выделить заново на этом кадре|Ridisegna su questo fotogramma|Tandai ulang di bingkai ini",
  trackingBack:
    "返回预览|Back to preview|プレビューに戻る|미리보기로 돌아가기|Volver a la vista previa|Retour à l’aperçu|Zurück zur Vorschau|Voltar à prévia|กลับไปดูตัวอย่าง|Về bản xem trước|Назад к просмотру|Torna all’anteprima|Kembali ke pratinjau",
  trackingStyle:
    "遮挡样式|Mask style|マスクの種類|가리기 스타일|Tipo de máscara|Style de masque|Maskenstil|Estilo de máscara|รูปแบบการปิดบัง|Kiểu che|Стиль маски|Stile maschera|Gaya masker",
  trackingMosaic:
    "马赛克|Mosaic|モザイク|모자이크|Mosaico|Mosaïque|Mosaik|Mosaico|โมเสก|Khảm|Мозаика|Mosaico|Mosaik",
  trackingBlur:
    "模糊|Blur|ぼかし|흐림|Desenfoque|Flou|Unschärfe|Desfoque|เบลอ|Làm mờ|Размытие|Sfocatura|Buram",
  trackingSolid:
    "纯色|Solid|塗りつぶし|단색|Sólido|Aplat|Einfarbig|Sólido|สีทึบ|Màu đặc|Заливка|Tinta unita|Warna pekat",
  trackingStrength:
    "强度|Strength|強さ|강도|Intensidad|Intensité|Stärke|Intensidade|ความเข้ม|Cường độ|Сила|Intensità|Intensitas",
  trackingPadding:
    "边缘扩展|Extra margin|範囲の拡張|여백 확장|Margen extra|Marge en plus|Zusatzrand|Margem extra|ขยายขอบ|Nới viền|Расширение|Margine extra|Margin ekstra",
  trackingPreview:
    "打码预览|Masked preview|マスクのプレビュー|가리기 미리보기|Vista con máscara|Aperçu masqué|Maskenvorschau|Prévia com máscara|ตัวอย่างการปิดบัง|Xem trước vùng che|Предпросмотр маски|Anteprima maschera|Pratinjau masker",
  trackingSource:
    "原片|Original|元の映像|원본|Original|Original|Original|Original|ต้นฉบับ|Bản gốc|Оригинал|Originale|Asli",
  trackingTime:
    "原片时间|Source time|素材の時間|원본 시간|Tiempo de origen|Temps source|Quellzeit|Tempo da fonte|เวลาต้นฉบับ|Thời gian gốc|Время исходника|Tempo originale|Waktu sumber",
  trackingDraw:
    "在画面上拖动框选目标，或点击「识别人脸」。|Drag a box around the target or select Detect faces.|対象をドラッグで囲むか、「顔を検出」を選びます。|대상을 드래그로 감싸거나 얼굴 감지를 선택하세요.|Dibuja un recuadro o pulsa Detectar caras.|Encadrez la cible ou cliquez sur Détecter les visages.|Ziehe einen Rahmen oder wähle „Gesichter erkennen“.|Marque o alvo ou selecione Detectar rostos.|ลากกรอบรอบเป้าหมายหรือเลือกตรวจจับใบหน้า|Kéo khung quanh đối tượng hoặc chọn Tìm khuôn mặt.|Обведите объект или нажмите «Найти лица».|Trascina un riquadro o seleziona Rileva volti.|Buat kotak di sekitar target atau pilih Deteksi wajah.",
  trackingAdjust:
    "拖动调整范围，跟踪会从此帧向前后两个方向进行。|Adjust the box. Tracking runs in both directions from this frame.|枠を調整してください。このフレームから前後に追跡します。|박스를 조정하세요. 이 프레임부터 양방향으로 추적합니다.|Ajusta el recuadro. El seguimiento va en ambos sentidos desde aquí.|Ajustez le cadre. Le suivi se fait dans les deux sens à partir d’ici.|Passe den Rahmen an. Ab hier wird in beide Richtungen verfolgt.|Ajuste a caixa. O rastreamento segue nos dois sentidos a partir daqui.|ปรับกรอบ ระบบจะติดตามทั้งสองทิศทางจากเฟรมนี้|Chỉnh khung. Hệ thống sẽ theo dõi theo cả hai hướng từ đây.|Настройте рамку. Отслеживание пойдёт в обе стороны от этого кадра.|Regola il riquadro. Il tracciamento parte da qui in entrambe le direzioni.|Sesuaikan kotak. Pelacakan berjalan dua arah dari bingkai ini.",
  trackingKeyboard:
    "方向键移动，按住 Shift 和方向键调整大小|Arrow keys move the box. Shift and arrows resize it.|矢印キーで移動、Shiftと矢印キーでサイズ変更|화살표로 이동하고 Shift와 화살표로 크기 조절|Flechas para mover y Mayús con flechas para cambiar el tamaño|Flèches pour déplacer, Maj et flèches pour redimensionner|Pfeiltasten zum Verschieben, Umschalt und Pfeiltasten für die Größe|Setas para mover, Shift e setas para redimensionar|ปุ่มลูกศรเพื่อย้าย กด Shift พร้อมลูกศรเพื่อปรับขนาด|Dùng phím mũi tên để di chuyển, giữ Shift để đổi kích thước|Стрелки для перемещения, Shift и стрелки для изменения размера|Frecce per spostare, Maiusc e frecce per ridimensionare|Tombol panah untuk memindahkan, Shift dan panah untuk mengubah ukuran",
  trackingPick:
    "点击要跟踪的人脸。|Select the face to follow.|追跡する顔を選んでください。|추적할 얼굴을 선택하세요.|Elige la cara que quieras seguir.|Sélectionnez le visage à suivre.|Wähle das zu verfolgende Gesicht.|Selecione o rosto a rastrear.|เลือกใบหน้าที่ต้องการติดตาม|Chọn khuôn mặt cần theo dõi.|Выберите лицо для отслеживания.|Seleziona il volto da seguire.|Pilih wajah yang ingin dilacak.",
  trackingDetecting:
    "正在识别人脸…|Detecting faces…|顔を検出中…|얼굴 감지 중…|Detectando caras…|Détection des visages…|Gesichter werden erkannt…|Detectando rostos…|กำลังตรวจจับใบหน้า…|Đang tìm khuôn mặt…|Поиск лиц…|Rilevamento volti…|Mendeteksi wajah…",
  trackingAnalyzing:
    "正在跟踪目标…|Tracking target…|対象を追跡中…|대상 추적 중…|Rastreando objetivo…|Suivi de la cible…|Ziel wird verfolgt…|Rastreando alvo…|กำลังติดตามเป้าหมาย…|Đang theo dõi đối tượng…|Отслеживание объекта…|Tracciamento in corso…|Melacak target…",
  trackingNoFace:
    "未找到人脸，试试换一帧或手动框选。|No face found. Try another frame or draw a box.|顔が見つかりません。別のフレームを試すか手動で囲んでください。|얼굴을 찾지 못했습니다. 다른 프레임을 시도하거나 직접 지정하세요.|No se encontró ninguna cara. Prueba otro fotograma o dibuja un recuadro.|Aucun visage trouvé. Essayez une autre image ou tracez un cadre.|Kein Gesicht gefunden. Probiere ein anderes Bild oder ziehe einen Rahmen.|Nenhum rosto encontrado. Tente outro quadro ou desenhe uma caixa.|ไม่พบใบหน้า ลองเฟรมอื่นหรือวาดกรอบเอง|Không tìm thấy khuôn mặt. Thử khung khác hoặc tự khoanh vùng.|Лицо не найдено. Выберите другой кадр или обведите вручную.|Nessun volto trovato. Prova un altro fotogramma o disegna un riquadro.|Wajah tidak ditemukan. Coba bingkai lain atau buat kotak.",
  trackingFaceFailed:
    "人脸识别不可用，仍可手动框选。|Face detection is unavailable. You can still draw a box.|顔検出を利用できません。手動で囲んでください。|얼굴 감지를 사용할 수 없습니다. 직접 지정할 수 있습니다.|Detección de caras no disponible. Dibuja un recuadro.|Détection indisponible. Vous pouvez tracer un cadre.|Gesichtserkennung nicht verfügbar. Ziehe einen Rahmen.|Detecção indisponível. Você pode marcar a área manualmente.|ตรวจจับใบหน้าไม่ได้ ยังวาดกรอบเองได้|Không thể tìm khuôn mặt tự động. Bạn vẫn có thể tự khoanh vùng.|Поиск лиц недоступен. Можно выделить область вручную.|Rilevamento non disponibile. Puoi disegnare un riquadro.|Deteksi wajah tidak tersedia. Anda tetap dapat membuat kotak.",
  trackingFailed:
    "无法处理这段视频，请检查素材后重试。|Could not process this video. Check the source and try again.|処理できません。素材を確認して再試行してください。|영상을 처리하지 못했습니다. 원본을 확인한 후 다시 시도하세요.|No se pudo procesar el vídeo. Comprueba el archivo y vuelve a intentarlo.|Traitement impossible. Vérifiez la vidéo et réessayez.|Verarbeitung fehlgeschlagen. Prüfe die Quelle und versuche es erneut.|Falha ao processar o vídeo. Confira a fonte e tente novamente.|ประมวลผลวิดีโอไม่ได้ โปรดตรวจสอบต้นฉบับแล้วลองอีกครั้ง|Không thể xử lý video. Kiểm tra nguồn rồi thử lại.|Не удалось обработать видео. Проверьте исходник и повторите попытку.|Impossibile elaborare il video. Controlla il file e riprova.|Video tidak dapat diproses. Periksa sumber dan coba lagi.",
  trackingLost:
    "目标丢失时会遮住整幅片段画面，请定位后重新框选。|Lost frames are fully covered. Jump to the gap and redraw the box.|見失った区間はクリップ全体を隠します。移動して囲み直してください。|대상을 놓친 프레임은 전체가 가려집니다. 해당 위치에서 다시 지정하세요.|Los fotogramas sin seguimiento se cubren por completo. Ve al fallo y vuelve a marcar.|Les images sans suivi sont entièrement masquées. Allez à la perte et recadrez.|Bei Verlust wird das ganze Bild verdeckt. Springe zur Lücke und markiere das Ziel erneut.|Quadros sem rastreamento ficam totalmente cobertos. Vá até a falha e marque de novo.|เฟรมที่ติดตามไม่ได้จะถูกปิดบังทั้งภาพ ไปยังจุดนั้นแล้ววาดกรอบใหม่|Khung hình mất dấu được che toàn bộ. Hãy đến đó và khoanh lại.|Кадры с потерей цели скрыты целиком. Перейдите к пропуску и выделите цель заново.|I fotogrammi senza tracciamento sono coperti per intero. Vai al punto e ridisegna.|Bingkai yang kehilangan target ditutup penuh. Buka bagian itu dan tandai ulang.",
  trackingJump: "定位|Jump to|移動|이동|Ir a|Aller à|Gehe zu|Ir para|ไปที่|Đến|Перейти|Vai a|Buka",
  trackingVerify:
    "播放检查遮挡效果。如有偏移，暂停后重新框选。|Play to check coverage. Pause and redraw if the mask drifts.|再生して確認し、ずれたら一時停止して囲み直してください。|재생하여 확인하세요. 벗어나면 일시 정지 후 다시 지정하세요.|Reproduce para comprobar. Si se desvía, pausa y vuelve a marcar.|Vérifiez en lecture. Si le masque dévie, faites une pause et recadrez.|Prüfe die Wiedergabe. Bei Abweichungen pausiere und markiere neu.|Reproduza para conferir. Se a máscara sair do lugar, pause e marque de novo.|เล่นเพื่อตรวจสอบ หากกรอบเลื่อน ให้หยุดและวาดใหม่|Phát để kiểm tra. Nếu bị lệch, tạm dừng và khoanh lại.|Проверьте при воспроизведении. Если маска сместилась, остановите и выделите заново.|Riproduci per controllare. Se la maschera si sposta, metti in pausa e ridisegna.|Putar untuk memeriksa. Jika masker bergeser, jeda dan tandai ulang.",
};
export const TRACKING_COPY = Object.fromEntries(languages.map((id) => [id, {}]));
for (const [key, translations] of Object.entries(rows)) {
  const values = translations.split("|");
  languages.forEach((id, i) => {
    TRACKING_COPY[id][key] = values[i];
  });
}
