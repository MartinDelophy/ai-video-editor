import { useSyncExternalStore } from "react";
import { editorAnalytics } from "../lib/editorAnalytics.js";
import "./AnalyticsConsent.css";

const copy = {
  zh: ["允许 Google Analytics 使用 Cookie 统计导入、导出和插件使用情况吗？不会发送素材、文件名或文稿。可随时在设置中更改。", "拒绝", "允许", "隐私说明"],
  en: ["Allow Google Analytics cookies to measure imports, exports and plugin use? No media, filenames or scripts are sent. Change this anytime in Settings.", "Decline", "Allow", "Privacy"],
  ja: ["Google Analytics の Cookie で読み込み、書き出し、プラグインの利用を集計してもよろしいですか？素材、ファイル名、原稿は送信しません。設定でいつでも変更できます。", "拒否", "許可", "プライバシー"],
  ko: ["Google Analytics 쿠키로 가져오기, 내보내기, 플러그인 사용을 측정할까요? 미디어, 파일 이름, 대본은 전송하지 않습니다. 설정에서 언제든지 변경할 수 있습니다.", "거부", "허용", "개인정보"],
  es: ["¿Permites cookies de Google Analytics para medir importaciones, exportaciones y uso de complementos? No se envían archivos, nombres ni guiones. Puedes cambiarlo en Ajustes.", "Rechazar", "Permitir", "Privacidad"],
  fr: ["Autoriser les cookies Google Analytics pour mesurer les imports, les exports et l’utilisation des modules ? Aucun média, nom de fichier ou texte de script n’est envoyé. Choix modifiable dans les paramètres.", "Refuser", "Autoriser", "Confidentialité"],
  de: ["Google Analytics-Cookies für Importe, Exporte und die Nutzung von Plugins zulassen? Medien, Dateinamen und Skripte werden nicht gesendet. In den Einstellungen jederzeit änderbar.", "Ablehnen", "Zulassen", "Datenschutz"],
  pt: ["Permitir cookies do Google Analytics para medir importações, exportações e uso de plugins? Não enviamos mídia, nomes de arquivos nem roteiros. Altere esta escolha nas configurações.", "Recusar", "Permitir", "Privacidade"],
  th: ["อนุญาตคุกกี้ Google Analytics เพื่อวัดการนำเข้า การส่งออก และการใช้ปลั๊กอินไหม เราไม่ส่งสื่อ ชื่อไฟล์ หรือบทพูด เปลี่ยนได้ทุกเมื่อในการตั้งค่า", "ปฏิเสธ", "อนุญาต", "ความเป็นส่วนตัว"],
  vi: ["Cho phép cookie Google Analytics đo lượt nhập, xuất và dùng tiện ích? Không gửi nội dung, tên tệp hoặc kịch bản. Bạn có thể thay đổi trong Cài đặt.", "Từ chối", "Cho phép", "Quyền riêng tư"],
  ru: ["Разрешить файлы cookie Google Analytics для статистики импорта, экспорта и использования плагинов? Медиафайлы, их названия и сценарии не передаются. Выбор можно изменить в настройках.", "Отклонить", "Разрешить", "Конфиденциальность"],
  it: ["Consentire i cookie di Google Analytics per misurare importazioni, esportazioni e uso dei plugin? Non inviamo contenuti, nomi di file o copioni. Puoi cambiare la scelta nelle impostazioni.", "Rifiuta", "Consenti", "Privacy"],
  id: ["Izinkan cookie Google Analytics untuk mengukur impor, ekspor, dan penggunaan plugin? Media, nama berkas, dan naskah tidak dikirim. Ubah pilihan di Pengaturan kapan saja.", "Tolak", "Izinkan", "Privasi"],
};

export function AnalyticsConsent({ language, settings = false, hidden = false }) {
  const status = useSyncExternalStore(editorAnalytics.subscribe, editorAnalytics.getSnapshot);
  if (hidden || status === "off" || (!settings && status !== "pending")) return null;
  const [description, decline, allow, privacy] = copy[language] || copy.en;
  const link = <a href="/privacy/#analytics" target="_blank" rel="noopener noreferrer">{privacy}</a>;

  if (settings) return (
    <div className="analytics-preference">
      <label>
        <input type="checkbox" checked={status === "granted"} onChange={(event) => editorAnalytics.choose(event.target.checked)} />
        Google Analytics
      </label>
      <small>{description} {link}</small>
    </div>
  );

  return (
    <aside className="analytics-notice" aria-label="Google Analytics">
      <p>{description} {link}</p>
      <div>
        <button type="button" onClick={() => editorAnalytics.choose(false)}>{decline}</button>
        <button type="button" onClick={() => editorAnalytics.choose(true)}>{allow}</button>
      </div>
    </aside>
  );
}
