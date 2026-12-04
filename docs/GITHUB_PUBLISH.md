# دليل نشر مشروع وِرد على جيثب

هذا دليل مبسط لنشر كود مشروع وِرد (Wird) على منصة GitHub وتفعيل بناء الحزم تلقائياً.

## المتطلبات

- حساب GitHub.
- حساب GitHub Actions (مفعل تلقائياً مع الحساب).
- جهاز Linux/Mac/Windows مع Git وNode.js.

## الخطوات

### 1. initialize مستودع Git محلياً

انضم إلى مجلد المشروع:

```bash
cd "/home/moop/OpenCode/quraan tracker"
```

ابدأ مستودع Git:

```bash
git init
git add .
git commit -m "feat: initial release Wird 1.0.0 desktop"
```

### 2. أنشئ مستودعاً على GitHub

1. اذهب إلى [github.com](https://github.com/new).
2. أنشئ مستودعاً جديداً باسم `wird` (عام أو خاص).
3. لا تضيف ملف README أو .gitignore لأن الملفات موجودة بالفعل في المشروع.
4. انسخ رابط المستودع (HTTPS أو SSH).

### 3. اربط المستودع المحلي بـ GitHub

استبدل `YOUR_USERNAME` باسم مستخدمك على جيثب:

```bash
git remote add origin https://github.com/YOUR_USERNAME/wird.git
git branch -M main
git push -u origin main
```

### 4. أنشئ وسم الإصدار لبدء البناء التلقائي

سير العمل في `.github/workflows/release.yml` يبدأ تلقائياً عند دفع أي وسم يبدأ بـ `v`.

```bash
git tag v1.0.0
git push origin v1.0.0
```

سيبدأ GitHub Actions ببناء الحزم لجميع المنصات:
- Linux: `.deb`, `.rpm`, `.AppImage`
- Windows: NSIS `.exe`
- Android: `.apk`, `.aab`

### 5. تحميل الحزم الناتجة

بعد انتهاء البناء، اذهب إلى تبويب **Actions** في المستودع، ثم اختر وظيفة البناء المكتملة. من sección **Artifacts** حمّل:

|artifact|المحتوى|
|---|---|
|linux-installers|`wird.deb`, `wird.rpm`, `wird.appimage`|
|windows-installer|`Wird-x.x.x-x86_64-en-US.nsis.exe`|
|android-installers|`wird.apk`, `wird.aab`|

### 6. أنشئ إصداراً (Release) على GitHub

1. اذهب إلى تبويب **Releases** في المستودع.
2. اضغط على **Draft a new release**.
3. اختر الوسم `v1.0.0`.
4. أضف عنوان الإصدار وملخص التغييرات من `CHANGELOG.md`.
5. ارفع الحزم التي حمّلتها من Artifacts.
6. انشر الإصدار.

## متطلبات البناء على GitHub Actions

السير العمل الحالي يستخدم:

| المنصة | نظام GitHub Actions | المتطلبات |
|---|---|---|
| Linux | ubuntu-24.04 | حزم نظام 웹 كيت/GTK |
| Windows | windows-latest | أداة NSIS مدمجة |
| Android | ubuntu-24.04 | Java 17، Android SDK، NDK، Rust targets |

لا تحتاج لتثبيت أي شيء على جهازك المحلي للنشر عبر جيثب أكشنز.

## تحديث المشروع مستقبلاً

في كل تعديل:

```bash
git add .
git commit -m "fix: description"
git push origin main
```

ولإصدار جديد:

```bash
git tag v1.0.1
git push origin v1.0.1
```

سيبني GitHub Actions الحزم الجديدة تلقائياً.

## ملاحظات

- لا ترفع ملف `package-lock.json` أو `Cargo.lock` إلى `.gitignore`؛ وهما ضروريان للبناء المتكرر.
- لا ترفع مجلد `node_modules/` أو `src-tauri/target/` أو `التسطيب/` إلى المستودع؛ 이들은 מוצאים من البناء المحلي.
- جميع الحزم في `التسطيب/` مُنتجة محلياً ولا تُرفع إلى جيثب إلا كإصدارات (Releases).
