# وِرد | Wird

تطبيق سطح مكتب مستقل لإدارة حفظ القرآن الكريم، مبني بـ Tauri 2 وReact وTypeScript وSQLite.

- **الإصدار:** 1.0.0 (`الإصدار 1.0` داخل الواجهة)
- **المطور:** MOOPX
- **المنصات المدعومة:** Linux وWindows
- **العمل:** كامل دون اتصال بالإنترنت
- **البيانات:** قاعدة SQLite محلية داخل مجلد بيانات التطبيق، مع نسخ احتياطي JSON

لا يوجد إصدار ويب أو PWA أو Netlify لهذا المنتج.

## التشغيل من المصدر

متطلبات Linux (مثال Debian/Ubuntu/Mint):

```bash
sudo apt install -y build-essential pkg-config libglib2.0-dev libgtk-3-dev \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev \
  libsoup-3.0-dev libssl-dev libxdo-dev patchelf xdg-utils
```

ثم:

```bash
npm ci
npm run dev:desktop       # نافذة التطوير
npm run test              # الاختبارات
npm run build:desktop     # حزم التثبيت
```

في هذه البيئة، أضف الأدوات إلى PATH:

```bash
export PATH="/home/moop/.local/node-v24.22.3-linux-x64/bin:/home/moop/.cargo/bin:$PATH"
```

## حزم التثبيت

حزم Linux النهائية في مجلد:

```text
التسطيب/
```

راجع `التسطيب/دليل-التثبيت.md` و`التسطيب/التوافق.md`.

## البنية

```text
src/              واجهة React ومنطق التطبيق
src-tauri/        باكند Tauri/Rust وSQLite
database/         مخطط قاعدة البيانات والهجرات (داخل Rust)
scripts/          توليد بيانات القرآن
docs/             الوثائق التقنية
التسطيب/           حزم التثبيت النهائية
```

## البيانات والنسخ الاحتياطي

- تُحفظ كل التغييرات تلقائياً.
- يمكن تصدير نسخة احتياطية باسم `Wird_Backup_YYYY-MM-DD.json`.
- الاستيراد يعرض معاينة ويطلب تأكيداً قبل الاستبدال أو الدمج.
- نسخ الإصدار السابق مقبولة أيضاً، وتتم هجرة بياناتها بأمان.
- عند تغيير معرّف التطبيق من الإصدار السابق، تُنقل البيانات القديمة تلقائياً دون حذفها.

## التوثيق

- `docs/ARCHITECTURE.md`
- `docs/CALCULATIONS.md`
- `docs/QURAN_DATA.md`
- `docs/BUILD.md`
- `docs/RELEASE_VALIDATION.md`
- `CHANGELOG.md`
