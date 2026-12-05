# وِرد | Wird — Quran Memorization Tracker

**وِرد** هو تطبيق سطح مكتب مستقل لمساعدة طلاب تحفيظ القرآن على تنظيم الحضور، تسجيل الحفظ الجديد والمراجعة، ومتابعة التقدّم عبر إحصائيات دقيقة تُحسب من السجلات الفعلية. يعمل التطبيق بالكامل دون اتصال بالإنترنت، ولا يُخزّن أي بيانات على خوادم خارجية.

---

## 📱 about the app

| الخاصية | القيمة |
|--------|--------|
| **اسم التطبيق** | وِرد | Wird |
| **الإصدار** | 1.0.0 (يظهر كـ 1.0 داخل الواجهة) |
| **النوع** | تطبيق سطح مكتب مستقل |
| **الفئة** | إدارة حفظ القرآن الكريم |
| **المطور** | MOOPX |
| **المنصات** | Linux (deb, rpm, AppImage) وWindows (NSIS installer) |
| **الاتصال** | يعمل دون إنترنت بالكامل |
| **قاعدة البيانات** | SQLite محلية على الجهاز |
| **النسخ الاحتياطي** | ملف JSON باسم `Wird_Backup_YYYY-MM-DD.json` |

---

## ✨ الميزات الرئيسية

- **تسجيل الحضور اليومي**: أربع حالات (حاضر، غائب بعذر، غائب بدون عذر، حاضر بعذر) مع تعديل وحذف السجلات.
- **جلسات حفظ جديد ومراجعة**: أضف عدة أجزاء في الجلسة الواحدة مع حساب دقيق للصفحات الكاملة والجزئية.
- **مسار حفظ عكسي**: من سورة الناس (114) إلى أول القرآن (سورة الفاتحة 1)، دون احتساب الآيات المكررة مرتين.
- **إحصائيات وأهداف**: درجة كلية موزونة (حفظ 30% + مراجعة 20% + حضور 50%)، قابلة للتعديل مع التحقق من مجموع 100%.
- **خطط المراجعة**: جدولة مراجعات الأجزاء المحفوظة مع تنبيهات الأولوية والتاريخ.
- **نسخ احتياطي JSON**: تصدير واستيراد مع معاينة وتأكيد قبل الاستبدال أو الدمج.
- **حفظ تلقائي**: كل تعديل يُحفظ فوراً في قاعدة البيانات المحلية.
- **واجهة عربية RTL**: خطوط محلية (Alexandria وIBM Plex Sans Arabic) وألوان هادئة مناسبة للاستخدام اليومي.

---

## 🚀如何ية التثبيت (Linux وWindows)

### Linux Mint / Ubuntu / Debian

```bash
sudo dpkg -i wird.deb
sudo apt -f install
```

### Arch Linux

```bash
sudo pacman -U wird-1.0-1-x86_64.pkg.tar.zst
```

### Fedora / RHEL

```bash
sudo dnf install ./wird.rpm
```

### أي توزيعة Linux (AppImage)

```bash
chmod +x wird.appimage
./wird.appimage
```

### Windows

حمل ملف `wird-windows-setup.exe` من [صفحة الإصدارات](https://github.com/Moopx-web/wird/releases) وشكّله كأي تطبيق Windows عادي.

---

## 💾 عن بياناتك

- تُحفظ كل تغييراتك تلقائياً في قاعدة **SQLite** داخل مجلد بيانات التطبيق الخاص بنظامك، وليس داخل مجلد التثبيت.
- لا تُرسل أي بيانات إلى أي خادم. التطبيق يعمل **without internet** بالكامل.
- قبل أي تعديل جذري أو مسح، يُنصح بتصدير نسخة احتياطية من **الإعدادات → البيانات والنسخ**.
- يمكن استيراد النسخة الاحتياطية على جهاز آخر أو استعادتها بعد إعادة التثبيت.

---

## 📖 التوثيق والدليل

| الصفحة | المحتوى |
|--------|---------|
| [حول المشروع](#حول المشروع) | تعريف بالتطبيق، أهدافه، منصاته، وطريقة عمله |
| [دليل الاستخدام](#دليل الاستخدام) | 22 فصلاً تشرح كل ميزة خطوة بخطوة |
| [نبذة عن المطور](#نبذة عن المطور) | معلومات المطور والموقع الرسمي |
| [التوثيق التقني (`docs/`)](docs/) | الهندسة، الحسابات، بيانات القرآن، البناء،validation |

---

## 🛠️ للمطورين (بناء من المصدر)

### المتطلبات

- Node.js 22+ وnpm
- Rust stable وCargo
- على Linux: مكتبات تطوير WebKitGTK وGTK3 (مثل `libwebkit2gtk-4.1-dev`, `libgtk-3-dev` على Debian/Ubuntu)

### الأوامر

```bash
# تثبيت الاعتمادات
npm ci

# فحص الأنواع والاختبارات
npm run typecheck
npm run test

# تشغيل للتطوير
npm run dev:desktop

# بناء حزم التثبيت
npm run build:desktop
```

---

## 📄 الترخيص

مرخص تحت [رخصة MIT](LICENSE).

---

> **وِرد** تطبيق مجاني ومفتوح المصدر، صُمم لخدمة طلاب القرآن دون إعلان أو تسجيل دخول أو إنترنت. بياناتك ملكك وحده، تُحفظ على جهازك فقط.

---

## English User Guide

# Wird — User Guide (English)

### 1. Introduction

Wird is a desktop application for Quran memorization management. It helps students of Quran memorization organize attendance, record new memorization and revision sessions, and track learning progress with statistics calculated from actual records.

The application works completely offline and does not require user registration or cloud accounts.

### 2. First Launch

When you open Wird for the first time, a short setup wizard appears:

- **Step 1 — Student Profile**: Enter your name and Quran memorization center name (optional).
- **Step 2 — Memorization Settings**: Set your default memorization target and starting Quran position.
- **Step 3 — App Introduction**: Learn about attendance, memorization, revision, statistics, and progress tracking.
- **Step 4 — Data Protection**: Learn about automatic saving, local data storage, JSON backup, and restoration.
- **Step 5 — Completion**: Confirm and open the main dashboard.

You can skip optional steps. The setup wizard appears only once and can be reopened from Settings later.

### 3. Student Profile

Open **Settings → General** to enter your student name, center name, and notes. Changes are saved automatically.

### 4. Dashboard

The dashboard shows:
- Total memorization and revision pages
- Attendance percentage
- Current memorization streak
- Curriculum progress percentage

All numbers are computed from your actual records.

### 5. Daily Attendance & Memorization

Open **Record Today** to:
- Select the date and attendance status (Present, Excused Absence, Unexcused Absence, Present with Excuse)
- Choose session type (New Memorization or Revision)
- Add one or more memorization portions (full page or partial page)
- Review the summary before saving

A full page counts as exactly 1. A partial page is calculated as the sum of 1/(number of verses on that page) for each verse in the range.

### 6. Curriculum Progress

The curriculum runs in reverse order from Surah An-Naas (114) to Surah Al-Fatihah (1). Progress is based on unique memorized verses only; duplicate verses are never counted twice.

### 7. Statistics

The overall score uses weighted categories:

```
Overall = Memorization × 30% + Revision × 20% + Attendance × 50%
```

Weights are editable but must total exactly 100%.

### 8. Backup & Restore

Go to **Settings → Data & Backup** to:
- **Export**: Download a JSON backup file named `Wird_Backup_YYYY-MM-DD.json`
- **Import**: Upload a JSON file, preview its contents, then choose **Merge** (keep newer records) or **Replace** (full restore with confirmation)

### 9. Data Privacy

All data is stored locally in a SQLite database within your operating system's application data folder. Wird does not send any data to external servers. No internet connection is required for core features.

---
