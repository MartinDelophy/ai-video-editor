import {
  ArrowSquareOut,
  ArrowsSplit,
  CaretDown,
  Check,
  CheckCircle,
  Cloud,
  FilmReel,
  FilmSlate,
  FilmStrip,
  FlowArrow,
  FunnelSimple,
  ImageSquare,
  LinkSimple,
  MagnifyingGlass,
  MagicWand,
  PlugsConnected,
  ShieldCheck,
  Sparkle,
  SpinnerGap,
  Storefront,
  UserCircle,
  X,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { createTranslator } from "../i18n.js";
import { GENERATION_PROVIDERS, getGenerationProvider } from "../plugins/generation/registry.js";
import { preparePuterAdapter } from "../plugins/generation/adapters.js";
import { GenerationModes, ReferenceForm, VideoSource } from "./ReferenceVideo.jsx";
import { workflowTakesVideo } from "../plugins/generation/providers/comfyui/adapter.js";
import { EDIT_MODE, REFERENCE_MODE, referenceModels, referenceProblem } from "../plugins/generation/referenceVideo.js";
import { REFERENCE_COPY, WAN_COPY } from "../plugins/generation/referenceCopy.js";
import { WAN_DEFAULT_MODEL, WAN_DEFAULT_REGION, WAN_MODELS, WAN_REGION_IDS } from "../plugins/generation/providers/wan/adapter.js";

const COPY = {
  zh: { title: "插件", subtitle: "连接网页生成服务，结果进入 My assets。", search: "搜索插件", connected: "已连接", connect: "连接", available: "可用", cancel: "取消", disconnect: "断开连接", capability: "图像与视频生成", authTitle: "连接 Puter.js", authBody: "将打开 Puter 登录弹窗。登录成功后，生成调用会使用你的 Puter 账户额度。", continue: "登录 Puter", secure: "无需 API Key；登录和用量由 Puter 处理。", userPays: "用户账户计费", mode: "生成方式", textVideo: "文生视频", textImage: "文生图", prompt: "描述你想生成的内容", placeholder: "例如：雨后的东京街头，缓慢推进镜头，霓虹倒影在路面流动……", ratio: "画幅", duration: "时长", model: "模型", generate: "开始生成", generating: "正在远端生成", resultSaved: "已保存到 My assets", openAssets: "查看 My assets", puterNote: "视频生成可能需要几分钟，关闭面板不会取消远端任务。", spaceUrl: "Space 地址", spacePlaceholder: "owner/space-name 或 https://…hf.space", connectSpace: "连接 Space", spaceHelp: "支持公开或 Protected 的可嵌入 Space。", embedded: "嵌入式 Space", importUrl: "生成结果地址", importPlaceholder: "粘贴 Space 返回的视频或图片 URL", importAsset: "导入 My assets", hfNote: "不同 Space 的 API 结构不同；当前通过嵌入界面生成，再用结果地址导入。", connectionError: "连接失败", jobError: "任务失败" },
  en: { title: "Plugins", subtitle: "Connect browser generation services and save results to My assets.", search: "Search plugins", connected: "Connected", connect: "Connect", available: "Available", cancel: "Cancel", disconnect: "Disconnect", capability: "Image and video generation", authTitle: "Connect Puter.js", authBody: "A Puter sign-in popup will open. Generation uses the signed-in user's Puter allowance.", continue: "Sign in to Puter", secure: "No API key; Puter handles sign-in and usage.", userPays: "User-paid usage", mode: "Generation mode", textVideo: "Text to video", textImage: "Text to image", prompt: "Describe what to generate", placeholder: "A rain-soaked Tokyo street, slow dolly in, neon reflections moving across the pavement…", ratio: "Aspect ratio", duration: "Duration", model: "Model", generate: "Generate", generating: "Generating remotely", resultSaved: "Saved to My assets", openAssets: "View My assets", puterNote: "Video generation can take several minutes. Closing the panel does not cancel the remote task.", spaceUrl: "Space address", spacePlaceholder: "owner/space-name or https://…hf.space", connectSpace: "Connect Space", spaceHelp: "Supports embeddable public or Protected Spaces.", embedded: "Embedded Space", importUrl: "Result URL", importPlaceholder: "Paste an image or video URL returned by the Space", importAsset: "Import to My assets", hfNote: "Space APIs differ. Generate in the embedded app, then import its result URL.", connectionError: "Connection failed", jobError: "Task failed" },
  ja: { title: "プラグイン", subtitle: "Web生成サービスを接続し、結果を My assets に保存します。", search: "プラグインを検索", connected: "接続済み", connect: "接続", available: "利用可能", cancel: "キャンセル", disconnect: "接続解除", capability: "画像・動画生成", authTitle: "Puter.js に接続", authBody: "Puter のログイン画面を開き、ユーザー自身の利用枠で生成します。", continue: "Puter にログイン", secure: "APIキー不要。認証と利用量は Puter が管理します。", userPays: "ユーザー課金", mode: "生成方法", textVideo: "テキストから動画", textImage: "テキストから画像", prompt: "生成内容を説明", placeholder: "雨上がりの東京、ゆっくり前進するカメラ、路面に揺れるネオン…", ratio: "比率", duration: "長さ", model: "モデル", generate: "生成", generating: "リモート生成中", resultSaved: "My assets に保存しました", openAssets: "My assets を開く", puterNote: "動画生成には数分かかる場合があります。", spaceUrl: "Space アドレス", spacePlaceholder: "owner/space-name または https://…hf.space", connectSpace: "Space を接続", spaceHelp: "埋め込み可能な公開または Protected Space に対応します。", embedded: "埋め込み Space", importUrl: "結果 URL", importPlaceholder: "Space が返した画像または動画 URL", importAsset: "My assets に読み込む", hfNote: "Space ごとにAPIが異なるため、埋め込み画面で生成後に結果URLを読み込みます。", connectionError: "接続に失敗しました", jobError: "タスクに失敗しました" },
  ko: { title: "플러그인", subtitle: "웹 생성 서비스를 연결하고 결과를 My assets에 저장합니다.", search: "플러그인 검색", connected: "연결됨", connect: "연결", available: "사용 가능", cancel: "취소", disconnect: "연결 해제", capability: "이미지 및 비디오 생성", authTitle: "Puter.js 연결", authBody: "Puter 로그인 팝업이 열리며 사용자의 Puter 할당량으로 생성합니다.", continue: "Puter 로그인", secure: "API 키 없이 Puter가 로그인과 사용량을 관리합니다.", userPays: "사용자 결제", mode: "생성 방식", textVideo: "텍스트로 비디오", textImage: "텍스트로 이미지", prompt: "생성할 내용 설명", placeholder: "비 내린 도쿄 거리, 천천히 전진하는 카메라, 네온 반사…", ratio: "화면 비율", duration: "길이", model: "모델", generate: "생성", generating: "원격 생성 중", resultSaved: "My assets에 저장됨", openAssets: "My assets 보기", puterNote: "비디오 생성에는 몇 분이 걸릴 수 있습니다.", spaceUrl: "Space 주소", spacePlaceholder: "owner/space-name 또는 https://…hf.space", connectSpace: "Space 연결", spaceHelp: "임베드 가능한 Public 또는 Protected Space를 지원합니다.", embedded: "임베드 Space", importUrl: "결과 URL", importPlaceholder: "Space가 반환한 이미지 또는 비디오 URL", importAsset: "My assets로 가져오기", hfNote: "Space마다 API가 달라 임베드 화면에서 생성한 뒤 결과 URL을 가져옵니다.", connectionError: "연결 실패", jobError: "작업 실패" },
  es: { title: "Plugins", subtitle: "Conecta servicios web y guarda resultados en My assets.", search: "Buscar plugins", connected: "Conectado", connect: "Conectar", available: "Disponible", cancel: "Cancelar", disconnect: "Desconectar", capability: "Generación de imagen y vídeo", authTitle: "Conectar Puter.js", authBody: "Se abrirá el acceso a Puter y la generación usará el saldo del usuario.", continue: "Entrar en Puter", secure: "Sin clave API; Puter gestiona acceso y uso.", userPays: "Paga el usuario", mode: "Modo", textVideo: "Texto a vídeo", textImage: "Texto a imagen", prompt: "Describe el contenido", placeholder: "Una calle de Tokio bajo la lluvia, avance lento, reflejos de neón…", ratio: "Formato", duration: "Duración", model: "Modelo", generate: "Generar", generating: "Generando", resultSaved: "Guardado en My assets", openAssets: "Ver My assets", puterNote: "El vídeo puede tardar varios minutos.", spaceUrl: "Dirección del Space", spacePlaceholder: "owner/space-name o https://…hf.space", connectSpace: "Conectar Space", spaceHelp: "Admite Spaces públicos o Protected incrustables.", embedded: "Space incrustado", importUrl: "URL del resultado", importPlaceholder: "URL de imagen o vídeo devuelta por el Space", importAsset: "Importar a My assets", hfNote: "Cada Space tiene una API distinta; genera en la vista incrustada e importa la URL.", connectionError: "Error de conexión", jobError: "Error de tarea" },
  fr: { title: "Plugins", subtitle: "Connectez des services web et enregistrez dans My assets.", search: "Rechercher", connected: "Connecté", connect: "Connecter", available: "Disponible", cancel: "Annuler", disconnect: "Déconnecter", capability: "Génération d’images et vidéos", authTitle: "Connecter Puter.js", authBody: "La connexion Puter s’ouvrira et utilisera le quota du compte utilisateur.", continue: "Se connecter à Puter", secure: "Aucune clé API ; Puter gère connexion et usage.", userPays: "Usage payé par l’utilisateur", mode: "Mode", textVideo: "Texte vers vidéo", textImage: "Texte vers image", prompt: "Décrivez le contenu", placeholder: "Une rue de Tokyo après la pluie, travelling lent, reflets néon…", ratio: "Format", duration: "Durée", model: "Modèle", generate: "Générer", generating: "Génération distante", resultSaved: "Enregistré dans My assets", openAssets: "Voir My assets", puterNote: "La vidéo peut prendre plusieurs minutes.", spaceUrl: "Adresse du Space", spacePlaceholder: "owner/space-name ou https://…hf.space", connectSpace: "Connecter le Space", spaceHelp: "Compatible avec les Spaces publics ou Protected intégrables.", embedded: "Space intégré", importUrl: "URL du résultat", importPlaceholder: "URL d’image ou vidéo renvoyée par le Space", importAsset: "Importer dans My assets", hfNote: "Les API varient ; générez dans l’app intégrée puis importez son URL.", connectionError: "Échec de connexion", jobError: "Échec de la tâche" },
  de: { title: "Plugins", subtitle: "Web-Generatoren verbinden und Ergebnisse in My assets speichern.", search: "Plugins suchen", connected: "Verbunden", connect: "Verbinden", available: "Verfügbar", cancel: "Abbrechen", disconnect: "Trennen", capability: "Bild- und Videogenerierung", authTitle: "Puter.js verbinden", authBody: "Das Puter-Login wird geöffnet; die Nutzung läuft über das Benutzerkonto.", continue: "Bei Puter anmelden", secure: "Kein API-Schlüssel; Puter verwaltet Anmeldung und Nutzung.", userPays: "Nutzer zahlt", mode: "Modus", textVideo: "Text zu Video", textImage: "Text zu Bild", prompt: "Inhalt beschreiben", placeholder: "Eine regennasse Straße in Tokio, langsame Kamerafahrt, Neonreflexe…", ratio: "Seitenverhältnis", duration: "Dauer", model: "Modell", generate: "Generieren", generating: "Remote-Generierung", resultSaved: "In My assets gespeichert", openAssets: "My assets öffnen", puterNote: "Videogenerierung kann mehrere Minuten dauern.", spaceUrl: "Space-Adresse", spacePlaceholder: "owner/space-name oder https://…hf.space", connectSpace: "Space verbinden", spaceHelp: "Unterstützt einbettbare öffentliche oder Protected Spaces.", embedded: "Eingebetteter Space", importUrl: "Ergebnis-URL", importPlaceholder: "Vom Space gelieferte Bild- oder Video-URL", importAsset: "In My assets importieren", hfNote: "Space-APIs unterscheiden sich; im eingebetteten Space erzeugen und URL importieren.", connectionError: "Verbindung fehlgeschlagen", jobError: "Aufgabe fehlgeschlagen" },
  pt: { title: "Plugins", subtitle: "Conecte serviços web e salve resultados em My assets.", search: "Buscar plugins", connected: "Conectado", connect: "Conectar", available: "Disponível", cancel: "Cancelar", disconnect: "Desconectar", capability: "Geração de imagem e vídeo", authTitle: "Conectar Puter.js", authBody: "O login do Puter será aberto e a geração usará a cota do usuário.", continue: "Entrar no Puter", secure: "Sem chave de API; o Puter gerencia login e uso.", userPays: "Pago pelo usuário", mode: "Modo", textVideo: "Texto para vídeo", textImage: "Texto para imagem", prompt: "Descreva o conteúdo", placeholder: "Uma rua de Tóquio após a chuva, câmera avançando lentamente, reflexos de néon…", ratio: "Proporção", duration: "Duração", model: "Modelo", generate: "Gerar", generating: "Gerando remotamente", resultSaved: "Salvo em My assets", openAssets: "Ver My assets", puterNote: "A geração de vídeo pode levar alguns minutos.", spaceUrl: "Endereço do Space", spacePlaceholder: "owner/space-name ou https://…hf.space", connectSpace: "Conectar Space", spaceHelp: "Suporta Spaces públicos ou Protected incorporáveis.", embedded: "Space incorporado", importUrl: "URL do resultado", importPlaceholder: "URL de imagem ou vídeo retornada pelo Space", importAsset: "Importar para My assets", hfNote: "As APIs variam; gere na interface incorporada e importe a URL.", connectionError: "Falha na conexão", jobError: "Falha na tarefa" },
  th: { title: "ปลั๊กอิน", subtitle: "เชื่อมต่อบริการสร้างบนเว็บและบันทึกไปยัง My assets", search: "ค้นหาปลั๊กอิน", connected: "เชื่อมต่อแล้ว", connect: "เชื่อมต่อ", available: "พร้อมใช้", cancel: "ยกเลิก", disconnect: "ยกเลิกการเชื่อมต่อ", capability: "สร้างภาพและวิดีโอ", authTitle: "เชื่อมต่อ Puter.js", authBody: "จะเปิดหน้าต่างเข้าสู่ระบบ Puter และใช้โควตาของผู้ใช้", continue: "เข้าสู่ระบบ Puter", secure: "ไม่ต้องใช้ API Key; Puter จัดการการเข้าสู่ระบบและการใช้งาน", userPays: "ผู้ใช้เป็นผู้ชำระ", mode: "รูปแบบ", textVideo: "ข้อความเป็นวิดีโอ", textImage: "ข้อความเป็นภาพ", prompt: "อธิบายสิ่งที่ต้องการสร้าง", placeholder: "ถนนโตเกียวหลังฝนตก กล้องเคลื่อนไปข้างหน้าช้า ๆ แสงนีออนสะท้อน…", ratio: "อัตราส่วน", duration: "ระยะเวลา", model: "โมเดล", generate: "สร้าง", generating: "กำลังสร้างจากระยะไกล", resultSaved: "บันทึกใน My assets แล้ว", openAssets: "ดู My assets", puterNote: "การสร้างวิดีโออาจใช้เวลาหลายนาที", spaceUrl: "ที่อยู่ Space", spacePlaceholder: "owner/space-name หรือ https://…hf.space", connectSpace: "เชื่อมต่อ Space", spaceHelp: "รองรับ Space แบบ public หรือ Protected ที่ฝังได้", embedded: "Space ที่ฝัง", importUrl: "URL ผลลัพธ์", importPlaceholder: "URL ภาพหรือวิดีโอจาก Space", importAsset: "นำเข้า My assets", hfNote: "API ของแต่ละ Space ต่างกัน ให้สร้างในหน้าฝังแล้วนำเข้า URL", connectionError: "เชื่อมต่อล้มเหลว", jobError: "งานล้มเหลว" },
  vi: { title: "Plugin", subtitle: "Kết nối dịch vụ tạo trên web và lưu vào My assets.", search: "Tìm plugin", connected: "Đã kết nối", connect: "Kết nối", available: "Có sẵn", cancel: "Hủy", disconnect: "Ngắt kết nối", capability: "Tạo ảnh và video", authTitle: "Kết nối Puter.js", authBody: "Cửa sổ đăng nhập Puter sẽ mở và dùng hạn mức của người dùng.", continue: "Đăng nhập Puter", secure: "Không cần API Key; Puter quản lý đăng nhập và mức dùng.", userPays: "Người dùng chi trả", mode: "Chế độ", textVideo: "Văn bản thành video", textImage: "Văn bản thành ảnh", prompt: "Mô tả nội dung", placeholder: "Một con phố Tokyo sau mưa, máy quay tiến chậm, ánh đèn neon phản chiếu…", ratio: "Tỷ lệ", duration: "Thời lượng", model: "Mô hình", generate: "Tạo", generating: "Đang tạo từ xa", resultSaved: "Đã lưu vào My assets", openAssets: "Xem My assets", puterNote: "Tạo video có thể mất vài phút.", spaceUrl: "Địa chỉ Space", spacePlaceholder: "owner/space-name hoặc https://…hf.space", connectSpace: "Kết nối Space", spaceHelp: "Hỗ trợ Space public hoặc Protected có thể nhúng.", embedded: "Space nhúng", importUrl: "URL kết quả", importPlaceholder: "URL ảnh hoặc video do Space trả về", importAsset: "Nhập vào My assets", hfNote: "API mỗi Space khác nhau; tạo trong giao diện nhúng rồi nhập URL.", connectionError: "Kết nối thất bại", jobError: "Tác vụ thất bại" },
  ru: { title: "Плагины", subtitle: "Подключайте веб-сервисы и сохраняйте результаты в My assets.", search: "Поиск плагинов", connected: "Подключено", connect: "Подключить", available: "Доступно", cancel: "Отмена", disconnect: "Отключить", capability: "Генерация изображений и видео", authTitle: "Подключить Puter.js", authBody: "Откроется вход Puter; генерация использует лимит пользователя.", continue: "Войти в Puter", secure: "Без API-ключа; Puter управляет входом и использованием.", userPays: "Платит пользователь", mode: "Режим", textVideo: "Текст в видео", textImage: "Текст в изображение", prompt: "Опишите результат", placeholder: "Улица Токио после дождя, медленный наезд камеры, неоновые отражения…", ratio: "Формат", duration: "Длительность", model: "Модель", generate: "Создать", generating: "Удалённая генерация", resultSaved: "Сохранено в My assets", openAssets: "Открыть My assets", puterNote: "Создание видео может занять несколько минут.", spaceUrl: "Адрес Space", spacePlaceholder: "owner/space-name или https://…hf.space", connectSpace: "Подключить Space", spaceHelp: "Поддерживаются встраиваемые public и Protected Spaces.", embedded: "Встроенный Space", importUrl: "URL результата", importPlaceholder: "URL изображения или видео из Space", importAsset: "Импортировать в My assets", hfNote: "API Spaces различаются; создайте результат во встроенном интерфейсе и импортируйте URL.", connectionError: "Ошибка подключения", jobError: "Ошибка задачи" },
};

const AUTH_RECOVERY_COPY = {
  zh: { waitingAuth: "等待 Puter 返回授权", retryAuth: "重试登录", authTimeout: "没有收到 Puter 的授权回传。请关闭登录窗口后重试。", popupBlocked: "登录窗口被浏览器拦截，请允许弹窗后重试。", authClosed: "登录窗口已关闭，尚未完成授权。" },
  en: { waitingAuth: "Waiting for Puter", retryAuth: "Retry sign-in", authTimeout: "Puter did not return the authorization result. Close the sign-in window and try again.", popupBlocked: "The browser blocked the sign-in window. Allow popups and try again.", authClosed: "The sign-in window was closed before authorization completed." },
  ja: { waitingAuth: "Puter の認証を待機中", retryAuth: "ログインを再試行", authTimeout: "Puter から認証結果が返されませんでした。ログイン画面を閉じて再試行してください。", popupBlocked: "ログイン画面がブラウザーにブロックされました。ポップアップを許可して再試行してください。", authClosed: "認証完了前にログイン画面が閉じられました。" },
  ko: { waitingAuth: "Puter 인증 대기 중", retryAuth: "로그인 다시 시도", authTimeout: "Puter에서 인증 결과를 받지 못했습니다. 로그인 창을 닫고 다시 시도하세요.", popupBlocked: "브라우저가 로그인 창을 차단했습니다. 팝업을 허용한 뒤 다시 시도하세요.", authClosed: "인증이 완료되기 전에 로그인 창이 닫혔습니다." },
  es: { waitingAuth: "Esperando a Puter", retryAuth: "Reintentar acceso", authTimeout: "Puter no devolvió la autorización. Cierra la ventana de acceso e inténtalo de nuevo.", popupBlocked: "El navegador bloqueó la ventana de acceso. Permite ventanas emergentes e inténtalo de nuevo.", authClosed: "La ventana se cerró antes de completar la autorización." },
  fr: { waitingAuth: "En attente de Puter", retryAuth: "Réessayer la connexion", authTimeout: "Puter n’a pas renvoyé l’autorisation. Fermez la fenêtre de connexion et réessayez.", popupBlocked: "Le navigateur a bloqué la fenêtre de connexion. Autorisez les pop-ups et réessayez.", authClosed: "La fenêtre a été fermée avant la fin de l’autorisation." },
  de: { waitingAuth: "Auf Puter warten", retryAuth: "Anmeldung wiederholen", authTimeout: "Puter hat keine Autorisierung zurückgegeben. Schließe das Anmeldefenster und versuche es erneut.", popupBlocked: "Das Anmeldefenster wurde vom Browser blockiert. Pop-ups zulassen und erneut versuchen.", authClosed: "Das Anmeldefenster wurde vor Abschluss der Autorisierung geschlossen." },
  pt: { waitingAuth: "Aguardando Puter", retryAuth: "Tentar login novamente", authTimeout: "O Puter não retornou a autorização. Feche a janela de login e tente novamente.", popupBlocked: "O navegador bloqueou a janela de login. Permita pop-ups e tente novamente.", authClosed: "A janela foi fechada antes da autorização terminar." },
  th: { waitingAuth: "กำลังรอการอนุญาตจาก Puter", retryAuth: "ลองเข้าสู่ระบบอีกครั้ง", authTimeout: "ไม่ได้รับผลการอนุญาตจาก Puter โปรดปิดหน้าต่างเข้าสู่ระบบแล้วลองอีกครั้ง", popupBlocked: "เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ โปรดอนุญาตป๊อปอัปแล้วลองอีกครั้ง", authClosed: "หน้าต่างเข้าสู่ระบบถูกปิดก่อนอนุญาตเสร็จ" },
  vi: { waitingAuth: "Đang chờ Puter", retryAuth: "Thử đăng nhập lại", authTimeout: "Puter chưa trả kết quả ủy quyền. Hãy đóng cửa sổ đăng nhập rồi thử lại.", popupBlocked: "Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại.", authClosed: "Cửa sổ đăng nhập đã đóng trước khi hoàn tất ủy quyền." },
  ru: { waitingAuth: "Ожидание Puter", retryAuth: "Повторить вход", authTimeout: "Puter не вернул результат авторизации. Закройте окно входа и повторите попытку.", popupBlocked: "Браузер заблокировал окно входа. Разрешите всплывающие окна и повторите попытку.", authClosed: "Окно входа закрыто до завершения авторизации." },
};

const LOCAL_COPY = {
  zh: { comfyDescription: "连接本机 ComfyUI API 工作流", webuiDescription: "连接本机 A1111 / Forge 图像生成", endpoint: "本地服务地址", connectLocal: "连接本地服务", connecting: "正在探测服务", localOnly: "仅允许 localhost / 127.0.0.1 / ::1。请只为本编辑器的准确来源启用 CORS，不要把无鉴权的生成服务暴露到局域网或公网。", comfyWorkflow: "API 工作流 JSON", comfyWorkflowHelp: "在 ComfyUI 中保存为 API Format，并可用 {{prompt}}、{{negative_prompt}}、{{seed}} 作为模板变量。", workflowPlaceholder: "粘贴 ComfyUI API Format 工作流 JSON…", negativePrompt: "负面提示词", negativePlaceholder: "例如：低清晰度、文字、水印…", seed: "种子（-1 随机）", textToImage: "文生图", imageToImage: "图生图", referenceImage: "参考图片", chooseImage: "选择图片", width: "宽度", height: "高度", steps: "步数", localGenerating: "本机生成中", comfyNote: "执行真实 /prompt 任务，完成后从 /history 与 /view 读取所有图片或视频输出。", webuiNote: "兼容启用 --api 的 Stable Diffusion WebUI 与 Forge；结果自动进入 My assets。", workflowRequired: "请粘贴 API 工作流", cancelJob: "取消生成", cardLocal: "本机服务", cardWorkflow: "工作流驱动" },
  en: { comfyDescription: "Connect a local ComfyUI API workflow", webuiDescription: "Connect local A1111 / Forge image generation", endpoint: "Local service address", connectLocal: "Connect local service", connecting: "Checking service", localOnly: "Only localhost / 127.0.0.1 / ::1 are allowed. Enable CORS only for this editor's exact origin; do not expose an unauthenticated generator to your LAN or the internet.", comfyWorkflow: "API workflow JSON", comfyWorkflowHelp: "Save as API Format in ComfyUI. Use {{prompt}}, {{negative_prompt}}, and {{seed}} as template variables.", workflowPlaceholder: "Paste a ComfyUI API Format workflow JSON…", negativePrompt: "Negative prompt", negativePlaceholder: "Low quality, text, watermark…", seed: "Seed (-1 random)", textToImage: "Text to image", imageToImage: "Image to image", referenceImage: "Reference image", chooseImage: "Choose image", width: "Width", height: "Height", steps: "Steps", localGenerating: "Generating locally", comfyNote: "Runs a real /prompt job, then imports every image or video output through /history and /view.", webuiNote: "Works with Stable Diffusion WebUI or Forge started with --api; results go to My assets.", workflowRequired: "Paste an API workflow", cancelJob: "Cancel generation", cardLocal: "Local service", cardWorkflow: "Workflow-driven" },
  ja: { comfyDescription: "ローカル ComfyUI API ワークフローに接続", webuiDescription: "ローカル A1111 / Forge 画像生成に接続", endpoint: "ローカルサービスアドレス", connectLocal: "ローカルサービスに接続", connecting: "サービス確認中", localOnly: "localhost / 127.0.0.1 / ::1 のみ利用できます。CORS はこのエディターの正確なオリジンだけに許可し、認証のないサービスを外部公開しないでください。", comfyWorkflow: "API ワークフロー JSON", comfyWorkflowHelp: "ComfyUI で API Format として保存し、{{prompt}}、{{negative_prompt}}、{{seed}} を使用できます。", workflowPlaceholder: "ComfyUI API Format JSON を貼り付け…", negativePrompt: "ネガティブプロンプト", negativePlaceholder: "低品質、文字、透かし…", seed: "シード（-1 はランダム）", textToImage: "テキストから画像", imageToImage: "画像から画像", referenceImage: "参照画像", chooseImage: "画像を選択", width: "幅", height: "高さ", steps: "ステップ", localGenerating: "ローカル生成中", comfyNote: "実際の /prompt を実行し、/history と /view から画像・動画を読み込みます。", webuiNote: "--api を有効にした WebUI / Forge に対応し、結果は My assets に保存されます。", workflowRequired: "API ワークフローを貼り付けてください", cancelJob: "生成をキャンセル", cardLocal: "ローカルサービス", cardWorkflow: "ワークフロー方式" },
  ko: { comfyDescription: "로컬 ComfyUI API 워크플로 연결", webuiDescription: "로컬 A1111 / Forge 이미지 생성 연결", endpoint: "로컬 서비스 주소", connectLocal: "로컬 서비스 연결", connecting: "서비스 확인 중", localOnly: "localhost / 127.0.0.1 / ::1만 허용합니다. 이 편집기의 정확한 원본에만 CORS를 허용하고 인증 없는 서비스를 외부에 공개하지 마세요.", comfyWorkflow: "API 워크플로 JSON", comfyWorkflowHelp: "ComfyUI에서 API Format으로 저장하고 {{prompt}}, {{negative_prompt}}, {{seed}} 변수를 사용할 수 있습니다.", workflowPlaceholder: "ComfyUI API Format JSON 붙여넣기…", negativePrompt: "네거티브 프롬프트", negativePlaceholder: "낮은 품질, 텍스트, 워터마크…", seed: "시드(-1 무작위)", textToImage: "텍스트로 이미지", imageToImage: "이미지로 이미지", referenceImage: "참조 이미지", chooseImage: "이미지 선택", width: "너비", height: "높이", steps: "스텝", localGenerating: "로컬 생성 중", comfyNote: "실제 /prompt 작업을 실행하고 /history 및 /view에서 모든 출력을 가져옵니다.", webuiNote: "--api로 실행한 WebUI / Forge와 호환되며 결과는 My assets에 저장됩니다.", workflowRequired: "API 워크플로를 붙여넣으세요", cancelJob: "생성 취소", cardLocal: "로컬 서비스", cardWorkflow: "워크플로 기반" },
  es: { comfyDescription: "Conecta un flujo API local de ComfyUI", webuiDescription: "Conecta generación local A1111 / Forge", endpoint: "Dirección del servicio local", connectLocal: "Conectar servicio local", connecting: "Comprobando servicio", localOnly: "Solo se permite localhost / 127.0.0.1 / ::1. Autoriza CORS únicamente para el origen exacto del editor y no expongas el servicio sin autenticación.", comfyWorkflow: "JSON del flujo API", comfyWorkflowHelp: "Guárdalo como API Format en ComfyUI y usa {{prompt}}, {{negative_prompt}} y {{seed}}.", workflowPlaceholder: "Pega el JSON API Format de ComfyUI…", negativePrompt: "Prompt negativo", negativePlaceholder: "Baja calidad, texto, marca de agua…", seed: "Semilla (-1 aleatoria)", textToImage: "Texto a imagen", imageToImage: "Imagen a imagen", referenceImage: "Imagen de referencia", chooseImage: "Elegir imagen", width: "Ancho", height: "Alto", steps: "Pasos", localGenerating: "Generando localmente", comfyNote: "Ejecuta /prompt e importa las salidas mediante /history y /view.", webuiNote: "Compatible con WebUI / Forge iniciado con --api; guarda en My assets.", workflowRequired: "Pega un flujo API", cancelJob: "Cancelar generación", cardLocal: "Servicio local", cardWorkflow: "Basado en flujo" },
  fr: { comfyDescription: "Connecter un workflow API ComfyUI local", webuiDescription: "Connecter la génération locale A1111 / Forge", endpoint: "Adresse du service local", connectLocal: "Connecter le service local", connecting: "Vérification du service", localOnly: "Seuls localhost / 127.0.0.1 / ::1 sont autorisés. Autorisez CORS uniquement pour l’origine exacte de l’éditeur et n’exposez pas le service sans authentification.", comfyWorkflow: "JSON du workflow API", comfyWorkflowHelp: "Enregistrez au format API dans ComfyUI et utilisez {{prompt}}, {{negative_prompt}} et {{seed}}.", workflowPlaceholder: "Collez le JSON API Format ComfyUI…", negativePrompt: "Prompt négatif", negativePlaceholder: "Faible qualité, texte, filigrane…", seed: "Graine (-1 aléatoire)", textToImage: "Texte vers image", imageToImage: "Image vers image", referenceImage: "Image de référence", chooseImage: "Choisir une image", width: "Largeur", height: "Hauteur", steps: "Étapes", localGenerating: "Génération locale", comfyNote: "Exécute /prompt puis importe les sorties via /history et /view.", webuiNote: "Compatible WebUI / Forge lancé avec --api ; résultats dans My assets.", workflowRequired: "Collez un workflow API", cancelJob: "Annuler la génération", cardLocal: "Service local", cardWorkflow: "Piloté par workflow" },
  de: { comfyDescription: "Lokalen ComfyUI-API-Workflow verbinden", webuiDescription: "Lokale A1111-/Forge-Bildgenerierung verbinden", endpoint: "Lokale Serviceadresse", connectLocal: "Lokalen Dienst verbinden", connecting: "Dienst wird geprüft", localOnly: "Nur localhost / 127.0.0.1 / ::1 sind erlaubt. CORS nur für den exakten Ursprung dieses Editors freigeben; den Dienst nicht ungeschützt veröffentlichen.", comfyWorkflow: "API-Workflow-JSON", comfyWorkflowHelp: "In ComfyUI als API Format speichern und {{prompt}}, {{negative_prompt}}, {{seed}} verwenden.", workflowPlaceholder: "ComfyUI API Format JSON einfügen…", negativePrompt: "Negativer Prompt", negativePlaceholder: "Niedrige Qualität, Text, Wasserzeichen…", seed: "Seed (-1 zufällig)", textToImage: "Text zu Bild", imageToImage: "Bild zu Bild", referenceImage: "Referenzbild", chooseImage: "Bild wählen", width: "Breite", height: "Höhe", steps: "Schritte", localGenerating: "Lokale Generierung", comfyNote: "Führt /prompt aus und importiert Ausgaben über /history und /view.", webuiNote: "Kompatibel mit WebUI / Forge und --api; Ergebnisse landen in My assets.", workflowRequired: "API-Workflow einfügen", cancelJob: "Generierung abbrechen", cardLocal: "Lokaler Dienst", cardWorkflow: "Workflow-basiert" },
  pt: { comfyDescription: "Conectar fluxo API local do ComfyUI", webuiDescription: "Conectar geração local A1111 / Forge", endpoint: "Endereço do serviço local", connectLocal: "Conectar serviço local", connecting: "Verificando serviço", localOnly: "Somente localhost / 127.0.0.1 / ::1. Autorize CORS apenas para a origem exata do editor e não exponha o serviço sem autenticação.", comfyWorkflow: "JSON do fluxo API", comfyWorkflowHelp: "Salve como API Format no ComfyUI e use {{prompt}}, {{negative_prompt}} e {{seed}}.", workflowPlaceholder: "Cole o JSON API Format do ComfyUI…", negativePrompt: "Prompt negativo", negativePlaceholder: "Baixa qualidade, texto, marca d’água…", seed: "Seed (-1 aleatório)", textToImage: "Texto para imagem", imageToImage: "Imagem para imagem", referenceImage: "Imagem de referência", chooseImage: "Escolher imagem", width: "Largura", height: "Altura", steps: "Passos", localGenerating: "Gerando localmente", comfyNote: "Executa /prompt e importa saídas via /history e /view.", webuiNote: "Compatível com WebUI / Forge iniciado com --api; resultados em My assets.", workflowRequired: "Cole um fluxo API", cancelJob: "Cancelar geração", cardLocal: "Serviço local", cardWorkflow: "Baseado em fluxo" },
  th: { comfyDescription: "เชื่อมต่อเวิร์กโฟลว์ API ของ ComfyUI ในเครื่อง", webuiDescription: "เชื่อมต่อการสร้างภาพ A1111 / Forge ในเครื่อง", endpoint: "ที่อยู่บริการในเครื่อง", connectLocal: "เชื่อมต่อบริการในเครื่อง", connecting: "กำลังตรวจสอบบริการ", localOnly: "อนุญาตเฉพาะ localhost / 127.0.0.1 / ::1 ให้เปิด CORS เฉพาะ origin ของตัวแก้ไขนี้ และอย่าเปิดบริการที่ไม่มีการยืนยันตัวตนสู่ภายนอก", comfyWorkflow: "JSON เวิร์กโฟลว์ API", comfyWorkflowHelp: "บันทึกเป็น API Format ใน ComfyUI และใช้ {{prompt}}, {{negative_prompt}}, {{seed}}", workflowPlaceholder: "วาง JSON แบบ API Format ของ ComfyUI…", negativePrompt: "พรอมต์เชิงลบ", negativePlaceholder: "คุณภาพต่ำ ข้อความ ลายน้ำ…", seed: "Seed (-1 สุ่ม)", textToImage: "ข้อความเป็นภาพ", imageToImage: "ภาพเป็นภาพ", referenceImage: "ภาพอ้างอิง", chooseImage: "เลือกภาพ", width: "กว้าง", height: "สูง", steps: "ขั้นตอน", localGenerating: "กำลังสร้างในเครื่อง", comfyNote: "เรียก /prompt จริงและนำเข้าผลลัพธ์ผ่าน /history และ /view", webuiNote: "ใช้กับ WebUI / Forge ที่เปิด --api และบันทึกผลใน My assets", workflowRequired: "วางเวิร์กโฟลว์ API", cancelJob: "ยกเลิกการสร้าง", cardLocal: "บริการในเครื่อง", cardWorkflow: "ขับเคลื่อนด้วยเวิร์กโฟลว์" },
  vi: { comfyDescription: "Kết nối quy trình API ComfyUI cục bộ", webuiDescription: "Kết nối tạo ảnh A1111 / Forge cục bộ", endpoint: "Địa chỉ dịch vụ cục bộ", connectLocal: "Kết nối dịch vụ cục bộ", connecting: "Đang kiểm tra dịch vụ", localOnly: "Chỉ cho phép localhost / 127.0.0.1 / ::1. Chỉ bật CORS cho đúng origin của trình biên tập và không công khai dịch vụ chưa xác thực.", comfyWorkflow: "JSON quy trình API", comfyWorkflowHelp: "Lưu dạng API Format trong ComfyUI và dùng {{prompt}}, {{negative_prompt}}, {{seed}}.", workflowPlaceholder: "Dán JSON API Format của ComfyUI…", negativePrompt: "Prompt phủ định", negativePlaceholder: "Chất lượng thấp, chữ, watermark…", seed: "Seed (-1 ngẫu nhiên)", textToImage: "Văn bản thành ảnh", imageToImage: "Ảnh thành ảnh", referenceImage: "Ảnh tham chiếu", chooseImage: "Chọn ảnh", width: "Rộng", height: "Cao", steps: "Bước", localGenerating: "Đang tạo cục bộ", comfyNote: "Chạy /prompt thật và nhập đầu ra qua /history và /view.", webuiNote: "Tương thích WebUI / Forge chạy với --api; kết quả vào My assets.", workflowRequired: "Dán quy trình API", cancelJob: "Hủy tạo", cardLocal: "Dịch vụ cục bộ", cardWorkflow: "Theo quy trình" },
  ru: { comfyDescription: "Подключить локальный API-workflow ComfyUI", webuiDescription: "Подключить локальную генерацию A1111 / Forge", endpoint: "Адрес локального сервиса", connectLocal: "Подключить локальный сервис", connecting: "Проверка сервиса", localOnly: "Разрешены только localhost / 127.0.0.1 / ::1. Разрешайте CORS только точному origin редактора и не публикуйте сервис без авторизации.", comfyWorkflow: "JSON API-workflow", comfyWorkflowHelp: "Сохраните в ComfyUI как API Format; доступны {{prompt}}, {{negative_prompt}}, {{seed}}.", workflowPlaceholder: "Вставьте JSON ComfyUI API Format…", negativePrompt: "Негативный промпт", negativePlaceholder: "Низкое качество, текст, водяной знак…", seed: "Seed (-1 случайный)", textToImage: "Текст в изображение", imageToImage: "Изображение в изображение", referenceImage: "Референс", chooseImage: "Выбрать изображение", width: "Ширина", height: "Высота", steps: "Шаги", localGenerating: "Локальная генерация", comfyNote: "Запускает /prompt и импортирует результаты через /history и /view.", webuiNote: "Совместимо с WebUI / Forge, запущенным с --api; результат в My assets.", workflowRequired: "Вставьте API-workflow", cancelJob: "Отменить генерацию", cardLocal: "Локальный сервис", cardWorkflow: "Workflow" },
};

Object.assign(COPY, {
  it: { ...COPY.en, title: "Plugin", subtitle: "Collega servizi di generazione e salva i risultati nei miei contenuti.", search: "Cerca plugin", connected: "Connesso", connect: "Connetti", available: "Disponibile", cancel: "Annulla", disconnect: "Disconnetti", capability: "Generazione di immagini e video", authTitle: "Connetti Puter.js", authBody: "Si aprirà l’accesso a Puter; la generazione userà la quota dell’account collegato.", continue: "Accedi a Puter", secure: "Nessuna chiave API; Puter gestisce accesso e utilizzo.", userPays: "Utilizzo a carico dell’utente", mode: "Modalità", textVideo: "Testo in video", textImage: "Testo in immagine", prompt: "Descrivi cosa generare", placeholder: "Una strada di Tokyo dopo la pioggia, lento movimento in avanti, riflessi al neon…", ratio: "Formato", duration: "Durata", model: "Modello", generate: "Genera", generating: "Generazione remota", resultSaved: "Salvato nei miei contenuti", openAssets: "Apri i miei contenuti", puterNote: "La generazione video può richiedere alcuni minuti.", connectionError: "Connessione non riuscita", jobError: "Operazione non riuscita" },
  id: { ...COPY.en, title: "Plugin", subtitle: "Hubungkan layanan pembuatan dan simpan hasil ke Aset saya.", search: "Cari plugin", connected: "Terhubung", connect: "Hubungkan", available: "Tersedia", cancel: "Batal", disconnect: "Putuskan", capability: "Pembuatan gambar dan video", authTitle: "Hubungkan Puter.js", authBody: "Jendela masuk Puter akan terbuka; pembuatan menggunakan kuota akun yang masuk.", continue: "Masuk ke Puter", secure: "Tanpa kunci API; Puter menangani proses masuk dan penggunaan.", userPays: "Penggunaan dibayar pengguna", mode: "Mode", textVideo: "Teks ke video", textImage: "Teks ke gambar", prompt: "Jelaskan konten yang ingin dibuat", placeholder: "Jalanan Tokyo setelah hujan, kamera bergerak maju perlahan, pantulan neon…", ratio: "Rasio", duration: "Durasi", model: "Model", generate: "Buat", generating: "Membuat dari jarak jauh", resultSaved: "Disimpan ke Aset saya", openAssets: "Buka Aset saya", puterNote: "Pembuatan video dapat memerlukan beberapa menit.", connectionError: "Gagal terhubung", jobError: "Tugas gagal" },
});

Object.assign(AUTH_RECOVERY_COPY, {
  it: { waitingAuth: "In attesa di Puter", retryAuth: "Riprova l’accesso", authTimeout: "Puter non ha restituito l’autorizzazione. Chiudi la finestra di accesso e riprova.", popupBlocked: "Il browser ha bloccato la finestra di accesso. Consenti i popup e riprova.", authClosed: "La finestra è stata chiusa prima del completamento dell’autorizzazione." },
  id: { waitingAuth: "Menunggu Puter", retryAuth: "Coba masuk lagi", authTimeout: "Puter tidak mengembalikan hasil otorisasi. Tutup jendela masuk lalu coba lagi.", popupBlocked: "Browser memblokir jendela masuk. Izinkan pop-up lalu coba lagi.", authClosed: "Jendela masuk ditutup sebelum otorisasi selesai." },
});

Object.assign(LOCAL_COPY, {
  it: { comfyDescription: "Collega un workflow API ComfyUI locale", webuiDescription: "Collega la generazione locale A1111 / Forge", endpoint: "Indirizzo del servizio locale", connectLocal: "Connetti servizio locale", connecting: "Controllo del servizio", localOnly: "Sono consentiti solo localhost / 127.0.0.1 / ::1. Abilita CORS solo per l’origine esatta dell’editor e non esporre generatori senza autenticazione alla rete.", comfyWorkflow: "JSON workflow API", comfyWorkflowHelp: "Salva in formato API da ComfyUI. Usa {{prompt}}, {{negative_prompt}} e {{seed}} come variabili.", workflowPlaceholder: "Incolla il workflow JSON in formato API di ComfyUI…", negativePrompt: "Prompt negativo", negativePlaceholder: "Bassa qualità, testo, filigrana…", seed: "Seed (-1 casuale)", textToImage: "Testo in immagine", imageToImage: "Immagine in immagine", referenceImage: "Immagine di riferimento", chooseImage: "Scegli immagine", width: "Larghezza", height: "Altezza", steps: "Passaggi", localGenerating: "Generazione locale", comfyNote: "Esegue un vero processo /prompt e importa ogni risultato tramite /history e /view.", webuiNote: "Compatibile con Stable Diffusion WebUI o Forge avviato con --api; i risultati vanno nei miei contenuti.", workflowRequired: "Incolla un workflow API", cancelJob: "Annulla generazione", cardLocal: "Servizio locale", cardWorkflow: "Basato su workflow" },
  id: { comfyDescription: "Hubungkan alur kerja API ComfyUI lokal", webuiDescription: "Hubungkan pembuatan gambar A1111 / Forge lokal", endpoint: "Alamat layanan lokal", connectLocal: "Hubungkan layanan lokal", connecting: "Memeriksa layanan", localOnly: "Hanya localhost / 127.0.0.1 / ::1 yang diizinkan. Aktifkan CORS hanya untuk origin editor ini dan jangan membuka generator tanpa autentikasi ke jaringan.", comfyWorkflow: "JSON alur kerja API", comfyWorkflowHelp: "Simpan sebagai API Format di ComfyUI. Gunakan {{prompt}}, {{negative_prompt}}, dan {{seed}} sebagai variabel.", workflowPlaceholder: "Tempel JSON alur kerja ComfyUI API Format…", negativePrompt: "Prompt negatif", negativePlaceholder: "Kualitas rendah, teks, tanda air…", seed: "Seed (-1 acak)", textToImage: "Teks ke gambar", imageToImage: "Gambar ke gambar", referenceImage: "Gambar referensi", chooseImage: "Pilih gambar", width: "Lebar", height: "Tinggi", steps: "Langkah", localGenerating: "Membuat secara lokal", comfyNote: "Menjalankan tugas /prompt nyata lalu mengimpor semua hasil melalui /history dan /view.", webuiNote: "Kompatibel dengan Stable Diffusion WebUI atau Forge dengan --api; hasil masuk ke Aset saya.", workflowRequired: "Tempel alur kerja API", cancelJob: "Batalkan pembuatan", cardLocal: "Layanan lokal", cardWorkflow: "Berbasis alur kerja" },
});

const IMAGINE_COPY = {
  zh: { imagineDescription: "用自己的 API Key 生成图像与视频", imagineApiKey: "ImagineArt API Key", imagineConnect: "连接 ImagineArt", imagineNote: "图像使用 imagineart-2.0，视频使用 happy-wan。Key 只保存在本次会话内存中，仅发送到 api.imagine.art。", imagineNetworkError: "无法连接 ImagineArt，请检查网络后重试。", imagineAuthError: "ImagineArt 拒绝了此 API Key，请检查后重试。", imagineRateLimited: "ImagineArt 正在限流，请稍等后重试。", imagineRequestFailed: "ImagineArt 未能完成请求，请重试。", imagineDownloadFailed: "结果已生成但下载失败，请重试。" },
  en: { imagineDescription: "Generate images and video with your own API key", imagineApiKey: "ImagineArt API key", imagineConnect: "Connect ImagineArt", imagineNote: "Images use imagineart-2.0 and video uses happy-wan. Your key stays in memory for this session and is sent only to api.imagine.art.", imagineNetworkError: "Could not reach ImagineArt. Check your connection and try again.", imagineAuthError: "ImagineArt rejected this API key. Check the key and try again.", imagineRateLimited: "ImagineArt is rate limiting requests. Wait a moment and try again.", imagineRequestFailed: "ImagineArt could not complete the request. Try again.", imagineDownloadFailed: "The result was generated but could not be downloaded. Try again." },
  ja: { imagineDescription: "自分の API キーで画像と動画を生成", imagineApiKey: "ImagineArt API キー", imagineConnect: "ImagineArt に接続", imagineNote: "画像は imagineart-2.0、動画は happy-wan を使用します。キーはこのセッションのメモリ内だけに保持され、api.imagine.art にのみ送信されます。", imagineNetworkError: "ImagineArt に接続できませんでした。接続を確認して再試行してください。", imagineAuthError: "ImagineArt がこの API キーを拒否しました。キーを確認して再試行してください。", imagineRateLimited: "ImagineArt がリクエストを制限しています。少し待って再試行してください。", imagineRequestFailed: "ImagineArt がリクエストを完了できませんでした。再試行してください。", imagineDownloadFailed: "結果は生成されましたがダウンロードできませんでした。再試行してください。" },
  ko: { imagineDescription: "내 API 키로 이미지와 비디오 생성", imagineApiKey: "ImagineArt API 키", imagineConnect: "ImagineArt 연결", imagineNote: "이미지는 imagineart-2.0, 비디오는 happy-wan을 사용합니다. 키는 이 세션 메모리에만 보관되며 api.imagine.art로만 전송됩니다.", imagineNetworkError: "ImagineArt에 연결할 수 없습니다. 연결을 확인하고 다시 시도하세요.", imagineAuthError: "ImagineArt가 이 API 키를 거부했습니다. 키를 확인하고 다시 시도하세요.", imagineRateLimited: "ImagineArt가 요청을 제한하고 있습니다. 잠시 기다렸다가 다시 시도하세요.", imagineRequestFailed: "ImagineArt가 요청을 완료하지 못했습니다. 다시 시도하세요.", imagineDownloadFailed: "결과는 생성되었지만 다운로드하지 못했습니다. 다시 시도하세요." },
  es: { imagineDescription: "Genera imágenes y vídeo con tu propia clave API", imagineApiKey: "Clave API de ImagineArt", imagineConnect: "Conectar ImagineArt", imagineNote: "Las imágenes usan imagineart-2.0 y el vídeo happy-wan. Tu clave queda en memoria durante esta sesión y solo se envía a api.imagine.art.", imagineNetworkError: "No se pudo conectar con ImagineArt. Revisa tu conexión e inténtalo de nuevo.", imagineAuthError: "ImagineArt rechazó esta clave API. Revisa la clave e inténtalo de nuevo.", imagineRateLimited: "ImagineArt está limitando las solicitudes. Espera un momento e inténtalo de nuevo.", imagineRequestFailed: "ImagineArt no pudo completar la solicitud. Inténtalo de nuevo.", imagineDownloadFailed: "El resultado se generó pero no se pudo descargar. Inténtalo de nuevo." },
  fr: { imagineDescription: "Générez images et vidéos avec votre clé API", imagineApiKey: "Clé API ImagineArt", imagineConnect: "Connecter ImagineArt", imagineNote: "Images avec imagineart-2.0, vidéo avec happy-wan. Votre clé reste en mémoire pour cette session et n’est envoyée qu’à api.imagine.art.", imagineNetworkError: "Impossible de joindre ImagineArt. Vérifiez votre connexion et réessayez.", imagineAuthError: "ImagineArt a rejeté cette clé API. Vérifiez la clé et réessayez.", imagineRateLimited: "ImagineArt limite les requêtes. Attendez un moment et réessayez.", imagineRequestFailed: "ImagineArt n’a pas pu terminer la requête. Réessayez.", imagineDownloadFailed: "Le résultat a été généré mais n’a pas pu être téléchargé. Réessayez." },
  de: { imagineDescription: "Bilder und Video mit eigenem API-Schlüssel erzeugen", imagineApiKey: "ImagineArt-API-Schlüssel", imagineConnect: "ImagineArt verbinden", imagineNote: "Bilder nutzen imagineart-2.0, Video happy-wan. Der Schlüssel bleibt nur im Sitzungsspeicher und geht nur an api.imagine.art.", imagineNetworkError: "ImagineArt war nicht erreichbar. Verbindung prüfen und erneut versuchen.", imagineAuthError: "ImagineArt hat diesen API-Schlüssel abgelehnt. Schlüssel prüfen und erneut versuchen.", imagineRateLimited: "ImagineArt begrenzt Anfragen. Kurz warten und erneut versuchen.", imagineRequestFailed: "ImagineArt konnte die Anfrage nicht abschließen. Erneut versuchen.", imagineDownloadFailed: "Das Ergebnis wurde erzeugt, konnte aber nicht heruntergeladen werden. Erneut versuchen." },
  pt: { imagineDescription: "Gere imagens e vídeo com sua própria chave de API", imagineApiKey: "Chave de API do ImagineArt", imagineConnect: "Conectar ImagineArt", imagineNote: "Imagens usam imagineart-2.0 e vídeo usa happy-wan. Sua chave fica na memória desta sessão e só é enviada para api.imagine.art.", imagineNetworkError: "Não foi possível conectar ao ImagineArt. Verifique sua conexão e tente novamente.", imagineAuthError: "O ImagineArt rejeitou esta chave de API. Verifique a chave e tente novamente.", imagineRateLimited: "O ImagineArt está limitando as solicitações. Aguarde um momento e tente novamente.", imagineRequestFailed: "O ImagineArt não conseguiu concluir a solicitação. Tente novamente.", imagineDownloadFailed: "O resultado foi gerado, mas não pôde ser baixado. Tente novamente." },
  th: { imagineDescription: "สร้างภาพและวิดีโอด้วย API Key ของคุณ", imagineApiKey: "ImagineArt API Key", imagineConnect: "เชื่อมต่อ ImagineArt", imagineNote: "ภาพใช้ imagineart-2.0 วิดีโอใช้ happy-wan คีย์อยู่ในหน่วยความจำของเซสชันนี้เท่านั้นและส่งไปยัง api.imagine.art เท่านั้น", imagineNetworkError: "เชื่อมต่อ ImagineArt ไม่ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง", imagineAuthError: "ImagineArt ปฏิเสธ API Key นี้ โปรดตรวจสอบคีย์แล้วลองอีกครั้ง", imagineRateLimited: "ImagineArt กำลังจำกัดคำขอ โปรดรอสักครู่แล้วลองอีกครั้ง", imagineRequestFailed: "ImagineArt ทำคำขอไม่สำเร็จ โปรดลองอีกครั้ง", imagineDownloadFailed: "สร้างผลลัพธ์แล้วแต่ดาวน์โหลดไม่ได้ โปรดลองอีกครั้ง" },
  vi: { imagineDescription: "Tạo ảnh và video bằng API key của bạn", imagineApiKey: "API key ImagineArt", imagineConnect: "Kết nối ImagineArt", imagineNote: "Ảnh dùng imagineart-2.0, video dùng happy-wan. Key chỉ nằm trong bộ nhớ phiên này và chỉ gửi tới api.imagine.art.", imagineNetworkError: "Không thể kết nối tới ImagineArt. Kiểm tra kết nối và thử lại.", imagineAuthError: "ImagineArt đã từ chối API key này. Kiểm tra key và thử lại.", imagineRateLimited: "ImagineArt đang giới hạn yêu cầu. Đợi một lát rồi thử lại.", imagineRequestFailed: "ImagineArt không thể hoàn thành yêu cầu. Thử lại.", imagineDownloadFailed: "Kết quả đã được tạo nhưng không tải xuống được. Thử lại." },
  ru: { imagineDescription: "Генерация изображений и видео по вашему API-ключу", imagineApiKey: "API-ключ ImagineArt", imagineConnect: "Подключить ImagineArt", imagineNote: "Изображения: imagineart-2.0, видео: happy-wan. Ключ хранится только в памяти сессии и отправляется только на api.imagine.art.", imagineNetworkError: "Не удалось подключиться к ImagineArt. Проверьте соединение и попробуйте снова.", imagineAuthError: "ImagineArt отклонил этот API-ключ. Проверьте ключ и попробуйте снова.", imagineRateLimited: "ImagineArt ограничивает запросы. Подождите немного и попробуйте снова.", imagineRequestFailed: "ImagineArt не смог завершить запрос. Попробуйте снова.", imagineDownloadFailed: "Результат создан, но его не удалось скачать. Попробуйте снова." },
  it: { imagineDescription: "Genera immagini e video con la tua chiave API", imagineApiKey: "Chiave API ImagineArt", imagineConnect: "Connetti ImagineArt", imagineNote: "Immagini con imagineart-2.0, video con happy-wan. La chiave resta in memoria per questa sessione e viene inviata solo a api.imagine.art.", imagineNetworkError: "Impossibile raggiungere ImagineArt. Controlla la connessione e riprova.", imagineAuthError: "ImagineArt ha rifiutato questa chiave API. Controlla la chiave e riprova.", imagineRateLimited: "ImagineArt sta limitando le richieste. Attendi un momento e riprova.", imagineRequestFailed: "ImagineArt non è riuscito a completare la richiesta. Riprova.", imagineDownloadFailed: "Il risultato è stato generato ma non è stato possibile scaricarlo. Riprova." },
  id: { imagineDescription: "Buat gambar dan video dengan kunci API Anda", imagineApiKey: "Kunci API ImagineArt", imagineConnect: "Hubungkan ImagineArt", imagineNote: "Gambar memakai imagineart-2.0 dan video memakai happy-wan. Kunci hanya disimpan di memori sesi ini dan hanya dikirim ke api.imagine.art.", imagineNetworkError: "Tidak dapat terhubung ke ImagineArt. Periksa koneksi Anda dan coba lagi.", imagineAuthError: "ImagineArt menolak kunci API ini. Periksa kunci dan coba lagi.", imagineRateLimited: "ImagineArt sedang membatasi permintaan. Tunggu sebentar dan coba lagi.", imagineRequestFailed: "ImagineArt tidak dapat menyelesaikan permintaan. Coba lagi.", imagineDownloadFailed: "Hasil telah dibuat tetapi tidak dapat diunduh. Coba lagi." },
};

const ATLAS_COPY = {
  zh: { atlasDescription: "用自己的 API Key 生成图像与视频", atlasApiKey: "Atlas Cloud API Key", atlasConnect: "连接 Atlas Cloud", atlasNote: "图像使用 FLUX Schnell，视频使用 seedance-v1-pro-fast。Key 只保存在本次会话内存中，仅发送到 api.atlascloud.ai。", atlasNetworkError: "无法连接 Atlas Cloud，请检查网络后重试。", atlasAuthError: "Atlas Cloud 拒绝了此 API Key，请检查后重试。", atlasRateLimited: "Atlas Cloud 正在限流，请稍等后重试。", atlasRequestFailed: "Atlas Cloud 未能完成请求，请重试。", atlasDownloadFailed: "结果已生成但下载失败，请重试。" },
  en: { atlasDescription: "Generate images and video with your own API key", atlasApiKey: "Atlas Cloud API key", atlasConnect: "Connect Atlas Cloud", atlasNote: "Images use FLUX Schnell and video uses seedance-v1-pro-fast. Your key stays in memory for this session and is sent only to api.atlascloud.ai.", atlasNetworkError: "Could not reach Atlas Cloud. Check your connection and try again.", atlasAuthError: "Atlas Cloud rejected this API key. Check the key and try again.", atlasRateLimited: "Atlas Cloud is rate limiting requests. Wait a moment and try again.", atlasRequestFailed: "Atlas Cloud could not complete the request. Try again.", atlasDownloadFailed: "The result was generated but could not be downloaded. Try again." },
  ja: { atlasDescription: "自分の API キーで画像と動画を生成", atlasApiKey: "Atlas Cloud API キー", atlasConnect: "Atlas Cloud に接続", atlasNote: "画像は FLUX Schnell、動画は seedance-v1-pro-fast を使用します。キーはこのセッションのメモリ内だけに保持され、api.atlascloud.ai にのみ送信されます。", atlasNetworkError: "Atlas Cloud に接続できませんでした。接続を確認して再試行してください。", atlasAuthError: "Atlas Cloud がこの API キーを拒否しました。キーを確認して再試行してください。", atlasRateLimited: "Atlas Cloud がリクエストを制限しています。少し待って再試行してください。", atlasRequestFailed: "Atlas Cloud がリクエストを完了できませんでした。再試行してください。", atlasDownloadFailed: "結果は生成されましたがダウンロードできませんでした。再試行してください。" },
  ko: { atlasDescription: "내 API 키로 이미지와 비디오 생성", atlasApiKey: "Atlas Cloud API 키", atlasConnect: "Atlas Cloud 연결", atlasNote: "이미지는 FLUX Schnell, 비디오는 seedance-v1-pro-fast을 사용합니다. 키는 이 세션 메모리에만 보관되며 api.atlascloud.ai로만 전송됩니다.", atlasNetworkError: "Atlas Cloud에 연결할 수 없습니다. 연결을 확인하고 다시 시도하세요.", atlasAuthError: "Atlas Cloud가 이 API 키를 거부했습니다. 키를 확인하고 다시 시도하세요.", atlasRateLimited: "Atlas Cloud가 요청을 제한하고 있습니다. 잠시 기다렸다가 다시 시도하세요.", atlasRequestFailed: "Atlas Cloud가 요청을 완료하지 못했습니다. 다시 시도하세요.", atlasDownloadFailed: "결과는 생성되었지만 다운로드하지 못했습니다. 다시 시도하세요." },
  es: { atlasDescription: "Genera imágenes y vídeo con tu propia clave API", atlasApiKey: "Clave API de Atlas Cloud", atlasConnect: "Conectar Atlas Cloud", atlasNote: "Las imágenes usan FLUX Schnell y el vídeo seedance-v1-pro-fast. Tu clave queda en memoria durante esta sesión y solo se envía a api.atlascloud.ai.", atlasNetworkError: "No se pudo conectar con Atlas Cloud. Revisa tu conexión e inténtalo de nuevo.", atlasAuthError: "Atlas Cloud rechazó esta clave API. Revisa la clave e inténtalo de nuevo.", atlasRateLimited: "Atlas Cloud está limitando las solicitudes. Espera un momento e inténtalo de nuevo.", atlasRequestFailed: "Atlas Cloud no pudo completar la solicitud. Inténtalo de nuevo.", atlasDownloadFailed: "El resultado se generó pero no se pudo descargar. Inténtalo de nuevo." },
  fr: { atlasDescription: "Générez images et vidéos avec votre clé API", atlasApiKey: "Clé API Atlas Cloud", atlasConnect: "Connecter Atlas Cloud", atlasNote: "Images avec FLUX Schnell, vidéo avec seedance-v1-pro-fast. Votre clé reste en mémoire pour cette session et n’est envoyée qu’à api.atlascloud.ai.", atlasNetworkError: "Impossible de joindre Atlas Cloud. Vérifiez votre connexion et réessayez.", atlasAuthError: "Atlas Cloud a rejeté cette clé API. Vérifiez la clé et réessayez.", atlasRateLimited: "Atlas Cloud limite les requêtes. Attendez un moment et réessayez.", atlasRequestFailed: "Atlas Cloud n’a pas pu terminer la requête. Réessayez.", atlasDownloadFailed: "Le résultat a été généré mais n’a pas pu être téléchargé. Réessayez." },
  de: { atlasDescription: "Bilder und Video mit eigenem API-Schlüssel erzeugen", atlasApiKey: "Atlas Cloud-API-Schlüssel", atlasConnect: "Atlas Cloud verbinden", atlasNote: "Bilder nutzen FLUX Schnell, Video seedance-v1-pro-fast. Der Schlüssel bleibt nur im Sitzungsspeicher und geht nur an api.atlascloud.ai.", atlasNetworkError: "Atlas Cloud war nicht erreichbar. Verbindung prüfen und erneut versuchen.", atlasAuthError: "Atlas Cloud hat diesen API-Schlüssel abgelehnt. Schlüssel prüfen und erneut versuchen.", atlasRateLimited: "Atlas Cloud begrenzt Anfragen. Kurz warten und erneut versuchen.", atlasRequestFailed: "Atlas Cloud konnte die Anfrage nicht abschließen. Erneut versuchen.", atlasDownloadFailed: "Das Ergebnis wurde erzeugt, konnte aber nicht heruntergeladen werden. Erneut versuchen." },
  pt: { atlasDescription: "Gere imagens e vídeo com sua própria chave de API", atlasApiKey: "Chave de API do Atlas Cloud", atlasConnect: "Conectar Atlas Cloud", atlasNote: "Imagens usam FLUX Schnell e vídeo usa seedance-v1-pro-fast. Sua chave fica na memória desta sessão e só é enviada para api.atlascloud.ai.", atlasNetworkError: "Não foi possível conectar ao Atlas Cloud. Verifique sua conexão e tente novamente.", atlasAuthError: "O Atlas Cloud rejeitou esta chave de API. Verifique a chave e tente novamente.", atlasRateLimited: "O Atlas Cloud está limitando as solicitações. Aguarde um momento e tente novamente.", atlasRequestFailed: "O Atlas Cloud não conseguiu concluir a solicitação. Tente novamente.", atlasDownloadFailed: "O resultado foi gerado, mas não pôde ser baixado. Tente novamente." },
  th: { atlasDescription: "สร้างภาพและวิดีโอด้วย API Key ของคุณ", atlasApiKey: "Atlas Cloud API Key", atlasConnect: "เชื่อมต่อ Atlas Cloud", atlasNote: "ภาพใช้ FLUX Schnell วิดีโอใช้ seedance-v1-pro-fast คีย์อยู่ในหน่วยความจำของเซสชันนี้เท่านั้นและส่งไปยัง api.atlascloud.ai เท่านั้น", atlasNetworkError: "เชื่อมต่อ Atlas Cloud ไม่ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง", atlasAuthError: "Atlas Cloud ปฏิเสธ API Key นี้ โปรดตรวจสอบคีย์แล้วลองอีกครั้ง", atlasRateLimited: "Atlas Cloud กำลังจำกัดคำขอ โปรดรอสักครู่แล้วลองอีกครั้ง", atlasRequestFailed: "Atlas Cloud ทำคำขอไม่สำเร็จ โปรดลองอีกครั้ง", atlasDownloadFailed: "สร้างผลลัพธ์แล้วแต่ดาวน์โหลดไม่ได้ โปรดลองอีกครั้ง" },
  vi: { atlasDescription: "Tạo ảnh và video bằng API key của bạn", atlasApiKey: "API key Atlas Cloud", atlasConnect: "Kết nối Atlas Cloud", atlasNote: "Ảnh dùng FLUX Schnell, video dùng seedance-v1-pro-fast. Key chỉ nằm trong bộ nhớ phiên này và chỉ gửi tới api.atlascloud.ai.", atlasNetworkError: "Không thể kết nối tới Atlas Cloud. Kiểm tra kết nối và thử lại.", atlasAuthError: "Atlas Cloud đã từ chối API key này. Kiểm tra key và thử lại.", atlasRateLimited: "Atlas Cloud đang giới hạn yêu cầu. Đợi một lát rồi thử lại.", atlasRequestFailed: "Atlas Cloud không thể hoàn thành yêu cầu. Thử lại.", atlasDownloadFailed: "Kết quả đã được tạo nhưng không tải xuống được. Thử lại." },
  ru: { atlasDescription: "Генерация изображений и видео по вашему API-ключу", atlasApiKey: "API-ключ Atlas Cloud", atlasConnect: "Подключить Atlas Cloud", atlasNote: "Изображения: FLUX Schnell, видео: seedance-v1-pro-fast. Ключ хранится только в памяти сессии и отправляется только на api.atlascloud.ai.", atlasNetworkError: "Не удалось подключиться к Atlas Cloud. Проверьте соединение и попробуйте снова.", atlasAuthError: "Atlas Cloud отклонил этот API-ключ. Проверьте ключ и попробуйте снова.", atlasRateLimited: "Atlas Cloud ограничивает запросы. Подождите немного и попробуйте снова.", atlasRequestFailed: "Atlas Cloud не смог завершить запрос. Попробуйте снова.", atlasDownloadFailed: "Результат создан, но его не удалось скачать. Попробуйте снова." },
  it: { atlasDescription: "Genera immagini e video con la tua chiave API", atlasApiKey: "Chiave API Atlas Cloud", atlasConnect: "Connetti Atlas Cloud", atlasNote: "Immagini con FLUX Schnell, video con seedance-v1-pro-fast. La chiave resta in memoria per questa sessione e viene inviata solo a api.atlascloud.ai.", atlasNetworkError: "Impossibile raggiungere Atlas Cloud. Controlla la connessione e riprova.", atlasAuthError: "Atlas Cloud ha rifiutato questa chiave API. Controlla la chiave e riprova.", atlasRateLimited: "Atlas Cloud sta limitando le richieste. Attendi un momento e riprova.", atlasRequestFailed: "Atlas Cloud non è riuscito a completare la richiesta. Riprova.", atlasDownloadFailed: "Il risultato è stato generato ma non è stato possibile scaricarlo. Riprova." },
  id: { atlasDescription: "Buat gambar dan video dengan kunci API Anda", atlasApiKey: "Kunci API Atlas Cloud", atlasConnect: "Hubungkan Atlas Cloud", atlasNote: "Gambar memakai FLUX Schnell dan video memakai seedance-v1-pro-fast. Kunci hanya disimpan di memori sesi ini dan hanya dikirim ke api.atlascloud.ai.", atlasNetworkError: "Tidak dapat terhubung ke Atlas Cloud. Periksa koneksi Anda dan coba lagi.", atlasAuthError: "Atlas Cloud menolak kunci API ini. Periksa kunci dan coba lagi.", atlasRateLimited: "Atlas Cloud sedang membatasi permintaan. Tunggu sebentar dan coba lagi.", atlasRequestFailed: "Atlas Cloud tidak dapat menyelesaikan permintaan. Coba lagi.", atlasDownloadFailed: "Hasil telah dibuat tetapi tidak dapat diunduh. Coba lagi." },
};

const MAGIC_HOUR_COPY = {
  zh: { magicHourDescription: "用自己的 API Key 生成图像与视频", magicHourApiKey: "Magic Hour API Key", magicHourConnect: "连接 Magic Hour", magicHourGetKey: "获取 API Key", magicHourNote: "模型由 Magic Hour 根据你的账户自动选择。Key 只保存在本次会话内存中，仅发送到 api.magichour.ai。", magicHourCredits: "Magic Hour 积分不足，请充值后重试。", magicHourNetworkError: "无法连接 Magic Hour，请检查网络后重试。", magicHourAuthError: "Magic Hour 拒绝了此 API Key，请检查后重试。", magicHourRateLimited: "Magic Hour 正在限流，请稍等后重试。", magicHourRequestFailed: "Magic Hour 未能完成请求，请重试。", magicHourDownloadFailed: "结果已生成但下载失败，请重试。" },
  en: { magicHourDescription: "Generate images and video with your own API key", magicHourApiKey: "Magic Hour API key", magicHourConnect: "Connect Magic Hour", magicHourGetKey: "Get an API key", magicHourNote: "Magic Hour picks a model your account can use. Your key stays in memory for this session and is sent only to api.magichour.ai.", magicHourCredits: "This Magic Hour account does not have enough credits. Add credits and try again.", magicHourNetworkError: "Could not reach Magic Hour. Check your connection and try again.", magicHourAuthError: "Magic Hour rejected this API key. Check the key and try again.", magicHourRateLimited: "Magic Hour is rate limiting requests. Wait a moment and try again.", magicHourRequestFailed: "Magic Hour could not complete the request. Try again.", magicHourDownloadFailed: "The result was generated but could not be downloaded. Try again." },
  ja: { magicHourDescription: "自分の API キーで画像と動画を生成", magicHourApiKey: "Magic Hour API キー", magicHourConnect: "Magic Hour に接続", magicHourGetKey: "API キーを取得", magicHourNote: "モデルはアカウントに合わせて Magic Hour が自動で選びます。キーはこのセッションのメモリ内だけに保持され、api.magichour.ai にのみ送信されます。", magicHourCredits: "Magic Hour のクレジットが足りません。追加してから再試行してください。", magicHourNetworkError: "Magic Hour に接続できませんでした。接続を確認して再試行してください。", magicHourAuthError: "Magic Hour がこの API キーを拒否しました。キーを確認して再試行してください。", magicHourRateLimited: "Magic Hour がリクエストを制限しています。少し待って再試行してください。", magicHourRequestFailed: "Magic Hour がリクエストを完了できませんでした。再試行してください。", magicHourDownloadFailed: "結果は生成されましたがダウンロードできませんでした。再試行してください。" },
  ko: { magicHourDescription: "내 API 키로 이미지와 비디오 생성", magicHourApiKey: "Magic Hour API 키", magicHourConnect: "Magic Hour 연결", magicHourGetKey: "API 키 받기", magicHourNote: "모델은 계정에 맞게 Magic Hour가 자동으로 선택합니다. 키는 이 세션 메모리에만 보관되며 api.magichour.ai로만 전송됩니다.", magicHourCredits: "Magic Hour 크레딧이 부족합니다. 크레딧을 추가한 후 다시 시도하세요.", magicHourNetworkError: "Magic Hour에 연결할 수 없습니다. 연결을 확인하고 다시 시도하세요.", magicHourAuthError: "Magic Hour가 이 API 키를 거부했습니다. 키를 확인하고 다시 시도하세요.", magicHourRateLimited: "Magic Hour가 요청을 제한하고 있습니다. 잠시 기다렸다가 다시 시도하세요.", magicHourRequestFailed: "Magic Hour가 요청을 완료하지 못했습니다. 다시 시도하세요.", magicHourDownloadFailed: "결과는 생성되었지만 다운로드하지 못했습니다. 다시 시도하세요." },
  es: { magicHourDescription: "Genera imágenes y vídeo con tu propia clave API", magicHourApiKey: "Clave API de Magic Hour", magicHourConnect: "Conectar Magic Hour", magicHourGetKey: "Obtener una clave API", magicHourNote: "Magic Hour elige un modelo disponible en tu cuenta. Tu clave queda en memoria durante esta sesión y solo se envía a api.magichour.ai.", magicHourCredits: "Esta cuenta de Magic Hour no tiene créditos suficientes. Añade créditos e inténtalo de nuevo.", magicHourNetworkError: "No se pudo conectar con Magic Hour. Revisa tu conexión e inténtalo de nuevo.", magicHourAuthError: "Magic Hour rechazó esta clave API. Revisa la clave e inténtalo de nuevo.", magicHourRateLimited: "Magic Hour está limitando las solicitudes. Espera un momento e inténtalo de nuevo.", magicHourRequestFailed: "Magic Hour no pudo completar la solicitud. Inténtalo de nuevo.", magicHourDownloadFailed: "El resultado se generó pero no se pudo descargar. Inténtalo de nuevo." },
  fr: { magicHourDescription: "Générez images et vidéos avec votre clé API", magicHourApiKey: "Clé API Magic Hour", magicHourConnect: "Connecter Magic Hour", magicHourGetKey: "Obtenir une clé API", magicHourNote: "Magic Hour choisit un modèle disponible pour votre compte. Votre clé reste en mémoire pour cette session et n’est envoyée qu’à api.magichour.ai.", magicHourCredits: "Ce compte Magic Hour n’a pas assez de crédits. Ajoutez des crédits et réessayez.", magicHourNetworkError: "Impossible de joindre Magic Hour. Vérifiez votre connexion et réessayez.", magicHourAuthError: "Magic Hour a rejeté cette clé API. Vérifiez la clé et réessayez.", magicHourRateLimited: "Magic Hour limite les requêtes. Attendez un moment et réessayez.", magicHourRequestFailed: "Magic Hour n’a pas pu terminer la requête. Réessayez.", magicHourDownloadFailed: "Le résultat a été généré mais n’a pas pu être téléchargé. Réessayez." },
  de: { magicHourDescription: "Bilder und Video mit eigenem API-Schlüssel erzeugen", magicHourApiKey: "Magic Hour-API-Schlüssel", magicHourConnect: "Magic Hour verbinden", magicHourGetKey: "API-Schlüssel holen", magicHourNote: "Magic Hour wählt ein für dein Konto verfügbares Modell. Der Schlüssel bleibt nur im Sitzungsspeicher und geht nur an api.magichour.ai.", magicHourCredits: "Dieses Magic Hour-Konto hat nicht genug Credits. Credits aufladen und erneut versuchen.", magicHourNetworkError: "Magic Hour war nicht erreichbar. Verbindung prüfen und erneut versuchen.", magicHourAuthError: "Magic Hour hat diesen API-Schlüssel abgelehnt. Schlüssel prüfen und erneut versuchen.", magicHourRateLimited: "Magic Hour begrenzt Anfragen. Kurz warten und erneut versuchen.", magicHourRequestFailed: "Magic Hour konnte die Anfrage nicht abschließen. Erneut versuchen.", magicHourDownloadFailed: "Das Ergebnis wurde erzeugt, konnte aber nicht heruntergeladen werden. Erneut versuchen." },
  pt: { magicHourDescription: "Gere imagens e vídeo com sua própria chave de API", magicHourApiKey: "Chave de API do Magic Hour", magicHourConnect: "Conectar Magic Hour", magicHourGetKey: "Obter uma chave de API", magicHourNote: "O Magic Hour escolhe um modelo disponível na sua conta. Sua chave fica na memória desta sessão e só é enviada para api.magichour.ai.", magicHourCredits: "Esta conta do Magic Hour não tem créditos suficientes. Adicione créditos e tente novamente.", magicHourNetworkError: "Não foi possível conectar ao Magic Hour. Verifique sua conexão e tente novamente.", magicHourAuthError: "O Magic Hour rejeitou esta chave de API. Verifique a chave e tente novamente.", magicHourRateLimited: "O Magic Hour está limitando as solicitações. Aguarde um momento e tente novamente.", magicHourRequestFailed: "O Magic Hour não conseguiu concluir a solicitação. Tente novamente.", magicHourDownloadFailed: "O resultado foi gerado, mas não pôde ser baixado. Tente novamente." },
  th: { magicHourDescription: "สร้างภาพและวิดีโอด้วย API Key ของคุณ", magicHourApiKey: "Magic Hour API Key", magicHourConnect: "เชื่อมต่อ Magic Hour", magicHourGetKey: "รับ API Key", magicHourNote: "Magic Hour เลือกโมเดลที่บัญชีของคุณใช้ได้ คีย์อยู่ในหน่วยความจำของเซสชันนี้เท่านั้นและส่งไปยัง api.magichour.ai เท่านั้น", magicHourCredits: "เครดิต Magic Hour ไม่เพียงพอ โปรดเติมเครดิตแล้วลองอีกครั้ง", magicHourNetworkError: "เชื่อมต่อ Magic Hour ไม่ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง", magicHourAuthError: "Magic Hour ปฏิเสธ API Key นี้ โปรดตรวจสอบคีย์แล้วลองอีกครั้ง", magicHourRateLimited: "Magic Hour กำลังจำกัดคำขอ โปรดรอสักครู่แล้วลองอีกครั้ง", magicHourRequestFailed: "Magic Hour ทำคำขอไม่สำเร็จ โปรดลองอีกครั้ง", magicHourDownloadFailed: "สร้างผลลัพธ์แล้วแต่ดาวน์โหลดไม่ได้ โปรดลองอีกครั้ง" },
  vi: { magicHourDescription: "Tạo ảnh và video bằng API key của bạn", magicHourApiKey: "API key Magic Hour", magicHourConnect: "Kết nối Magic Hour", magicHourGetKey: "Lấy API key", magicHourNote: "Magic Hour chọn model mà tài khoản của bạn dùng được. Key chỉ nằm trong bộ nhớ phiên này và chỉ gửi tới api.magichour.ai.", magicHourCredits: "Tài khoản Magic Hour không đủ credit. Hãy nạp thêm rồi thử lại.", magicHourNetworkError: "Không thể kết nối tới Magic Hour. Kiểm tra kết nối và thử lại.", magicHourAuthError: "Magic Hour đã từ chối API key này. Kiểm tra key và thử lại.", magicHourRateLimited: "Magic Hour đang giới hạn yêu cầu. Đợi một lát rồi thử lại.", magicHourRequestFailed: "Magic Hour không thể hoàn thành yêu cầu. Thử lại.", magicHourDownloadFailed: "Kết quả đã được tạo nhưng không tải xuống được. Thử lại." },
  ru: { magicHourDescription: "Генерация изображений и видео по вашему API-ключу", magicHourApiKey: "API-ключ Magic Hour", magicHourConnect: "Подключить Magic Hour", magicHourGetKey: "Получить API-ключ", magicHourNote: "Magic Hour сам выбирает модель, доступную вашему аккаунту. Ключ хранится только в памяти сессии и отправляется только на api.magichour.ai.", magicHourCredits: "На аккаунте Magic Hour недостаточно кредитов. Пополните баланс и попробуйте снова.", magicHourNetworkError: "Не удалось подключиться к Magic Hour. Проверьте соединение и попробуйте снова.", magicHourAuthError: "Magic Hour отклонил этот API-ключ. Проверьте ключ и попробуйте снова.", magicHourRateLimited: "Magic Hour ограничивает запросы. Подождите немного и попробуйте снова.", magicHourRequestFailed: "Magic Hour не смог завершить запрос. Попробуйте снова.", magicHourDownloadFailed: "Результат создан, но его не удалось скачать. Попробуйте снова." },
  it: { magicHourDescription: "Genera immagini e video con la tua chiave API", magicHourApiKey: "Chiave API Magic Hour", magicHourConnect: "Connetti Magic Hour", magicHourGetKey: "Ottieni una chiave API", magicHourNote: "Magic Hour sceglie un modello disponibile per il tuo account. La chiave resta in memoria per questa sessione e viene inviata solo a api.magichour.ai.", magicHourCredits: "Questo account Magic Hour non ha crediti sufficienti. Aggiungi crediti e riprova.", magicHourNetworkError: "Impossibile raggiungere Magic Hour. Controlla la connessione e riprova.", magicHourAuthError: "Magic Hour ha rifiutato questa chiave API. Controlla la chiave e riprova.", magicHourRateLimited: "Magic Hour sta limitando le richieste. Attendi un momento e riprova.", magicHourRequestFailed: "Magic Hour non è riuscito a completare la richiesta. Riprova.", magicHourDownloadFailed: "Il risultato è stato generato ma non è stato possibile scaricarlo. Riprova." },
  id: { magicHourDescription: "Buat gambar dan video dengan kunci API Anda", magicHourApiKey: "Kunci API Magic Hour", magicHourConnect: "Hubungkan Magic Hour", magicHourGetKey: "Dapatkan kunci API", magicHourNote: "Magic Hour memilih model yang tersedia untuk akun Anda. Kunci hanya disimpan di memori sesi ini dan hanya dikirim ke api.magichour.ai.", magicHourCredits: "Kredit akun Magic Hour ini tidak cukup. Tambahkan kredit lalu coba lagi.", magicHourNetworkError: "Tidak dapat terhubung ke Magic Hour. Periksa koneksi Anda dan coba lagi.", magicHourAuthError: "Magic Hour menolak kunci API ini. Periksa kunci dan coba lagi.", magicHourRateLimited: "Magic Hour sedang membatasi permintaan. Tunggu sebentar dan coba lagi.", magicHourRequestFailed: "Magic Hour tidak dapat menyelesaikan permintaan. Coba lagi.", magicHourDownloadFailed: "Hasil telah dibuat tetapi tidak dapat diunduh. Coba lagi." },
};

const MARTLLM_COPY = {
  zh: { martllmDescription: "用一个 API Key 生成图像与视频", martllmApiKey: "MartLLM API Key", martllmConnect: "连接 MartLLM", martllmGetKey: "获取 API Key", martllmNote: "MartLLM 会选用当前能完成请求的最低价模型，结果中会注明所用模型。失败的任务不收费。Key 只保存在本次会话内存中，仅发送到 api.martllm.com。", martllmCredits: "MartLLM 余额不足，请充值后重试。", martllmNetworkError: "无法连接 MartLLM，请检查网络后重试。", martllmAuthError: "MartLLM 拒绝了此 API Key，请检查后重试。", martllmRateLimited: "MartLLM 正在限流，请稍等后重试。", martllmRequestFailed: "MartLLM 未能完成请求，请重试。", martllmDownloadFailed: "结果已生成但下载失败，请重试。" },
  en: { martllmDescription: "Images and video from one API key", martllmApiKey: "MartLLM API key", martllmConnect: "Connect MartLLM", martllmGetKey: "Get an API key", martllmNote: "MartLLM uses the lowest-priced model that can take the request right now and names it on the result. A failed job costs nothing. Your key stays in memory for this session and is sent only to api.martllm.com.", martllmCredits: "This MartLLM account does not have enough balance. Top up and try again.", martllmNetworkError: "Could not reach MartLLM. Check your connection and try again.", martllmAuthError: "MartLLM rejected this API key. Check the key and try again.", martllmRateLimited: "MartLLM is rate limiting requests. Wait a moment and try again.", martllmRequestFailed: "MartLLM could not complete the request. Try again.", martllmDownloadFailed: "The result was generated but could not be downloaded. Try again." },
  ja: { martllmDescription: "1つの API キーで画像と動画を生成", martllmApiKey: "MartLLM API キー", martllmConnect: "MartLLM に接続", martllmGetKey: "API キーを取得", martllmNote: "MartLLM はその時点でリクエストを処理できる最安のモデルを使い、使ったモデルを結果に表示します。失敗したジョブは無料です。キーはこのセッションのメモリ内だけに保持され、api.martllm.com にのみ送信されます。", martllmCredits: "MartLLM の残高が足りません。チャージしてから再試行してください。", martllmNetworkError: "MartLLM に接続できませんでした。接続を確認して再試行してください。", martllmAuthError: "MartLLM がこの API キーを拒否しました。キーを確認して再試行してください。", martllmRateLimited: "MartLLM がリクエストを制限しています。少し待って再試行してください。", martllmRequestFailed: "MartLLM がリクエストを完了できませんでした。再試行してください。", martllmDownloadFailed: "結果は生成されましたがダウンロードできませんでした。再試行してください。" },
  ko: { martllmDescription: "API 키 하나로 이미지와 비디오 생성", martllmApiKey: "MartLLM API 키", martllmConnect: "MartLLM 연결", martllmGetKey: "API 키 받기", martllmNote: "MartLLM은 지금 요청을 처리할 수 있는 가장 저렴한 모델을 쓰고, 사용한 모델을 결과에 표시합니다. 실패한 작업은 비용이 없습니다. 키는 이 세션 메모리에만 보관되며 api.martllm.com로만 전송됩니다.", martllmCredits: "MartLLM 잔액이 부족합니다. 충전한 후 다시 시도하세요.", martllmNetworkError: "MartLLM에 연결할 수 없습니다. 연결을 확인하고 다시 시도하세요.", martllmAuthError: "MartLLM이 이 API 키를 거부했습니다. 키를 확인하고 다시 시도하세요.", martllmRateLimited: "MartLLM이 요청을 제한하고 있습니다. 잠시 기다렸다가 다시 시도하세요.", martllmRequestFailed: "MartLLM이 요청을 완료하지 못했습니다. 다시 시도하세요.", martllmDownloadFailed: "결과는 생성되었지만 다운로드하지 못했습니다. 다시 시도하세요." },
  es: { martllmDescription: "Imágenes y vídeo con una sola clave API", martllmApiKey: "Clave API de MartLLM", martllmConnect: "Conectar MartLLM", martllmGetKey: "Obtener una clave API", martllmNote: "MartLLM usa el modelo de menor precio que puede atender la solicitud en ese momento y lo indica en el resultado. Un trabajo fallido no cuesta nada. Tu clave queda en memoria durante esta sesión y solo se envía a api.martllm.com.", martllmCredits: "Esta cuenta de MartLLM no tiene saldo suficiente. Recarga e inténtalo de nuevo.", martllmNetworkError: "No se pudo conectar con MartLLM. Revisa tu conexión e inténtalo de nuevo.", martllmAuthError: "MartLLM rechazó esta clave API. Revisa la clave e inténtalo de nuevo.", martllmRateLimited: "MartLLM está limitando las solicitudes. Espera un momento e inténtalo de nuevo.", martllmRequestFailed: "MartLLM no pudo completar la solicitud. Inténtalo de nuevo.", martllmDownloadFailed: "El resultado se generó pero no se pudo descargar. Inténtalo de nuevo." },
  fr: { martllmDescription: "Images et vidéos avec une seule clé API", martllmApiKey: "Clé API MartLLM", martllmConnect: "Connecter MartLLM", martllmGetKey: "Obtenir une clé API", martllmNote: "MartLLM utilise le modèle le moins cher qui peut traiter la requête à ce moment et l’indique sur le résultat. Une tâche échouée ne coûte rien. Votre clé reste en mémoire pour cette session et n’est envoyée qu’à api.martllm.com.", martllmCredits: "Ce compte MartLLM n’a pas assez de solde. Rechargez et réessayez.", martllmNetworkError: "Impossible de joindre MartLLM. Vérifiez votre connexion et réessayez.", martllmAuthError: "MartLLM a rejeté cette clé API. Vérifiez la clé et réessayez.", martllmRateLimited: "MartLLM limite les requêtes. Attendez un moment et réessayez.", martllmRequestFailed: "MartLLM n’a pas pu terminer la requête. Réessayez.", martllmDownloadFailed: "Le résultat a été généré mais n’a pas pu être téléchargé. Réessayez." },
  de: { martllmDescription: "Bilder und Video mit einem API-Schlüssel", martllmApiKey: "MartLLM-API-Schlüssel", martllmConnect: "MartLLM verbinden", martllmGetKey: "API-Schlüssel holen", martllmNote: "MartLLM nutzt das günstigste Modell, das die Anfrage gerade annehmen kann, und nennt es beim Ergebnis. Ein fehlgeschlagener Auftrag kostet nichts. Der Schlüssel bleibt nur im Sitzungsspeicher und geht nur an api.martllm.com.", martllmCredits: "Dieses MartLLM-Konto hat nicht genug Guthaben. Aufladen und erneut versuchen.", martllmNetworkError: "MartLLM war nicht erreichbar. Verbindung prüfen und erneut versuchen.", martllmAuthError: "MartLLM hat diesen API-Schlüssel abgelehnt. Schlüssel prüfen und erneut versuchen.", martllmRateLimited: "MartLLM begrenzt Anfragen. Kurz warten und erneut versuchen.", martllmRequestFailed: "MartLLM konnte die Anfrage nicht abschließen. Erneut versuchen.", martllmDownloadFailed: "Das Ergebnis wurde erzeugt, konnte aber nicht heruntergeladen werden. Erneut versuchen." },
  pt: { martllmDescription: "Imagens e vídeo com uma única chave de API", martllmApiKey: "Chave de API do MartLLM", martllmConnect: "Conectar MartLLM", martllmGetKey: "Obter uma chave de API", martllmNote: "O MartLLM usa o modelo de menor preço que pode atender o pedido naquele momento e o indica no resultado. Um trabalho que falha não custa nada. Sua chave fica na memória desta sessão e só é enviada para api.martllm.com.", martllmCredits: "Esta conta do MartLLM não tem saldo suficiente. Recarregue e tente novamente.", martllmNetworkError: "Não foi possível conectar ao MartLLM. Verifique sua conexão e tente novamente.", martllmAuthError: "O MartLLM rejeitou esta chave de API. Verifique a chave e tente novamente.", martllmRateLimited: "O MartLLM está limitando as solicitações. Aguarde um momento e tente novamente.", martllmRequestFailed: "O MartLLM não conseguiu concluir a solicitação. Tente novamente.", martllmDownloadFailed: "O resultado foi gerado, mas não pôde ser baixado. Tente novamente." },
  th: { martllmDescription: "สร้างภาพและวิดีโอด้วย API Key เดียว", martllmApiKey: "MartLLM API Key", martllmConnect: "เชื่อมต่อ MartLLM", martllmGetKey: "รับ API Key", martllmNote: "MartLLM ใช้โมเดลราคาต่ำสุดที่รับคำขอได้ในตอนนั้น และแสดงชื่อโมเดลไว้ในผลลัพธ์ งานที่ล้มเหลวไม่มีค่าใช้จ่าย คีย์อยู่ในหน่วยความจำของเซสชันนี้เท่านั้นและส่งไปยัง api.martllm.com เท่านั้น", martllmCredits: "ยอดเงิน MartLLM ไม่เพียงพอ โปรดเติมเงินแล้วลองอีกครั้ง", martllmNetworkError: "เชื่อมต่อ MartLLM ไม่ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง", martllmAuthError: "MartLLM ปฏิเสธ API Key นี้ โปรดตรวจสอบคีย์แล้วลองอีกครั้ง", martllmRateLimited: "MartLLM กำลังจำกัดคำขอ โปรดรอสักครู่แล้วลองอีกครั้ง", martllmRequestFailed: "MartLLM ทำคำขอไม่สำเร็จ โปรดลองอีกครั้ง", martllmDownloadFailed: "สร้างผลลัพธ์แล้วแต่ดาวน์โหลดไม่ได้ โปรดลองอีกครั้ง" },
  vi: { martllmDescription: "Tạo ảnh và video bằng một API key", martllmApiKey: "API key MartLLM", martllmConnect: "Kết nối MartLLM", martllmGetKey: "Lấy API key", martllmNote: "MartLLM dùng model giá thấp nhất nhận được yêu cầu lúc đó và ghi tên model trên kết quả. Tác vụ lỗi không mất phí. Key chỉ nằm trong bộ nhớ phiên này và chỉ gửi tới api.martllm.com.", martllmCredits: "Tài khoản MartLLM không đủ số dư. Hãy nạp thêm rồi thử lại.", martllmNetworkError: "Không thể kết nối tới MartLLM. Kiểm tra kết nối và thử lại.", martllmAuthError: "MartLLM đã từ chối API key này. Kiểm tra key và thử lại.", martllmRateLimited: "MartLLM đang giới hạn yêu cầu. Đợi một lát rồi thử lại.", martllmRequestFailed: "MartLLM không thể hoàn thành yêu cầu. Thử lại.", martllmDownloadFailed: "Kết quả đã được tạo nhưng không tải xuống được. Thử lại." },
  ru: { martllmDescription: "Изображения и видео по одному API-ключу", martllmApiKey: "API-ключ MartLLM", martllmConnect: "Подключить MartLLM", martllmGetKey: "Получить API-ключ", martllmNote: "MartLLM берёт самую дешёвую модель, которая может принять запрос сейчас, и называет её в результате. Неудачная задача ничего не стоит. Ключ хранится только в памяти сессии и отправляется только на api.martllm.com.", martllmCredits: "На аккаунте MartLLM недостаточно средств. Пополните баланс и попробуйте снова.", martllmNetworkError: "Не удалось подключиться к MartLLM. Проверьте соединение и попробуйте снова.", martllmAuthError: "MartLLM отклонил этот API-ключ. Проверьте ключ и попробуйте снова.", martllmRateLimited: "MartLLM ограничивает запросы. Подождите немного и попробуйте снова.", martllmRequestFailed: "MartLLM не смог завершить запрос. Попробуйте снова.", martllmDownloadFailed: "Результат создан, но его не удалось скачать. Попробуйте снова." },
  it: { martllmDescription: "Immagini e video con una sola chiave API", martllmApiKey: "Chiave API MartLLM", martllmConnect: "Connetti MartLLM", martllmGetKey: "Ottieni una chiave API", martllmNote: "MartLLM usa il modello dal prezzo più basso che può gestire la richiesta in quel momento e lo indica nel risultato. Un lavoro non riuscito non costa nulla. La chiave resta in memoria per questa sessione e viene inviata solo a api.martllm.com.", martllmCredits: "Questo account MartLLM non ha saldo sufficiente. Ricarica e riprova.", martllmNetworkError: "Impossibile raggiungere MartLLM. Controlla la connessione e riprova.", martllmAuthError: "MartLLM ha rifiutato questa chiave API. Controlla la chiave e riprova.", martllmRateLimited: "MartLLM sta limitando le richieste. Attendi un momento e riprova.", martllmRequestFailed: "MartLLM non è riuscito a completare la richiesta. Riprova.", martllmDownloadFailed: "Il risultato è stato generato ma non è stato possibile scaricarlo. Riprova." },
  id: { martllmDescription: "Gambar dan video dengan satu kunci API", martllmApiKey: "Kunci API MartLLM", martllmConnect: "Hubungkan MartLLM", martllmGetKey: "Dapatkan kunci API", martllmNote: "MartLLM memakai model termurah yang bisa menerima permintaan saat itu dan menyebutkannya pada hasil. Tugas yang gagal tidak dikenai biaya. Kunci hanya disimpan di memori sesi ini dan hanya dikirim ke api.martllm.com.", martllmCredits: "Saldo akun MartLLM ini tidak cukup. Isi saldo lalu coba lagi.", martllmNetworkError: "Tidak dapat terhubung ke MartLLM. Periksa koneksi Anda dan coba lagi.", martllmAuthError: "MartLLM menolak kunci API ini. Periksa kunci dan coba lagi.", martllmRateLimited: "MartLLM sedang membatasi permintaan. Tunggu sebentar dan coba lagi.", martllmRequestFailed: "MartLLM tidak dapat menyelesaikan permintaan. Coba lagi.", martllmDownloadFailed: "Hasil telah dibuat tetapi tidak dapat diunduh. Coba lagi." },
};

const LOOPLING_COPY = {
  zh: { looplingDescription: "用自己的 API Key 生成视频", looplingApiKey: "loopling API Key", looplingConnect: "连接 loopling", looplingGetKey: "获取 API Key", looplingNote: "模型列表来自 loopling。Key 仅在本次会话中保存在内存里，只发送到 loopling.ai。", looplingImageVideo: "图生视频", looplingFirstFrame: "首帧图片", looplingResolution: "分辨率", looplingNetworkError: "无法连接 loopling。请检查网络后重试。", looplingAuthError: "loopling 拒绝了此 API Key。请检查后重试。", looplingRefused: "loopling 未接受此请求", looplingFailed: "loopling 未能生成此视频", looplingUnresolved: "loopling 没有确认此视频的结果，它可能仍在生成。请保持此页面打开，用相同设置再次生成即可取回，不会重复生成。", looplingDownloadFailed: "视频已生成，但下载失败。请保持此页面打开，用相同设置再次生成即可重新下载，不会重复生成。" },
  en: { looplingDescription: "Generate video with your own API key", looplingApiKey: "loopling API key", looplingConnect: "Connect loopling", looplingGetKey: "Get an API key", looplingNote: "The model list comes from loopling. Your key stays in memory for this session and is sent only to loopling.ai.", looplingImageVideo: "Image to video", looplingFirstFrame: "First frame", looplingResolution: "Resolution", looplingNetworkError: "Could not reach loopling. Check your connection and try again.", looplingAuthError: "loopling rejected this API key. Check the key and try again.", looplingRefused: "loopling did not accept this request", looplingFailed: "loopling could not make this clip", looplingUnresolved: "loopling did not confirm the result, and the clip may still be rendering. Keep this page open and generate again with the same settings to pick it up. This does not start a second clip.", looplingDownloadFailed: "The clip is ready but could not be downloaded. Keep this page open and generate again with the same settings to download it. This does not start a second clip." },
  ja: { looplingDescription: "自分の API キーで動画を生成", looplingApiKey: "loopling API キー", looplingConnect: "loopling に接続", looplingGetKey: "API キーを取得", looplingNote: "モデル一覧は loopling から取得します。キーはこのセッション中だけメモリに保持され、loopling.ai にのみ送信されます。", looplingImageVideo: "画像から動画", looplingFirstFrame: "最初のフレーム", looplingResolution: "解像度", looplingNetworkError: "loopling に接続できません。ネットワークを確認して再試行してください。", looplingAuthError: "loopling がこの API キーを拒否しました。キーを確認して再試行してください。", looplingRefused: "loopling がこのリクエストを受け付けませんでした", looplingFailed: "loopling がこの動画を生成できませんでした", looplingUnresolved: "loopling から結果を確認できませんでした。動画はまだ生成中の可能性があります。このページを開いたまま、同じ設定でもう一度生成すると受け取れます。二重に生成されることはありません。", looplingDownloadFailed: "動画は完成しましたが、ダウンロードできませんでした。このページを開いたまま、同じ設定でもう一度生成するとダウンロードできます。二重に生成されることはありません。" },
  ko: { looplingDescription: "내 API 키로 비디오 생성", looplingApiKey: "loopling API 키", looplingConnect: "loopling 연결", looplingGetKey: "API 키 받기", looplingNote: "모델 목록은 loopling에서 가져옵니다. 키는 이 세션 동안 메모리에만 보관되며 loopling.ai로만 전송됩니다.", looplingImageVideo: "이미지로 비디오 생성", looplingFirstFrame: "첫 프레임", looplingResolution: "해상도", looplingNetworkError: "loopling에 연결할 수 없습니다. 네트워크를 확인하고 다시 시도하세요.", looplingAuthError: "loopling이 이 API 키를 거부했습니다. 키를 확인하고 다시 시도하세요.", looplingRefused: "loopling이 이 요청을 받아들이지 않았습니다", looplingFailed: "loopling이 이 비디오를 만들지 못했습니다", looplingUnresolved: "loopling이 결과를 확인해 주지 않았으며 비디오가 아직 생성 중일 수 있습니다. 이 페이지를 열어 둔 채 같은 설정으로 다시 생성하면 받아올 수 있습니다. 중복 생성되지 않습니다.", looplingDownloadFailed: "비디오가 완성되었지만 다운로드하지 못했습니다. 이 페이지를 열어 둔 채 같은 설정으로 다시 생성하면 다운로드됩니다. 중복 생성되지 않습니다." },
  es: { looplingDescription: "Genera vídeo con tu propia clave API", looplingApiKey: "Clave API de loopling", looplingConnect: "Conectar loopling", looplingGetKey: "Obtener una clave API", looplingNote: "La lista de modelos viene de loopling. Tu clave permanece en memoria durante esta sesión y solo se envía a loopling.ai.", looplingImageVideo: "Imagen a vídeo", looplingFirstFrame: "Primer fotograma", looplingResolution: "Resolución", looplingNetworkError: "No se pudo conectar con loopling. Revisa tu conexión e inténtalo de nuevo.", looplingAuthError: "loopling rechazó esta clave API. Revísala e inténtalo de nuevo.", looplingRefused: "loopling no aceptó esta solicitud", looplingFailed: "loopling no pudo crear este vídeo", looplingUnresolved: "loopling no confirmó el resultado y el vídeo puede seguir generándose. Mantén esta página abierta y vuelve a generar con los mismos ajustes para recuperarlo. No se inicia un segundo vídeo.", looplingDownloadFailed: "El vídeo está listo, pero no se pudo descargar. Mantén esta página abierta y vuelve a generar con los mismos ajustes para descargarlo. No se inicia un segundo vídeo." },
  fr: { looplingDescription: "Générez des vidéos avec votre clé API", looplingApiKey: "Clé API loopling", looplingConnect: "Connecter loopling", looplingGetKey: "Obtenir une clé API", looplingNote: "La liste des modèles vient de loopling. Votre clé reste en mémoire pendant cette session et n’est envoyée qu’à loopling.ai.", looplingImageVideo: "Image vers vidéo", looplingFirstFrame: "Première image", looplingResolution: "Résolution", looplingNetworkError: "Impossible de joindre loopling. Vérifiez votre connexion et réessayez.", looplingAuthError: "loopling a refusé cette clé API. Vérifiez-la et réessayez.", looplingRefused: "loopling n’a pas accepté cette demande", looplingFailed: "loopling n’a pas pu créer cette vidéo", looplingUnresolved: "loopling n’a pas confirmé le résultat et la vidéo est peut-être encore en cours de génération. Gardez cette page ouverte et relancez avec les mêmes réglages pour la récupérer. Aucune seconde vidéo n’est lancée.", looplingDownloadFailed: "La vidéo est prête, mais n’a pas pu être téléchargée. Gardez cette page ouverte et relancez avec les mêmes réglages pour la télécharger. Aucune seconde vidéo n’est lancée." },
  de: { looplingDescription: "Videos mit eigenem API-Schlüssel erzeugen", looplingApiKey: "loopling-API-Schlüssel", looplingConnect: "loopling verbinden", looplingGetKey: "API-Schlüssel holen", looplingNote: "Die Modellliste kommt von loopling. Dein Schlüssel bleibt nur für diese Sitzung im Speicher und wird nur an loopling.ai gesendet.", looplingImageVideo: "Bild zu Video", looplingFirstFrame: "Erstes Bild", looplingResolution: "Auflösung", looplingNetworkError: "loopling ist nicht erreichbar. Prüfe die Verbindung und versuche es erneut.", looplingAuthError: "loopling hat diesen API-Schlüssel abgelehnt. Prüfe ihn und versuche es erneut.", looplingRefused: "loopling hat diese Anfrage nicht angenommen", looplingFailed: "loopling konnte dieses Video nicht erstellen", looplingUnresolved: "loopling hat das Ergebnis nicht bestätigt, das Video wird möglicherweise noch erzeugt. Lass diese Seite geöffnet und starte erneut mit denselben Einstellungen, um es abzuholen. Es wird kein zweites Video gestartet.", looplingDownloadFailed: "Das Video ist fertig, konnte aber nicht heruntergeladen werden. Lass diese Seite geöffnet und starte erneut mit denselben Einstellungen, um es herunterzuladen. Es wird kein zweites Video gestartet." },
  pt: { looplingDescription: "Gere vídeo com sua própria chave de API", looplingApiKey: "Chave de API do loopling", looplingConnect: "Conectar loopling", looplingGetKey: "Obter uma chave de API", looplingNote: "A lista de modelos vem do loopling. Sua chave fica na memória durante esta sessão e é enviada apenas para loopling.ai.", looplingImageVideo: "Imagem para vídeo", looplingFirstFrame: "Primeiro quadro", looplingResolution: "Resolução", looplingNetworkError: "Não foi possível acessar o loopling. Verifique sua conexão e tente novamente.", looplingAuthError: "O loopling recusou esta chave de API. Verifique-a e tente novamente.", looplingRefused: "O loopling não aceitou esta solicitação", looplingFailed: "O loopling não conseguiu criar este vídeo", looplingUnresolved: "O loopling não confirmou o resultado e o vídeo pode ainda estar sendo gerado. Mantenha esta página aberta e gere novamente com as mesmas configurações para recuperá-lo. Isso não inicia um segundo vídeo.", looplingDownloadFailed: "O vídeo está pronto, mas não pôde ser baixado. Mantenha esta página aberta e gere novamente com as mesmas configurações para baixá-lo. Isso não inicia um segundo vídeo." },
  th: { looplingDescription: "สร้างวิดีโอด้วย API Key ของคุณ", looplingApiKey: "loopling API Key", looplingConnect: "เชื่อมต่อ loopling", looplingGetKey: "รับ API Key", looplingNote: "รายการโมเดลมาจาก loopling คีย์ของคุณจะอยู่ในหน่วยความจำเฉพาะเซสชันนี้และส่งไปยัง loopling.ai เท่านั้น", looplingImageVideo: "ภาพเป็นวิดีโอ", looplingFirstFrame: "เฟรมแรก", looplingResolution: "ความละเอียด", looplingNetworkError: "เชื่อมต่อ loopling ไม่ได้ ตรวจสอบเครือข่ายแล้วลองอีกครั้ง", looplingAuthError: "loopling ปฏิเสธ API Key นี้ ตรวจสอบคีย์แล้วลองอีกครั้ง", looplingRefused: "loopling ไม่รับคำขอนี้", looplingFailed: "loopling สร้างวิดีโอนี้ไม่สำเร็จ", looplingUnresolved: "loopling ยังไม่ยืนยันผลลัพธ์ และวิดีโออาจยังสร้างอยู่ เปิดหน้านี้ไว้แล้วกดสร้างอีกครั้งด้วยการตั้งค่าเดิมเพื่อรับวิดีโอ ระบบจะไม่สร้างวิดีโอซ้ำ", looplingDownloadFailed: "วิดีโอพร้อมแล้วแต่ดาวน์โหลดไม่สำเร็จ เปิดหน้านี้ไว้แล้วกดสร้างอีกครั้งด้วยการตั้งค่าเดิมเพื่อดาวน์โหลด ระบบจะไม่สร้างวิดีโอซ้ำ" },
  vi: { looplingDescription: "Tạo video bằng API key của bạn", looplingApiKey: "API key loopling", looplingConnect: "Kết nối loopling", looplingGetKey: "Lấy API key", looplingNote: "Danh sách mô hình lấy từ loopling. Key chỉ lưu trong bộ nhớ của phiên này và chỉ gửi đến loopling.ai.", looplingImageVideo: "Ảnh thành video", looplingFirstFrame: "Khung hình đầu", looplingResolution: "Độ phân giải", looplingNetworkError: "Không thể kết nối loopling. Kiểm tra mạng rồi thử lại.", looplingAuthError: "loopling từ chối API key này. Kiểm tra key rồi thử lại.", looplingRefused: "loopling không chấp nhận yêu cầu này", looplingFailed: "loopling không tạo được video này", looplingUnresolved: "loopling chưa xác nhận kết quả và video có thể vẫn đang được tạo. Giữ trang này mở và tạo lại với cùng thiết lập để nhận video. Thao tác này không tạo thêm video thứ hai.", looplingDownloadFailed: "Video đã xong nhưng không tải xuống được. Giữ trang này mở và tạo lại với cùng thiết lập để tải xuống. Thao tác này không tạo thêm video thứ hai." },
  ru: { looplingDescription: "Генерация видео по вашему API-ключу", looplingApiKey: "API-ключ loopling", looplingConnect: "Подключить loopling", looplingGetKey: "Получить API-ключ", looplingNote: "Список моделей приходит от loopling. Ключ хранится в памяти только в этой сессии и отправляется только на loopling.ai.", looplingImageVideo: "Изображение в видео", looplingFirstFrame: "Первый кадр", looplingResolution: "Разрешение", looplingNetworkError: "Не удалось связаться с loopling. Проверьте подключение и повторите попытку.", looplingAuthError: "loopling отклонил этот API-ключ. Проверьте ключ и повторите попытку.", looplingRefused: "loopling не принял этот запрос", looplingFailed: "loopling не смог создать это видео", looplingUnresolved: "loopling не подтвердил результат, видео может ещё создаваться. Не закрывайте страницу и запустите генерацию с теми же настройками, чтобы получить его. Второе видео не создаётся.", looplingDownloadFailed: "Видео готово, но его не удалось скачать. Не закрывайте страницу и запустите генерацию с теми же настройками, чтобы скачать его. Второе видео не создаётся." },
  it: { looplingDescription: "Genera video con la tua chiave API", looplingApiKey: "Chiave API loopling", looplingConnect: "Connetti loopling", looplingGetKey: "Ottieni una chiave API", looplingNote: "L’elenco dei modelli arriva da loopling. La chiave resta in memoria per questa sessione e viene inviata solo a loopling.ai.", looplingImageVideo: "Da immagine a video", looplingFirstFrame: "Primo fotogramma", looplingResolution: "Risoluzione", looplingNetworkError: "Impossibile raggiungere loopling. Controlla la connessione e riprova.", looplingAuthError: "loopling ha rifiutato questa chiave API. Controllala e riprova.", looplingRefused: "loopling non ha accettato questa richiesta", looplingFailed: "loopling non è riuscito a creare questo video", looplingUnresolved: "loopling non ha confermato il risultato e il video potrebbe essere ancora in creazione. Tieni aperta questa pagina e genera di nuovo con le stesse impostazioni per recuperarlo. Non viene avviato un secondo video.", looplingDownloadFailed: "Il video è pronto, ma non è stato possibile scaricarlo. Tieni aperta questa pagina e genera di nuovo con le stesse impostazioni per scaricarlo. Non viene avviato un secondo video." },
  id: { looplingDescription: "Buat video dengan kunci API Anda", looplingApiKey: "Kunci API loopling", looplingConnect: "Hubungkan loopling", looplingGetKey: "Dapatkan kunci API", looplingNote: "Daftar model berasal dari loopling. Kunci hanya disimpan di memori selama sesi ini dan hanya dikirim ke loopling.ai.", looplingImageVideo: "Gambar ke video", looplingFirstFrame: "Bingkai pertama", looplingResolution: "Resolusi", looplingNetworkError: "Tidak dapat menghubungi loopling. Periksa koneksi lalu coba lagi.", looplingAuthError: "loopling menolak kunci API ini. Periksa kunci lalu coba lagi.", looplingRefused: "loopling tidak menerima permintaan ini", looplingFailed: "loopling tidak dapat membuat video ini", looplingUnresolved: "loopling belum mengonfirmasi hasilnya dan video mungkin masih dibuat. Biarkan halaman ini terbuka lalu buat lagi dengan pengaturan yang sama untuk mengambilnya. Ini tidak memulai video kedua.", looplingDownloadFailed: "Video sudah siap, tetapi tidak dapat diunduh. Biarkan halaman ini terbuka lalu buat lagi dengan pengaturan yang sama untuk mengunduhnya. Ini tidak memulai video kedua." },
};

const STUDIO_ROUTER_COPY = {
  zh: { studioRouterDescription: "图片与视频模型，生成不加价", studioRouterApiKey: "Studio Router API Key", studioRouterConnect: "连接 Studio Router", studioRouterGetKey: "获取 API Key", studioRouterNote: "模型列表来自 Studio Router。Key 仅在本次会话中保存在内存里，只发送到 api.studiorouter.com。", studioRouterImageVideo: "图生视频", studioRouterFirstFrame: "首帧图片", studioRouterResolution: "分辨率", studioRouterCredits: "此 Studio Router 账户余额不足。请充值后重试。", studioRouterNetworkError: "无法连接 Studio Router。请检查网络后重试。", studioRouterAuthError: "Studio Router 拒绝了此 API Key。请检查后重试。", studioRouterRateLimited: "Studio Router 正在限制请求频率。请稍候再试。", studioRouterRefused: "Studio Router 未接受此请求", studioRouterFailed: "Studio Router 未能完成此次生成", studioRouterUnresolved: "Studio Router 没有确认此次生成的结果，它可能仍在进行。请保持此页面打开，用相同设置再次生成即可取回，不会重复生成。", studioRouterDownloadFailed: "结果已生成，但下载失败。请保持此页面打开，用相同设置再次生成即可重新下载，不会重复生成。", studioRouterCancelTooLate: "生成已经开始，会继续完成并计费。" },
  en: { studioRouterDescription: "Image and video models, no markup on generations", studioRouterApiKey: "Studio Router API key", studioRouterConnect: "Connect Studio Router", studioRouterGetKey: "Get an API key", studioRouterNote: "The model list comes from Studio Router. Your key stays in memory for this session and is sent only to api.studiorouter.com.", studioRouterImageVideo: "Image to video", studioRouterFirstFrame: "First frame", studioRouterResolution: "Resolution", studioRouterCredits: "This Studio Router account does not have enough credit. Add credit and try again.", studioRouterNetworkError: "Could not reach Studio Router. Check your connection and try again.", studioRouterAuthError: "Studio Router rejected this API key. Check the key and try again.", studioRouterRateLimited: "Studio Router is rate limiting requests. Wait a moment and try again.", studioRouterRefused: "Studio Router did not accept this request", studioRouterFailed: "Studio Router could not complete this generation", studioRouterUnresolved: "Studio Router did not confirm the result, and the generation may still be running. Keep this page open and generate again with the same settings to pick it up. This does not start a second one.", studioRouterDownloadFailed: "The result is ready but could not be downloaded. Keep this page open and generate again with the same settings to download it. This does not start a second generation.", studioRouterCancelTooLate: "The generation has already started, so it will finish and be charged." },
  ja: { studioRouterDescription: "画像・動画モデル、生成料金の上乗せなし", studioRouterApiKey: "Studio Router API キー", studioRouterConnect: "Studio Router に接続", studioRouterGetKey: "API キーを取得", studioRouterNote: "モデル一覧は Studio Router から取得します。キーはこのセッション中だけメモリに保持され、api.studiorouter.com にのみ送信されます。", studioRouterImageVideo: "画像から動画", studioRouterFirstFrame: "最初のフレーム", studioRouterResolution: "解像度", studioRouterCredits: "この Studio Router アカウントの残高が不足しています。チャージしてからもう一度お試しください。", studioRouterNetworkError: "Studio Router に接続できませんでした。接続を確認してもう一度お試しください。", studioRouterAuthError: "Studio Router がこの API キーを拒否しました。キーを確認してもう一度お試しください。", studioRouterRateLimited: "Studio Router がリクエストを制限しています。少し待ってからもう一度お試しください。", studioRouterRefused: "Studio Router がこのリクエストを受け付けませんでした", studioRouterFailed: "Studio Router は生成を完了できませんでした", studioRouterUnresolved: "Studio Router から結果を確認できませんでした。生成はまだ続いている可能性があります。このページを開いたまま同じ設定でもう一度生成すると、結果を受け取れます。新しい生成は始まりません。", studioRouterDownloadFailed: "結果は完成していますが、ダウンロードできませんでした。このページを開いたまま同じ設定でもう一度生成すると、ダウンロードできます。新しい生成は始まりません。", studioRouterCancelTooLate: "生成はすでに始まっているため、完了まで続き、料金が発生します。" },
  ko: { studioRouterDescription: "이미지·비디오 모델, 생성 요금 추가 마진 없음", studioRouterApiKey: "Studio Router API 키", studioRouterConnect: "Studio Router 연결", studioRouterGetKey: "API 키 받기", studioRouterNote: "모델 목록은 Studio Router에서 가져옵니다. 키는 이 세션 동안 메모리에만 보관되며 api.studiorouter.com으로만 전송됩니다.", studioRouterImageVideo: "이미지로 비디오 생성", studioRouterFirstFrame: "첫 프레임", studioRouterResolution: "해상도", studioRouterCredits: "이 Studio Router 계정의 잔액이 부족합니다. 충전한 뒤 다시 시도하세요.", studioRouterNetworkError: "Studio Router에 연결할 수 없습니다. 연결을 확인하고 다시 시도하세요.", studioRouterAuthError: "Studio Router가 이 API 키를 거부했습니다. 키를 확인하고 다시 시도하세요.", studioRouterRateLimited: "Studio Router가 요청을 제한하고 있습니다. 잠시 후 다시 시도하세요.", studioRouterRefused: "Studio Router가 이 요청을 받아들이지 않았습니다", studioRouterFailed: "Studio Router가 생성을 완료하지 못했습니다", studioRouterUnresolved: "Studio Router에서 결과를 확인하지 못했으며 생성이 아직 진행 중일 수 있습니다. 이 페이지를 열어 둔 채 같은 설정으로 다시 생성하면 결과를 가져옵니다. 새 생성은 시작되지 않습니다.", studioRouterDownloadFailed: "결과가 준비되었지만 다운로드하지 못했습니다. 이 페이지를 열어 둔 채 같은 설정으로 다시 생성하면 다운로드합니다. 새 생성은 시작되지 않습니다.", studioRouterCancelTooLate: "생성이 이미 시작되어 끝까지 진행되며 요금이 청구됩니다." },
  es: { studioRouterDescription: "Modelos de imagen y vídeo, sin recargo por generación", studioRouterApiKey: "Clave API de Studio Router", studioRouterConnect: "Conectar Studio Router", studioRouterGetKey: "Obtener una clave API", studioRouterNote: "La lista de modelos viene de Studio Router. Tu clave se guarda en memoria durante esta sesión y solo se envía a api.studiorouter.com.", studioRouterImageVideo: "Imagen a vídeo", studioRouterFirstFrame: "Primer fotograma", studioRouterResolution: "Resolución", studioRouterCredits: "Esta cuenta de Studio Router no tiene saldo suficiente. Añade saldo e inténtalo de nuevo.", studioRouterNetworkError: "No se pudo conectar con Studio Router. Comprueba tu conexión e inténtalo de nuevo.", studioRouterAuthError: "Studio Router rechazó esta clave API. Comprueba la clave e inténtalo de nuevo.", studioRouterRateLimited: "Studio Router está limitando las solicitudes. Espera un momento e inténtalo de nuevo.", studioRouterRefused: "Studio Router no aceptó esta solicitud", studioRouterFailed: "Studio Router no pudo completar esta generación", studioRouterUnresolved: "Studio Router no confirmó el resultado y la generación puede seguir en curso. Deja esta página abierta y genera de nuevo con los mismos ajustes para recuperarla. Así no se inicia otra.", studioRouterDownloadFailed: "El resultado está listo, pero no se pudo descargar. Deja esta página abierta y genera de nuevo con los mismos ajustes para descargarlo. Así no se inicia otra generación.", studioRouterCancelTooLate: "La generación ya ha empezado, así que terminará y se cobrará." },
  fr: { studioRouterDescription: "Modèles d’image et de vidéo, sans marge sur les générations", studioRouterApiKey: "Clé API Studio Router", studioRouterConnect: "Connecter Studio Router", studioRouterGetKey: "Obtenir une clé API", studioRouterNote: "La liste des modèles vient de Studio Router. Votre clé reste en mémoire pendant cette session et n’est envoyée qu’à api.studiorouter.com.", studioRouterImageVideo: "Image vers vidéo", studioRouterFirstFrame: "Première image", studioRouterResolution: "Résolution", studioRouterCredits: "Ce compte Studio Router n’a pas assez de crédit. Ajoutez du crédit et réessayez.", studioRouterNetworkError: "Impossible de joindre Studio Router. Vérifiez votre connexion et réessayez.", studioRouterAuthError: "Studio Router a refusé cette clé API. Vérifiez la clé et réessayez.", studioRouterRateLimited: "Studio Router limite les requêtes. Patientez un instant et réessayez.", studioRouterRefused: "Studio Router n’a pas accepté cette demande", studioRouterFailed: "Studio Router n’a pas pu terminer cette génération", studioRouterUnresolved: "Studio Router n’a pas confirmé le résultat et la génération est peut-être encore en cours. Gardez cette page ouverte et relancez avec les mêmes réglages pour la récupérer. Cela n’en démarre pas une deuxième.", studioRouterDownloadFailed: "Le résultat est prêt mais n’a pas pu être téléchargé. Gardez cette page ouverte et relancez avec les mêmes réglages pour le télécharger. Cela ne démarre pas une deuxième génération.", studioRouterCancelTooLate: "La génération a déjà commencé : elle ira à son terme et sera facturée." },
  de: { studioRouterDescription: "Bild- und Videomodelle ohne Aufschlag auf Generierungen", studioRouterApiKey: "Studio Router API-Schlüssel", studioRouterConnect: "Studio Router verbinden", studioRouterGetKey: "API-Schlüssel holen", studioRouterNote: "Die Modellliste kommt von Studio Router. Dein Schlüssel bleibt nur für diese Sitzung im Speicher und wird nur an api.studiorouter.com gesendet.", studioRouterImageVideo: "Bild zu Video", studioRouterFirstFrame: "Erstes Bild", studioRouterResolution: "Auflösung", studioRouterCredits: "Dieses Studio-Router-Konto hat nicht genug Guthaben. Lade Guthaben auf und versuche es erneut.", studioRouterNetworkError: "Studio Router ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.", studioRouterAuthError: "Studio Router hat diesen API-Schlüssel abgelehnt. Prüfe den Schlüssel und versuche es erneut.", studioRouterRateLimited: "Studio Router begrenzt gerade die Anfragen. Warte einen Moment und versuche es erneut.", studioRouterRefused: "Studio Router hat diese Anfrage nicht angenommen", studioRouterFailed: "Studio Router konnte diese Generierung nicht abschließen", studioRouterUnresolved: "Studio Router hat das Ergebnis nicht bestätigt, die Generierung läuft vielleicht noch. Lass diese Seite offen und generiere mit denselben Einstellungen erneut, um sie abzuholen. Dadurch startet keine zweite.", studioRouterDownloadFailed: "Das Ergebnis ist fertig, konnte aber nicht heruntergeladen werden. Lass diese Seite offen und generiere mit denselben Einstellungen erneut, um es herunterzuladen. Dadurch startet keine zweite Generierung.", studioRouterCancelTooLate: "Die Generierung hat bereits begonnen. Sie läuft zu Ende und wird berechnet." },
  pt: { studioRouterDescription: "Modelos de imagem e vídeo, sem acréscimo nas gerações", studioRouterApiKey: "Chave de API do Studio Router", studioRouterConnect: "Conectar Studio Router", studioRouterGetKey: "Obter uma chave de API", studioRouterNote: "A lista de modelos vem do Studio Router. Sua chave fica na memória durante esta sessão e é enviada apenas para api.studiorouter.com.", studioRouterImageVideo: "Imagem para vídeo", studioRouterFirstFrame: "Primeiro quadro", studioRouterResolution: "Resolução", studioRouterCredits: "Esta conta do Studio Router não tem saldo suficiente. Adicione saldo e tente novamente.", studioRouterNetworkError: "Não foi possível conectar ao Studio Router. Verifique sua conexão e tente novamente.", studioRouterAuthError: "O Studio Router recusou esta chave de API. Verifique a chave e tente novamente.", studioRouterRateLimited: "O Studio Router está limitando as solicitações. Aguarde um momento e tente novamente.", studioRouterRefused: "O Studio Router não aceitou esta solicitação", studioRouterFailed: "O Studio Router não conseguiu concluir esta geração", studioRouterUnresolved: "O Studio Router não confirmou o resultado, e a geração ainda pode estar em andamento. Mantenha esta página aberta e gere novamente com as mesmas configurações para recuperá-la. Isso não inicia outra.", studioRouterDownloadFailed: "O resultado está pronto, mas não foi possível baixá-lo. Mantenha esta página aberta e gere novamente com as mesmas configurações para baixá-lo. Isso não inicia outra geração.", studioRouterCancelTooLate: "A geração já começou, então ela será concluída e cobrada." },
  th: { studioRouterDescription: "โมเดลภาพและวิดีโอ ไม่บวกราคาเพิ่มในการสร้าง", studioRouterApiKey: "API key ของ Studio Router", studioRouterConnect: "เชื่อมต่อ Studio Router", studioRouterGetKey: "รับ API key", studioRouterNote: "รายการโมเดลมาจาก Studio Router คีย์ของคุณเก็บไว้ในหน่วยความจำเฉพาะเซสชันนี้และส่งไปที่ api.studiorouter.com เท่านั้น", studioRouterImageVideo: "ภาพเป็นวิดีโอ", studioRouterFirstFrame: "เฟรมแรก", studioRouterResolution: "ความละเอียด", studioRouterCredits: "บัญชี Studio Router นี้มีเครดิตไม่พอ โปรดเติมเครดิตแล้วลองอีกครั้ง", studioRouterNetworkError: "เชื่อมต่อ Studio Router ไม่ได้ โปรดตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง", studioRouterAuthError: "Studio Router ปฏิเสธ API key นี้ โปรดตรวจสอบคีย์แล้วลองอีกครั้ง", studioRouterRateLimited: "Studio Router กำลังจำกัดจำนวนคำขอ โปรดรอสักครู่แล้วลองอีกครั้ง", studioRouterRefused: "Studio Router ไม่รับคำขอนี้", studioRouterFailed: "Studio Router สร้างงานนี้ไม่สำเร็จ", studioRouterUnresolved: "Studio Router ยังไม่ยืนยันผลลัพธ์ และงานอาจยังสร้างอยู่ โปรดเปิดหน้านี้ไว้แล้วกดสร้างอีกครั้งด้วยการตั้งค่าเดิมเพื่อรับผลลัพธ์ โดยจะไม่เริ่มงานใหม่", studioRouterDownloadFailed: "ผลลัพธ์พร้อมแล้วแต่ดาวน์โหลดไม่ได้ โปรดเปิดหน้านี้ไว้แล้วกดสร้างอีกครั้งด้วยการตั้งค่าเดิมเพื่อดาวน์โหลด โดยจะไม่เริ่มงานใหม่", studioRouterCancelTooLate: "การสร้างเริ่มขึ้นแล้ว จึงจะทำต่อจนเสร็จและคิดค่าใช้จ่าย" },
  vi: { studioRouterDescription: "Mô hình ảnh và video, không tính thêm phí trên mỗi lần tạo", studioRouterApiKey: "API key Studio Router", studioRouterConnect: "Kết nối Studio Router", studioRouterGetKey: "Lấy API key", studioRouterNote: "Danh sách mô hình lấy từ Studio Router. Key chỉ được giữ trong bộ nhớ của phiên này và chỉ gửi đến api.studiorouter.com.", studioRouterImageVideo: "Ảnh thành video", studioRouterFirstFrame: "Khung hình đầu", studioRouterResolution: "Độ phân giải", studioRouterCredits: "Tài khoản Studio Router này không đủ số dư. Hãy nạp thêm rồi thử lại.", studioRouterNetworkError: "Không thể kết nối Studio Router. Hãy kiểm tra kết nối rồi thử lại.", studioRouterAuthError: "Studio Router đã từ chối API key này. Hãy kiểm tra key rồi thử lại.", studioRouterRateLimited: "Studio Router đang giới hạn số yêu cầu. Hãy đợi một lát rồi thử lại.", studioRouterRefused: "Studio Router không chấp nhận yêu cầu này", studioRouterFailed: "Studio Router không thể hoàn tất lần tạo này", studioRouterUnresolved: "Studio Router chưa xác nhận kết quả và quá trình tạo có thể vẫn đang chạy. Hãy giữ trang này mở và tạo lại với cùng cài đặt để nhận kết quả. Việc này không bắt đầu lần tạo thứ hai.", studioRouterDownloadFailed: "Kết quả đã sẵn sàng nhưng không tải xuống được. Hãy giữ trang này mở và tạo lại với cùng cài đặt để tải xuống. Việc này không bắt đầu lần tạo thứ hai.", studioRouterCancelTooLate: "Quá trình tạo đã bắt đầu nên sẽ chạy đến hết và bị tính phí." },
  ru: { studioRouterDescription: "Модели для изображений и видео без наценки на генерации", studioRouterApiKey: "API-ключ Studio Router", studioRouterConnect: "Подключить Studio Router", studioRouterGetKey: "Получить API-ключ", studioRouterNote: "Список моделей приходит из Studio Router. Ключ хранится в памяти только в течение этой сессии и отправляется только на api.studiorouter.com.", studioRouterImageVideo: "Изображение в видео", studioRouterFirstFrame: "Первый кадр", studioRouterResolution: "Разрешение", studioRouterCredits: "На этом аккаунте Studio Router недостаточно средств. Пополните баланс и повторите попытку.", studioRouterNetworkError: "Не удалось связаться со Studio Router. Проверьте подключение и повторите попытку.", studioRouterAuthError: "Studio Router отклонил этот API-ключ. Проверьте ключ и повторите попытку.", studioRouterRateLimited: "Studio Router ограничивает частоту запросов. Подождите немного и повторите попытку.", studioRouterRefused: "Studio Router не принял этот запрос", studioRouterFailed: "Studio Router не смог завершить эту генерацию", studioRouterUnresolved: "Studio Router не подтвердил результат, и генерация, возможно, ещё идёт. Не закрывайте эту страницу и запустите генерацию снова с теми же настройками, чтобы получить результат. Вторая генерация не начнётся.", studioRouterDownloadFailed: "Результат готов, но его не удалось скачать. Не закрывайте эту страницу и запустите генерацию снова с теми же настройками, чтобы скачать его. Вторая генерация не начнётся.", studioRouterCancelTooLate: "Генерация уже началась, поэтому она завершится и будет оплачена." },
  it: { studioRouterDescription: "Modelli per immagini e video, senza ricarico sulle generazioni", studioRouterApiKey: "Chiave API Studio Router", studioRouterConnect: "Connetti Studio Router", studioRouterGetKey: "Ottieni una chiave API", studioRouterNote: "L’elenco dei modelli arriva da Studio Router. La chiave resta in memoria per questa sessione e viene inviata solo a api.studiorouter.com.", studioRouterImageVideo: "Da immagine a video", studioRouterFirstFrame: "Primo fotogramma", studioRouterResolution: "Risoluzione", studioRouterCredits: "Questo account Studio Router non ha credito sufficiente. Aggiungi credito e riprova.", studioRouterNetworkError: "Impossibile raggiungere Studio Router. Controlla la connessione e riprova.", studioRouterAuthError: "Studio Router ha rifiutato questa chiave API. Controlla la chiave e riprova.", studioRouterRateLimited: "Studio Router sta limitando le richieste. Attendi un momento e riprova.", studioRouterRefused: "Studio Router non ha accettato questa richiesta", studioRouterFailed: "Studio Router non ha potuto completare questa generazione", studioRouterUnresolved: "Studio Router non ha confermato il risultato e la generazione potrebbe essere ancora in corso. Tieni aperta questa pagina e genera di nuovo con le stesse impostazioni per recuperarla. Non ne parte una seconda.", studioRouterDownloadFailed: "Il risultato è pronto ma non è stato possibile scaricarlo. Tieni aperta questa pagina e genera di nuovo con le stesse impostazioni per scaricarlo. Non parte una seconda generazione.", studioRouterCancelTooLate: "La generazione è già iniziata, quindi arriverà alla fine e verrà addebitata." },
  id: { studioRouterDescription: "Model gambar dan video, tanpa markup untuk pembuatan", studioRouterApiKey: "Kunci API Studio Router", studioRouterConnect: "Hubungkan Studio Router", studioRouterGetKey: "Dapatkan kunci API", studioRouterNote: "Daftar model berasal dari Studio Router. Kunci hanya disimpan di memori selama sesi ini dan hanya dikirim ke api.studiorouter.com.", studioRouterImageVideo: "Gambar ke video", studioRouterFirstFrame: "Bingkai pertama", studioRouterResolution: "Resolusi", studioRouterCredits: "Saldo akun Studio Router ini tidak cukup. Isi saldo lalu coba lagi.", studioRouterNetworkError: "Tidak dapat terhubung ke Studio Router. Periksa koneksi Anda dan coba lagi.", studioRouterAuthError: "Studio Router menolak kunci API ini. Periksa kunci dan coba lagi.", studioRouterRateLimited: "Studio Router sedang membatasi permintaan. Tunggu sebentar dan coba lagi.", studioRouterRefused: "Studio Router tidak menerima permintaan ini", studioRouterFailed: "Studio Router tidak dapat menyelesaikan pembuatan ini", studioRouterUnresolved: "Studio Router belum mengonfirmasi hasilnya dan pembuatan mungkin masih berjalan. Biarkan halaman ini terbuka dan buat lagi dengan pengaturan yang sama untuk mengambilnya. Ini tidak memulai pembuatan kedua.", studioRouterDownloadFailed: "Hasil sudah siap tetapi tidak dapat diunduh. Biarkan halaman ini terbuka dan buat lagi dengan pengaturan yang sama untuk mengunduhnya. Ini tidak memulai pembuatan kedua.", studioRouterCancelTooLate: "Pembuatan sudah dimulai, jadi akan berlanjut sampai selesai dan dikenai biaya." },
};

const HARYAI_COPY = {
  zh: { haryaiDescription: "用自己的 API Key 生成视频", haryaiApiKey: "HaryAI API Key", haryaiConnect: "连接 HaryAI", haryaiGetKey: "获取 API Key", haryaiNote: "连接时从 HaryAI 获取模型列表。Key 仅在本次会话中保存在内存里，只发送到 api.haryai.com。", haryaiImageVideo: "图生视频", haryaiFirstFrame: "首帧图片", haryaiResolution: "分辨率", haryaiNetworkError: "无法连接 HaryAI。请检查网络后重试。", haryaiAuthError: "HaryAI 拒绝了此 API Key。请检查后重试。", haryaiRefused: "HaryAI 未接受此请求", haryaiFailed: "HaryAI 未能生成此视频", haryaiSubmitUnclear: "HaryAI 没有确认此视频是否已开始生成。再次生成前，请先在 HaryAI 控制台查看，以免重复付费。", haryaiUnresolved: "HaryAI 没有确认此视频的结果，它可能仍在生成。请保持此页面打开，用相同设置再次生成即可取回，不会重复生成。", haryaiDownloadFailed: "视频已生成，但下载失败。请保持此页面打开，用相同设置再次生成即可重新下载，不会重复生成。" },
  en: { haryaiDescription: "Generate video with your own API key", haryaiApiKey: "HaryAI API key", haryaiConnect: "Connect HaryAI", haryaiGetKey: "Get an API key", haryaiNote: "The model list comes from HaryAI. Your key stays in memory for this session and is sent only to api.haryai.com.", haryaiImageVideo: "Image to video", haryaiFirstFrame: "First frame", haryaiResolution: "Resolution", haryaiNetworkError: "Could not reach HaryAI. Check your connection and try again.", haryaiAuthError: "HaryAI rejected this API key. Check the key and try again.", haryaiRefused: "HaryAI did not accept this request", haryaiFailed: "HaryAI could not make this clip", haryaiSubmitUnclear: "HaryAI did not confirm whether this clip was started. Check your HaryAI dashboard before generating again, so you don’t pay twice.", haryaiUnresolved: "HaryAI did not confirm the result, and the clip may still be rendering. Keep this page open and generate again with the same settings to pick it up. This does not start a second clip.", haryaiDownloadFailed: "The clip is ready but could not be downloaded. Keep this page open and generate again with the same settings to download it. This does not start a second clip." },
  ja: { haryaiDescription: "自分の API キーで動画を生成", haryaiApiKey: "HaryAI API キー", haryaiConnect: "HaryAI に接続", haryaiGetKey: "API キーを取得", haryaiNote: "モデル一覧は HaryAI から取得します。キーはこのセッション中だけメモリに保持され、api.haryai.com にのみ送信されます。", haryaiImageVideo: "画像から動画", haryaiFirstFrame: "最初のフレーム", haryaiResolution: "解像度", haryaiNetworkError: "HaryAI に接続できません。ネットワークを確認して再試行してください。", haryaiAuthError: "HaryAI がこの API キーを拒否しました。キーを確認して再試行してください。", haryaiRefused: "HaryAI がこのリクエストを受け付けませんでした", haryaiFailed: "HaryAI がこの動画を生成できませんでした", haryaiSubmitUnclear: "この動画の生成が始まったかどうか、HaryAI から確認が得られませんでした。二重の支払いを避けるため、もう一度生成する前に HaryAI のダッシュボードを確認してください。", haryaiUnresolved: "HaryAI から結果を確認できませんでした。動画はまだ生成中の可能性があります。このページを開いたまま、同じ設定でもう一度生成すると受け取れます。二重に生成されることはありません。", haryaiDownloadFailed: "動画は完成しましたが、ダウンロードできませんでした。このページを開いたまま、同じ設定でもう一度生成するとダウンロードできます。二重に生成されることはありません。" },
  ko: { haryaiDescription: "내 API 키로 비디오 생성", haryaiApiKey: "HaryAI API 키", haryaiConnect: "HaryAI 연결", haryaiGetKey: "API 키 받기", haryaiNote: "모델 목록은 HaryAI에서 가져옵니다. 키는 이 세션 동안 메모리에만 보관되며 api.haryai.com로만 전송됩니다.", haryaiImageVideo: "이미지로 비디오 생성", haryaiFirstFrame: "첫 프레임", haryaiResolution: "해상도", haryaiNetworkError: "HaryAI에 연결할 수 없습니다. 네트워크를 확인하고 다시 시도하세요.", haryaiAuthError: "HaryAI가 이 API 키를 거부했습니다. 키를 확인하고 다시 시도하세요.", haryaiRefused: "HaryAI가 이 요청을 받아들이지 않았습니다", haryaiFailed: "HaryAI가 이 비디오를 만들지 못했습니다", haryaiSubmitUnclear: "HaryAI에서 이 비디오의 생성이 시작되었는지 확인되지 않았습니다. 중복 결제를 피하려면 다시 생성하기 전에 HaryAI 대시보드를 확인하세요.", haryaiUnresolved: "HaryAI가 결과를 확인해 주지 않았으며 비디오가 아직 생성 중일 수 있습니다. 이 페이지를 열어 둔 채 같은 설정으로 다시 생성하면 받아올 수 있습니다. 중복 생성되지 않습니다.", haryaiDownloadFailed: "비디오가 완성되었지만 다운로드하지 못했습니다. 이 페이지를 열어 둔 채 같은 설정으로 다시 생성하면 다운로드됩니다. 중복 생성되지 않습니다." },
  es: { haryaiDescription: "Genera vídeo con tu propia clave API", haryaiApiKey: "Clave API de HaryAI", haryaiConnect: "Conectar HaryAI", haryaiGetKey: "Obtener una clave API", haryaiNote: "La lista de modelos viene de HaryAI. Tu clave permanece en memoria durante esta sesión y solo se envía a api.haryai.com.", haryaiImageVideo: "Imagen a vídeo", haryaiFirstFrame: "Primer fotograma", haryaiResolution: "Resolución", haryaiNetworkError: "No se pudo conectar con HaryAI. Revisa tu conexión e inténtalo de nuevo.", haryaiAuthError: "HaryAI rechazó esta clave API. Revísala e inténtalo de nuevo.", haryaiRefused: "HaryAI no aceptó esta solicitud", haryaiFailed: "HaryAI no pudo crear este vídeo", haryaiSubmitUnclear: "HaryAI no confirmó si este vídeo se inició. Antes de volver a generar, revisa tu panel de HaryAI para no pagar dos veces.", haryaiUnresolved: "HaryAI no confirmó el resultado y el vídeo puede seguir generándose. Mantén esta página abierta y vuelve a generar con los mismos ajustes para recuperarlo. No se inicia un segundo vídeo.", haryaiDownloadFailed: "El vídeo está listo, pero no se pudo descargar. Mantén esta página abierta y vuelve a generar con los mismos ajustes para descargarlo. No se inicia un segundo vídeo." },
  fr: { haryaiDescription: "Générez des vidéos avec votre clé API", haryaiApiKey: "Clé API HaryAI", haryaiConnect: "Connecter HaryAI", haryaiGetKey: "Obtenir une clé API", haryaiNote: "La liste des modèles vient de HaryAI. Votre clé reste en mémoire pendant cette session et n’est envoyée qu’à api.haryai.com.", haryaiImageVideo: "Image vers vidéo", haryaiFirstFrame: "Première image", haryaiResolution: "Résolution", haryaiNetworkError: "Impossible de joindre HaryAI. Vérifiez votre connexion et réessayez.", haryaiAuthError: "HaryAI a refusé cette clé API. Vérifiez-la et réessayez.", haryaiRefused: "HaryAI n’a pas accepté cette demande", haryaiFailed: "HaryAI n’a pas pu créer cette vidéo", haryaiSubmitUnclear: "HaryAI n’a pas confirmé si cette vidéo a été lancée. Avant de relancer, vérifiez votre tableau de bord HaryAI pour ne pas payer deux fois.", haryaiUnresolved: "HaryAI n’a pas confirmé le résultat et la vidéo est peut-être encore en cours de génération. Gardez cette page ouverte et relancez avec les mêmes réglages pour la récupérer. Aucune seconde vidéo n’est lancée.", haryaiDownloadFailed: "La vidéo est prête, mais n’a pas pu être téléchargée. Gardez cette page ouverte et relancez avec les mêmes réglages pour la télécharger. Aucune seconde vidéo n’est lancée." },
  de: { haryaiDescription: "Videos mit eigenem API-Schlüssel erzeugen", haryaiApiKey: "HaryAI-API-Schlüssel", haryaiConnect: "HaryAI verbinden", haryaiGetKey: "API-Schlüssel holen", haryaiNote: "Die Modellliste kommt von HaryAI. Dein Schlüssel bleibt nur für diese Sitzung im Speicher und wird nur an api.haryai.com gesendet.", haryaiImageVideo: "Bild zu Video", haryaiFirstFrame: "Erstes Bild", haryaiResolution: "Auflösung", haryaiNetworkError: "HaryAI ist nicht erreichbar. Prüfe die Verbindung und versuche es erneut.", haryaiAuthError: "HaryAI hat diesen API-Schlüssel abgelehnt. Prüfe ihn und versuche es erneut.", haryaiRefused: "HaryAI hat diese Anfrage nicht angenommen", haryaiFailed: "HaryAI konnte dieses Video nicht erstellen", haryaiSubmitUnclear: "HaryAI hat nicht bestätigt, ob dieses Video gestartet wurde. Sieh vor einem neuen Versuch in deinem HaryAI-Dashboard nach, damit du nicht doppelt zahlst.", haryaiUnresolved: "HaryAI hat das Ergebnis nicht bestätigt, das Video wird möglicherweise noch erzeugt. Lass diese Seite geöffnet und starte erneut mit denselben Einstellungen, um es abzuholen. Es wird kein zweites Video gestartet.", haryaiDownloadFailed: "Das Video ist fertig, konnte aber nicht heruntergeladen werden. Lass diese Seite geöffnet und starte erneut mit denselben Einstellungen, um es herunterzuladen. Es wird kein zweites Video gestartet." },
  pt: { haryaiDescription: "Gere vídeo com sua própria chave de API", haryaiApiKey: "Chave de API da HaryAI", haryaiConnect: "Conectar HaryAI", haryaiGetKey: "Obter uma chave de API", haryaiNote: "A lista de modelos vem da HaryAI. Sua chave fica na memória durante esta sessão e é enviada apenas para api.haryai.com.", haryaiImageVideo: "Imagem para vídeo", haryaiFirstFrame: "Primeiro quadro", haryaiResolution: "Resolução", haryaiNetworkError: "Não foi possível acessar a HaryAI. Verifique sua conexão e tente novamente.", haryaiAuthError: "A HaryAI recusou esta chave de API. Verifique-a e tente novamente.", haryaiRefused: "A HaryAI não aceitou esta solicitação", haryaiFailed: "A HaryAI não conseguiu criar este vídeo", haryaiSubmitUnclear: "A HaryAI não confirmou se este vídeo foi iniciado. Antes de gerar novamente, confira o painel da HaryAI para não pagar duas vezes.", haryaiUnresolved: "A HaryAI não confirmou o resultado e o vídeo pode ainda estar sendo gerado. Mantenha esta página aberta e gere novamente com as mesmas configurações para recuperá-lo. Isso não inicia um segundo vídeo.", haryaiDownloadFailed: "O vídeo está pronto, mas não pôde ser baixado. Mantenha esta página aberta e gere novamente com as mesmas configurações para baixá-lo. Isso não inicia um segundo vídeo." },
  th: { haryaiDescription: "สร้างวิดีโอด้วย API Key ของคุณ", haryaiApiKey: "HaryAI API Key", haryaiConnect: "เชื่อมต่อ HaryAI", haryaiGetKey: "รับ API Key", haryaiNote: "รายการโมเดลมาจาก HaryAI คีย์ของคุณจะอยู่ในหน่วยความจำเฉพาะเซสชันนี้และส่งไปยัง api.haryai.com เท่านั้น", haryaiImageVideo: "ภาพเป็นวิดีโอ", haryaiFirstFrame: "เฟรมแรก", haryaiResolution: "ความละเอียด", haryaiNetworkError: "เชื่อมต่อ HaryAI ไม่ได้ ตรวจสอบเครือข่ายแล้วลองอีกครั้ง", haryaiAuthError: "HaryAI ปฏิเสธ API Key นี้ ตรวจสอบคีย์แล้วลองอีกครั้ง", haryaiRefused: "HaryAI ไม่รับคำขอนี้", haryaiFailed: "HaryAI สร้างวิดีโอนี้ไม่สำเร็จ", haryaiSubmitUnclear: "HaryAI ยังไม่ยืนยันว่าเริ่มสร้างวิดีโอนี้แล้วหรือไม่ โปรดตรวจสอบแดชบอร์ด HaryAI ก่อนสร้างอีกครั้ง เพื่อไม่ให้จ่ายเงินซ้ำ", haryaiUnresolved: "HaryAI ยังไม่ยืนยันผลลัพธ์ และวิดีโออาจยังสร้างอยู่ เปิดหน้านี้ไว้แล้วกดสร้างอีกครั้งด้วยการตั้งค่าเดิมเพื่อรับวิดีโอ ระบบจะไม่สร้างวิดีโอซ้ำ", haryaiDownloadFailed: "วิดีโอพร้อมแล้วแต่ดาวน์โหลดไม่สำเร็จ เปิดหน้านี้ไว้แล้วกดสร้างอีกครั้งด้วยการตั้งค่าเดิมเพื่อดาวน์โหลด ระบบจะไม่สร้างวิดีโอซ้ำ" },
  vi: { haryaiDescription: "Tạo video bằng API key của bạn", haryaiApiKey: "API key HaryAI", haryaiConnect: "Kết nối HaryAI", haryaiGetKey: "Lấy API key", haryaiNote: "Danh sách mô hình lấy từ HaryAI. Key chỉ lưu trong bộ nhớ của phiên này và chỉ gửi đến api.haryai.com.", haryaiImageVideo: "Ảnh thành video", haryaiFirstFrame: "Khung hình đầu", haryaiResolution: "Độ phân giải", haryaiNetworkError: "Không thể kết nối HaryAI. Kiểm tra mạng rồi thử lại.", haryaiAuthError: "HaryAI từ chối API key này. Kiểm tra key rồi thử lại.", haryaiRefused: "HaryAI không chấp nhận yêu cầu này", haryaiFailed: "HaryAI không tạo được video này", haryaiSubmitUnclear: "HaryAI chưa xác nhận video này đã bắt đầu tạo hay chưa. Hãy kiểm tra bảng điều khiển HaryAI trước khi tạo lại để không trả tiền hai lần.", haryaiUnresolved: "HaryAI chưa xác nhận kết quả và video có thể vẫn đang được tạo. Giữ trang này mở và tạo lại với cùng thiết lập để nhận video. Thao tác này không tạo thêm video thứ hai.", haryaiDownloadFailed: "Video đã xong nhưng không tải xuống được. Giữ trang này mở và tạo lại với cùng thiết lập để tải xuống. Thao tác này không tạo thêm video thứ hai." },
  ru: { haryaiDescription: "Генерация видео по вашему API-ключу", haryaiApiKey: "API-ключ HaryAI", haryaiConnect: "Подключить HaryAI", haryaiGetKey: "Получить API-ключ", haryaiNote: "Список моделей приходит от HaryAI. Ключ хранится в памяти только в этой сессии и отправляется только на api.haryai.com.", haryaiImageVideo: "Изображение в видео", haryaiFirstFrame: "Первый кадр", haryaiResolution: "Разрешение", haryaiNetworkError: "Не удалось связаться с HaryAI. Проверьте подключение и повторите попытку.", haryaiAuthError: "HaryAI отклонил этот API-ключ. Проверьте ключ и повторите попытку.", haryaiRefused: "HaryAI не принял этот запрос", haryaiFailed: "HaryAI не смог создать это видео", haryaiSubmitUnclear: "HaryAI не подтвердил, началось ли создание этого видео. Прежде чем запускать генерацию снова, проверьте панель HaryAI, чтобы не заплатить дважды.", haryaiUnresolved: "HaryAI не подтвердил результат, видео может ещё создаваться. Не закрывайте страницу и запустите генерацию с теми же настройками, чтобы получить его. Второе видео не создаётся.", haryaiDownloadFailed: "Видео готово, но его не удалось скачать. Не закрывайте страницу и запустите генерацию с теми же настройками, чтобы скачать его. Второе видео не создаётся." },
  it: { haryaiDescription: "Genera video con la tua chiave API", haryaiApiKey: "Chiave API HaryAI", haryaiConnect: "Connetti HaryAI", haryaiGetKey: "Ottieni una chiave API", haryaiNote: "L’elenco dei modelli arriva da HaryAI. La chiave resta in memoria per questa sessione e viene inviata solo a api.haryai.com.", haryaiImageVideo: "Da immagine a video", haryaiFirstFrame: "Primo fotogramma", haryaiResolution: "Risoluzione", haryaiNetworkError: "Impossibile raggiungere HaryAI. Controlla la connessione e riprova.", haryaiAuthError: "HaryAI ha rifiutato questa chiave API. Controllala e riprova.", haryaiRefused: "HaryAI non ha accettato questa richiesta", haryaiFailed: "HaryAI non è riuscito a creare questo video", haryaiSubmitUnclear: "HaryAI non ha confermato se questo video è stato avviato. Prima di generare di nuovo, controlla la dashboard di HaryAI per non pagare due volte.", haryaiUnresolved: "HaryAI non ha confermato il risultato e il video potrebbe essere ancora in creazione. Tieni aperta questa pagina e genera di nuovo con le stesse impostazioni per recuperarlo. Non viene avviato un secondo video.", haryaiDownloadFailed: "Il video è pronto, ma non è stato possibile scaricarlo. Tieni aperta questa pagina e genera di nuovo con le stesse impostazioni per scaricarlo. Non viene avviato un secondo video." },
  id: { haryaiDescription: "Buat video dengan kunci API Anda", haryaiApiKey: "Kunci API HaryAI", haryaiConnect: "Hubungkan HaryAI", haryaiGetKey: "Dapatkan kunci API", haryaiNote: "Daftar model berasal dari HaryAI. Kunci hanya disimpan di memori selama sesi ini dan hanya dikirim ke api.haryai.com.", haryaiImageVideo: "Gambar ke video", haryaiFirstFrame: "Bingkai pertama", haryaiResolution: "Resolusi", haryaiNetworkError: "Tidak dapat menghubungi HaryAI. Periksa koneksi lalu coba lagi.", haryaiAuthError: "HaryAI menolak kunci API ini. Periksa kunci lalu coba lagi.", haryaiRefused: "HaryAI tidak menerima permintaan ini", haryaiFailed: "HaryAI tidak dapat membuat video ini", haryaiSubmitUnclear: "HaryAI belum mengonfirmasi apakah video ini sudah dimulai. Periksa dasbor HaryAI sebelum membuat lagi agar tidak membayar dua kali.", haryaiUnresolved: "HaryAI belum mengonfirmasi hasilnya dan video mungkin masih dibuat. Biarkan halaman ini terbuka lalu buat lagi dengan pengaturan yang sama untuk mengambilnya. Ini tidak memulai video kedua.", haryaiDownloadFailed: "Video sudah siap, tetapi tidak dapat diunduh. Biarkan halaman ini terbuka lalu buat lagi dengan pengaturan yang sama untuk mengunduhnya. Ini tidak memulai video kedua." },
};

// English only for now: getCopy falls back to it for every other language.
const LITELLM_COPY = {
  en: { litellmDescription: "Images and video from the models on your LiteLLM proxy", litellmEndpoint: "LiteLLM proxy address", litellmApiKey: "LiteLLM API key (optional)", litellmConnect: "Connect LiteLLM", litellmNote: "Lists the image and video models this key can use. Your key stays in memory for this session and is sent only to your proxy.", litellmNoModels: "This proxy has no image or video models for this key. Set model_info.mode to image_generation or video_generation in the proxy config.", litellmNetworkError: "Could not reach the LiteLLM proxy. Check the address and that it allows this editor's origin (CORS).", litellmAuthError: "The LiteLLM proxy rejected this API key. Check the key and try again.", litellmRateLimited: "The LiteLLM proxy is rate limiting requests. Wait a moment and try again.", litellmDownloadFailed: "The result was generated but could not be downloaded. Try again." },
};

const pluginCopies = new Map();
function getCopy(language) {
  const key = String(language || "en").toLowerCase();
  if (pluginCopies.has(key)) return pluginCopies.get(key);
  const t = createTranslator(key);
  const copy = { ref: REFERENCE_COPY[key] || REFERENCE_COPY.en, ...(COPY[key] || COPY.en), ...(AUTH_RECOVERY_COPY[key] || AUTH_RECOVERY_COPY.en), ...(LOCAL_COPY[key] || LOCAL_COPY.en), ...(IMAGINE_COPY[key] || IMAGINE_COPY.en), ...(ATLAS_COPY[key] || ATLAS_COPY.en), ...(MAGIC_HOUR_COPY[key] || MAGIC_HOUR_COPY.en), ...(MARTLLM_COPY[key] || MARTLLM_COPY.en), ...(LOOPLING_COPY[key] || LOOPLING_COPY.en), ...(STUDIO_ROUTER_COPY[key] || STUDIO_ROUTER_COPY.en), ...(HARYAI_COPY[key] || HARYAI_COPY.en), ...(WAN_COPY[key] || WAN_COPY.en), ...(LITELLM_COPY[key] || LITELLM_COPY.en) };
  const assets = t("mineTab");
  for (const [field, value] of Object.entries(copy)) {
    if (typeof value === "string") copy[field] = value.replaceAll(key === "zh" ? / *My assets/g : "My assets", assets);
  }
  copy.ref = { ...copy.ref, assets };
  copy.available = t("pluginOffline");
  copy.allModes = t("allPluginModes");
  copy.noMatches = t("noPluginMatches");
  copy.ownKey = t("pluginOwnKey");
  copy.workflowImage = t("workflowImage");
  copy.workflowVideo = t("workflowVideo");
  copy.connectingLabel = t("pluginConnecting");
  pluginCopies.set(key, copy);
  return copy;
}

function getWanError(copy, code, fallback) {
  if (code === "wan_network_error") return copy.wanNetworkError;
  if (code === "wan_relay_missing") return copy.wanRelayMissing;
  if (code === "wan_unauthorized" || code === "wan_api_key_required") return copy.wanAuthError;
  if (code === "wan_connect_unverified") return copy.wanConnectUnverified;
  if (code === "wan_workspace_required" || code === "wan_workspace_invalid") return copy.wanWorkspaceError;
  if (code === "wan_rate_limited") return copy.wanRateLimited;
  if (code === "wan_insufficient_credits") return copy.wanCredits;
  if (code === "wan_download_failed") return copy.wanDownloadFailed;
  // Generation failures carry Model Studio's own explanation (e.g. content inspection).
  if (code === "wan_generation_failed" || code === "wan_generation_timeout" || code === "wan_image_unsupported") return fallback;
  if (code?.startsWith("wan_")) return copy.wanRequestFailed;
  return fallback;
}

function getPuterAuthError(copy, connection) {
  if (!connection?.error) return "";
  if (connection.errorCode === "auth_timeout") return copy.authTimeout;
  if (connection.errorCode === "popup_blocked") return copy.popupBlocked;
  if (connection.errorCode === "auth_window_closed") return copy.authClosed;
  return connection.error;
}

function getImagineArtError(copy, code, fallback) {
  if (code === "imagineart_network_error") return copy.imagineNetworkError;
  if (code === "imagineart_unauthorized" || code === "imagineart_api_key_required") return copy.imagineAuthError;
  if (code === "imagineart_rate_limited") return copy.imagineRateLimited;
  if (code === "imagineart_download_failed") return copy.imagineDownloadFailed;
  if (code?.startsWith("imagineart_")) return copy.imagineRequestFailed;
  return fallback;
}

function getAtlasCloudError(copy, code, fallback) {
  if (code === "atlascloud_network_error") return copy.atlasNetworkError;
  if (code === "atlascloud_unauthorized" || code === "atlascloud_api_key_required") return copy.atlasAuthError;
  if (code === "atlascloud_rate_limited") return copy.atlasRateLimited;
  if (code === "atlascloud_download_failed") return copy.atlasDownloadFailed;
  if (code?.startsWith("atlascloud_")) return copy.atlasRequestFailed;
  return fallback;
}

function getMagicHourError(copy, code, fallback) {
  if (code === "magichour_network_error") return copy.magicHourNetworkError;
  if (code === "magichour_unauthorized" || code === "magichour_api_key_required") return copy.magicHourAuthError;
  if (code === "magichour_rate_limited") return copy.magicHourRateLimited;
  if (code === "magichour_insufficient_credits") return copy.magicHourCredits;
  if (code === "magichour_download_failed") return copy.magicHourDownloadFailed;
  if (code?.startsWith("magichour_")) return copy.magicHourRequestFailed;
  return fallback;
}

function getMartLLMError(copy, code, fallback) {
  if (code === "martllm_network_error") return copy.martllmNetworkError;
  if (code === "martllm_unauthorized" || code === "martllm_api_key_required") return copy.martllmAuthError;
  if (code === "martllm_rate_limited") return copy.martllmRateLimited;
  if (code === "martllm_insufficient_credits") return copy.martllmCredits;
  if (code === "martllm_download_failed") return copy.martllmDownloadFailed;
  if (code?.startsWith("martllm_")) return copy.martllmRequestFailed;
  return fallback;
}

// Proxy errors (unknown model, budget exceeded, key not allowed) say what to
// change, so they are shown as sent.
function getLiteLLMError(copy, code, fallback) {
  if (code === "litellm_network_error") return copy.litellmNetworkError;
  if (code === "litellm_unauthorized") return copy.litellmAuthError;
  if (code === "litellm_rate_limited") return copy.litellmRateLimited;
  if (code === "litellm_download_failed") return copy.litellmDownloadFailed;
  if (code === "litellm_no_models") return copy.litellmNoModels;
  return fallback;
}

function getLooplingError(copy, code, message) {
  if (code === "loopling_unauthorized" || code === "loopling_api_key_required") return copy.looplingAuthError;
  if (code === "loopling_refused") return `${copy.looplingRefused}: ${message}`;
  if (code === "loopling_generation_failed") return `${copy.looplingFailed}: ${message}`;
  if (code === "loopling_unresolved") return copy.looplingUnresolved;
  if (code === "loopling_download_failed") return copy.looplingDownloadFailed;
  if (code?.startsWith("loopling_")) return copy.looplingNetworkError;
  return message;
}

function getStudioRouterError(copy, code, message) {
  if (code === "studiorouter_unauthorized" || code === "studiorouter_api_key_required") return copy.studioRouterAuthError;
  if (code === "studiorouter_insufficient_credits") return copy.studioRouterCredits;
  if (code === "studiorouter_rate_limited") return copy.studioRouterRateLimited;
  if (code === "studiorouter_refused") return `${copy.studioRouterRefused}: ${message}`;
  if (code === "studiorouter_generation_failed") return `${copy.studioRouterFailed}: ${message}`;
  if (code === "studiorouter_unresolved") return copy.studioRouterUnresolved;
  if (code === "studiorouter_download_failed") return copy.studioRouterDownloadFailed;
  if (code?.startsWith("studiorouter_")) return copy.studioRouterNetworkError;
  return message;
}

function getHaryAIError(copy, code, message) {
  if (code === "haryai_unauthorized" || code === "haryai_api_key_required") return copy.haryaiAuthError;
  if (code === "haryai_refused") return `${copy.haryaiRefused}: ${message}`;
  if (code === "haryai_generation_failed") return `${copy.haryaiFailed}: ${message}`;
  if (code === "haryai_submit_unclear") return copy.haryaiSubmitUnclear;
  if (code === "haryai_unresolved") return copy.haryaiUnresolved;
  if (code === "haryai_download_failed") return copy.haryaiDownloadFailed;
  if (code?.startsWith("haryai_")) return copy.haryaiNetworkError;
  return message;
}

function AuthDialog({ copy, busy, error, onCancel, onContinue }) {
  const [adapterState, setAdapterState] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    preparePuterAdapter().then(
      () => { if (active) setAdapterState("ready"); },
      () => { if (active) setAdapterState("error"); },
    );
    return () => { active = false; };
  }, [attempt]);
  const preparing = adapterState === "loading";
  const loadFailed = adapterState === "error";
  const continueAuth = () => {
    if (loadFailed) {
      setAdapterState("loading");
      setAttempt((value) => value + 1);
    } else if (adapterState === "ready") {
      onContinue();
    }
  };
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="plugin-auth-backdrop" role="presentation">
      <section className="plugin-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="plugin-auth-title">
        <header>
          <div className="plugin-brand-mark is-violet"><MagicWand size={22} weight="fill" /></div>
          <div><span>Puter.js</span><h2 id="plugin-auth-title">{copy.authTitle}</h2></div>
          <button type="button" aria-label={copy.cancel} onClick={onCancel}><X size={19} /></button>
        </header>
        <p>{copy.authBody}</p>
        <div className="plugin-auth-permissions">
          <span><Check size={15} weight="bold" /> {copy.capability}</span>
          <span><Check size={15} weight="bold" /> {copy.userPays}</span>
        </div>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.secure}</span></div>
        {error || loadFailed ? <p className="plugin-error">{error ? `${copy.connectionError}: ${error}` : copy.connectionError}</p> : null}
        <footer>
          <button type="button" className="plugin-button secondary" onClick={onCancel}>{copy.cancel}</button>
          <button type="button" className="plugin-button primary" disabled={busy || preparing} aria-busy={busy || preparing} onClick={continueAuth}>{busy || preparing ? <SpinnerGap className="spin" size={17} /> : <UserCircle size={17} />}{busy ? copy.waitingAuth : error || loadFailed ? copy.retryAuth : copy.continue}</button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

function JobStatus({ copy, plugins, errorMessage, stoppedLabel }) {
  if (!(["queued", "running", "complete", "cancelled", "error"].includes(plugins.job.state))) return null;
  const complete = plugins.job.state === "complete";
  const cancelled = plugins.job.state === "cancelled";
  const error = plugins.job.state === "error";
  const progress = Number.isFinite(plugins.job.progress) ? plugins.job.progress : null;
  return (
    <div className={`plugin-job ${complete ? "is-complete" : ""} ${cancelled ? "is-cancelled" : ""} ${error ? "is-error" : ""}`}>
      <div><span>{complete ? <CheckCircle size={17} weight="fill" /> : error || cancelled ? <X size={17} /> : <SpinnerGap className="spin" size={17} />}{complete ? copy.resultSaved : cancelled ? (stoppedLabel || copy.cancelJob) : error ? copy.jobError : copy.generating}</span><strong>{progress === null || error || cancelled ? "" : `${progress}%`}</strong></div>
      {!error && !cancelled ? <i className={progress === null ? "is-indeterminate" : ""}><span style={progress === null ? undefined : { width: `${progress}%` }} /></i> : error ? <p>{(String(plugins.job.errorCode || "").startsWith("reference_") && copy.ref[plugins.job.errorCode.slice(10)]) || errorMessage || plugins.job.message}</p> : null}
      {complete ? <button type="button" onClick={plugins.openGeneratedAsset}>{copy.openAssets}<ArrowSquareOut size={15} /></button> : null}
    </div>
  );
}

function capabilityLabels(copy) {
  return {
    [REFERENCE_MODE]: copy.ref.mode, [EDIT_MODE]: copy.ref.edit,
    "text-to-image": copy.textImage, "text-to-video": copy.textVideo,
    "image-to-video": copy.haryaiImageVideo, "image-to-image": copy.imageToImage,
    "workflow-image": copy.workflowImage, "workflow-video": copy.workflowVideo,
  };
}

function providerFeatures(plugin, copy) {
  const labels = capabilityLabels(copy);
  const features = plugin.capabilities.map((id) => labels[id] || id);
  if (plugin.badges.includes("BYOK")) features.push(copy.ownKey);
  if (plugin.runtime === "loopback") features.push(copy.cardLocal);
  return [...new Set(features)];
}

function PluginCapabilities({ copy, provider }) {
  const plugin = getGenerationProvider(provider);
  return <div className="plugin-capability-grid">
    {providerFeatures(plugin, copy).map((label) => <span key={label}><Check size={15} />{label}</span>)}
    {plugin.runtime !== "loopback" && <span><UserCircle size={15} />{copy.userPays}</span>}
  </div>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function pluginStatus(copy, connection) {
  if (connection?.state === "connected") return copy.connected;
  if (["connecting", "authorizing"].includes(connection?.state)) return copy.connectingLabel;
  return connection?.error ? copy.connectionError : copy.available;
}

export function PluginCatalogPanel({ language, plugins, onOpenInspector, onOpenAssets }) {
  const copy = getCopy(language);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const labels = capabilityLabels(copy);
  const modes = Object.keys(labels).filter((id) => GENERATION_PROVIDERS.some((item) => item.capabilities.includes(id)));
  const matches = (search, mode) => GENERATION_PROVIDERS.filter((plugin) =>
    (!mode || plugin.capabilities.includes(mode)) &&
    [plugin.displayName, ...plugin.badges, ...providerFeatures(plugin, copy)].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const filtered = matches(query, filter);
  function updateFilter(search, mode) {
    setQuery(search);
    setFilter(mode);
    const results = matches(search, mode);
    // Keep an active job or connection visible. Browsing the catalog never
    // submits a generation request or opens a mobile inspector by itself.
    const current = plugins.connections[plugins.selectedPluginId];
    if (!results.length || plugins.job.running || ["connecting", "authorizing"].includes(current?.state)) return;
    if (!results.some((item) => item.id === plugins.selectedPluginId)) plugins.setSelectedPluginId(results[0].id);
  }
  return (
    <div className="tool-panel plugin-catalog-panel">
      <div className="plugin-catalog-heading"><span><PlugsConnected size={20} weight="duotone" /></span><div><h2>{copy.title}</h2><p>{copy.subtitle}</p></div></div>
      <div className="plugin-browser-tools">
        <label className="plugin-search">
          <MagnifyingGlass size={16} aria-hidden="true" />
          <input type="search" aria-label={copy.search} placeholder={copy.search}
            value={query} onChange={(event) => updateFilter(event.target.value, filter)} />
        </label>
        <label className="plugin-mode-filter">
          <FunnelSimple size={16} aria-hidden="true" />
          <select value={filter} aria-label={copy.mode} onChange={(event) => updateFilter(query, event.target.value)}>
            <option value="">{copy.allModes} ({GENERATION_PROVIDERS.length})</option>
            {modes.map((id) => <option value={id} key={id}>{labels[id]} ({GENERATION_PROVIDERS.filter((item) => item.capabilities.includes(id)).length})</option>)}
          </select>
          <CaretDown size={14} aria-hidden="true" />
        </label>
      </div>
      <div className="plugin-card-list">
        {!filtered.length && <p className="workflow-note" role="status">{copy.noMatches}</p>}
        {filtered.map((plugin) => {
          const selected = plugins.selectedPluginId === plugin.id;
          const connection = plugins.connections[plugin.id];
          const connected = connection?.state === "connected";
          return (
            <button key={plugin.id} type="button" aria-pressed={selected} className={`plugin-card is-${plugin.tone} ${selected ? "is-selected" : ""}`} onClick={() => { plugins.setSelectedPluginId(plugin.id); onOpenInspector?.(); }}>
              <span className={`plugin-brand-mark is-${plugin.tone}`}><plugin.Icon size={21} weight="duotone" /></span>
              <span className="plugin-card-copy">
                <strong>{plugin.displayName}</strong>
                <span className={`plugin-state ${connected ? "is-connected" : "is-available"}`}>{connected && <CheckCircle size={13} weight="fill" />}{pluginStatus(copy, connection)}</span>
                <small>{providerFeatures(plugin, copy).map((label) => <i key={label}>{label}</i>)}</small>
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" className="panel-secondary plugin-assets" onClick={onOpenAssets}>{copy.openAssets}<ArrowSquareOut size={15} /></button>
    </div>
  );
}

const providerErrors = {
  imagineart: getImagineArtError, atlascloud: getAtlasCloudError, magichour: getMagicHourError,
  martllm: getMartLLMError, loopling: getLooplingError, studiorouter: getStudioRouterError,
  haryai: getHaryAIError, wan: getWanError, litellm: getLiteLLMError,
};

function GenerationBody({ copy, plugins, mode, setMode, modes, prompt, setPrompt, children }) {
  const id = plugins.selectedPluginId;
  const isReference = mode === REFERENCE_MODE || mode === EDIT_MODE;
  const errorMessage = providerErrors[id]?.(copy, String(plugins.job.errorCode || ""), copy.ref.failed) || copy.ref.failed;
  return (
    <>
      <GenerationModes {...{ copy, plugins, mode, setMode, modes }} />
      {isReference ? (
        <ReferenceForm {...{ copy, plugins, mode, prompt, setPrompt }}
          status={plugins.job.providerId === id ? <JobStatus {...{ copy, plugins, errorMessage }} stoppedLabel={id === "studiorouter" ? copy.cancelJob : copy.ref.stopped} /> : null} />
      ) : children}
    </>
  );
}

function PuterInspector({ copy, plugins }) {
  const [showAuth, setShowAuth] = useState(false);
  const [mode, setMode] = useState("text-to-video");
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("4");
  const [videoModel, setVideoModel] = useState("sora-2");
  const [imageModel, setImageModel] = useState("gpt-image-1-mini");
  const connection = plugins.connections.puter;
  const connected = connection.state === "connected";
  const busy = connection.state === "authorizing";
  const authError = getPuterAuthError(copy, connection);
  const running = plugins.job.state === "running";
  if (!connected) {
    return (
      <>
        <div className="plugin-connect-view">
          <span className="plugin-brand-mark large is-violet"><MagicWand size={28} weight="fill" /></span>
          <h2>Puter.js</h2><p>{copy.capability}</p>
          <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
          <button type="button" className="plugin-button primary wide" onClick={() => setShowAuth(true)}><LinkSimple size={17} /> {copy.connect}</button>
          <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.secure}</span></div>
          {authError ? <p className="plugin-error">{authError}</p> : null}
        </div>
        {showAuth ? <AuthDialog copy={copy} busy={busy} error={authError} onCancel={() => { plugins.cancelPuterConnect(); setShowAuth(false); }} onContinue={async () => { try { await plugins.connectPuter(); setShowAuth(false); } catch { /* shown in dialog */ } }} /> : null}
      </>
    );
  }
  const model = mode === "text-to-video" ? videoModel : imageModel;
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>Puter.js</strong>{connection.user?.username ? <em>@{connection.user.username}</em> : null}</span><button type="button" onClick={plugins.disconnectPuter}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-video", copy.textVideo], ["text-to-image", copy.textImage]]}>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={800} /><small>{prompt.length}/800</small></label>
        {mode === "text-to-video" ? <div className="plugin-field-row"><label className="plugin-field"><span>{copy.ratio}</span><select value={ratio} onChange={(event) => setRatio(event.target.value)}><option>16:9</option><option>9:16</option></select></label><label className="plugin-field"><span>{copy.duration}</span><select value={duration} onChange={(event) => setDuration(event.target.value)}><option value="4">4s</option><option value="8">8s</option></select></label></div> : null}
        <label className="plugin-field"><span>{copy.model}</span>{mode === "text-to-video" ? <select value={videoModel} onChange={(event) => setVideoModel(event.target.value)}><option value="sora-2">OpenAI · Sora 2</option><option value="veo-3.0-fast-generate-001">Google · Veo 3 Fast</option></select> : <select value={imageModel} onChange={(event) => setImageModel(event.target.value)}><option value="gpt-image-1-mini">OpenAI · GPT Image</option><option value="grok-imagine-image">xAI · Grok Imagine</option></select>}</label>
        <JobStatus copy={copy} plugins={plugins} />
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || running} onClick={() => plugins.generateWithPuter({ mode, prompt, ratio, duration: Number(duration), model })}>{running ? <SpinnerGap className="spin" size={18} /> : <MagicWand size={18} weight="fill" />}{running ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.puterNote}</p>
      </GenerationBody>
    </div>
  );
}

function useStoredValue(key, fallback) {
  const [value, setValue] = useState(() => {
    try { return window.localStorage.getItem(key) || fallback; } catch { return fallback; }
  });
  useEffect(() => {
    try { window.localStorage.setItem(key, value); } catch { /* Storage may be unavailable in private contexts. */ }
  }, [key, value]);
  return [value, setValue];
}

function LocalConnectionView({ copy, name, tone, Icon, connection, endpoint, setEndpoint, defaultEndpoint, onConnect, description, provider }) {
  const busy = connection.state === "connecting";
  return (
    <div className="plugin-connect-view">
      <span className={`plugin-brand-mark large is-${tone}`}><Icon size={28} weight="duotone" /></span>
      <small>{copy.cardLocal}</small><h2>{name}</h2><p>{description}</p>
      <PluginCapabilities copy={copy} provider={provider} />
      <label className="plugin-field plugin-local-endpoint"><span>{copy.endpoint}</span><input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} placeholder={defaultEndpoint} spellCheck={false} /></label>
      <button type="button" className="plugin-button primary wide" disabled={busy} onClick={() => onConnect(endpoint).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{busy ? copy.connecting : copy.connectLocal}</button>
      <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.localOnly}</span></div>
      {connection.error ? <p className="plugin-error">{copy.connectionError}: {connection.error}</p> : null}
    </div>
  );
}

function LocalConnectedBanner({ copy, name, endpoint, onDisconnect }) {
  return <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>{name}</strong><em title={endpoint}>{endpoint}</em></span><button type="button" onClick={onDisconnect}>{copy.disconnect}</button></div>;
}

function LocalJobActions({ copy, plugins, disabled, onGenerate }) {
  const running = ["queued", "running"].includes(plugins.job.state);
  return (
    <>
      <JobStatus copy={{ ...copy, generating: copy.localGenerating }} plugins={plugins} />
      <div className="plugin-generation-actions">
        <button type="button" className="plugin-button primary wide generation" disabled={disabled || running} onClick={onGenerate}>{running ? <SpinnerGap className="spin" size={18} /> : <MagicWand size={18} weight="fill" />}{running ? copy.localGenerating : copy.generate}</button>
        {running ? <button type="button" className="plugin-button secondary wide" onClick={plugins.cancelLocalJob}>{copy.cancelJob}</button> : null}
      </div>
    </>
  );
}

function ComfyUIInspector({ copy, plugins }) {
  const [endpoint, setEndpoint] = useStoredValue("timeline-studio-comfyui-endpoint", "http://127.0.0.1:8188");
  const [workflowTemplate, setWorkflowTemplate] = useStoredValue("timeline-studio-comfyui-workflow", "");
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [seed, setSeed] = useState("-1");
  const connection = plugins.connections.comfyui;
  const [clip, setClip] = useState(null);
  const usesVideo = useMemo(() => workflowTakesVideo(workflowTemplate), [workflowTemplate]);
  const model = referenceModels("comfyui")[0];
  const invalid = usesVideo && (!clip?.info || referenceProblem(model, clip.source, clip.info));
  if (connection.state !== "connected") {
    return <LocalConnectionView copy={copy} name="ComfyUI" tone="mint" Icon={PlugsConnected} connection={connection} endpoint={endpoint} setEndpoint={setEndpoint} defaultEndpoint="http://127.0.0.1:8188" onConnect={plugins.connectComfyUI} description={copy.comfyDescription} provider="comfyui" />;
  }
  return (
    <div className="plugin-generator">
      <LocalConnectedBanner copy={copy} name="ComfyUI" endpoint={connection.endpoint} onDisconnect={() => { setClip(null); plugins.disconnectLocal("comfyui"); }} />
      <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={1600} /><small>{prompt.length}/1600</small></label>
      <label className="plugin-field"><span>{copy.negativePrompt}</span><input value={negativePrompt} onChange={(event) => setNegativePrompt(event.target.value)} placeholder={copy.negativePlaceholder} /></label>
      <label className="plugin-field"><span>{copy.seed}</span><input type="number" value={seed} onChange={(event) => setSeed(event.target.value)} /></label>
      <label className="plugin-field plugin-workflow-field"><span>{copy.comfyWorkflow}</span><textarea value={workflowTemplate} onChange={(event) => setWorkflowTemplate(event.target.value)} placeholder={copy.workflowPlaceholder} spellCheck={false} /><p>{copy.comfyWorkflowHelp}</p></label>
      <p className="plugin-prototype-note">{copy.ref.workflowHint}</p>
      {usesVideo && <VideoSource {...{ copy, plugins, model, clip, setClip }} disabled={["queued", "running"].includes(plugins.job.state)} />}
      <LocalJobActions copy={copy} plugins={plugins} disabled={!workflowTemplate.trim() || !!invalid}
        onGenerate={() => plugins.generateWithComfyUI({ workflowTemplate, prompt, negativePrompt, seed, referenceVideo: usesVideo ? clip.source : undefined })} />
      <p className="plugin-prototype-note">{copy.comfyNote}</p>
    </div>
  );
}

function WebUIInspector({ copy, plugins }) {
  const [endpoint, setEndpoint] = useStoredValue("timeline-studio-webui-endpoint", "http://127.0.0.1:7860");
  const [mode, setMode] = useState("txt2img");
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [width, setWidth] = useState("1024");
  const [height, setHeight] = useState("1024");
  const [steps, setSteps] = useState("24");
  const [seed, setSeed] = useState("-1");
  const [initImage, setInitImage] = useState("");
  const [initImageName, setInitImageName] = useState("");
  const connection = plugins.connections.webui;
  const readImage = (file) => {
    if (!file) { setInitImage(""); setInitImageName(""); return; }
    const reader = new FileReader();
    reader.onload = () => { setInitImage(String(reader.result || "")); setInitImageName(file.name); };
    reader.readAsDataURL(file);
  };
  if (connection.state !== "connected") {
    return <LocalConnectionView copy={copy} name="Stable Diffusion WebUI" tone="blue" Icon={ImageSquare} connection={connection} endpoint={endpoint} setEndpoint={setEndpoint} defaultEndpoint="http://127.0.0.1:7860" onConnect={plugins.connectWebUI} description={copy.webuiDescription} provider="webui" />;
  }
  return (
    <div className="plugin-generator">
      <LocalConnectedBanner copy={copy} name="Stable Diffusion WebUI" endpoint={connection.endpoint} onDisconnect={() => plugins.disconnectLocal("webui")} />
      <label className="plugin-field"><span>{copy.mode}</span><div className="plugin-mode-tabs"><button type="button" className={mode === "txt2img" ? "is-active" : ""} onClick={() => setMode("txt2img")}>{copy.textToImage}</button><button type="button" className={mode === "img2img" ? "is-active" : ""} onClick={() => setMode("img2img")}>{copy.imageToImage}</button></div></label>
      <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={1600} /><small>{prompt.length}/1600</small></label>
      <label className="plugin-field"><span>{copy.negativePrompt}</span><input value={negativePrompt} onChange={(event) => setNegativePrompt(event.target.value)} placeholder={copy.negativePlaceholder} /></label>
      {mode === "img2img" ? <label className="plugin-field plugin-file-field"><span>{copy.referenceImage}</span><input type="file" accept="image/*" onChange={(event) => readImage(event.target.files?.[0])} /><em>{initImageName || copy.chooseImage}</em></label> : null}
      <div className="plugin-field-row"><label className="plugin-field"><span>{copy.width}</span><input type="number" min="64" step="8" value={width} onChange={(event) => setWidth(event.target.value)} /></label><label className="plugin-field"><span>{copy.height}</span><input type="number" min="64" step="8" value={height} onChange={(event) => setHeight(event.target.value)} /></label></div>
      <div className="plugin-field-row"><label className="plugin-field"><span>{copy.steps}</span><input type="number" min="1" max="150" value={steps} onChange={(event) => setSteps(event.target.value)} /></label><label className="plugin-field"><span>{copy.seed}</span><input type="number" value={seed} onChange={(event) => setSeed(event.target.value)} /></label></div>
      <LocalJobActions copy={copy} plugins={plugins} disabled={!prompt.trim() || (mode === "img2img" && !initImage)} onGenerate={() => plugins.generateWithWebUI({ mode, prompt, negativePrompt, width, height, steps, seed, initImage })} />
      <p className="plugin-prototype-note">{copy.webuiNote}</p>
    </div>
  );
}

function ImagineArtInspector({ copy, plugins }) {
  const [apiKey, setApiKey] = useState("");
  const [mode, setMode] = useState("text-to-image");
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("5");
  const connection = plugins.connections.imagineart;
  const running = plugins.job.providerId === "imagineart" && ["queued", "running"].includes(plugins.job.state);
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-orange"><Sparkle size={28} weight="duotone" /></span>
        <h2>ImagineArt</h2><p>{copy.imagineDescription}</p>
        <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.imagineApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <button type="button" className="plugin-button primary wide" disabled={busy || !apiKey.trim()} onClick={() => plugins.connectImagineArt(apiKey).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.imagineConnect}</button>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.imagineNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getImagineArtError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>ImagineArt</strong></span><button type="button" onClick={() => { setApiKey(""); plugins.disconnectImagineArt(); }}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-image", copy.textImage], ["text-to-video", copy.textVideo]]}>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={2000} /><small>{prompt.length}/2000</small></label>
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.ratio}</span><select value={ratio} onChange={(event) => setRatio(event.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option><option>4:3</option><option>3:4</option></select></label>{mode === "text-to-video" ? <label className="plugin-field"><span>{copy.duration}</span><select value={duration} onChange={(event) => setDuration(event.target.value)}><option value="5">5s</option><option value="10">10s</option></select></label> : null}</div>
        {plugins.job.providerId === "imagineart" ? <JobStatus copy={copy} plugins={plugins} errorMessage={getImagineArtError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || running} onClick={() => plugins.generateWithImagineArt({ mode, prompt, ratio, duration: Number(duration) })}>{running ? <SpinnerGap className="spin" size={18} /> : <Sparkle size={18} weight="fill" />}{running ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.imagineNote}</p>
      </GenerationBody>
    </div>
  );
}

function AtlasCloudInspector({ copy, plugins }) {
  const [apiKey, setApiKey] = useState("");
  const [mode, setMode] = useState("text-to-image");
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("5");
  const connection = plugins.connections.atlascloud;
  const running = plugins.job.providerId === "atlascloud" && ["queued", "running"].includes(plugins.job.state);
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-blue"><Cloud size={28} weight="duotone" /></span>
        <h2>Atlas Cloud</h2><p>{copy.atlasDescription}</p>
        <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.atlasApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <button type="button" className="plugin-button primary wide" disabled={busy || !apiKey.trim()} onClick={() => plugins.connectAtlasCloud(apiKey).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.atlasConnect}</button>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.atlasNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getAtlasCloudError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>Atlas Cloud</strong></span><button type="button" onClick={() => { setApiKey(""); plugins.disconnectAtlasCloud(); }}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-image", copy.textImage], ["text-to-video", copy.textVideo]]}>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={2000} /><small>{prompt.length}/2000</small></label>
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.ratio}</span><select value={ratio} onChange={(event) => setRatio(event.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option><option>4:3</option><option>3:4</option></select></label>{mode === "text-to-video" ? <label className="plugin-field"><span>{copy.duration}</span><select value={duration} onChange={(event) => setDuration(event.target.value)}><option value="5">5s</option><option value="10">10s</option></select></label> : null}</div>
        {plugins.job.providerId === "atlascloud" ? <JobStatus copy={copy} plugins={plugins} errorMessage={getAtlasCloudError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || running} onClick={() => plugins.generateWithAtlasCloud({ mode, prompt, ratio, duration: Number(duration) })}>{running ? <SpinnerGap className="spin" size={18} /> : <Cloud size={18} weight="fill" />}{running ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.atlasNote}</p>
      </GenerationBody>
    </div>
  );
}

function MagicHourInspector({ copy, plugins }) {
  const [apiKey, setApiKey] = useState("");
  const [mode, setMode] = useState("text-to-image");
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("5");
  const connection = plugins.connections.magichour;
  const running = plugins.job.providerId === "magichour" && ["queued", "running"].includes(plugins.job.state);
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-yellow"><FilmSlate size={28} weight="duotone" /></span>
        <h2>Magic Hour</h2><p>{copy.magicHourDescription}</p>
        <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.magicHourApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <button type="button" className="plugin-button primary wide" disabled={busy || !apiKey.trim()} onClick={() => plugins.connectMagicHour(apiKey).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.magicHourConnect}</button>
        <a className="plugin-button secondary wide" style={{ marginTop: 8, textDecoration: "none" }} href="https://magichour.ai/developer" target="_blank" rel="noreferrer"><ArrowSquareOut size={17} />{copy.magicHourGetKey}</a>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.magicHourNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getMagicHourError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>Magic Hour</strong></span><button type="button" onClick={() => { setApiKey(""); plugins.disconnectMagicHour(); }}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-image", copy.textImage], ["text-to-video", copy.textVideo]]}>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={2000} /><small>{prompt.length}/2000</small></label>
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.ratio}</span><select value={ratio} onChange={(event) => setRatio(event.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option></select></label>{mode === "text-to-video" ? <label className="plugin-field"><span>{copy.duration}</span><select value={duration} onChange={(event) => setDuration(event.target.value)}><option value="5">5s</option><option value="10">10s</option></select></label> : null}</div>
        {plugins.job.providerId === "magichour" ? <JobStatus copy={copy} plugins={plugins} errorMessage={getMagicHourError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || running} onClick={() => plugins.generateWithMagicHour({ mode, prompt, ratio, duration: Number(duration) })}>{running ? <SpinnerGap className="spin" size={18} /> : <FilmSlate size={18} weight="fill" />}{running ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.magicHourNote}</p>
      </GenerationBody>
    </div>
  );
}

function MartLLMInspector({ copy, plugins }) {
  const [apiKey, setApiKey] = useState("");
  const [mode, setMode] = useState("text-to-image");
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("5");
  const connection = plugins.connections.martllm;
  const running = plugins.job.providerId === "martllm" && ["queued", "running"].includes(plugins.job.state);
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-red"><Storefront size={28} weight="duotone" /></span>
        <h2>MartLLM</h2><p>{copy.martllmDescription}</p>
        <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.martllmApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <button type="button" className="plugin-button primary wide" disabled={busy || !apiKey.trim()} onClick={() => plugins.connectMartLLM(apiKey).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.martllmConnect}</button>
        <a className="plugin-button secondary wide" style={{ marginTop: 8, textDecoration: "none" }} href="https://martllm.com/signup?ref=agent:ai-video-editor&next=/dashboard/keys" target="_blank" rel="noreferrer"><ArrowSquareOut size={17} />{copy.martllmGetKey}</a>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.martllmNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getMartLLMError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>MartLLM</strong></span><button type="button" onClick={() => { setApiKey(""); plugins.disconnectMartLLM(); }}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-image", copy.textImage], ["text-to-video", copy.textVideo]]}>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={2000} /><small>{prompt.length}/2000</small></label>
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.ratio}</span><select value={ratio} onChange={(event) => setRatio(event.target.value)}><option>16:9</option><option>9:16</option><option>1:1</option><option>4:3</option><option>3:4</option></select></label>{mode === "text-to-video" ? <label className="plugin-field"><span>{copy.duration}</span><select value={duration} onChange={(event) => setDuration(event.target.value)}><option value="5">5s</option><option value="10">10s</option></select></label> : null}</div>
        {plugins.job.providerId === "martllm" ? <JobStatus copy={copy} plugins={plugins} errorMessage={getMartLLMError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || running} onClick={() => plugins.generateWithMartLLM({ mode, prompt, ratio, duration: Number(duration) })}>{running ? <SpinnerGap className="spin" size={18} /> : <Storefront size={18} weight="fill" />}{running ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.martllmNote}</p>
      </GenerationBody>
    </div>
  );
}

const LOOPLING_DURATIONS = [2, 3, 4, 5, 8, 10, 15, 20, 30, 45, 60];

function LooplingInspector({ copy, plugins }) {
  const [apiKey, setApiKey] = useState("");
  const [mode, setMode] = useState("text-to-video");
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState(null);
  const [modelId, setModelId] = useState("");
  const [resolution, setResolution] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("5");
  const connection = plugins.connections.loopling;
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-mint"><FilmReel size={28} weight="duotone" /></span>
        <h2>loopling</h2><p>{copy.looplingDescription}</p>
        <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.looplingApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <button type="button" className="plugin-button primary wide" disabled={busy || !apiKey.trim()} onClick={() => plugins.connectLoopling(apiKey).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.looplingConnect}</button>
        <a className="plugin-button secondary wide" style={{ marginTop: 8, textDecoration: "none" }} href="https://loopling.ai/developers/keys" target="_blank" rel="noreferrer"><ArrowSquareOut size={17} />{copy.looplingGetKey}</a>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.looplingNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getLooplingError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  const fromImage = mode === "image-to-video";
  const models = connection.models.filter((item) => !fromImage || item.firstFrame);
  const model = models.find((item) => item.id === modelId) || models[0];
  const durations = LOOPLING_DURATIONS.filter((item) => item >= model?.minDuration && item <= model?.maxDuration).map(String);
  // Models differ, so a choice the current model lacks falls back to its first.
  const pick = (value, options = []) => (options.includes(value) ? value : options[0]);
  const settings = { model: model?.id, resolution: pick(resolution, model?.resolutions), ratio: pick(ratio, model?.ratios), duration: pick(duration, durations) };
  const running = ["queued", "running"].includes(plugins.job.state);
  const ownJob = plugins.job.providerId === "loopling";
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>loopling</strong></span><button type="button" onClick={() => { setApiKey(""); plugins.disconnectLoopling(); }}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-video", copy.textVideo], ["image-to-video", copy.looplingImageVideo]]}>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={2000} /><small>{prompt.length}/2000</small></label>
        {fromImage ? <label className="plugin-field plugin-file-field"><span>{copy.looplingFirstFrame}</span><input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} /><em>{image?.name || copy.chooseImage}</em></label> : null}
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.model}</span><select value={settings.model} onChange={(event) => setModelId(event.target.value)}>{models.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label className="plugin-field"><span>{copy.looplingResolution}</span><select value={settings.resolution} onChange={(event) => setResolution(event.target.value)}>{model?.resolutions.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.ratio}</span><select value={settings.ratio} onChange={(event) => setRatio(event.target.value)}>{model?.ratios.map((item) => <option key={item}>{item}</option>)}</select></label><label className="plugin-field"><span>{copy.duration}</span><select value={settings.duration} onChange={(event) => setDuration(event.target.value)}>{durations.map((item) => <option key={item} value={item}>{item}s</option>)}</select></label></div>
        {ownJob ? <JobStatus copy={copy} plugins={plugins} errorMessage={getLooplingError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || !model || (fromImage && !image) || running} onClick={() => plugins.generateWithLoopling({ mode, prompt, image, ...settings })}>{running && ownJob ? <SpinnerGap className="spin" size={18} /> : <FilmReel size={18} weight="fill" />}{running && ownJob ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.looplingNote}</p>
      </GenerationBody>
    </div>
  );
}

function StudioRouterInspector({ copy, plugins }) {
  const [apiKey, setApiKey] = useState("");
  const [mode, setMode] = useState("text-to-image");
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState(null);
  const [imageModel, setImageModel] = useState("muse-image-2");
  const [videoModel, setVideoModel] = useState("muse-video-2");
  const [resolution, setResolution] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("5");
  // "asking", "late" once the job can no longer be stopped, or an error code.
  const [cancelState, setCancelState] = useState("");
  const connection = plugins.connections.studiorouter;
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-violet"><FlowArrow size={28} weight="duotone" /></span>
        <h2>Studio Router</h2><p>{copy.studioRouterDescription}</p>
        <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.studioRouterApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <button type="button" className="plugin-button primary wide" disabled={busy || !apiKey.trim()} onClick={() => plugins.connectStudioRouter(apiKey).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.studioRouterConnect}</button>
        <a className="plugin-button secondary wide" style={{ marginTop: 8, textDecoration: "none" }} href="https://studiorouter.com/dashboard#keys" target="_blank" rel="noreferrer"><ArrowSquareOut size={17} />{copy.studioRouterGetKey}</a>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.studioRouterNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getStudioRouterError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  const isVideo = mode !== "text-to-image";
  const fromImage = mode === "image-to-video";
  const models = connection.models.filter((item) => item.modes[mode]);
  const model = models.find((item) => item.id === (isVideo ? videoModel : imageModel)) || models[0];
  const { resolutions = [], ratios = [], minDuration, maxDuration } = model?.modes[mode] || {};
  const durations = maxDuration ? Array.from({ length: maxDuration - minDuration + 1 }, (_, index) => String(minDuration + index)) : [];
  // Models differ, so a choice the current model lacks falls back to its default.
  const pick = (options, ...values) => values.find((value) => options.includes(value)) || options[0];
  const settings = { model: model?.id, resolution: pick(resolutions, resolution, model?.defaultResolution), ratio: pick(ratios, ratio), duration: pick(durations, duration) };
  const ownJob = plugins.job.providerId === "studiorouter";
  const running = ["queued", "running"].includes(plugins.job.state);
  const cancelNote = cancelState === "late" ? copy.studioRouterCancelTooLate : getStudioRouterError(copy, cancelState, "");
  const generate = () => {
    setCancelState("");
    plugins.generateWithStudioRouter({ mode, prompt, image, ...settings });
  };
  const cancel = () => {
    setCancelState("asking");
    // An answer that arrives after a new generation has begun is not about it.
    const settle = (next) => setCancelState((current) => (current === "asking" ? next : current));
    plugins.cancelGeneration().then(
      (stopped) => settle(stopped === false ? "late" : ""),
      (error) => settle(error?.code || "studiorouter_network_error"),
    );
  };
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>Studio Router</strong></span><button type="button" onClick={() => { setApiKey(""); plugins.disconnectStudioRouter(); }}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-image", copy.textImage], ["text-to-video", copy.textVideo], ["image-to-video", copy.studioRouterImageVideo]]}>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={2000} /><small>{prompt.length}/2000</small></label>
        {fromImage ? <label className="plugin-field plugin-file-field"><span>{copy.studioRouterFirstFrame}</span><input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} /><em>{image?.name || copy.chooseImage}</em></label> : null}
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.model}</span><select value={settings.model} onChange={(event) => (isVideo ? setVideoModel : setImageModel)(event.target.value)}>{models.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label className="plugin-field"><span>{copy.studioRouterResolution}</span><select value={settings.resolution} onChange={(event) => setResolution(event.target.value)}>{resolutions.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <div className="plugin-field-row">{fromImage ? null : <label className="plugin-field"><span>{copy.ratio}</span><select value={settings.ratio} onChange={(event) => setRatio(event.target.value)}>{ratios.map((item) => <option key={item}>{item}</option>)}</select></label>}{durations.length ? <label className="plugin-field"><span>{copy.duration}</span><select value={settings.duration} onChange={(event) => setDuration(event.target.value)}>{durations.map((item) => <option key={item} value={item}>{item}s</option>)}</select></label> : null}</div>
        {ownJob ? <JobStatus copy={copy} plugins={plugins} errorMessage={getStudioRouterError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        {running && ownJob && cancelNote ? <div className="plugin-secure-note" style={{ marginTop: 0 }}><span>{cancelNote}</span></div> : null}
        <div className="plugin-generation-actions">
          <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || !model || (fromImage && !image) || running} onClick={generate}>{running && ownJob ? <SpinnerGap className="spin" size={18} /> : <FlowArrow size={18} weight="bold" />}{running && ownJob ? copy.generating : copy.generate}</button>
          {running && ownJob && cancelState !== "late" ? <button type="button" className="plugin-button secondary wide" disabled={cancelState === "asking"} onClick={cancel}>{copy.cancelJob}</button> : null}
        </div>
        <p className="plugin-prototype-note">{copy.studioRouterNote}</p>
      </GenerationBody>
    </div>
  );
}

const HARYAI_RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];

function HaryAIInspector({ copy, plugins }) {
  const [apiKey, setApiKey] = useState("");
  const [mode, setMode] = useState("text-to-video");
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState(null);
  const [modelId, setModelId] = useState("");
  const [resolution, setResolution] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("5");
  const connection = plugins.connections.haryai;
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-mint"><FilmStrip size={28} weight="duotone" /></span>
        <h2>HaryAI</h2><p>{copy.haryaiDescription}</p>
        <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.haryaiApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <button type="button" className="plugin-button primary wide" disabled={busy || !apiKey.trim()} onClick={() => plugins.connectHaryAI(apiKey).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.haryaiConnect}</button>
        <a className="plugin-button secondary wide" style={{ marginTop: 8, textDecoration: "none" }} href="https://haryai.com/en/dashboard" target="_blank" rel="noreferrer"><ArrowSquareOut size={17} />{copy.haryaiGetKey}</a>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.haryaiNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getHaryAIError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  const fromImage = mode === "image-to-video";
  const models = connection.models;
  const model = models.find((item) => item.id === modelId) || models[0];
  // Models differ, so a choice the current model lacks falls back to its first.
  const pick = (value, options = []) => (options.includes(value) ? value : options[0]);
  const settings = { model: model?.id, resolution: pick(resolution, model?.resolutions), ratio, duration: pick(duration, model?.durations) };
  const running = ["queued", "running"].includes(plugins.job.state);
  const ownJob = plugins.job.providerId === "haryai";
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>HaryAI</strong></span><button type="button" onClick={() => { setApiKey(""); plugins.disconnectHaryAI(); }}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-video", copy.textVideo], ["image-to-video", copy.haryaiImageVideo]]}>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={2000} /><small>{prompt.length}/2000</small></label>
        {fromImage ? <label className="plugin-field plugin-file-field"><span>{copy.haryaiFirstFrame}</span><input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} /><em>{image?.name || copy.chooseImage}</em></label> : null}
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.model}</span><select value={settings.model} onChange={(event) => setModelId(event.target.value)}>{models.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label className="plugin-field"><span>{copy.haryaiResolution}</span><select value={settings.resolution} onChange={(event) => setResolution(event.target.value)}>{model?.resolutions.map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <div className="plugin-field-row">{fromImage ? null : <label className="plugin-field"><span>{copy.ratio}</span><select value={settings.ratio} onChange={(event) => setRatio(event.target.value)}>{HARYAI_RATIOS.map((item) => <option key={item}>{item}</option>)}</select></label>}<label className="plugin-field"><span>{copy.duration}</span><select value={settings.duration} onChange={(event) => setDuration(event.target.value)}>{model?.durations.map((item) => <option key={item} value={item}>{item}s</option>)}</select></label></div>
        {ownJob ? <JobStatus copy={copy} plugins={plugins} errorMessage={getHaryAIError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || !model || (fromImage && !image) || running} onClick={() => plugins.generateWithHaryAI({ mode, prompt, image, ...settings })}>{running && ownJob ? <SpinnerGap className="spin" size={18} /> : <FilmStrip size={18} weight="fill" />}{running && ownJob ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.haryaiNote}</p>
      </GenerationBody>
    </div>
  );
}

function WanInspector({ copy, plugins }) {
  const [mode, setMode] = useState("text-to-video");
  const [apiKey, setApiKey] = useState("");
  const [region, setRegion] = useState(WAN_DEFAULT_REGION);
  const regionName = id => copy.wanRegions[WAN_REGION_IDS.indexOf(id)] || id;
  const [workspaceId, setWorkspaceId] = useState("");
  const [model, setModel] = useState(WAN_DEFAULT_MODEL);
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState("9:16");
  const [resolution, setResolution] = useState("720P");
  const [duration, setDuration] = useState("5");
  const [audio, setAudio] = useState(true);
  const connection = plugins.connections.wan;
  const running = plugins.job.providerId === "wan" && ["queued", "running"].includes(plugins.job.state);
  const spec = WAN_MODELS[model];
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-orange"><FilmReel size={28} weight="duotone" /></span>
        <h2>Wan (Alibaba)</h2><p>{copy.wanDescription}</p>
        <PluginCapabilities copy={copy} provider={plugins.selectedPluginId} />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.wanApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <div className="plugin-field-row">
          <label className="plugin-field"><span>{copy.wanRegion}</span><select value={region} onChange={(event) => setRegion(event.target.value)}>{WAN_REGION_IDS.map((id) => <option key={id} value={id}>{regionName(id)}</option>)}</select></label>
          <label className="plugin-field"><span>{copy.wanWorkspace}</span><input value={workspaceId} onChange={(event) => setWorkspaceId(event.target.value)} placeholder="ws-…" autoComplete="off" spellCheck={false} /></label>
        </div>
        <button type="button" className="plugin-button primary wide" disabled={busy || !apiKey.trim()} onClick={() => plugins.connectWan({ apiKey, region, workspaceId }).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.wanConnect}</button>
        <a className="plugin-button secondary wide" style={{ marginTop: 8, textDecoration: "none" }} href="https://modelstudio.console.alibabacloud.com/" target="_blank" rel="noreferrer"><ArrowSquareOut size={17} />{copy.wanGetKey}</a>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.wanNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getWanError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  const durations = [...new Set([2, 5, 10, 15, 20, 30].filter((value) => value >= spec.minDuration && value <= spec.maxDuration))];
  return (
    <div className="plugin-generator">
      <div className="plugin-connected-banner"><span><CheckCircle size={18} weight="fill" /><strong>Wan · {regionName(connection.region)}</strong></span><button type="button" onClick={() => { setApiKey(""); plugins.disconnectWan(); }}>{copy.disconnect}</button></div>
      <GenerationBody {...{ copy, plugins, mode, setMode, prompt, setPrompt }} modes={[["text-to-video", copy.textVideo]]}>
        <label className="plugin-field"><span>{copy.model}</span><select value={model} onChange={(event) => { const next = event.target.value; setModel(next); if (!WAN_MODELS[next].ratios.includes(ratio)) setRatio("16:9"); if (!WAN_MODELS[next].resolutions.includes(resolution)) setResolution("720P"); if (Number(duration) > WAN_MODELS[next].maxDuration) setDuration("5"); }}>{Object.entries(WAN_MODELS).map(([id, item]) => <option key={id} value={id}>{item.label}</option>)}</select></label>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={5000} /><small>{prompt.length}/5000</small></label>
        <div className="plugin-field-row">
          <label className="plugin-field"><span>{copy.ratio}</span><select value={ratio} onChange={(event) => setRatio(event.target.value)}>{spec.ratios.filter((item) => item !== "adaptive").map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="plugin-field"><span>{copy.wanResolution}</span><select value={resolution} onChange={(event) => setResolution(event.target.value)}>{spec.resolutions.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="plugin-field"><span>{copy.duration}</span><select value={duration} onChange={(event) => setDuration(event.target.value)}>{durations.map((value) => <option key={value} value={String(value)}>{value}s</option>)}</select></label>
        </div>
        {spec.imageToVideo ? <label className="plugin-reference-audio"><input type="checkbox" checked={audio} onChange={(event) => setAudio(event.target.checked)} /><span>{copy.wanAudio}</span></label> : null}
        {plugins.job.providerId === "wan" ? <JobStatus copy={copy} plugins={plugins} errorMessage={getWanError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || running} onClick={() => plugins.generateWithWan({ model, prompt, ratio, resolution, duration: Number(duration), audio })}>{running ? <SpinnerGap className="spin" size={18} /> : <FilmReel size={18} weight="fill" />}{running ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.wanNote}</p>
      </GenerationBody>
    </div>
  );
}

const LITELLM_IMAGE_RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4"];
const LITELLM_VIDEO_RATIOS = ["16:9", "9:16"];

function LiteLLMInspector({ copy, plugins }) {
  const connection = plugins.connections.litellm;
  const [endpoint, setEndpoint] = useState(connection.endpoint);
  const [apiKey, setApiKey] = useState("");
  const [mode, setMode] = useState("text-to-image");
  const [model, setModel] = useState("");
  const [prompt, setPrompt] = useState("");
  const [ratio, setRatio] = useState("16:9");
  const [duration, setDuration] = useState("4");
  const running = plugins.job.providerId === "litellm" && ["queued", "running"].includes(plugins.job.state);
  if (connection.state !== "connected") {
    const busy = connection.state === "connecting";
    return (
      <div className="plugin-connect-view">
        <span className="plugin-brand-mark large is-violet"><ArrowsSplit size={28} weight="duotone" /></span>
        <h2>LiteLLM</h2><p>{copy.litellmDescription}</p>
        <PluginCapabilities copy={copy} provider="litellm" />
        <label className="plugin-field plugin-local-endpoint"><span>{copy.litellmEndpoint}</span><input value={endpoint} onChange={(event) => setEndpoint(event.target.value)} placeholder={connection.endpoint} spellCheck={false} /></label>
        <label className="plugin-field plugin-local-endpoint"><span>{copy.litellmApiKey}</span><input type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" spellCheck={false} /></label>
        <button type="button" className="plugin-button primary wide" disabled={busy} onClick={() => plugins.connectLiteLLM(endpoint, apiKey).catch(() => {})}>{busy ? <SpinnerGap className="spin" size={17} /> : <LinkSimple size={17} />}{copy.litellmConnect}</button>
        <div className="plugin-secure-note"><ShieldCheck size={17} weight="duotone" /><span>{copy.litellmNote}</span></div>
        {connection.error ? <p className="plugin-error">{copy.connectionError}: {getLiteLLMError(copy, connection.errorCode, connection.error)}</p> : null}
      </div>
    );
  }
  const imageModels = connection.imageModels || [];
  const videoModels = connection.videoModels || [];
  const activeMode = (mode === "text-to-video" ? videoModels : imageModels).length ? mode : imageModels.length ? "text-to-image" : "text-to-video";
  const isVideo = activeMode === "text-to-video";
  const models = isVideo ? videoModels : imageModels;
  const activeModel = models.includes(model) ? model : models[0];
  const ratios = isVideo ? LITELLM_VIDEO_RATIOS : LITELLM_IMAGE_RATIOS;
  const activeRatio = ratios.includes(ratio) ? ratio : ratios[0];
  return (
    <div className="plugin-generator">
      <LocalConnectedBanner copy={copy} name="LiteLLM" endpoint={connection.endpoint} onDisconnect={() => { setApiKey(""); plugins.disconnectLiteLLM(); }} />
      <GenerationBody {...{ copy, plugins, prompt, setPrompt }} mode={activeMode} setMode={setMode} modes={[imageModels.length ? ["text-to-image", copy.textImage] : null, videoModels.length ? ["text-to-video", copy.textVideo] : null].filter(Boolean)}>
        <label className="plugin-field"><span>{copy.model}</span><select value={activeModel} onChange={(event) => setModel(event.target.value)}>{models.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="plugin-field"><span>{copy.prompt}</span><textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={copy.placeholder} maxLength={2000} /><small>{prompt.length}/2000</small></label>
        <div className="plugin-field-row"><label className="plugin-field"><span>{copy.ratio}</span><select value={activeRatio} onChange={(event) => setRatio(event.target.value)}>{ratios.map((item) => <option key={item}>{item}</option>)}</select></label>{isVideo ? <label className="plugin-field"><span>{copy.duration}</span><select value={duration} onChange={(event) => setDuration(event.target.value)}><option value="4">4s</option><option value="8">8s</option></select></label> : null}</div>
        {plugins.job.providerId === "litellm" ? <JobStatus copy={copy} plugins={plugins} errorMessage={getLiteLLMError(copy, plugins.job.errorCode, plugins.job.message)} /> : null}
        <button type="button" className="plugin-button primary wide generation" disabled={!prompt.trim() || running} onClick={() => plugins.generateWithLiteLLM({ mode: activeMode, model: activeModel, prompt, ratio: activeRatio, duration: Number(duration) })}>{running ? <SpinnerGap className="spin" size={18} /> : <ArrowsSplit size={18} weight="fill" />}{running ? copy.generating : copy.generate}</button>
        <p className="plugin-prototype-note">{copy.litellmNote}</p>
      </GenerationBody>
    </div>
  );
}

export function PluginInspector({ language, plugins }) {
  const copy = getCopy(language);
  const Inspector = {
    puter: PuterInspector,
    imagineart: ImagineArtInspector,
    atlascloud: AtlasCloudInspector,
    magichour: MagicHourInspector,
    martllm: MartLLMInspector,
    litellm: LiteLLMInspector,
    loopling: LooplingInspector,
    studiorouter: StudioRouterInspector,
    haryai: HaryAIInspector,
    wan: WanInspector,
    comfyui: ComfyUIInspector,
    webui: WebUIInspector,
  }[plugins.selectedPluginId] || PuterInspector;
  return <Inspector copy={copy} plugins={plugins} />;
}

// eslint-disable-next-line react-refresh/only-export-components
export function getPluginCopy(language) {
  return getCopy(language);
}
