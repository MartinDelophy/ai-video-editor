# Timeline Studio — Trình chỉnh sửa video AI trên trình duyệt

[English](README.md) | [中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Português](README.pt-BR.md) | [ไทย](README.th.md) | **Tiếng Việt** | [Русский](README.ru.md) | [العربية](README.ar.md) | [Bahasa Indonesia](README.id.md) | [Italiano](README.it.md)

[![skills.sh](https://skills.sh/b/MartinDelophy/ai-video-editor)](https://skills.sh/MartinDelophy/ai-video-editor)
[![Xem tất cả những người đóng góp](https://img.shields.io/github/contributors/MartinDelophy/ai-video-editor?style=flat-square)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.vi.md) [![LINUX DO](https://shorturl.at/ggSqS)](https://linux.do)

❤️ [Tài trợ cho Timeline Studio](SPONSORS.md)

## Sáng tạo cùng Anna

Phiên bản Anna kết hợp hỗ trợ dựng bằng AI và khả năng tiếp tục dự án:

- Mô tả yêu cầu dựng cho Anna, xem xét kế hoạch dựa trên yêu cầu và siêu dữ liệu của tư liệu, rồi áp dụng việc sắp xếp clip và cắt video đơn giản ở tốc độ 1× được hỗ trợ.
- Dự án và tư liệu tự động lưu vào đám mây Anna, có thể tiếp tục trên trình duyệt khác với cùng tài khoản. Bạn cũng có thể lưu các bản khôi phục dự án cục bộ.
- Tinh chỉnh trên dòng thời gian đa rãnh có thể chỉnh sửa, thêm giọng đọc AI và phụ đề thủ công, rồi xuất MP4 bằng bộ mã hóa có sẵn trong trình duyệt.

Đây là bản xem trước dành cho máy tính. Bước lập kế hoạch không phân tích hình ảnh hay âm thanh; tính năng AI cục bộ phụ thuộc vào khả năng của môi trường Anna.

→ [Trải nghiệm Timeline Studio trên Anna](https://anna.partners/store/@martindelophy/timeline-studio)

## Sử dụng công nghệ tổng hợp sâu có trách nhiệm

Công cụ này sử dụng công nghệ tổng hợp sâu và chỉ dành cho mục đích nghiên cứu kỹ thuật và học tập.

Người dùng phải bảo đảm rằng:

- chỉ sử dụng hình ảnh hoặc video khuôn mặt của chính mình, hoặc của người đã cấp phép hợp pháp;
- không tạo hoặc phát tán nội dung bất hợp pháp, xâm phạm quyền, sai sự thật hoặc gây hiểu lầm;
- không trình bày nội dung được tạo ra như hình ảnh có thật và không mạo danh người khác khi chưa có sự đồng ý.

Người dùng tự chịu mọi trách nhiệm pháp lý phát sinh từ việc vi phạm các yêu cầu này.

## Cập nhật dự án

- **2026-12-30** — [v1.2.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.2.0) cho phép điều chỉnh không gian làm việc trên máy tính. Kéo đường phân cách để đổi chiều rộng các bảng hoặc chiều cao dòng thời gian. Nhấp đúp để khôi phục vị trí mặc định.
  - Các danh mục vẫn hiển thị khi bạn cuộn danh sách nhãn dán. Dùng phím mũi tên để chuyển thẻ. Khi bật chế độ giảm chuyển động, hiệu ứng gợn sóng trên công cụ đang chọn và nút xem trước sẽ tắt.
  - Kết nối proxy LiteLLM của bạn để tạo ảnh và video. Giọng Hojo giữ nguyên khoảng số và dấu nháy đơn cong trong tiếng Anh.
- **2026-12-29** — Kết nối HaryAI bằng khóa API của bạn để tạo video từ văn bản hoặc hình ảnh. Studio Router hỗ trợ tạo cả hình ảnh và video. Tám plugin đám mây hỗ trợ [video tham chiếu](docs/video-reference.md) để mô phỏng chuyển động của máy quay hoặc nhân vật. Puter cho phép chỉnh sửa video và ComfyUI có thể tải video vào quy trình.
  - [Bố cục thông minh](docs/smart-framing.md) có bốn thiết lập cho nói, nhảy, phỏng vấn và thể thao. Máy quay bám theo người và mở rộng khung khi cử động lớn. Nhấn vào cảnh báo để chỉnh khung hình chính. Bản xem trước khi che đối tượng vẫn hiển thị trong lúc kéo thanh thời gian.
  - Trong **Che theo chuyển động**, hãy tìm khuôn mặt hoặc khoanh biển số, tin nhắn. Lớp khảm, làm mờ hoặc màu đặc sẽ bám theo đối tượng ngay trên thiết bị. Khi mất dấu, toàn bộ khung hình của đoạn sẽ được che. Khoanh lại và kiểm tra video đã xuất trước khi chia sẻ.
- **2026-12-28** — Luồng quang học giúp nhân vật chớp mắt và cử động môi mượt hơn. Trình biên tập tự thử lại khi WebGPU bị gián đoạn. Ở chế độ “Chất lượng cao”, sau khi tải lại trang, bạn có thể tiếp tục tạo video trên cùng trình duyệt với các tệp và thiết lập ban đầu.
  - Ba hiệu ứng mới chuyển động theo khuôn mặt — Bướm thủy tinh, Vương miện trăng và Kính viễn tưởng.
  - Bạn có thể tạo video từ văn bản hoặc hình ảnh bằng loopling. Phụ đề WebVTT nhập vào hiển thị đúng dấu ngoặc kép và các ký tự được mã hóa bằng tham chiếu số.
- **2026-12-27** — Khi mạng gặp sự cố tạm thời, các tiện ích tạo nội dung sẽ thử lại bước kiểm tra trạng thái hoặc tải tệp mà không gửi yêu cầu tạo mới.
- **2026-12-24** — Đã hỗ trợ MartLLM. Khi chia đoạn lời thuyết minh, trình biên tập giữ nguyên các mốc giờ và tỉ lệ trong cùng một đoạn, đồng thời xử lý đúng dấu nháy đơn cong và dấu gạch ngang trong tiếng Anh.
- **2026-12-22** — Đã hỗ trợ ImagineArt, Atlas Cloud và Magic Hour. Trò chuyện với Claude hỗ trợ 13 ngôn ngữ và chỉ xuất hiện khi kết nối được với máy chủ đã cấu hình. Khi xuất video, phụ đề chuyển đúng khung hình tại điểm cắt.
- **2026-12-21** — [v1.1.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.1.0) bổ sung tính năng tự lưu trong trình duyệt, tìm và thay thế trên toàn bộ phụ đề, nhập và xuất chương bằng mốc thời gian YouTube hoặc WebVTT.

[Các commit mới nhất trên nhánh main](https://github.com/MartinDelophy/ai-video-editor/commits/main/)

<details>
<summary>Các bản cập nhật trước</summary>

- **2026-11-13** — Khi nhập video, hình thu nhỏ trên dòng thời gian được trích xuất theo lô. Bản xem trước phản hồi nhanh hơn khi kéo đầu phát và giữ nguyên thời điểm của các khung hình. Giảm tính toán lặp lại khi kéo đầu phát, nhất là trong dự án có nhiều clip.
- **2026-11-10** — Thư viện tư liệu có 120 hiệu ứng âm thanh để tìm kiếm, nghe thử và thêm vào dòng thời gian. Hiệu ứng và nhạc dùng chung một đường cong. Kéo phần giữa để chỉnh âm lượng và kéo hai điểm để chỉnh thời lượng tăng hoặc giảm dần. Mẫu Vòng xoáy ký ức thêm hiệu ứng âm thanh ở các nhịp chính. Khi kéo nhiều clip đã chọn, đường căn chỉnh sẽ xuất hiện và cả nhóm bắt dính mà vẫn giữ nguyên khoảng cách giữa các clip.
- **2026-11-09** — Thêm hai mẫu cắt theo nhịp có thể chỉnh sửa. Mẫu phối cảnh 3D có bốn dải mở khép và 16 thẻ hình trong hình có thể thay riêng. Vòng xoáy ký ức ghép ảnh hoặc khung hình từ 48 ô thành đường hầm kính màu trước khi chiếu từng cảnh đầy đủ. Bánh xe màu trên máy tính có dạng sóng RGB để kiểm tra mức SDR sau khi chỉnh màu. Xuất 4K ngoại tuyến tải tư liệu khi cần và giảm áp lực bộ nhớ khi ghi tệp MP4 và MOV lớn.
- **2026-11-08** — Trong hộp thoại thay thế đoạn, kéo hai tay nắm để chỉnh riêng điểm đầu và điểm cuối, hoặc kéo vùng đã chọn để dời cả đoạn mà vẫn giữ nguyên thời lượng và tốc độ phát. Biểu tượng đóng nằm giữa nút trên máy tính và điện thoại. Bảng thuộc tính hiển thị đoạn đã chọn trên dòng thời gian hoặc trong bản xem trước. Phần cài đặt hình trong hình dùng hết chiều cao còn lại và có thể cuộn. Bản xem trước viền sáng đoạn hình đã chọn, còn hình thoi đánh dấu các khung hình chính. Tên rãnh kỹ xảo nằm gọn trong cột và hiệu ứng xem trước được xử lý nhẹ hơn khi kéo đầu phát. Thêm mẫu vuông Bài xoay theo nhịp với mở đầu neon, mười đoạn có thể thay và nhạc khớp BPM. Kéo hình thoi trên đoạn hình hoặc hình trong hình để đổi thời điểm khung hình chính. Mỗi chất bài xoay có thể dùng ảnh hoặc video riêng. Thêm bốn mẫu chỉnh sửa được: mở đầu bảy ô, phim neon, gợn sóng đồng tâm và mặt nạ so le. WebMCP hỗ trợ xem trước và nối mẫu theo nhịp, kiểm tra hiệu ứng trên dòng thời gian và đặt chuyển cảnh bằng mặt nạ. Timeline Studio Skill đã có hướng dẫn.
- **2026-11-07** — Thêm mục Mẫu dựng sau Hiệu ứng đặc biệt. Dùng ảnh, video và nhạc tùy chọn trong mẫu ba khung, rồi chỉnh nhịp trước khi thêm vào dòng thời gian có thể chỉnh sửa. Xem trước lưới tram và nhiều khung mượt hơn. Cài đặt mẫu nằm ở bảng bên phải và nhạc tích hợp bám theo BPM. Nhấp chuột phải vào clip chính hoặc clip hình trong hình để thay bằng một đoạn nguồn đã chọn mà vẫn giữ vị trí và thời lượng. Bản xem trước giải mã sớm cảnh kế tiếp và các clip hình trong hình sắp xuất hiện để chuyển cảnh mượt hơn. Hộp thoại thay clip hiển thị hình thu nhỏ, thanh cuộn ngang khi có hơn bốn tư liệu và tốc độ cần thiết để khớp đoạn nguồn đã chọn.

</details>

Xem [Roadmap](ROADMAP.md) cho công việc dự kiến, [Releases](https://github.com/MartinDelophy/ai-video-editor/releases) cho thay đổi đã phát hành và [Issues](https://github.com/MartinDelophy/ai-video-editor/issues) cho nhiệm vụ và lỗi.

## Có thể tạo ra những gì?

Khám phá các ví dụ trước/sau có thể tái lập và công thức biên tập:

→ [AI Video Editing Skills Handbook](https://github.com/MartinDelophy/timeline-studio-handbook)

<p align="center">
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/daily?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/weekly?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
</p>

Timeline Studio là trình chỉnh sửa video AI ưu tiên xử lý cục bộ và chạy trong trình duyệt. Ứng dụng kết hợp dòng thời gian nhiều rãnh kiểu CapCut với lồng tiếng AI, phụ đề tự động, công cụ thị giác, avatar biết nói và quy trình xuất ngoại tuyến xác định.

[Mở trình chỉnh sửa](https://video-editor.ai-creator.top/) · [Xem bản demo](https://youtu.be/LMbinQvsBzU) · [Hugging Face Space](https://huggingface.co/spaces/haixin/timeline-studio)

![Trình chỉnh sửa Timeline Studio](docs/screenshots/editor-timeline.png)

## Tính năng chính

- Lồng tiếng đa ngôn ngữ với Piper/VITS ONNX và Kokoro 82M.
- Tạo nhạc AI cục bộ bằng Stable Audio 3 Small Q4 ONNX qua WebGPU, hỗ trợ dịch lời nhắc tự do, các lựa chọn 30/60/90/120 giây, lặp nhạc dài theo phân tích dạng sóng, bộ nhớ đệm mô hình bền vững và tự động thêm vào Tài nguyên của tôi.
- Phụ đề tự động bằng Whisper small q8 ONNX.
- Căn khung thông minh với YOLOS tiny và MODNet.
- Tách giọng hát/nhạc và tạo avatar bằng JoyVASA cùng LivePortrait.
- Chỉnh sửa nhiều rãnh với lớp phủ, mặt nạ, bộ lọc, hoạt ảnh và khung hình chính.
- Xuất MP4/WebM trong trình duyệt bằng WebCodecs và trộn âm thanh.
- PWA có thể cài đặt, bộ nhớ đệm mô hình cục bộ và dự án `.timeline`.

## Bản demo lồng tiếng AI

https://github.com/user-attachments/assets/304a744e-d620-4380-9c17-19af3726f5a4

## Agent Skill

Kho mã này bao gồm Agent Skill [`edit-timeline-studio`](skills/edit-timeline-studio/SKILL.md) để lập kế hoạch, thực hiện và xác minh các dòng thời gian video có thể tiếp tục chỉnh sửa. Cài đặt bằng GitHub CLI 2.90.0 trở lên.

Cài đặt qua [skills.sh](https://skills.sh/MartinDelophy/ai-video-editor) yêu cầu Node.js 22.20.0 trở lên.

```bash
npx skills add MartinDelophy/ai-video-editor --skill edit-timeline-studio
```

```bash
# Claude Code
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent claude-code --scope user

# Codex
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent codex --scope user
```

Thêm `--pin v1.0.8` để cài bản phát hành đã được kiểm chứng thay vì luôn theo bản mới nhất. Có thể xem trước nội dung bằng `gh skill preview MartinDelophy/ai-video-editor edit-timeline-studio`.

## Lộ trình

- **Hiện tại:** củng cố quy trình xuất ngoại tuyến xác định, tăng độ tin cậy của dòng thời gian và mở rộng kiểm thử đầu-cuối trong trình duyệt.
- **Tiếp theo:** mở rộng tính tương đương giữa kết xuất headless và trình duyệt, các lệnh WebMCP có thể xem xét và việc chia sẻ mẫu dự án.
- **Sau này:** bổ sung quy trình đánh giá cộng tác, giao diện tiện ích mở rộng và thêm các mô hình AI được xác minh cục bộ.

Các ưu tiên được thảo luận tại [GitHub Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions).

## Cần sự đóng góp

Chúng tôi hoan nghênh đóng góp về phương tiện trong trình duyệt, WebCodecs, WebGPU/ONNX, UX dòng thời gian, bản địa hóa, kiểm thử và tài liệu. Hãy báo lỗi có thể tái hiện trong [Issues](https://github.com/MartinDelophy/ai-video-editor/issues), chia sẻ ý tưởng tại [Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions), hoặc gửi các bản sửa lỗi, kiểm thử, bản dịch và ví dụ có phạm vi rõ ràng. Xem chi tiết trong [Hướng dẫn đóng góp bằng tiếng Việt](CONTRIBUTING.vi.md).

## Khởi động nhanh

Yêu cầu Node.js 20+ và trình duyệt Chromium hiện đại. Khuyến nghị WebGPU.

```bash
git clone https://github.com/MartinDelophy/ai-video-editor.git
cd ai-video-editor
npm install
npm run dev
```

## Kiểm tra

```bash
npm run build
npm run check
```

## Hỗ trợ và phản hồi

Nếu dự án này hữu ích với bạn, hãy cân nhắc tặng dự án một ⭐ Star. Nếu gặp vấn đề, vui lòng [mở một Issue](https://github.com/MartinDelophy/ai-video-editor/issues).

Hãy tham gia [cộng đồng Discord](https://discord.gg/uq2uvUTBr) để đặt câu hỏi, chia sẻ phản hồi và kết nối với những người dùng cũng như cộng tác viên khác.

## Giấy phép

[MIT](LICENSE)

## ❤️ Cảm ơn những người đóng góp

Cảm ơn tất cả các bạn đã viết mã, sửa lỗi, cải thiện bản dịch và tài liệu, báo cáo sự cố hoặc chia sẻ ý tưởng. Nhờ các bạn, ngày càng nhiều người có thể dựng video dễ dàng với Timeline Studio.

[![Xem tất cả những người đóng góp](docs/images/contributors.svg)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)

[Xem tất cả những người đóng góp](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors) · [Cách đóng góp](CONTRIBUTING.vi.md)

## Star History

<a href="https://www.star-history.com/?repos=MartinDelophy/ai-video-editor">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
    <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
  </picture>
</a>
