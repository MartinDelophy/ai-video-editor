<div dir="rtl" align="right">

# Timeline Studio — محرر فيديو بالذكاء الاصطناعي في المتصفح

[English](README.md) | [中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [Español](README.es.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Português](README.pt-BR.md) | [ไทย](README.th.md) | [Tiếng Việt](README.vi.md) | [Русский](README.ru.md) | **العربية** | [Bahasa Indonesia](README.id.md) | [Italiano](README.it.md)

[![Live Demo](https://img.shields.io/badge/Live_Demo-Timeline_Studio-35ead9?style=flat-square)](https://video-editor.ai-creator.top/)
[![MIT License](https://img.shields.io/github/license/MartinDelophy/ai-video-editor?style=flat-square)](LICENSE)
[![skills.sh](https://skills.sh/b/MartinDelophy/ai-video-editor)](https://skills.sh/MartinDelophy/ai-video-editor)
[![عرض جميع المساهمين](https://img.shields.io/github/contributors/MartinDelophy/ai-video-editor?style=flat-square)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat-square)](CONTRIBUTING.md) [![LINUX DO](https://shorturl.at/ggSqS)](https://linux.do)
<a href="https://toolindex.net/tools/timeline-studio?ref=badge" target="_blank" rel="noopener">
  <img src="https://toolindex.net/badge/timeline-studio/small.svg?theme=dark" alt="Timeline Studio - Listed on Tool Index" width="130" height="30" />
</a>

❤️ [ادعم Timeline Studio](SPONSORS.md)

## إنشاء المحتوى مع Anna

جرّب إصدار Anna للمساعدة في التحرير بالذكاء الاصطناعي واستمرارية المشاريع:

- وصف عملية التحرير لـ Anna، ومراجعة خطة مبنية على موجزك وبيانات الوصف الخاصة بالمقاطع، ثم تطبيق ترتيب المقاطع المدعوم وقصّ بسيط للفيديو بسرعة 1×.
- يتم حفظ المشاريع والوسائط تلقائياً في تخزين Anna السحابي، ويمكن استئنافها بنفس حساب Anna في متصفح آخر. توفر نقاط الحفظ المحلية للمشاريع خيار استرداد إضافي.
- تحسين خط الزمن متعدد المسارات القابل للتحرير، وإضافة التعليق الصوتي بالذكاء الاصطناعي والترجمات اليدوية، وتصدير MP4 باستخدام مشفر متوفر في المتصفح.

تضع نسخة المعاينة هذه لسطح المكتب خطتها بناءً على بيانات الوصف، دون تحليل إطارات الفيديو أو الصوت؛ وتعتمد ميزات الذكاء الاصطناعي المحلية على قدرات حاوية Anna.

→ [جرّب Timeline Studio على Anna](https://anna.partners/store/@martindelophy/timeline-studio)

遇到任何问题，欢迎扫码进群交流。我们急需你的建议和反馈！

إذا واجهت أي مشاكل، امسح رمز QR للانضمام إلى مجموعة WeChat الخاصة بنا. نحتاج بشدة إلى اقتراحاتك وملاحظاتك!

<img src="docs/images/wechat-feedback-qr-2026-12-28.png" alt="رمز QR لمجموعة WeChat" width="280" />

## الاستخدام المسؤول لتقنية التركيب العميق

تستخدم هذه الأداة تقنية التركيب العميق (Deep Synthesis) وهي مخصصة حصرياً للأبحاث التقنية والتعلم.

يجب على المستخدمين التأكد من أنهم:

- لا يستخدمون إلا صور الوجوه أو مقاطع الفيديو الخاصة بهم أو بأشخاص منحوهم إذناً قانونياً؛
- لا يُنشئون ولا يوزعون أي محتوى غير قانوني، أو منتهك للحقوق، أو زائف، أو مضلل؛
- لا يقدمون المحتوى المُولَّد على أنه لقطات حقيقية، ولا ينتحلون شخصية أحد دون موافقته.

يتحمل المستخدمون وحدهم أي مسؤولية قانونية تنشأ عن مخالفة هذه المتطلبات.

## تحديثات المشروع

- **2026-12-30** — [v1.2.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.2.0) يتيح تغيير حجم مساحة العمل على سطح المكتب. اسحب الفواصل لتوسيع اللوحات أو ضبط ارتفاع المخطط الزمني. انقر نقرًا مزدوجًا على الفاصل لإعادته إلى موضعه الافتراضي.
  - تظل فئات الملصقات ظاهرة أثناء التمرير. يمكنك التنقل بين علامات التبويب بمفاتيح الأسهم. يتوقف تأثير التموج على الأداة المحددة وزر المعاينة عند تفعيل تقليل الحركة.
  - اربط خادم LiteLLM الوسيط الخاص بك لتوليد الصور والفيديو. تحافظ أصوات Hojo الآن على نطاقات الأرقام والفواصل العليا المنحنية في الإنجليزية.
- **2026-12-29** — اربط HaryAI بمفتاح API الخاص بك لإنشاء فيديو من نص أو صورة. يدعم Studio Router إنشاء الصور والفيديوهات. تدعم ثماني إضافات سحابية استخدام [فيديو مرجعي](docs/video-reference.md) لمحاكاة حركة الكاميرا أو الأشخاص. يتيح Puter تعديل الفيديو، ويمكن تحميله في سير عمل ComfyUI.
  - تضيف ميزة [التأطير الذكي](docs/smart-framing.md) إعدادات للكلام والرقص والمقابلات والرياضة. تتبع الكاميرا الشخص وتتراجع عند اتساع الحركة. انتقل من التحذيرات إلى اللقطات لضبط الإطارات المفتاحية. تظل معاينة الإخفاء ظاهرة أثناء سحب شريط الوقت، وعند إفلاته يستقر العرض على الإطار الدقيق من الفيديو الأصلي مع بقاء الإخفاء.
  - تتيح لك ميزة **الإخفاء الذكي** اكتشاف وجه أو تحديد لوحة سيارة أو رسالة. يتتبع التمويه أو الفسيفساء أو اللون المصمت الهدف على جهازك. عند فقدان الهدف تُحجب صورة المقطع كاملة. حدّد الهدف مجددًا وراجع الفيديو المصدّر قبل مشاركته.
- **2026-12-28** — تجعل تقنية التدفق البصري رمش العينين وحركة الشفاه أكثر سلاسة في الأفاتار الناطق. يعيد المحرر المحاولة تلقائيًا عند انقطاع WebGPU. وفي وضع «جودة عالية»، يمكنك استئناف التوليد بعد إعادة تحميل الصفحة باستخدام الملفات والإعدادات نفسها في المتصفح نفسه.
  - أضفنا ثلاثة تأثيرات تتبع حركة الوجه، وهي «فراشات زجاجية» و«تاج القمر» و«نظارة سايبر».
  - يمكنك إنشاء فيديو من نص أو صورة باستخدام loopling. تظهر الآن علامات الاقتباس والأحرف الممثلة بمراجع رقمية بشكل صحيح عند استيراد ترجمات WebVTT.
- **2026-12-27** — عند حدوث عطل مؤقت في الشبكة، تعيد إضافات التوليد التحقق من حالة المهمة أو تنزيل الملف دون إرسال طلب توليد جديد.
- **2026-12-24** — أضفنا دعم MartLLM. عند تقسيم نص التعليق الصوتي، يبقى كل توقيت أو نسبة في مقطع واحد، ويتعامل المحرر مع الفواصل العليا المنحنية والشرطات في النصوص الإنجليزية.
- **2026-12-22** — أضفنا دعم ImagineArt وAtlas Cloud وMagic Hour. تتوفر محادثة Claude بـ13 لغة ولا تظهر إلا عند توفر الخادم الذي أعددته. تتبدل الترجمة عند التصدير في إطار القطع بالضبط.
- **2026-12-21** — يضيف الإصدار [v1.1.0](https://github.com/MartinDelophy/ai-video-editor/releases/tag/v1.1.0) الحفظ التلقائي في المتصفح والبحث والاستبدال في كامل مسار الترجمة واستيراد الفصول وتصديرها باستخدام طوابع YouTube الزمنية أو تنسيق WebVTT.

[أحدث التغييرات في فرع main](https://github.com/MartinDelophy/ai-video-editor/commits/main/)

<details>
<summary>تحديثات سابقة</summary>

- **2026-11-13** — استيراد مقاطع الفيديو يستخرج مصغرات الخط الزمني على دفعات. تتوافق تحديثات المعاينة بشكل أدق مع سحب مؤشر التشغيل، مع الحفاظ على توقيت الإطارات نفسه. يقوم مؤشر التشغيل بمهام أقل أثناء السحب، خاصة في المشاريع التي تحتوي على عدد كبير من المقاطع.
- **2026-11-10** — أصبحت مكتبة الوسائط تضم 120 مؤثرًا صوتيًا يمكن البحث عنها ومعاينتها وإضافتها إلى الخط الزمني. تتشارك المؤثرات الصوتية والموسيقى منحنى واحدًا. اسحب منتصف المنحنى لضبط مستوى الصوت ونقطتي الطرفين لضبط الظهور التدريجي والتلاشي التدريجي. يضيف Memory Vortex Beats مؤثرات صوتية عند الإيقاعات الرئيسية. عند سحب مجموعة محددة يظهر دليل محاذاة وتلتصق المجموعة بموضعها دون تغيير المسافات بين المقاطع.
- **2026-11-09** — أُضيف قالبا إيقاع قابلان للتعديل. يستخدم 3D Perspective Beats أربع شرائط افتتاحية و16 بطاقة صورة داخل صورة قابلة للاستبدال بشكل مستقل. يجمع Memory Vortex Beats نفقًا من الزجاج الملوّن من الصور أو اللقطات الثابتة للفيديو في الـ 48 خانة، ثم يعرض تلك اللقطات بالكامل. تتضمن عجلات الألوان على سطح المكتب الآن مخطط RGB parade للتحقق من مستويات SDR بعد التدرج اللوني. يقوم تصدير 4K غير الآني (offline) بتحميل الوسائط النشطة عند الطلب ويقلل الضغط على الذاكرة عند كتابة ملفات MP4 و MOV الكبيرة.
- **2026-11-08** — اسحب أي مقبض في نافذة استبدال المقطع لضبط حدود مصدره، أو اسحب النطاق المحدد لنقله دون تغيير طوله أو سرعة تشغيله. تبقى أيقونة الإغلاق في المنتصف على سطح المكتب والهاتف المحمول. تتبع لوحة الخصائص المقطع المحدد في الخط الزمني والمعاينة، وتتمرر إعدادات الصورة داخل الصورة عبر ارتفاع اللوحة المتاح. تُبرز التحديدات البصرية للمقاطع في المعاينة، وتحدد الماسات أوقات الإطارات المفتاحية على مقاطع Visuals و Overlay. تتناسب تسميات مسارات VFX مع الشريط الجانبي، ويستخدم سحب مؤشر التشغيل معاينة تأثيرات أخف. أُضيف Spinning Cards، وهو قالب مربع قابل للتعديل مع مقدمة نيون بأربعة رموز، وعشر قطع إيقاعية قابلة للاستبدال، وموسيقى مصاحبة مطابقة للإيقاع. اسحب ماسة على مقطع Visuals أو Overlay لإعادة توقيت ذلك الإطار المفتاحي. يمكن لـ Spinning Cards الآن عرض الصور أو الفيديو على كل رمز دوّار. وتضيف أربعة قوالب جديدة قابلة للتعديل مقدمةً من سبع لوحات، ومدار فيلم نيون، وقطعات تموجات متحدة المركز، وقطعات أقنعة متعاقبة. يمكن لـ WebMCP الآن معاينة وإضافة قوالب الإيقاع، وفحص تأثيرات الخط الزمني، وإعداد انتقالات الأقنعة. توثّق مهارة Timeline Studio سير العمل.
- **2026-11-07** — أُضيفت مساحة عمل للقوالب بعد المؤثرات الخاصة. استخدم صورك ومقاطع الفيديو والموسيقى الاختيارية في المونتاج القابل للتعديل بثلاث لوحات، واضبط إيقاعه قبل إضافته إلى الخط الزمني. أصبح تشغيل معاينة Halftone واللوحات المتعددة أكثر سلاسة. توجد إعدادات القالب في الفاحص الأيمن، مع موسيقى مصاحبة مدمجة تتبع معدل BPM. انقر بزر الماوس الأيمن على مقطع رئيسي أو صورة داخل صورة لاستبداله بنطاق محدد من مصدر آخر مع الحفاظ على توقيته في الخط الزمني. تقوم المعاينة بفك ترميز اللقطة التالية ومقاطع الصورة داخل الصورة القادمة قبل نقاط القطع لضمان تشغيل أكثر سلاسة. تعرض نافذة الاستبدال بطاقات مصغرة، وشريط تمرير أفقي مخصص لأكثر من أربعة أصول، ومعدل التشغيل المطلوب لملاءمة النطاق المحدد للمصدر.

</details>

راجع [خارطة الطريق](ROADMAP.md) العامة للأعمال المخطط لها، و[الإصدارات](https://github.com/MartinDelophy/ai-video-editor/releases) للتغييرات المنشورة، و[المشكلات](https://github.com/MartinDelophy/ai-video-editor/issues) للمهام المحددة والأخطاء.

## ماذا يمكنه إنتاجه؟

استكشف أمثلة قبل/بعد قابلة لإعادة الإنتاج ووصفات تحرير:

→ [دليل مهارات تحرير الفيديو بالذكاء الاصطناعي](https://github.com/MartinDelophy/timeline-studio-handbook)

<p align="center">
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/daily?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
  <a href="https://trendshift.io/repositories/77422?utm_source=trendshift-badge&amp;utm_medium=badge&amp;utm_campaign=badge-trendshift-77422" target="_blank" rel="noopener noreferrer"><img src="https://trendshift.io/api/badge/trendshift/repositories/77422/weekly?language=JavaScript" alt="MartinDelophy%2Fai-video-editor | Trendshift" width="250" height="55"/></a>
</p>

Timeline Studio هو محرر فيديو بالذكاء الاصطناعي يعطي الأولوية للمعالجة المحلية ويعمل في المتصفح. يجمع بين خط زمني متعدد المسارات على طراز CapCut مع موسيقى وإصلاح بالذكاء الاصطناعي عبر WebGPU، وتعليقات صوتية متعددة اللغات، وترجمات تلقائية، وتوليد أفاتار ناطق، وتصدير غير آني (offline) حتمي.

[افتح المحرر](https://video-editor.ai-creator.top/) · [شاهد على YouTube](https://youtu.be/LMbinQvsBzU) · [مساحة Hugging Face](https://huggingface.co/spaces/haixin/timeline-studio)

## عرض مرئي

### Codex يعدّل قالب إيقاع من ثلاث لوحات

يقترح Codex تعديل إيقاع من ثلاث لوحات عبر WebMCP. راجع الخطة وطبّقها، واضبط إطارًا مفتاحيًا للصورة داخل الصورة يدويًا، ثم صدّر النتيجة. يستخدم هذا العرض الذي مدته 37 ثانية سردًا بالصينية مُولّدًا محليًا في Timeline Studio.

https://github.com/user-attachments/assets/b290de2c-4ca8-46c2-b099-cb9d7f231fcb

### التعديل التلقائي

تحليل بصري، وإطارات مفتاحية، وترجمات، وتصدير.

https://github.com/user-attachments/assets/e8327caa-429e-40ff-a7fe-a59e6cf7a464

### الإصلاح بالذكاء الاصطناعي

إزالة العلامات المائية المحددة زمنيًا مع مراجعة قبل/بعد.

https://github.com/user-attachments/assets/aea9f5b4-c720-4b0c-9067-5ec124eef982

### التعليق الصوتي بالذكاء الاصطناعي

https://github.com/user-attachments/assets/304a744e-d620-4380-9c17-19af3726f5a4

![محرر Timeline Studio](docs/screenshots/editor-timeline.png)

## قدرات الذكاء الاصطناعي

- **تعليق صوتي متعدد اللغات:** أصوات مرجعية من Hojo TTS Light 80M FP16 بالصينية ومزيج صيني/إنجليزي (晴岚 و 若溪)، مع توليد بالانحدار الذاتي (autoregressive) على WebGPU وفك ترميز مستقر للموجات على WASM؛ وKokoro 82M للإنجليزية؛ وأصوات Piper في المتصفح للألمانية والإسبانية والفرنسية والإيطالية والبرتغالية البرازيلية.
- **موسيقى بالذكاء الاصطناعي محليًا:** يعمل Stable Audio 3 Small Q4 ONNX عبر WebGPU مع أوامر حرة مترجمة، وخيارات 30/60/90/120 ثانية، وتكرار طويل للمقاطع مع مراعاة الموجات، وتخزين مؤقت دائم للنماذج، وإدراج تلقائي في "أصولي".
- **ترجمات تلقائية:** Whisper small q8 ONNX مع توقيت يراعي الموجات وتنظيف محافظ للتعرف على الصينية.
- **تأطير ذكي:** كشف العنصر الرئيسي بـ YOLOS tiny و MODNet portrait matting للقص الذكي، وتجنب الترجمات، وإزالة الخلفية عبر الصور والفيديوهات الكاملة.
- **الإصلاح بالذكاء الاصطناعي:** إزالة العلامات المائية/الأشياء باستخدام MI-GAN محليًا في المتصفح مع مناطق إصلاح متعددة مجدولة زمنيًا، بالإضافة إلى NanoVSR 644K WebGPU 4× لاستعادة الصور والفيديوهات مع مقارنة متزامنة قبل/بعد.
- **فصل الغناء بالذكاء الاصطناعي:** عزل الغناء ووضع المسار الآلي (instrumental) على مسار الموسيقى دون مغادرة سير عمل المتصفح.
- **إنسان رقمي:** تحويل الصوت إلى حركة عبر JoyVASA وعرض عصبي عبر LivePortrait باستخدام WebGPU، مع مسارات معاينة 256px وجودة 512px.
- **استدلال محلي أولًا:** تُحمّل النماذج الكبيرة بشكل كسول، وتُثبَّت مراجعها، وتُخزَّن مؤقتًا بواسطة عامل الخدمة؛ تعمل مسارات العمل المدعومة دون رفع وسائط المشروع إلى خادم تحرير.

## تسليم نماذج مرِن

تُنسخ نماذج الذكاء الاصطناعي للمتصفح (mirrored) على كل من Hugging Face و ModelScope. يستخدم Timeline Studio ModelScope أولًا للواجهات الصينية والجلسات من داخل الصين، ويستخدم Hugging Face أولًا في أماكن أخرى، ويتذكر أول مصدر يعمل في بيئة التشغيل الحالية، ويعود تلقائيًا إلى المصدر الآخر عند الحاجة. تُشارَك هويات التخزين المؤقت عبر المزودين، لذا لا يُنزَّل الإصدار نفسه مرتين عند تبديل المسارات.

- Stable Audio: [Hugging Face](https://huggingface.co/haixin/stable-audio-3-small-music-onnx) · [ModelScope](https://www.modelscope.cn/models/martindelophy/stable-audio-3-small-music-onnx/files?version=main)
- نماذج الأصوات: [Hugging Face](https://huggingface.co/haixin/timeline-studio-voice-models/tree/074a57bc4dac9c58568b031898ea79da6f36b282) · [ModelScope](https://www.modelscope.cn/models/martindelophy/timeline-studio-voice-models/files?version=9cb5ab964c014b182701153bd00f7a2202f5dce8) (تراخيص مختلفة من المصادر الأصلية؛ راجع بطاقة النموذج في المستودع)
- نماذج Timeline Studio ONNX: [Hugging Face](https://huggingface.co/haixin/timeline-studio-onnx-models) · [ModelScope](https://www.modelscope.cn/models/martindelophy/timeline-studio-onnx-models/files?version=main)
- Depth Anything V2 Small Q4F16: [Hugging Face](https://huggingface.co/haixin/timeline-studio-onnx-models/tree/a0806c6fb9484894dcb78df523156d244461515d/depth-anything-v2-small) · [ModelScope](https://www.modelscope.cn/models/martindelophy/timeline-studio-onnx-models/files?version=4cc757f80330e22cb8f82b628c53ceca6307fd12&subpath=depth-anything-v2-small) (Apache-2.0)
- مُزيل الأصوات: [Hugging Face](https://huggingface.co/haixin/timeline-studio-vocal-remover) · [ModelScope](https://www.modelscope.cn/models/martindelophy/timeline-studio-vocal-remover/files?version=main)

## التحرير والتصدير

- مسار رئيسي متجاور للصور المرئية (Visuals) مع طبقات تراكب صورة داخل صورة مُوقَّتة.
- تحديد مباشر على اللوحة، وحركة، وتغيير حجم متناسب، ودوران، وأقنعة، وفلاتر، وتأثيرات، ورسوم متحركة، وسرعة، وإطارات مفتاحية صريحة، بالإضافة إلى تدرج لوني رباعي الاتجاهات على سطح المكتب مع تحكم كامل بالإطارات المفتاحية في حرارة اللون، والصبغة، والتشبع، والدرجة اللونية، وتشبع العجلة اللونية، والإضاءة.
- ترجمات، وملصقات، وتعليق صوتي، وصوت مصدر منفصل، وموسيقى على مسارات زمنية مستقلة.
- التصاق على نمط CapCut، وأدلة محاذاة، وقوائم مقاطع، وتقسيم/تكرار/حذف، وتكبير/تصغير الخط الزمني، وإلغاء/إعادة، ومشاريع `.timeline` قابلة للنقل.
- تشغيل وسائط أصلي لمعاينة تفاعلية؛ يستخدم التصدير مسار تصيير منفصلًا حتميًا غير آني (offline).
- تركيب MP4/WebM باستخدام WebCodecs مع هندسة معاينة/تصدير مشتركة، ومزج صوتي، وترجمات، وطبقات تراكب، وتأثيرات، مع حل بديل باستخدام MediaRecorder.
- تطبيق PWA قابل للتثبيت مع هيكل تطبيق مخزّن مؤقتًا وواجهة متعددة اللغات.

## مهارة الوكيل (Agent Skill)

يتضمن المستودع [مهارة تحرير الفيديو بالذكاء الاصطناعي لـ Codex وClaude Code وCopilot وGemini CLI](skills/edit-timeline-studio/README.md)، مدعومة بـ [`edit-timeline-studio`](skills/edit-timeline-studio/SKILL.md) للتخطيط والتنفيذ والتحقق من الخطوط الزمنية القابلة للتحرير للفيديو.

تساعد هذه المهارة الوكيل في:

- فحص الوسائط والحفاظ على موجز تحرير المستخدم؛
- وصف التعديلات القابلة للعكس باستخدام معرّفات مقاطع مستقرة وطوابع زمنية صريحة؛
- تشغيل المحرر المستضاف أو المحلي عبر مسار توافق المتصفح؛
- التحقق من خطط التعديل الوصفية باستخدام `skills/edit-timeline-studio/scripts/validate_edit_plan.mjs`؛
- التحقق من وضع المسارات، والانتقالات، والترجمات، وطبقات التراكب، والصوت المسموع، ومخرجات التصدير النهائية؛
- الاحتفاظ بمشروع `.timeline` القابل للتحرير كمصدر للحقيقة بدلاً من إرجاع ملف مُصيَّر مغلق فقط.

يحمّل مشغّل الأوامر ذو الإصدارات والخالي من الواجهة (headless) المشاريعَ القابلة للنقل ويفحصها، ويتحقق من خطط JSON ذات المراجعات، ويطبّق العمليات المدعومة بشكل معاملي (transactional)، ويدعم التشغيل التجريبي (dry runs) ومعرّفات عمليات آمنة عند التكرار (idempotent)، ويكتب أرشيف `.timeline` جديد دون إعادة كتابة ملفات الوسائط. كما يُصيِّر مجموعة Visuals + Voiceover + Music المحمولة الموثقة إلى MP4 بصيغة H.264/AAC مُتحقق منها. يبقى التحكم بالمتصفح هو مسار التوافق للعمليات غير المدرجة بعد في سجل الأوامر. يوفر [تكامل WebMCP للمتصفح](docs/webmcp.md) 21 أداة للمشروع المفتوح: فحص هيكلي، و26 عملية مرئية/ترجمات/صوت/علامات/إطار تمت مراجعتها، وإدخال أصول موجودة وصورة داخل صورة، وأخذ عيّنات من الإطارات/الصوت بعد التصيير، ومهام تعليق صوتي/تفريغ نصي محلية، وتراجع محمي، وحفظ المشروع، وتصدير فيديو حقيقي بإعدادات مُعدة، وتقدم، وإيصالات مخرجات وإلغاء.

```bash
npm run agent -- project.inspect /absolute/path/project.timeline
npm run agent -- track.inspect /absolute/path/project.timeline visuals
npm run agent -- clip.inspect /absolute/path/project.timeline visual-123
npm run agent -- transcript.inspect /absolute/path/project.timeline voice-123
npm run agent -- project.diff /absolute/path/edit-plan.json
npm run agent -- project.run /absolute/path/edit-plan.json
npm run agent -- project.render /absolute/path/render-request.json
```

تبقى الأسماء البديلة (aliases) القديمة `inspect` و`run` متاحة. يدعم سجل الكتابة استيراداً بصرياً/صوتياً مدعوماً بـ ffprobe ومزوّداً ببصمة تجزئة (hashed) إلى Visuals أو Music أو خانة Voiceover المحمولة، بالإضافة إلى تعديلات زمنية معاملاتية، وترجمات، وVisuals/Overlays دقيقة للمصدر، وانتقالات، وخصائص مُتحقق منها، وحالة المسار، وتغييرات النسبة. تُرجع أوامر القراءة مشروعاً، ومساراً، ومقطعاً، وتفريغاً نصياً، وجرد وسائط، وفروقات متوقعة على مستوى الحقل. راجع [عقد الأوامر](skills/edit-timeline-studio/references/command-contract.md) لمعرفة غلاف الخطة.

ثبّته عبر الدليل العام [skills.sh](https://skills.sh/MartinDelophy/ai-video-editor) (يتطلب الـ CLI الحالي Node.js 22.20.0 أو أحدث):

```bash
npx skills add MartinDelophy/ai-video-editor --skill edit-timeline-studio
```

أو ثبّته باستخدام GitHub CLI 2.90.0 أو أحدث:

```bash
# Claude Code
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent claude-code --scope user

# Codex
gh skill install MartinDelophy/ai-video-editor edit-timeline-studio --agent codex --scope user
```

لتثبيت الإصدار المُختبَر بدلاً من متابعة أحدث إصدار، أضف `--pin v1.0.8`. عاين المهارة قبل التثبيت باستخدام:

```bash
gh skill preview MartinDelophy/ai-video-editor edit-timeline-studio
```

## خارطة الطريق

- **الآن:** توسيع سجل الأوامر ذي الإصدارات، وتقوية التصدير الحتمي غير الآني (offline)، وتحسين موثوقية تحرير الخط الزمني.
- **القادم:** توسيع تكافؤ العرض الخالي من الواجهة (headless) والمجموعة الفرعية المُراجَعة لأوامر WebMCP للمتصفح.
- **لاحقاً:** إضافة سير عمل مراجعة تعاونية، وواجهة لتوسيع الإضافات (plugins)، ونماذج ذكاء اصطناعي محلية مُتحقق منها أكثر.

تُشكَّل أولويات خارطة الطريق في [GitHub Discussions](https://github.com/MartinDelophy/ai-video-editor/discussions). نرحب بطلبات الميزات وملاحظات سير العمل الواقعية.

## مطلوب مساعدة

يبحث Timeline Studio عن مساهمين مهتمين بوسائط المتصفح، وWebCodecs، وWebGPU/ONNX، وتجربة استخدام الخط الزمني، والتوطين، والاختبار، والتوثيق.

- جرّب [المحرر المباشر](https://video-editor.ai-creator.top/) وأبلغ عن الأخطاء القابلة للتكرار في [Issues](https://github.com/MartinDelophy/ai-video-editor/issues).
- انضم إلى [النقاشات (Discussions)](https://github.com/MartinDelophy/ai-video-editor/discussions) لاقتراح ميزات، أو مشاركة المشاريع، أو المساعدة في تحديد أولويات خارطة الطريق.
- اقرأ [دليل المساهمة](CONTRIBUTING.md) للحصول على إرشادات الإعداد والتحقق والمساهمة الأولى.
- تُعدّ المساهمات بإصلاحات مركزة، واختبارات، وترجمات، وتوثيق، ومشاريع أمثلة مفيدة بشكل خاص.

## البدء السريع

المتطلبات: Node.js 20+ ومتصفح Chromium حديث. يُنصح باستخدام WebGPU لأثقل مهام الذكاء الاصطناعي.

```bash
git clone https://github.com/MartinDelophy/ai-video-editor.git
cd ai-video-editor
npm install
npm run dev
```

افتح الرابط المحلي الذي يطبعه Vite. قد يقوم أول تشغيل للذكاء الاصطناعي بتنزيل ملفات النماذج؛ بينما تعيد عمليات التشغيل اللاحقة استخدام ذاكرة التخزين المؤقت للمتصفح.

## التحقق والبناء

```bash
npm run build
npm run preview
```

شغّل فحص المستودع الكامل باستخدام الأمر:

```bash
npm run check
```

## النشر

يقوم الملف المرفق [`netlify.toml`](netlify.toml) بالبناء باستخدام `npm run build`، ونشر `dist`، وتمكين رؤوس العزل عبر النطاقات المطلوبة لعمال الذكاء الاصطناعي/الوسائط في المتصفح، وتوفير بديل SPA.

```bash
npx netlify-cli deploy --prod --dir=dist
```

## الدعم والملاحظات

إذا كان هذا المشروع مفيدًا لك، فيرجى النظر في منحه ⭐ نجمة. إذا واجهت مشكلة، فيرجى [فتح بلاغ في Issues](https://github.com/MartinDelophy/ai-video-editor/issues).

انضم إلى [مجتمع Discord](https://discord.gg/uq2uvUTBr) لدينا لطرح الأسئلة، ومشاركة الملاحظات، والتواصل مع المستخدمين والمساهمين الآخرين.

## الترخيص

يخضع الكود المصدري الأصلي لـ Timeline Studio لـ[رخصة MIT](LICENSE).

**لا** تنطبق رخصة MIT تلقائيًا على النماذج من أطراف ثالثة، أو أوزان النماذج، أو مجموعات البيانات، أو الخطوط، أو الوسائط الجاهزة، أو الأصول الأخرى المرفقة أو التي يتم تنزيلها عن بُعد. تظل هذه المواد خاضعة لرخصها وشروطها الأصلية، بغض النظر عن مكان استضافتها أو طريقة تنزيلها أو دمجها. راجع [MODEL_LICENSES.md](MODEL_LICENSES.md) قبل إعادة التوزيع أو الاستخدام التجاري.

## ❤️ شكرًا للمساهمين

شكرًا لكل من كتب الشيفرة أو أصلح الأخطاء أو حسّن الترجمة والتوثيق أو أبلغ عن مشكلة أو شارك فكرة. بفضلكم أصبح تحرير الفيديو باستخدام Timeline Studio أسهل لعدد أكبر من الناس.

[![عرض جميع المساهمين](docs/images/contributors.svg)](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors)

[عرض جميع المساهمين](https://github.com/MartinDelophy/ai-video-editor/graphs/contributors) · [كيفية المساهمة](CONTRIBUTING.md)

## تاريخ النجوم

<a href="https://www.star-history.com/?repos=MartinDelophy/ai-video-editor">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;theme=dark&amp;legend=top-left" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
    <img alt="مخطط تاريخ النجوم" src="https://api.star-history.com/chart?repos=MartinDelophy/ai-video-editor&amp;type=date&amp;legend=top-left" />
  </picture>
</a>

</div>
