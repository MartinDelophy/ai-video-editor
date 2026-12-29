const languages = ["zh", "en", "ja", "ko", "es", "fr", "de", "pt", "th", "vi", "ru", "it", "id"];
const rows = {
  smartFrame:
    "智能构图|Smart framing|スマート構図|스마트 구도|Encuadre inteligente|Cadrage intelligent|Intelligenter Bildausschnitt|Enquadramento inteligente|จัดเฟรมอัจฉริยะ|Bố cục thông minh|Умное кадрирование|Inquadratura smart|Pembingkaian cerdas",
  smartFrameHint:
    "主体跟随与自动运镜|Subject tracking and camera moves|被写体追従と自動カメラワーク|피사체 추적과 자동 카메라 이동|Seguimiento y movimiento de cámara|Suivi du sujet et mouvements de caméra|Motivverfolgung und Kamerafahrten|Rastreamento e movimentos de câmera|ติดตามตัวแบบและเคลื่อนกล้องอัตโนมัติ|Bám chủ thể và tự động di chuyển máy quay|Слежение за объектом и движение камеры|Segui il soggetto e muovi la camera|Pelacakan subjek dan gerak kamera",
  sfReframe:
    "改画幅|Reframe|比率変更|화면 비율|Reencuadrar|Recadrer|Zuschnitt|Reenquadrar|ปรับเฟรม|Đổi khung|Формат|Ritaglia|Ubah bingkai",
  sfCamera:
    "智能运镜|Camera|カメラ|카메라|Cámara|Caméra|Kamera|Câmera|กล้อง|Máy quay|Камера|Camera|Kamera",
  sfProtect:
    "人物保护|Keep in frame|全身を保護|전신 보호|Cuerpo entero|Corps entier|Ganzkörper|Corpo inteiro|เก็บเต็มตัว|Giữ toàn thân|В полный рост|Figura intera|Seluruh tubuh",
  sfReframeHint:
    "切换画幅时跟随主体，优先留出头顶空间。|Follow the subject and leave headroom when changing aspect ratio.|比率を変えても被写体を追い、頭上に余白を残します。|화면 비율을 바꿔도 피사체를 따라가며 머리 위에 여백을 둡니다.|Sigue al sujeto y deja espacio sobre la cabeza al cambiar de formato.|Suit le sujet en laissant de la place au-dessus de sa tête lors du recadrage.|Folgt beim Formatwechsel dem Motiv und lässt Platz über dem Kopf.|Siga o sujeito e deixe espaço acima da cabeça ao mudar o formato.|ติดตามตัวแบบและเว้นพื้นที่เหนือศีรษะเมื่อเปลี่ยนสัดส่วน|Bám chủ thể và chừa khoảng trống phía trên đầu khi đổi tỉ lệ.|При смене формата камера следует за объектом и оставляет место над головой.|Segui il soggetto e lascia spazio sopra la testa quando cambi formato.|Ikuti subjek dan sisakan ruang di atas kepala saat mengubah rasio.",
  sfCameraHint:
    "跟随主体生成运镜，预览后可逐帧调整。|Follow the subject and fine-tune the generated camera keyframes.|被写体に追従し、生成したキーフレームを調整できます。|피사체를 따라 생성된 카메라 키프레임을 조정하세요.|Sigue al sujeto y ajusta los fotogramas clave de cámara.|Suivez le sujet puis ajustez les images clés générées.|Dem Motiv folgen und erzeugte Kamera-Keyframes anpassen.|Siga o sujeito e ajuste os quadros-chave da câmera.|ติดตามตัวแบบแล้วปรับคีย์เฟรมกล้องได้|Bám chủ thể rồi chỉnh các khung hình chính của máy quay.|Камера следует за объектом. Ключевые кадры можно настроить.|Segui il soggetto e regola i fotogrammi chiave della camera.|Ikuti subjek dan sesuaikan keyframe kamera.",
  sfProtectHint:
    "伸展时自动拉远，尽量保留头、手和脚。道具请另行检查。|Pull back to keep the head, hands and feet visible. Check props separately.|手足を伸ばすと画角を広げ、頭や手足を収めます。小道具は別途確認してください。|머리와 손발이 보이도록 줌아웃합니다. 소품은 따로 확인하세요.|Aleja la cámara para incluir cabeza, manos y pies. Revisa los accesorios.|Dézoomez pour garder tête, mains et pieds dans le cadre. Vérifiez les accessoires.|Herauszoomen, damit Kopf, Hände und Füße sichtbar bleiben. Requisiten bitte prüfen.|Afaste a câmera para incluir cabeça, mãos e pés. Confira os acessórios.|ซูมออกเพื่อเก็บศีรษะ มือ และเท้า โปรดตรวจสอบอุปกรณ์ประกอบด้วย|Lùi máy để giữ đầu, tay và chân trong khung. Hãy kiểm tra đạo cụ.|Камера отдаляется, чтобы в кадре остались голова, руки и ноги. Проверьте реквизит.|Allontana la camera per includere testa, mani e piedi. Verifica gli oggetti di scena.|Perkecil tampilan agar kepala, tangan, dan kaki terlihat. Periksa properti secara terpisah.",
  sfPresets:
    "场景预设|Presets|プリセット|프리셋|Preajustes|Préréglages|Vorgaben|Predefinições|พรีเซ็ต|Thiết lập sẵn|Сценарии|Predefiniti|Prasetel",
  sfSpeech: "口播|Speech|トーク|말하기|Discurso|Discours|Vortrag|Fala|พูด|Nói|Речь|Parlato|Narasi",
  sfDance: "舞蹈|Dance|ダンス|댄스|Baile|Danse|Tanz|Dança|เต้น|Nhảy|Танец|Danza|Tari",
  sfInterview:
    "访谈|Interview|対談|인터뷰|Entrevista|Entretien|Interview|Entrevista|สัมภาษณ์|Phỏng vấn|Интервью|Intervista|Wawancara",
  sfSport:
    "运动|Sports|スポーツ|스포츠|Deporte|Sport|Sport|Esporte|กีฬา|Thể thao|Спорт|Sport|Olahraga",
  sfRatio:
    "目标画幅|Target ratio|出力比率|목표 비율|Formato|Format cible|Zielformat|Formato final|อัตราส่วน|Tỉ lệ đích|Формат|Formato|Rasio tujuan",
  sfSubject:
    "跟随目标|Subject|追従対象|추적 대상|Sujeto|Sujet|Motiv|Sujeito|ตัวแบบ|Chủ thể|Объект|Soggetto|Subjek",
  sfPose:
    "人物姿态|Body pose|人物の姿勢|신체 자세|Postura|Posture|Körperhaltung|Postura|ท่าทางคน|Tư thế người|Поза человека|Posa umana|Pose tubuh",
  sfObject:
    "通用物体|Object|物体|사물|Objeto|Objet|Objekt|Objeto|วัตถุ|Vật thể|Предмет|Oggetto|Objek",
  sfMove:
    "镜头动作|Movement|動き|카메라 이동|Movimiento|Mouvement|Bewegung|Movimento|การเคลื่อนกล้อง|Chuyển động|Движение|Movimento|Gerakan",
  sfFollow:
    "跟随|Follow|追従|추적|Seguimiento|Suivi|Verfolgung|Seguir|ติดตาม|Bám theo|Слежение|Segui|Ikuti",
  sfPush:
    "缓慢推近|Push in|ズームイン|줌인|Acercar|Zoom avant|Heranzoomen|Aproximar|ซูมเข้า|Tiến gần|Приближение|Avvicina|Perbesar",
  sfPull:
    "缓慢拉远|Pull back|ズームアウト|줌아웃|Alejar|Zoom arrière|Herauszoomen|Afastar|ซูมออก|Lùi xa|Отдаление|Allontana|Perkecil",
  sfPan:
    "水平平移|Pan|水平パン|수평 이동|Panorámica|Panoramique|Schwenk|Panorâmica|แพนแนวนอน|Lia ngang|Панорама|Panoramica|Geser mendatar",
  sfEmphasis:
    "重点推近|Emphasis|強調ズーム|강조 줌|Énfasis|Accentuation|Betonung|Destaque|ซูมเน้น|Nhấn mạnh|Акцент|Enfasi|Penekanan",
  sfCueHint:
    "在时间线标记或含重点词的字幕处推近。没有提示时全程缓推。|Push in at markers or highlighted caption words. With no cues, ease in over the clip.|マーカーや重要語を含む字幕でズーム。目印がなければ全体で徐々に寄ります。|마커나 강조 단어가 있는 자막에서 줌인합니다. 없으면 클립 전체에서 서서히 확대합니다.|Acerca en marcadores o subtítulos con palabras clave. Sin pistas, acerca poco a poco.|Zoom sur les marqueurs ou sous-titres avec mots clés. Sinon, zoom progressif sur tout le plan.|Bei Markern oder Untertiteln mit Schlüsselwörtern heranzoomen. Sonst langsam über den Clip zoomen.|Aproxime nos marcadores ou legendas com palavras-chave. Sem indicações, aproxime aos poucos.|ซูมเข้าตรงเครื่องหมายหรือคำบรรยายที่มีคำสำคัญ หากไม่มีจะค่อย ๆ ซูมตลอดคลิป|Tiến gần tại dấu mốc hoặc phụ đề có từ khóa. Nếu không có, tiến dần trong cả đoạn.|Приближение у маркеров и субтитров с ключевыми словами. Без них камера плавно приближается весь клип.|Zoom su marcatori o sottotitoli con parole chiave. In assenza di indizi, zoom graduale per tutta la clip.|Perbesar pada penanda atau takarir dengan kata kunci. Jika tidak ada, perbesar perlahan sepanjang klip.",
  sfAnalyze:
    "分析并预览|Analyze and preview|解析してプレビュー|분석 및 미리보기|Analizar y previsualizar|Analyser et prévisualiser|Analysieren und ansehen|Analisar e visualizar|วิเคราะห์และดูตัวอย่าง|Phân tích và xem trước|Анализ и просмотр|Analizza e visualizza|Analisis dan pratinjau",
  sfAgain:
    "重新分析|Analyze again|再解析|다시 분석|Volver a analizar|Relancer l’analyse|Erneut analysieren|Analisar novamente|วิเคราะห์อีกครั้ง|Phân tích lại|Повторить анализ|Ripeti analisi|Analisis ulang",
  sfSelect:
    "请先选择图片或视频片段。|Select an image or video clip.|画像または動画クリップを選択してください。|이미지나 동영상 클립을 선택하세요.|Selecciona una imagen o un vídeo.|Sélectionnez une image ou un clip vidéo.|Wähle ein Bild oder einen Videoclip.|Selecione uma imagem ou um vídeo.|เลือกรูปภาพหรือคลิปวิดีโอ|Chọn ảnh hoặc đoạn video.|Выберите изображение или видеоклип.|Seleziona un’immagine o un video.|Pilih gambar atau klip video.",
  sfOriginal:
    "原始画面|Original|元の映像|원본|Original|Original|Original|Original|ต้นฉบับ|Gốc|Оригинал|Originale|Asli",
  sfAfter:
    "构图结果|Framed|構図適用後|구도 적용|Resultado|Résultat|Ergebnis|Resultado|ผลลัพธ์|Kết quả|Результат|Risultato|Hasil",
  sfRemove:
    "移除构图|Remove framing|構図を解除|구도 제거|Quitar encuadre|Retirer le cadrage|Bildausschnitt entfernen|Remover enquadramento|ลบการจัดเฟรม|Xóa bố cục|Убрать кадрирование|Rimuovi inquadratura|Hapus pembingkaian",
  sfLocked:
    "稳镜|Steady|固定重視|안정|Estable|Stable|Ruhig|Estável|นิ่ง|Ổn định|Стабильно|Stabile|Stabil",
  sfSmooth:
    "平滑|Smooth|なめらか|부드럽게|Suave|Fluide|Sanft|Suave|นุ่มนวล|Mượt|Плавно|Fluido|Halus",
  sfResponsive:
    "灵敏|Responsive|機敏|민첩|Ágil|Réactif|Direkt|Ágil|ไว|Nhanh|Быстро|Reattivo|Responsif",
  sfPadding:
    "主体留白|Subject margin|被写体の余白|피사체 여백|Margen del sujeto|Marge du sujet|Abstand zum Motiv|Margem do sujeito|ระยะขอบตัวแบบ|Lề chủ thể|Отступ от объекта|Margine del soggetto|Margin subjek",
  sfKeys:
    "运镜关键帧|Camera keyframes|カメラのキーフレーム|카메라 키프레임|Fotogramas clave|Images clés caméra|Kamera-Keyframes|Quadros-chave|คีย์เฟรมกล้อง|Khung chính máy quay|Ключевые кадры|Fotogrammi chiave|Keyframe kamera",
  sfPrevious:
    "上一关键帧|Previous keyframe|前のキーフレーム|이전 키프레임|Fotograma clave anterior|Image clé précédente|Voriger Keyframe|Quadro-chave anterior|คีย์เฟรมก่อนหน้า|Khung chính trước|Предыдущий ключевой кадр|Fotogramma chiave precedente|Keyframe sebelumnya",
  sfNext:
    "下一关键帧|Next keyframe|次のキーフレーム|다음 키프레임|Fotograma clave siguiente|Image clé suivante|Nächster Keyframe|Próximo quadro-chave|คีย์เฟรมถัดไป|Khung chính tiếp|Следующий ключевой кадр|Fotogramma chiave successivo|Keyframe berikutnya",
  sfAddKey:
    "添加关键帧|Add keyframe|キーフレームを追加|키프레임 추가|Añadir fotograma clave|Ajouter une image clé|Keyframe hinzufügen|Adicionar quadro-chave|เพิ่มคีย์เฟรม|Thêm khung chính|Добавить ключевой кадр|Aggiungi fotogramma chiave|Tambahkan keyframe",
  sfDropKey:
    "删除关键帧|Delete keyframe|キーフレームを削除|키프레임 삭제|Eliminar fotograma clave|Supprimer l’image clé|Keyframe löschen|Excluir quadro-chave|ลบคีย์เฟรม|Xóa khung chính|Удалить ключевой кадр|Elimina fotogramma chiave|Hapus keyframe",
  sfClipped:
    "主体可能被裁切|Subject may be cropped|被写体が切れる可能性|피사체 잘림 주의|Posible recorte del sujeto|Sujet possiblement coupé|Motiv evtl. beschnitten|Possível corte do sujeito|ตัวแบบอาจถูกตัด|Chủ thể có thể bị cắt|Объект может быть обрезан|Soggetto forse tagliato|Subjek mungkin terpotong",
  sfMissing:
    "跟踪中断，点击检查|Tracking gap. Check this shot.|追跡が途切れました。確認してください。|추적 중단. 장면 확인 필요|Revisa la pérdida de seguimiento|Vérifiez la perte de suivi|Verfolgung verloren. Prüfen.|Verifique a falha no rastreamento|ตรวจสอบช่วงที่ขาดการติดตาม|Kiểm tra đoạn mất dấu|Проверьте потерю слежения|Verifica la perdita di traccia|Periksa pelacakan yang terputus",
  sfEdge:
    "人物已贴近原片边缘|Person at source edge|人物が元映像の端にいます|원본 가장자리의 인물|Persona al borde del original|Personne au bord de l’original|Person am Originalbildrand|Pessoa na borda do original|คนอยู่ชิดขอบต้นฉบับ|Người sát mép khung gốc|Человек у края исходника|Persona al bordo dell’originale|Orang di tepi bingkai asli",
  sfSparse:
    "采样间隔较长，请检查|Sparse samples. Check framing.|サンプル間隔が長いため要確認|샘플 간격이 넓어 확인 필요|Muestras espaciadas. Revisa el encuadre.|Échantillons espacés. Vérifiez le cadre.|Großer Messabstand. Ausschnitt prüfen.|Amostras espaçadas. Confira o quadro.|ช่วงตัวอย่างห่าง โปรดตรวจสอบ|Mẫu thưa. Kiểm tra khung.|Редкие замеры. Проверьте кадр.|Campioni radi. Verifica il quadro.|Sampel jarang. Periksa bingkai.",
  sfUseTrack:
    "使用构图中的人物轨迹|Use person track from framing|構図の人物軌跡を使用|구도의 인물 궤적 사용|Usar seguimiento del encuadre|Utiliser le suivi du cadrage|Personenspur aus Bildausschnitt nutzen|Usar trajetória do enquadramento|ใช้การติดตามคนจากการจัดเฟรม|Dùng quỹ đạo người từ bố cục|Взять траекторию из кадрирования|Usa traccia dell’inquadratura|Gunakan jejak orang dari bingkai",
  sfLocal:
    "在本机分析。应用后，画幅对整个项目生效，运镜只用于当前片段。|Analyzed locally. Apply sets the project ratio and frames only this clip.|端末で解析します。比率はプロジェクト全体に、構図はこのクリップだけに反映されます。|기기에서 분석합니다. 비율은 프로젝트 전체에, 구도는 이 클립에만 적용됩니다.|Análisis local. El formato se aplica al proyecto y el encuadre solo a este clip.|Analyse locale. Le format s’applique au projet, le cadrage à ce seul plan.|Lokale Analyse. Das Format gilt für das Projekt, die Kamerafahrt nur für diesen Clip.|Análise local. A proporção vale para o projeto e o enquadramento apenas para este clipe.|วิเคราะห์ในเครื่อง สัดส่วนใช้ทั้งโปรเจกต์ การจัดเฟรมใช้เฉพาะคลิปนี้|Phân tích trên máy. Tỉ lệ áp dụng cho cả dự án, bố cục chỉ cho đoạn này.|Локальный анализ. Формат меняется для проекта, кадрирование — только для этого клипа.|Analisi locale. Il formato vale per il progetto e l’inquadratura solo per questa clip.|Analisis lokal. Rasio berlaku untuk proyek, pembingkaian hanya untuk klip ini.",
  sfNoPose:
    "没有识别到人物。可改选通用物体，或保留完整画面。|No person detected. Try Object or keep the full frame.|人物を検出できません。物体または全画面保持をお試しください。|인물이 없습니다. 사물 추적이나 전체 화면 유지를 선택하세요.|No se detectó ninguna persona. Prueba Objeto o conserva el cuadro completo.|Aucune personne détectée. Essayez Objet ou conservez le cadre entier.|Keine Person erkannt. Wähle Objekt oder behalte das ganze Bild.|Nenhuma pessoa detectada. Tente Objeto ou mantenha o quadro inteiro.|ไม่พบบุคคล ลองเลือกวัตถุหรือเก็บเต็มเฟรม|Không phát hiện người. Hãy chọn vật thể hoặc giữ toàn khung.|Людей не найдено. Выберите предмет или сохраните весь кадр.|Nessuna persona rilevata. Prova Oggetto o mantieni il quadro intero.|Orang tidak terdeteksi. Coba Objek atau pertahankan seluruh bingkai.",
  sfFailure:
    "分析失败，请重试或保留完整画面。|Analysis failed. Retry or keep the full frame.|解析失敗。再試行するか、全画面を保持してください。|분석 실패. 다시 시도하거나 전체 화면을 유지하세요.|Falló el análisis. Reintenta o conserva el cuadro completo.|Échec de l’analyse. Réessayez ou gardez le cadre entier.|Analyse fehlgeschlagen. Erneut versuchen oder ganzes Bild behalten.|Falha na análise. Tente novamente ou mantenha o quadro inteiro.|วิเคราะห์ไม่สำเร็จ ลองอีกครั้งหรือเก็บเต็มเฟรม|Phân tích thất bại. Thử lại hoặc giữ toàn khung.|Ошибка анализа. Повторите или сохраните весь кадр.|Analisi non riuscita. Riprova o mantieni il quadro intero.|Analisis gagal. Coba lagi atau pertahankan seluruh bingkai.",
  sfNear:
    "主体靠近画幅边缘|Near crop edge|被写体が画面端に接近|피사체가 가장자리에 근접|Cerca del borde|Proche du bord|Nah am Bildrand|Perto da borda|ใกล้ขอบเฟรม|Gần mép khung|Близко к краю|Vicino al bordo|Dekat tepi bingkai",
  sfSaved:
    "已保存的跟踪区域|Saved tracking area|保存済みの追跡領域|저장된 추적 영역|Zona guardada|Zone de suivi enregistrée|Gespeicherter Bereich|Área rastreada salva|พื้นที่ติดตามที่บันทึก|Vùng theo dõi đã lưu|Сохранённая область|Area tracciata salvata|Area tersimpan",
};

export const SMART_FRAME_COPY = Object.fromEntries(languages.map((id) => [id, {}]));
for (const [key, translations] of Object.entries(rows)) {
  const values = translations.split("|");
  languages.forEach((id, index) => {
    SMART_FRAME_COPY[id][key] = values[index];
  });
}
