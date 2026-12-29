const entry = {
  keys: ["startHint", "spokenEdit", "captionStart", "selectCueHint", "importVideo", "withoutBrowserAi", "pickPhoto", "pickAudio", "backToAvatar"],
  zh: ["也可以把文件拖到这里", "口播剪辑", "为视频添加字幕", "从下方列表选择一句开始编辑。", "导入视频", "无需浏览器内置 AI", "上传照片", "上传音频", "返回数字人"],
  en: ["Or drop files here", "Edit speech", "Add captions", "Select a line below to edit it.", "Import video", "Tools that work without built-in AI", "Upload photo", "Upload audio", "Back to avatar"],
  ja: ["ここにファイルをドロップできます", "トーク編集", "字幕を追加", "下の一覧から編集する行を選択してください。", "動画を読み込む", "ブラウザー内蔵 AI が不要なツール", "写真を追加", "音声を追加", "アバターに戻る"],
  ko: ["파일을 여기에 놓아도 됩니다", "말소리 편집", "자막 추가", "아래에서 편집할 문장을 선택하세요.", "동영상 가져오기", "브라우저 내장 AI 없이 사용 가능", "사진 업로드", "오디오 업로드", "아바타로 돌아가기"],
  es: ["También puedes soltar archivos aquí", "Editar diálogo", "Añadir subtítulos", "Elige una línea de la lista para editarla.", "Importar vídeo", "Sin la IA integrada del navegador", "Subir foto", "Subir audio", "Volver al avatar"],
  fr: ["Vous pouvez aussi déposer des fichiers ici", "Monter le dialogue", "Ajouter des sous-titres", "Sélectionnez une ligne dans la liste pour la modifier.", "Importer une vidéo", "Sans l’IA intégrée au navigateur", "Importer une photo", "Importer un son", "Retour à l’avatar"],
  de: ["Oder Dateien hier ablegen", "Sprache schneiden", "Untertitel hinzufügen", "Zum Bearbeiten eine Zeile in der Liste auswählen.", "Video importieren", "Ohne integrierte Browser-KI", "Foto laden", "Audio laden", "Zurück zum Avatar"],
  pt: ["Ou arraste arquivos para cá", "Editar fala", "Adicionar legendas", "Selecione uma linha abaixo para editar.", "Importar vídeo", "Sem a IA integrada ao navegador", "Enviar foto", "Enviar áudio", "Voltar ao avatar"],
  th: ["หรือลากไฟล์มาวางที่นี่", "ตัดต่อเสียงพูด", "เพิ่มคำบรรยาย", "เลือกบรรทัดด้านล่างเพื่อแก้ไข", "นำเข้าวิดีโอ", "ใช้ได้โดยไม่ต้องใช้ AI ในเบราว์เซอร์", "อัปโหลดรูป", "อัปโหลดเสียง", "กลับไปที่อวาตาร์"],
  vi: ["Hoặc thả tệp vào đây", "Cắt lời thoại", "Thêm phụ đề", "Chọn một dòng bên dưới để chỉnh sửa.", "Nhập video", "Không cần AI tích hợp trong trình duyệt", "Tải ảnh lên", "Tải âm thanh lên", "Quay lại nhân vật"],
  ru: ["Или перетащите файлы сюда", "Монтаж речи", "Добавить субтитры", "Выберите в списке строку для правки.", "Импорт видео", "Без встроенного ИИ браузера", "Загрузить фото", "Загрузить аудио", "К аватару"],
  it: ["Oppure trascina qui i file", "Monta il parlato", "Aggiungi sottotitoli", "Scegli una riga da modificare nell’elenco.", "Importa video", "Senza l’IA integrata nel browser", "Carica foto", "Carica audio", "Torna all’avatar"],
  id: ["Atau letakkan file di sini", "Edit ucapan", "Tambahkan subtitel", "Pilih baris di bawah untuk mengeditnya.", "Impor video", "Tanpa AI bawaan browser", "Unggah foto", "Unggah audio", "Kembali ke avatar"],
};

const inputs = {
  keys: ["avatarAppendPhoto", "avatarInputChanged", "avatarInputFailed", "workflowTrackBlocked"],
  zh: ["照片将追加到主画面末尾", "项目已变更，请重新选择素材。", "无法读取素材，请检查格式后重试。", "请先解锁并显示目标轨道。"],
  en: ["The photo will be added at the end of the video track.", "The project changed. Choose the file again.", "Could not read the file. Check its format and retry.", "Unlock and show the target track first."],
  ja: ["写真をメイン映像の末尾に追加します。", "プロジェクトが変更されました。素材を選び直してください。", "読み込めません。形式を確認して再試行してください。", "対象トラックのロックを解除し、表示してください。"],
  ko: ["기본 영상 트랙 끝에 사진이 추가됩니다.", "프로젝트가 변경됐습니다. 파일을 다시 선택하세요.", "파일을 읽을 수 없습니다. 형식을 확인하고 다시 시도하세요.", "대상 트랙의 잠금을 해제하고 표시하세요."],
  es: ["La foto se añadirá al final de la pista de vídeo.", "El proyecto cambió. Vuelve a elegir el archivo.", "No se pudo leer el archivo. Comprueba el formato.", "Desbloquea y muestra la pista de destino."],
  fr: ["La photo sera ajoutée en fin de piste vidéo.", "Le projet a changé. Sélectionnez à nouveau le fichier.", "Lecture impossible. Vérifiez le format du fichier.", "Déverrouillez et affichez la piste cible."],
  de: ["Das Foto wird am Ende der Videospur eingefügt.", "Projekt geändert. Datei erneut auswählen.", "Datei nicht lesbar. Format prüfen und erneut versuchen.", "Zielspur zuerst entsperren und einblenden."],
  pt: ["A foto será adicionada ao fim da faixa de vídeo.", "O projeto mudou. Escolha o arquivo de novo.", "Falha ao ler o arquivo. Verifique o formato e tente de novo.", "Desbloqueie e mostre a faixa de destino."],
  th: ["รูปจะถูกเพิ่มที่ท้ายแทร็กวิดีโอหลัก", "โปรเจกต์เปลี่ยนไป กรุณาเลือกไฟล์อีกครั้ง", "อ่านไฟล์ไม่ได้ โปรดตรวจสอบรูปแบบแล้วลองใหม่", "ปลดล็อกและแสดงแทร็กปลายทางก่อน"],
  vi: ["Ảnh sẽ được thêm vào cuối rãnh video chính.", "Dự án đã thay đổi. Hãy chọn lại tệp.", "Không đọc được tệp. Hãy kiểm tra định dạng và thử lại.", "Hãy mở khóa và hiển thị rãnh đích trước."],
  ru: ["Фото будет добавлено в конец видеодорожки.", "Проект изменился. Выберите файл заново.", "Не удалось прочитать файл. Проверьте формат.", "Разблокируйте и покажите целевую дорожку."],
  it: ["La foto verrà aggiunta alla fine della traccia video.", "Progetto modificato. Scegli di nuovo il file.", "Impossibile leggere il file. Verifica il formato e riprova.", "Sblocca e mostra la traccia di destinazione."],
  id: ["Foto akan ditambahkan di akhir trek video utama.", "Proyek berubah. Pilih file lagi.", "File tidak terbaca. Periksa formatnya lalu coba lagi.", "Buka kunci dan tampilkan trek tujuan."],
};

const plugins = {
  keys: ["pluginOffline", "pluginConnecting", "pluginOwnKey", "allPluginModes", "noPluginMatches"],
  zh: ["未连接", "连接中", "自备密钥", "全部能力", "没有匹配的插件，请调整搜索词或筛选条件。"],
  en: ["Not connected", "Connecting", "Your API key", "All modes", "No matching plugins. Try another search or filter."],
  ja: ["未接続", "接続中", "自分の API キー", "すべて", "一致するプラグインがありません。検索条件を変更してください。"],
  ko: ["연결 안 됨", "연결 중", "내 API 키", "모든 기능", "일치하는 플러그인이 없습니다. 검색어나 필터를 변경하세요."],
  es: ["Sin conectar", "Conectando", "Tu clave API", "Todos los modos", "No hay resultados. Cambia la búsqueda o el filtro."],
  fr: ["Non connecté", "Connexion", "Votre clé API", "Tous les modes", "Aucun résultat. Modifiez la recherche ou le filtre."],
  de: ["Nicht verbunden", "Verbinden…", "Eigener API-Schlüssel", "Alle Modi", "Keine Treffer. Suche oder Filter ändern."],
  pt: ["Desconectado", "Conectando", "Sua chave de API", "Todos os modos", "Nenhum resultado. Altere a busca ou o filtro."],
  th: ["ยังไม่เชื่อมต่อ", "กำลังเชื่อมต่อ", "คีย์ API ของคุณ", "ทุกโหมด", "ไม่พบปลั๊กอิน ลองเปลี่ยนคำค้นหรือตัวกรอง"],
  vi: ["Chưa kết nối", "Đang kết nối", "Khóa API riêng", "Tất cả chế độ", "Không tìm thấy tiện ích. Hãy đổi từ khóa hoặc bộ lọc."],
  ru: ["Не подключено", "Подключение", "Свой API-ключ", "Все режимы", "Нет совпадений. Измените запрос или фильтр."],
  it: ["Non connesso", "Connessione", "La tua chiave API", "Tutte le modalità", "Nessun risultato. Cambia ricerca o filtro."],
  id: ["Belum terhubung", "Menghubungkan", "Kunci API sendiri", "Semua mode", "Plugin tidak ditemukan. Ubah pencarian atau filter."],
};

const synchronization = {
  keys: ["syncVideoCaptions", "syncVideoHint", "cutMoved", "cutRemoved", "cutFixed", "captionTailWarning", "reviewLastCue"],
  zh: ["字幕跟随画面", "同步未锁定且未绑定配音的字幕，其他轨道保持原位。", "同步调整 {count} 条字幕", "将剪掉 {count} 条完整字幕", "{count} 条字幕保留原时间，请检查对齐。", "字幕超出主画面约 {seconds} 秒，请检查片尾。", "定位末条字幕"],
  en: ["Sync captions with video", "Unlocked captions without a voice link follow the video. Other tracks stay put.", "Captions retimed · {count}", "Captions removed in full · {count}", "Captions left in place · {count}. Check sync.", "Captions extend {seconds} s past the main video. Check the ending.", "Go to last caption"],
  ja: ["字幕を映像に同期", "ロックや音声リンクのない字幕を同期します。他のトラックは移動しません。", "字幕 {count} 件の時間を調整", "字幕 {count} 件を全て削除", "字幕 {count} 件の時間は変わりません。同期をご確認ください。", "字幕がメイン映像より約 {seconds} 秒長くなっています。末尾をご確認ください。", "最後の字幕へ"],
  ko: ["영상과 자막 동기화", "잠금이나 음성 연결이 없는 자막만 맞춥니다. 다른 트랙은 그대로 유지합니다.", "자막 {count}개 시간 조정", "자막 {count}개 전체 삭제", "자막 {count}개는 원래 위치에 남습니다. 동기화를 확인하세요.", "자막이 기본 영상보다 약 {seconds}초 더 깁니다. 끝부분을 확인하세요.", "마지막 자막으로"],
  es: ["Sincronizar subtítulos", "Se ajustan los subtítulos desbloqueados sin voz vinculada. Las demás pistas no se mueven.", "Subtítulos ajustados · {count}", "Subtítulos que se eliminarán · {count}", "Subtítulos sin mover · {count}. Revisa la sincronización.", "Los subtítulos duran {seconds} s más que el vídeo principal. Revisa el final.", "Ir al último subtítulo"],
  fr: ["Synchroniser les sous-titres", "Les sous-titres déverrouillés sans voix liée suivent la vidéo. Les autres pistes restent en place.", "Sous-titres recalés · {count}", "Sous-titres supprimés en entier · {count}", "Sous-titres inchangés · {count}. Vérifiez la synchronisation.", "Les sous-titres dépassent la vidéo principale de {seconds} s. Vérifiez la fin.", "Dernier sous-titre"],
  de: ["Untertitel synchronisieren", "Freie Untertitel ohne Sprachverknüpfung folgen dem Bild. Andere Spuren bleiben unverändert.", "Angepasste Untertitel · {count}", "Vollständig entfernte Untertitel · {count}", "Unveränderte Untertitel · {count}. Synchronität prüfen.", "Die Untertitel enden {seconds} s nach dem Hauptvideo. Bitte das Ende prüfen.", "Zum letzten Untertitel"],
  pt: ["Sincronizar legendas", "Legendas desbloqueadas sem vínculo de voz acompanham o vídeo. As outras faixas ficam no lugar.", "Legendas ajustadas · {count}", "Legendas removidas por inteiro · {count}", "Legendas sem alteração · {count}. Confira a sincronia.", "As legendas passam {seconds} s do fim do vídeo principal. Confira o final.", "Ir à última legenda"],
  th: ["ซิงก์คำบรรยายกับวิดีโอ", "ซิงก์คำบรรยายที่ไม่ล็อกและไม่เชื่อมกับเสียงพากย์ แทร็กอื่นจะอยู่ที่เดิม", "ปรับเวลาคำบรรยาย {count} รายการ", "จะลบคำบรรยายทั้งบรรทัด {count} รายการ", "คำบรรยาย {count} รายการอยู่ที่เดิม โปรดตรวจสอบการซิงก์", "คำบรรยายยาวเกินวิดีโอหลักประมาณ {seconds} วินาที โปรดตรวจสอบตอนท้าย", "ไปยังคำบรรยายสุดท้าย"],
  vi: ["Đồng bộ phụ đề với video", "Phụ đề không bị khóa và không liên kết lời thoại sẽ theo video. Các rãnh khác giữ nguyên.", "Phụ đề được căn lại · {count}", "Phụ đề bị xóa hoàn toàn · {count}", "Phụ đề giữ nguyên vị trí · {count}. Hãy kiểm tra đồng bộ.", "Phụ đề dài hơn video chính {seconds} giây. Hãy kiểm tra đoạn cuối.", "Đến phụ đề cuối"],
  ru: ["Синхронизировать субтитры", "Незаблокированные субтитры без привязки к озвучке синхронизируются с видео. Другие дорожки остаются на месте.", "Сдвинуто субтитров · {count}", "Будут удалены целиком · {count}", "Останутся на месте · {count}. Проверьте синхронизацию.", "Субтитры длиннее основного видео на {seconds} с. Проверьте концовку.", "К последнему субтитру"],
  it: ["Sincronizza i sottotitoli", "I sottotitoli sbloccati senza voce collegata seguono il video. Le altre tracce restano ferme.", "Sottotitoli regolati · {count}", "Sottotitoli da eliminare per intero · {count}", "Sottotitoli fermi · {count}. Controlla la sincronizzazione.", "I sottotitoli superano la fine del video principale di {seconds} s. Controlla il finale.", "Vai all’ultimo sottotitolo"],
  id: ["Sinkronkan subtitel", "Subtitel tanpa kunci atau tautan sulih suara mengikuti video. Trek lain tetap di tempat.", "Subtitel disesuaikan · {count}", "Subtitel dihapus seluruhnya · {count}", "Subtitel tetap di tempat · {count}. Periksa sinkronisasi.", "Subtitel melewati akhir video utama sekitar {seconds} dtk. Periksa bagian akhir.", "Ke subtitel terakhir"],
};

const sentence = {
  keys: ["cutSentence", "cutScope", "cutListen", "cutStop", "cutApplied", "cutAudioUnavailable"],
  zh: ["剪掉这句话", "剪掉这句字幕及对应的画面和原声。可一键撤销。", "试听剪接处原声", "停止试听", "已剪掉这句话", "暂时无法试听原声，请检查视频音轨。"],
  en: ["Cut this line", "Remove this caption, its video and original audio. Undo in one step.", "Listen to the join", "Stop preview", "Line cut", "Cannot preview the original sound. Check the video’s audio track."],
  ja: ["この一文をカット", "この字幕と該当する映像・元音声を削除します。一度で元に戻せます。", "つなぎ目の元音声を試聴", "試聴を停止", "一文をカットしました", "試聴できません。動画の音声トラックをご確認ください。"],
  ko: ["이 문장 잘라내기", "이 자막과 해당 영상 및 원음을 제거합니다. 한 번에 실행 취소할 수 있습니다.", "연결 부분 원음 듣기", "듣기 중지", "문장을 잘라냈습니다", "미리 들을 수 없습니다. 영상의 오디오 트랙을 확인하세요."],
  es: ["Cortar esta frase", "Quita este subtítulo con el vídeo y audio original correspondientes. Puedes deshacerlo en un paso.", "Escuchar el corte", "Detener escucha", "Frase cortada", "No se puede escuchar el corte. Revisa el audio del vídeo."],
  fr: ["Couper cette phrase", "Retire ce sous-titre, l’image et le son d’origine correspondants. Une action suffit pour annuler.", "Écouter le raccord", "Arrêter l’écoute", "Phrase coupée", "Écoute impossible. Vérifiez la piste audio de la vidéo."],
  de: ["Diesen Satz schneiden", "Entfernt die Zeile mit Bild und Originalton. In einem Schritt rückgängig zu machen.", "Schnitt anhören", "Vorschau stoppen", "Satz entfernt", "Vorschau nicht möglich. Tonspur des Videos prüfen."],
  pt: ["Cortar esta frase", "Remove esta legenda com o vídeo e o áudio original correspondentes. Desfaça em um passo.", "Ouvir o corte", "Parar prévia", "Frase cortada", "Não foi possível ouvir o corte. Confira a faixa de áudio do vídeo."],
  th: ["ตัดประโยคนี้", "ลบคำบรรยายพร้อมภาพและเสียงต้นฉบับช่วงนี้ ย้อนกลับได้ในขั้นตอนเดียว", "ฟังเสียงตรงรอยต่อ", "หยุดฟัง", "ตัดประโยคแล้ว", "ฟังตัวอย่างไม่ได้ โปรดตรวจสอบแทร็กเสียงของวิดีโอ"],
  vi: ["Cắt câu này", "Xóa phụ đề này cùng hình và tiếng gốc tương ứng. Có thể hoàn tác một lần.", "Nghe thử chỗ nối", "Dừng nghe", "Đã cắt câu", "Không thể nghe thử. Hãy kiểm tra rãnh âm thanh của video."],
  ru: ["Вырезать фразу", "Удалить эту строку вместе с видео и исходным звуком. Можно отменить одним действием.", "Прослушать стык", "Остановить", "Фраза вырезана", "Прослушивание недоступно. Проверьте звуковую дорожку видео."],
  it: ["Taglia questa frase", "Rimuove il sottotitolo con il video e l’audio originale corrispondenti. Puoi annullare in un solo passaggio.", "Ascolta il raccordo", "Interrompi ascolto", "Frase tagliata", "Ascolto non disponibile. Controlla la traccia audio del video."],
  id: ["Potong kalimat ini", "Hapus subtitel beserta video dan audio asli yang sesuai. Bisa diurungkan dalam satu langkah.", "Dengarkan sambungan", "Hentikan pratinjau", "Kalimat dipotong", "Pratinjau tidak tersedia. Periksa trek audio video."],
};

const frame = {
  keys: ["frameKeepAll", "frameKeepHint", "frameApplied", "frameRemoved"],
  zh: ["保留完整画面", "用模糊背景填满空白，保留原片四边，无需分析。", "已应用构图", "已移除构图"],
  en: ["Keep full frame", "Fill gaps with a blurred background without cropping or analysis.", "Framing applied", "Framing removed"],
  ja: ["全画面を保持", "元の映像を切らずに余白をぼかした背景で埋めます。解析は不要です。", "構図を適用しました", "構図を解除しました"],
  ko: ["원본 화면 유지", "분석 없이 화면을 자르지 않고 빈 공간을 흐린 배경으로 채웁니다.", "구도 적용 완료", "구도 제거 완료"],
  es: ["Conservar el encuadre completo", "Rellena los márgenes con un fondo desenfocado, sin recorte ni análisis.", "Encuadre aplicado", "Encuadre eliminado"],
  fr: ["Garder l’image entière", "Un fond flou remplit les marges, sans recadrage ni analyse.", "Cadrage appliqué", "Cadrage supprimé"],
  de: ["Ganzes Bild behalten", "Ränder mit unscharfem Hintergrund füllen. Kein Zuschnitt und keine Analyse nötig.", "Bildausschnitt angewendet", "Bildausschnitt entfernt"],
  pt: ["Manter o quadro inteiro", "Preencha as margens com um fundo desfocado, sem corte nem análise.", "Enquadramento aplicado", "Enquadramento removido"],
  th: ["เก็บภาพเต็มเฟรม", "เติมขอบด้วยพื้นหลังเบลอโดยไม่ต้องครอบตัดหรือวิเคราะห์", "ใช้การจัดเฟรมแล้ว", "นำการจัดเฟรมออกแล้ว"],
  vi: ["Giữ trọn khung hình", "Lấp khoảng trống bằng nền mờ, không cần cắt hay phân tích.", "Đã áp dụng khung hình", "Đã bỏ khung hình"],
  ru: ["Сохранить весь кадр", "Заполнить поля размытым фоном без обрезки и анализа.", "Кадрирование применено", "Кадрирование удалено"],
  it: ["Mantieni l’intera inquadratura", "Riempi i margini con uno sfondo sfocato, senza ritagli né analisi.", "Inquadratura applicata", "Inquadratura rimossa"],
  id: ["Pertahankan seluruh bingkai", "Isi ruang kosong dengan latar buram tanpa pemotongan atau analisis.", "Pembingkaian diterapkan", "Pembingkaian dihapus"],
};

const constraints = {
  keys: ["cutStale", "cutSeparateVoice", "cutSingleVideo", "cutOverlap", "cutShortCaption", "cutWholeVideo"],
  zh: ["项目已更改，请重新确认裁切范围。", "这句话绑定了配音或原声已分离，请先检查音轨。", "请选择完整落在同一个主画面视频内的字幕。", "这句话与其他字幕重叠，请先调整时间。", "字幕不能短于 0.2 秒，请调整字幕或裁切范围。", "裁切后没有可保留的画面，请缩短这句字幕或直接删除片段。"],
  en: ["Project changed. Review the cut again.", "The voice is linked or the original sound is detached. Check the audio tracks.", "Choose a caption inside one main video clip.", "Another caption overlaps this line. Adjust its timing first.", "Captions need at least 0.2 s. Adjust the timing or the cut.", "This cut would remove the entire clip. Shorten the caption or delete the clip directly."],
  ja: ["変更があります。カット範囲を再確認してください。", "音声がリンクされているか元音声が分離されています。音声トラックをご確認ください。", "メイン映像の単一クリップ内に収まる字幕を選んでください。", "他の字幕と重なっています。時間を調整してください。", "字幕は 0.2 秒以上必要です。字幕またはカットの範囲を調整してください。", "クリップ全体が削除されます。字幕を短くするか、クリップを直接削除してください。"],
  ko: ["프로젝트가 바뀌었습니다. 범위를 다시 확인하세요.", "음성이 연결되었거나 원음이 분리되었습니다. 오디오 트랙을 확인하세요.", "한 기본 영상 클립 안에 있는 자막을 선택하세요.", "다른 자막과 겹칩니다. 시간을 먼저 조정하세요.", "자막은 0.2초 이상이어야 합니다. 시간이나 자르기 범위를 조정하세요.", "클립 전체가 잘립니다. 자막 길이를 줄이거나 클립을 직접 삭제하세요."],
  es: ["El proyecto cambió. Revisa el corte.", "Hay una voz vinculada o audio original separado. Revisa las pistas.", "Elige un subtítulo dentro de un solo clip de vídeo principal.", "Se solapa con otro subtítulo. Ajusta los tiempos.", "Los subtítulos deben durar al menos 0,2 s. Ajusta los tiempos o el corte.", "Se eliminaría el clip completo. Acorta el subtítulo o elimina el clip directamente."],
  fr: ["Projet modifié. Vérifiez à nouveau la coupe.", "Une voix est liée ou le son d’origine est détaché. Vérifiez les pistes.", "Choisissez un sous-titre contenu dans un seul plan de la vidéo principale.", "Un autre sous-titre chevauche cette ligne. Ajustez le minutage.", "Un sous-titre doit durer au moins 0,2 s. Ajustez le minutage ou la coupe.", "La coupe supprimerait tout le clip. Raccourcissez le sous-titre ou supprimez le clip directement."],
  de: ["Projekt geändert. Schnitt erneut prüfen.", "Stimme verknüpft oder Originalton getrennt. Tonspuren prüfen.", "Untertitel innerhalb eines einzelnen Hauptvideoclips auswählen.", "Überschneidung mit einem anderen Untertitel. Zuerst Zeiten anpassen.", "Untertitel benötigen mindestens 0,2 s. Zeiten oder Schnitt anpassen.", "Der Schnitt würde den ganzen Clip entfernen. Kürze den Untertitel oder lösche den Clip direkt."],
  pt: ["Projeto alterado. Confira o corte de novo.", "Há voz vinculada ou áudio original separado. Confira as faixas.", "Escolha uma legenda dentro de um único clipe de vídeo principal.", "Outra legenda se sobrepõe. Ajuste os tempos primeiro.", "A legenda precisa de pelo menos 0,2 s. Ajuste os tempos ou o corte.", "O corte removeria o clipe inteiro. Encurte a legenda ou exclua o clipe diretamente."],
  th: ["โปรเจกต์เปลี่ยนไป โปรดยืนยันช่วงตัดอีกครั้ง", "มีเสียงพากย์เชื่อมอยู่หรือแยกเสียงต้นฉบับแล้ว โปรดตรวจสอบแทร็กเสียง", "เลือกคำบรรยายที่อยู่ในคลิปวิดีโอหลักเพียงคลิปเดียว", "ซ้อนกับคำบรรยายอื่น โปรดปรับเวลาก่อน", "คำบรรยายต้องยาวอย่างน้อย 0.2 วินาที โปรดปรับเวลาหรือช่วงตัด", "การตัดนี้จะลบทั้งคลิป โปรดย่อคำบรรยายหรือลบคลิปโดยตรง"],
  vi: ["Dự án đã thay đổi. Hãy xem lại đoạn cắt.", "Lời thoại được liên kết hoặc tiếng gốc đã tách. Hãy kiểm tra rãnh âm thanh.", "Chọn phụ đề nằm trọn trong một clip video chính.", "Phụ đề trùng với dòng khác. Hãy chỉnh thời gian trước.", "Phụ đề cần ít nhất 0,2 giây. Hãy chỉnh thời gian hoặc đoạn cắt.", "Thao tác này sẽ cắt hết đoạn phim. Hãy rút ngắn phụ đề hoặc xóa hẳn đoạn phim."],
  ru: ["Проект изменён. Проверьте границы обрезки.", "Есть привязка к озвучке или исходный звук отделён. Проверьте аудиодорожки.", "Выберите субтитр в пределах одного клипа основного видео.", "Строка пересекается с другой. Измените время.", "Субтитры должны длиться не менее 0,2 с. Измените время или границы обрезки.", "Вырежется весь клип. Сократите субтитр или удалите клип целиком."],
  it: ["Progetto modificato. Verifica il taglio.", "La voce è collegata o l’audio originale è separato. Controlla le tracce.", "Scegli un sottotitolo all’interno di una sola clip video principale.", "La riga si sovrappone a un’altra. Regola i tempi.", "I sottotitoli richiedono almeno 0,2 s. Regola i tempi o il taglio.", "Il taglio eliminerebbe tutta la clip. Accorcia il sottotitolo o elimina direttamente la clip."],
  id: ["Proyek berubah. Tinjau lagi potongannya.", "Sulih suara tertaut atau audio asli terpisah. Periksa trek audio.", "Pilih subtitel yang ada dalam satu klip video utama.", "Kalimat ini bertumpang tindih dengan subtitel lain. Sesuaikan waktunya.", "Durasi subtitel minimal 0,2 dtk. Sesuaikan waktu atau potongannya.", "Seluruh klip akan terpotong. Persingkat subtitel atau hapus klip secara langsung."],
};

const controls = {
  keys: ["firstTools", "nextTools", "samplePosition", "sampleUnavailable", "listenSpeed"],
  zh: ["返回顶部工具", "查看更多工具", "试听进度", "暂时无法播放，请重试。", "试听速度"],
  en: ["Back to first tools", "More tools", "Preview position", "Could not play audio. Try again.", "Preview speed"],
  ja: ["最初のツールに戻る", "他のツールを表示", "試聴位置", "再生できません。もう一度お試しください。", "試聴速度"],
  ko: ["첫 도구로 돌아가기", "도구 더 보기", "미리 듣기 위치", "재생할 수 없습니다. 다시 시도하세요.", "미리 듣기 속도"],
  es: ["Volver a las primeras herramientas", "Más herramientas", "Posición de escucha", "No se pudo reproducir el audio. Inténtalo de nuevo.", "Velocidad de escucha"],
  fr: ["Revenir aux premiers outils", "Autres outils", "Position de lecture", "Lecture impossible. Réessayez.", "Vitesse de lecture"],
  de: ["Zum Anfang der Werkzeugleiste", "Weitere Werkzeuge", "Abspielposition", "Wiedergabe nicht möglich. Versuche es erneut.", "Abspielgeschwindigkeit"],
  pt: ["Voltar às primeiras ferramentas", "Mais ferramentas", "Posição de reprodução", "Não foi possível reproduzir. Tente novamente.", "Velocidade de reprodução"],
  th: ["กลับไปที่เครื่องมือแรก", "ดูเครื่องมือเพิ่มเติม", "ตำแหน่งการฟัง", "ไม่สามารถเล่นเสียงได้ โปรดลองอีกครั้ง", "ความเร็วในการฟัง"],
  vi: ["Về đầu thanh công cụ", "Xem thêm công cụ", "Vị trí nghe thử", "Không phát được âm thanh. Vui lòng thử lại.", "Tốc độ nghe thử"],
  ru: ["К началу панели инструментов", "Другие инструменты", "Позиция воспроизведения", "Не удалось воспроизвести аудио. Повторите попытку.", "Скорость воспроизведения"],
  it: ["Torna ai primi strumenti", "Altri strumenti", "Posizione di ascolto", "Riproduzione non riuscita. Riprova.", "Velocità di ascolto"],
  id: ["Kembali ke alat pertama", "Alat lainnya", "Posisi pemutaran", "Audio tidak dapat diputar. Coba lagi.", "Kecepatan pemutaran"],
};

const mediaOptions = {
  keys: ["workflowImage", "workflowVideo", "avatarTrackFull"],
  zh: ["图片工作流", "视频工作流", "主画面已达 30 分钟上限。请缩短时间线后再添加照片。"],
  en: ["Image workflow", "Video workflow", "The main video has reached 30 minutes. Shorten it before adding a photo."],
  ja: ["画像ワークフロー", "動画ワークフロー", "メイン映像は上限の30分に達しました。写真を追加する前に映像を短くしてください。"],
  ko: ["이미지 워크플로", "동영상 워크플로", "기본 영상이 30분 한도에 도달했습니다. 사진을 추가하기 전에 영상을 줄이세요."],
  es: ["Flujo de imágenes", "Flujo de vídeo", "La pista principal ha alcanzado los 30 minutos. Acórtala antes de añadir una foto."],
  fr: ["Flux d’images", "Flux vidéo", "La piste principale a atteint la limite de 30 minutes. Raccourcissez-la avant d’ajouter une photo."],
  de: ["Bild-Workflow", "Video-Workflow", "Die Hauptspur ist 30 Minuten lang. Kürze sie, bevor du ein Foto hinzufügst."],
  pt: ["Fluxo de imagens", "Fluxo de vídeo", "A faixa principal atingiu o limite de 30 minutos. Encurte-a antes de adicionar uma foto."],
  th: ["เวิร์กโฟลว์ภาพ", "เวิร์กโฟลว์วิดีโอ", "แทร็กหลักยาวครบ 30 นาทีแล้ว โปรดย่อแทร็กก่อนเพิ่มรูปภาพ"],
  vi: ["Quy trình tạo ảnh", "Quy trình tạo video", "Video chính đã đạt giới hạn 30 phút. Hãy rút ngắn video trước khi thêm ảnh."],
  ru: ["Процесс для изображений", "Процесс для видео", "Основная дорожка достигла лимита в 30 минут. Сократите её, прежде чем добавлять фото."],
  it: ["Flusso immagini", "Flusso video", "La traccia principale ha raggiunto i 30 minuti. Accorciala prima di aggiungere una foto."],
  id: ["Alur kerja gambar", "Alur kerja video", "Video utama sudah mencapai batas 30 menit. Persingkat video sebelum menambahkan foto."],
};

const groups = [entry, inputs, plugins, synchronization, sentence, constraints, frame, controls, mediaOptions];
export const CREATOR_WORKFLOW_COPY = Object.fromEntries(
  Object.keys(entry).filter((id) => id !== "keys").map((id) => [
    id, Object.fromEntries(groups.flatMap((group) => group.keys.map((key, index) => [key, group[id][index]]))),
  ]),
);
