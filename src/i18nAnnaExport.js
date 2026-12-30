const labels = {
    zh: {
      title: "导出",
      all: "导出全部",
      selected: "导出选中片段",
      range: "导出指定范围",
      start: "开始（秒）",
      end: "结束（秒）",
      confirm: "开始导出",
      ready: "准备导出：{start}–{end} 秒",
      invalid: "范围无效，请检查开始和结束时间。"
    },
    en: {
      title: "Export",
      all: "Export all",
      selected: "Export selected clip",
      range: "Export range",
      start: "Start (s)",
      end: "End (s)",
      confirm: "Start export",
      ready: "Ready to export: {start}–{end} s",
      invalid: "Invalid range. Check the start and end times."
    },
    ja: {
      title: "書き出し",
      all: "全体を書き出す",
      selected: "選択クリップを書き出す",
      range: "範囲を書き出す",
      start: "開始（秒）",
      end: "終了（秒）",
      confirm: "書き出し開始",
      ready: "書き出し範囲：{start}–{end} 秒",
      invalid: "開始・終了時刻を確認してください。"
    },
    ko: {
      title: "내보내기",
      all: "전체 내보내기",
      selected: "선택 클립 내보내기",
      range: "구간 내보내기",
      start: "시작(초)",
      end: "끝(초)",
      confirm: "내보내기 시작",
      ready: "내보낼 구간: {start}–{end}초",
      invalid: "시작과 종료 시간을 확인하세요."
    },
    es: {
      title: "Exportar",
      all: "Exportar todo",
      selected: "Exportar clip seleccionado",
      range: "Exportar intervalo",
      start: "Inicio (s)",
      end: "Fin (s)",
      confirm: "Iniciar exportación",
      ready: "Listo para exportar: {start}–{end} s",
      invalid: "Intervalo no válido. Revisa el inicio y el fin."
    },
    fr: {
      title: "Exporter",
      all: "Tout exporter",
      selected: "Exporter le clip sélectionné",
      range: "Exporter une plage",
      start: "Début (s)",
      end: "Fin (s)",
      confirm: "Lancer l’export",
      ready: "Prêt à exporter : {start}–{end} s",
      invalid: "Plage invalide. Vérifiez le début et la fin."
    },
    de: {
      title: "Exportieren",
      all: "Alles exportieren",
      selected: "Ausgewählten Clip exportieren",
      range: "Bereich exportieren",
      start: "Start (s)",
      end: "Ende (s)",
      confirm: "Export starten",
      ready: "Exportbereit: {start}–{end} s",
      invalid: "Ungültiger Bereich. Start und Ende prüfen."
    },
    pt: {
      title: "Exportar",
      all: "Exportar tudo",
      selected: "Exportar clipe selecionado",
      range: "Exportar intervalo",
      start: "Início (s)",
      end: "Fim (s)",
      confirm: "Iniciar exportação",
      ready: "Pronto para exportar: {start}–{end} s",
      invalid: "Intervalo inválido. Verifique o início e o fim."
    },
    th: {
      title: "ส่งออก",
      all: "ส่งออกทั้งหมด",
      selected: "ส่งออกคลิปที่เลือก",
      range: "ส่งออกช่วงเวลา",
      start: "เริ่ม (วินาที)",
      end: "สิ้นสุด (วินาที)",
      confirm: "เริ่มส่งออก",
      ready: "พร้อมส่งออก: {start}–{end} วินาที",
      invalid: "ช่วงเวลาไม่ถูกต้อง โปรดตรวจสอบเวลาเริ่มและสิ้นสุด"
    },
    vi: {
      title: "Xuất",
      all: "Xuất toàn bộ",
      selected: "Xuất đoạn đã chọn",
      range: "Xuất khoảng thời gian",
      start: "Bắt đầu (giây)",
      end: "Kết thúc (giây)",
      confirm: "Bắt đầu xuất",
      ready: "Sẵn sàng xuất: {start}–{end} giây",
      invalid: "Khoảng không hợp lệ. Kiểm tra thời gian bắt đầu và kết thúc."
    },
    ru: {
      title: "Экспорт",
      all: "Экспортировать всё",
      selected: "Экспортировать выбранный клип",
      range: "Экспорт диапазона",
      start: "Начало (с)",
      end: "Конец (с)",
      confirm: "Начать экспорт",
      ready: "Готово к экспорту: {start}–{end} с",
      invalid: "Неверный диапазон. Проверьте начало и конец."
    },
    it: {
      title: "Esporta",
      all: "Esporta tutto",
      selected: "Esporta clip selezionata",
      range: "Esporta intervallo",
      start: "Inizio (s)",
      end: "Fine (s)",
      confirm: "Avvia esportazione",
      ready: "Pronto per esportare: {start}–{end} s",
      invalid: "Intervallo non valido. Controlla inizio e fine."
    },
    id: {
      title: "Ekspor",
      all: "Ekspor semua",
      selected: "Ekspor klip terpilih",
      range: "Ekspor rentang",
      start: "Mulai (d)",
      end: "Akhir (d)",
      confirm: "Mulai ekspor",
      ready: "Siap mengekspor: {start}–{end} d",
      invalid: "Rentang tidak valid. Periksa waktu mulai dan akhir."
    }
  };

export function annaExportCopy(language) {
  return labels[language] || labels.en;
}
