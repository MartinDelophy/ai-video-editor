export const LITELLM_COPY = {
  en: {
    litellmDescription: "Generate images and video using models on your LiteLLM proxy",
    litellmEndpoint: "LiteLLM proxy address",
    litellmApiKey: "LiteLLM API key (optional)",
    litellmConnect: "Connect LiteLLM",
    litellmNote:
      "Lists the image and video models available to you. Your key stays in memory for this session and is sent only to your proxy.",
    litellmNoModels:
      "No image or video models are available. In your proxy settings, set model_info.mode to image_generation or video_generation.",
    litellmNetworkError:
      "Could not reach LiteLLM. Check the proxy address and allow this editor’s origin in the CORS settings.",
    litellmAuthError: "LiteLLM rejected the API key. Check the key and try again.",
    litellmRateLimited: "Too many requests. Wait a moment and try again.",
    litellmDownloadFailed: "Generation finished, but the download failed. Try again.",
    litellmInvalidEndpoint: "Enter a valid HTTP or HTTPS address for the proxy.",
    litellmTimeout:
      "The wait for the video timed out. Check the job on your proxy before retrying.",
  },
  zh: {
    litellmDescription: "使用 LiteLLM 代理中的模型生成图片和视频",
    litellmEndpoint: "LiteLLM 代理地址",
    litellmApiKey: "LiteLLM API 密钥（可选）",
    litellmConnect: "连接 LiteLLM",
    litellmNote:
      "连接后会列出你有权使用的图片和视频模型。密钥只保留在本次会话的内存中，仅发送到你的代理。",
    litellmNoModels:
      "没有可用的图片或视频模型。请在代理配置中将 model_info.mode 设为 image_generation 或 video_generation。",
    litellmNetworkError: "无法连接 LiteLLM。请检查代理地址，并确认 CORS 设置允许当前编辑器访问。",
    litellmAuthError: "LiteLLM 拒绝了这个密钥。请检查后重试。",
    litellmRateLimited: "请求过于频繁，请稍后再试。",
    litellmDownloadFailed: "已生成，但下载失败。请重试。",
    litellmInvalidEndpoint: "请输入有效的 HTTP 或 HTTPS 代理地址。",
    litellmTimeout: "等待视频生成超时。请先在代理中查看任务状态，再决定是否重试。",
  },
  ja: {
    litellmDescription: "LiteLLM プロキシのモデルで画像や動画を生成",
    litellmEndpoint: "LiteLLM プロキシのアドレス",
    litellmApiKey: "LiteLLM API キー（任意）",
    litellmConnect: "LiteLLM に接続",
    litellmNote:
      "接続すると利用可能な画像・動画モデルが表示されます。キーはこのセッションのメモリ内にのみ保持され、指定したプロキシにのみ送信されます。",
    litellmNoModels:
      "利用できる画像・動画モデルがありません。プロキシの設定で model_info.mode を image_generation または video_generation にしてください。",
    litellmNetworkError:
      "LiteLLM に接続できません。アドレスを確認し、CORS 設定でこのエディターのオリジンを許可してください。",
    litellmAuthError: "LiteLLM が API キーを拒否しました。キーを確認して再試行してください。",
    litellmRateLimited: "リクエストが多すぎます。しばらくしてから再試行してください。",
    litellmDownloadFailed:
      "生成は完了しましたが、ダウンロードできませんでした。再試行してください。",
    litellmInvalidEndpoint: "有効な HTTP または HTTPS のプロキシアドレスを入力してください。",
    litellmTimeout:
      "動画の待ち時間が上限に達しました。再試行の前にプロキシでジョブの状態を確認してください。",
  },
  ko: {
    litellmDescription: "LiteLLM 프록시의 모델로 이미지와 동영상 생성",
    litellmEndpoint: "LiteLLM 프록시 주소",
    litellmApiKey: "LiteLLM API 키(선택 사항)",
    litellmConnect: "LiteLLM 연결",
    litellmNote:
      "사용할 수 있는 이미지 및 동영상 모델을 표시합니다. 키는 현재 세션의 메모리에만 저장되며 지정한 프록시로만 전송됩니다.",
    litellmNoModels:
      "사용 가능한 이미지 또는 동영상 모델이 없습니다. 프록시 설정에서 model_info.mode를 image_generation 또는 video_generation으로 설정하세요.",
    litellmNetworkError:
      "LiteLLM에 연결할 수 없습니다. 프록시 주소를 확인하고 CORS 설정에서 이 편집기의 출처를 허용하세요.",
    litellmAuthError: "LiteLLM에서 API 키를 거부했습니다. 키를 확인하고 다시 시도하세요.",
    litellmRateLimited: "요청이 너무 많습니다. 잠시 후 다시 시도하세요.",
    litellmDownloadFailed: "생성은 완료됐지만 다운로드하지 못했습니다. 다시 시도하세요.",
    litellmInvalidEndpoint: "올바른 HTTP 또는 HTTPS 프록시 주소를 입력하세요.",
    litellmTimeout:
      "동영상 대기 시간이 초과됐습니다. 다시 시도하기 전에 프록시에서 작업 상태를 확인하세요.",
  },
  es: {
    litellmDescription: "Genera imágenes y vídeos con los modelos de tu proxy LiteLLM",
    litellmEndpoint: "Dirección del proxy LiteLLM",
    litellmApiKey: "Clave API de LiteLLM (opcional)",
    litellmConnect: "Conectar LiteLLM",
    litellmNote:
      "Se mostrarán los modelos de imagen y vídeo disponibles. Tu clave solo se guarda en memoria durante esta sesión y solo se envía a tu proxy.",
    litellmNoModels:
      "No hay modelos de imagen o vídeo disponibles. En el proxy, configura model_info.mode como image_generation o video_generation.",
    litellmNetworkError:
      "No se pudo conectar con LiteLLM. Revisa la dirección y permite el origen del editor en la configuración de CORS.",
    litellmAuthError: "LiteLLM rechazó la clave API. Revísala e inténtalo de nuevo.",
    litellmRateLimited: "Demasiadas solicitudes. Espera un momento y vuelve a intentarlo.",
    litellmDownloadFailed: "La generación terminó, pero falló la descarga. Vuelve a intentarlo.",
    litellmInvalidEndpoint: "Introduce una dirección HTTP o HTTPS válida para el proxy.",
    litellmTimeout:
      "Se agotó el tiempo de espera del vídeo. Comprueba la tarea en el proxy antes de reintentarlo.",
  },
  fr: {
    litellmDescription: "Créez des images et des vidéos avec les modèles de votre proxy LiteLLM",
    litellmEndpoint: "Adresse du proxy LiteLLM",
    litellmApiKey: "Clé API LiteLLM (facultative)",
    litellmConnect: "Connecter LiteLLM",
    litellmNote:
      "Affiche les modèles d’image et de vidéo disponibles. Votre clé reste en mémoire le temps de la session et n’est envoyée qu’à votre proxy.",
    litellmNoModels:
      "Aucun modèle d’image ou de vidéo disponible. Dans les paramètres du proxy, réglez model_info.mode sur image_generation ou video_generation.",
    litellmNetworkError:
      "Connexion à LiteLLM impossible. Vérifiez l’adresse du proxy et autorisez l’origine de l’éditeur dans les paramètres CORS.",
    litellmAuthError: "LiteLLM a refusé la clé API. Vérifiez-la et réessayez.",
    litellmRateLimited: "Trop de requêtes. Patientez un instant avant de réessayer.",
    litellmDownloadFailed:
      "La génération est terminée, mais le téléchargement a échoué. Réessayez.",
    litellmInvalidEndpoint: "Saisissez une adresse de proxy HTTP ou HTTPS valide.",
    litellmTimeout:
      "Le délai d’attente de la vidéo est écoulé. Vérifiez la tâche sur le proxy avant de réessayer.",
  },
  de: {
    litellmDescription: "Bilder und Videos mit den Modellen deines LiteLLM-Proxys erstellen",
    litellmEndpoint: "Adresse des LiteLLM-Proxys",
    litellmApiKey: "LiteLLM-API-Schlüssel (optional)",
    litellmConnect: "LiteLLM verbinden",
    litellmNote:
      "Zeigt die verfügbaren Bild- und Videomodelle an. Dein Schlüssel bleibt nur während dieser Sitzung im Arbeitsspeicher und wird ausschließlich an deinen Proxy gesendet.",
    litellmNoModels:
      "Keine Bild- oder Videomodelle verfügbar. Setze model_info.mode im Proxy auf image_generation oder video_generation.",
    litellmNetworkError:
      "LiteLLM ist nicht erreichbar. Prüfe die Proxy-Adresse und erlaube in den CORS-Einstellungen den Ursprung dieses Editors.",
    litellmAuthError: "LiteLLM hat den API-Schlüssel abgelehnt. Prüfe ihn und versuche es erneut.",
    litellmRateLimited: "Zu viele Anfragen. Warte kurz und versuche es erneut.",
    litellmDownloadFailed:
      "Die Erstellung ist abgeschlossen, aber der Download ist fehlgeschlagen. Versuche es erneut.",
    litellmInvalidEndpoint: "Gib eine gültige HTTP- oder HTTPS-Adresse für den Proxy ein.",
    litellmTimeout:
      "Zeitüberschreitung beim Warten auf das Video. Prüfe vor einem erneuten Versuch den Auftrag im Proxy.",
  },
  pt: {
    litellmDescription: "Crie imagens e vídeos com os modelos do seu proxy LiteLLM",
    litellmEndpoint: "Endereço do proxy LiteLLM",
    litellmApiKey: "Chave de API do LiteLLM (opcional)",
    litellmConnect: "Conectar LiteLLM",
    litellmNote:
      "Lista os modelos de imagem e vídeo disponíveis. A chave fica na memória apenas durante esta sessão e só é enviada ao seu proxy.",
    litellmNoModels:
      "Nenhum modelo de imagem ou vídeo disponível. No proxy, defina model_info.mode como image_generation ou video_generation.",
    litellmNetworkError:
      "Não foi possível acessar o LiteLLM. Verifique o endereço e permita a origem do editor nas configurações de CORS.",
    litellmAuthError: "O LiteLLM recusou a chave de API. Confira a chave e tente novamente.",
    litellmRateLimited: "Muitas solicitações. Aguarde um pouco e tente novamente.",
    litellmDownloadFailed: "A geração foi concluída, mas o download falhou. Tente novamente.",
    litellmInvalidEndpoint: "Informe um endereço HTTP ou HTTPS válido para o proxy.",
    litellmTimeout:
      "O tempo de espera do vídeo acabou. Confira a tarefa no proxy antes de tentar novamente.",
  },
  th: {
    litellmDescription: "สร้างรูปภาพและวิดีโอด้วยโมเดลบนพร็อกซี LiteLLM ของคุณ",
    litellmEndpoint: "ที่อยู่พร็อกซี LiteLLM",
    litellmApiKey: "คีย์ API ของ LiteLLM (ไม่บังคับ)",
    litellmConnect: "เชื่อมต่อ LiteLLM",
    litellmNote:
      "แสดงโมเดลรูปภาพและวิดีโอที่คุณใช้ได้ คีย์จะอยู่ในหน่วยความจำเฉพาะเซสชันนี้และส่งไปยังพร็อกซีของคุณเท่านั้น",
    litellmNoModels:
      "ไม่มีโมเดลรูปภาพหรือวิดีโอที่ใช้ได้ โปรดตั้งค่า model_info.mode ในพร็อกซีเป็น image_generation หรือ video_generation",
    litellmNetworkError:
      "เชื่อมต่อ LiteLLM ไม่ได้ โปรดตรวจสอบที่อยู่พร็อกซีและอนุญาตต้นทางของโปรแกรมตัดต่อนี้ในการตั้งค่า CORS",
    litellmAuthError: "LiteLLM ปฏิเสธคีย์ API โปรดตรวจสอบคีย์แล้วลองอีกครั้ง",
    litellmRateLimited: "มีคำขอมากเกินไป โปรดรอสักครู่แล้วลองอีกครั้ง",
    litellmDownloadFailed: "สร้างเสร็จแล้วแต่ดาวน์โหลดไม่สำเร็จ โปรดลองอีกครั้ง",
    litellmInvalidEndpoint: "กรุณากรอกที่อยู่พร็อกซี HTTP หรือ HTTPS ที่ถูกต้อง",
    litellmTimeout: "หมดเวลารอวิดีโอ โปรดตรวจสอบสถานะงานในพร็อกซีก่อนลองอีกครั้ง",
  },
  vi: {
    litellmDescription: "Tạo ảnh và video bằng mô hình trên proxy LiteLLM của bạn",
    litellmEndpoint: "Địa chỉ proxy LiteLLM",
    litellmApiKey: "Khóa API LiteLLM (không bắt buộc)",
    litellmConnect: "Kết nối LiteLLM",
    litellmNote:
      "Hiển thị các mô hình ảnh và video bạn có thể dùng. Khóa chỉ được giữ trong bộ nhớ trong phiên này và chỉ gửi đến proxy của bạn.",
    litellmNoModels:
      "Không có mô hình ảnh hoặc video khả dụng. Trong cấu hình proxy, đặt model_info.mode thành image_generation hoặc video_generation.",
    litellmNetworkError:
      "Không thể kết nối LiteLLM. Hãy kiểm tra địa chỉ proxy và cho phép nguồn của trình biên tập này trong cài đặt CORS.",
    litellmAuthError: "LiteLLM từ chối khóa API. Hãy kiểm tra khóa rồi thử lại.",
    litellmRateLimited: "Quá nhiều yêu cầu. Đợi một lát rồi thử lại.",
    litellmDownloadFailed: "Đã tạo xong nhưng không tải xuống được. Hãy thử lại.",
    litellmInvalidEndpoint: "Nhập địa chỉ proxy HTTP hoặc HTTPS hợp lệ.",
    litellmTimeout: "Đã hết thời gian chờ video. Hãy kiểm tra tác vụ trên proxy trước khi thử lại.",
  },
  ru: {
    litellmDescription: "Создавайте изображения и видео с помощью моделей на вашем прокси LiteLLM",
    litellmEndpoint: "Адрес прокси LiteLLM",
    litellmApiKey: "Ключ API LiteLLM (необязательно)",
    litellmConnect: "Подключить LiteLLM",
    litellmNote:
      "Показывает доступные модели для изображений и видео. Ключ хранится в памяти только до конца сеанса и отправляется лишь на ваш прокси.",
    litellmNoModels:
      "Нет доступных моделей для изображений или видео. В настройках прокси задайте для model_info.mode значение image_generation или video_generation.",
    litellmNetworkError:
      "Не удалось подключиться к LiteLLM. Проверьте адрес прокси и разрешите источник редактора в настройках CORS.",
    litellmAuthError: "LiteLLM отклонил ключ API. Проверьте ключ и повторите попытку.",
    litellmRateLimited: "Слишком много запросов. Подождите немного и повторите попытку.",
    litellmDownloadFailed:
      "Генерация завершена, но результат не удалось скачать. Повторите попытку.",
    litellmInvalidEndpoint: "Укажите корректный адрес прокси с HTTP или HTTPS.",
    litellmTimeout:
      "Истекло время ожидания видео. Проверьте статус задачи на прокси, прежде чем повторить попытку.",
  },
  it: {
    litellmDescription: "Genera immagini e video con i modelli del tuo proxy LiteLLM",
    litellmEndpoint: "Indirizzo del proxy LiteLLM",
    litellmApiKey: "Chiave API LiteLLM (facoltativa)",
    litellmConnect: "Connetti LiteLLM",
    litellmNote:
      "Mostra i modelli di immagini e video disponibili. La chiave rimane in memoria solo per questa sessione e viene inviata esclusivamente al tuo proxy.",
    litellmNoModels:
      "Nessun modello di immagini o video disponibile. Nella configurazione del proxy imposta model_info.mode su image_generation o video_generation.",
    litellmNetworkError:
      "Impossibile raggiungere LiteLLM. Verifica l’indirizzo del proxy e autorizza l’origine dell’editor nelle impostazioni CORS.",
    litellmAuthError: "LiteLLM ha rifiutato la chiave API. Controllala e riprova.",
    litellmRateLimited: "Troppe richieste. Attendi un momento e riprova.",
    litellmDownloadFailed: "Generazione completata, ma download non riuscito. Riprova.",
    litellmInvalidEndpoint: "Inserisci un indirizzo HTTP o HTTPS valido per il proxy.",
    litellmTimeout:
      "Tempo di attesa del video scaduto. Verifica lo stato dell’attività sul proxy prima di riprovare.",
  },
  id: {
    litellmDescription: "Buat gambar dan video dengan model di proksi LiteLLM Anda",
    litellmEndpoint: "Alamat proksi LiteLLM",
    litellmApiKey: "Kunci API LiteLLM (opsional)",
    litellmConnect: "Hubungkan LiteLLM",
    litellmNote:
      "Menampilkan model gambar dan video yang tersedia. Kunci hanya disimpan di memori selama sesi ini dan hanya dikirim ke proksi Anda.",
    litellmNoModels:
      "Tidak ada model gambar atau video yang tersedia. Atur model_info.mode ke image_generation atau video_generation di konfigurasi proksi.",
    litellmNetworkError:
      "Tidak dapat terhubung ke LiteLLM. Periksa alamat proksi dan izinkan asal editor ini di pengaturan CORS.",
    litellmAuthError: "LiteLLM menolak kunci API. Periksa kunci dan coba lagi.",
    litellmRateLimited: "Terlalu banyak permintaan. Tunggu sebentar dan coba lagi.",
    litellmDownloadFailed: "Pembuatan selesai, tetapi unduhan gagal. Coba lagi.",
    litellmInvalidEndpoint: "Masukkan alamat proksi HTTP atau HTTPS yang valid.",
    litellmTimeout:
      "Waktu tunggu video habis. Periksa status tugas di proksi sebelum mencoba lagi.",
  },
};
