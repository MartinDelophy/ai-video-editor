const keys = [
  "captionFindReplace", "captionFindLabel", "captionFindClear", "captionReplaceLabel", "captionFindMatchCase", "captionFindSummary",
  "captionFindNoMatches", "captionReplaceAll", "captionReplaceComplete", "captionReplaceLocked",
];
const rows = {
  zh: ["查找和替换", "在字幕中查找", "清除查找", "替换为", "区分大小写", "{captions} 条字幕中有 {count} 处匹配", "没有匹配的字幕", "全部替换", "已在 {captions} 条字幕中替换 {count} 处", "字幕轨已锁定，解锁后才能替换"],
  en: ["Find and replace", "Find in captions", "Clear search", "Replace with", "Match case", "{count} matches in {captions} captions", "No captions match", "Replace all", "Replaced {count} matches in {captions} captions", "Unlock the caption track to replace text"],
  ja: ["検索と置換", "字幕内を検索", "検索をクリア", "置換後", "大文字と小文字を区別", "{captions}件の字幕に{count}件一致", "一致する字幕はありません", "すべて置換", "{captions}件の字幕で{count}件を置換しました", "字幕トラックのロックを解除すると置換できます"],
  ko: ["찾기 및 바꾸기", "자막에서 찾기", "검색 지우기", "바꿀 내용", "대소문자 구분", "자막 {captions}개에서 {count}개 일치", "일치하는 자막이 없습니다", "모두 바꾸기", "자막 {captions}개에서 {count}개를 바꿨습니다", "자막 트랙 잠금을 해제해야 바꿀 수 있습니다"],
  es: ["Buscar y reemplazar", "Buscar en los subtítulos", "Borrar búsqueda", "Reemplazar por", "Distinguir mayúsculas", "{count} coincidencias en {captions} subtítulos", "Ningún subtítulo coincide", "Reemplazar todo", "Se reemplazaron {count} coincidencias en {captions} subtítulos", "Desbloquea la pista de subtítulos para reemplazar texto"],
  fr: ["Rechercher et remplacer", "Rechercher dans les sous-titres", "Effacer la recherche", "Remplacer par", "Respecter la casse", "{count} occurrences dans {captions} sous-titres", "Aucun sous-titre ne correspond", "Tout remplacer", "{count} occurrences remplacées dans {captions} sous-titres", "Déverrouillez la piste de sous-titres pour remplacer du texte"],
  de: ["Suchen und ersetzen", "In Untertiteln suchen", "Suche löschen", "Ersetzen durch", "Groß-/Kleinschreibung beachten", "{count} Treffer in {captions} Untertiteln", "Keine passenden Untertitel", "Alle ersetzen", "{count} Treffer in {captions} Untertiteln ersetzt", "Untertitelspur entsperren, um Text zu ersetzen"],
  pt: ["Localizar e substituir", "Localizar nas legendas", "Limpar busca", "Substituir por", "Diferenciar maiúsculas", "{count} ocorrências em {captions} legendas", "Nenhuma legenda corresponde", "Substituir tudo", "{count} ocorrências substituídas em {captions} legendas", "Desbloqueie a faixa de legendas para substituir o texto"],
  th: ["ค้นหาและแทนที่", "ค้นหาในคำบรรยาย", "ล้างการค้นหา", "แทนที่ด้วย", "ตรงตามตัวพิมพ์เล็ก-ใหญ่", "พบ {count} รายการใน {captions} คำบรรยาย", "ไม่มีคำบรรยายที่ตรงกัน", "แทนที่ทั้งหมด", "แทนที่ {count} รายการใน {captions} คำบรรยายแล้ว", "ปลดล็อกแทร็กคำบรรยายเพื่อแทนที่ข้อความ"],
  vi: ["Tìm và thay thế", "Tìm trong phụ đề", "Xóa tìm kiếm", "Thay bằng", "Phân biệt hoa thường", "{count} kết quả trong {captions} phụ đề", "Không có phụ đề nào khớp", "Thay thế tất cả", "Đã thay {count} kết quả trong {captions} phụ đề", "Mở khóa rãnh phụ đề để thay thế văn bản"],
  ru: ["Найти и заменить", "Найти в субтитрах", "Очистить поиск", "Заменить на", "Учитывать регистр", "Совпадений: {count}, субтитров: {captions}", "Нет подходящих субтитров", "Заменить все", "Заменено совпадений: {count}, субтитров: {captions}", "Разблокируйте дорожку субтитров, чтобы заменить текст"],
  it: ["Trova e sostituisci", "Trova nei sottotitoli", "Cancella ricerca", "Sostituisci con", "Maiuscole/minuscole", "{count} corrispondenze in {captions} sottotitoli", "Nessun sottotitolo corrisponde", "Sostituisci tutto", "{count} corrispondenze sostituite in {captions} sottotitoli", "Sblocca la traccia dei sottotitoli per sostituire il testo"],
  id: ["Cari dan ganti", "Cari di takarir", "Hapus pencarian", "Ganti dengan", "Cocokkan huruf besar/kecil", "{count} kecocokan di {captions} takarir", "Tidak ada takarir yang cocok", "Ganti semua", "{count} kecocokan diganti di {captions} takarir", "Buka kunci trek takarir untuk mengganti teks"],
};

export const CAPTION_FIND_REPLACE_COPY = Object.fromEntries(Object.entries(rows).map(([language, values]) => [language,
  Object.fromEntries(keys.map((key, index) => [key, values[index]])),
]));
