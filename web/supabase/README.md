# نقل بيانات منح بلس من Vercel Blob إلى Supabase

الموقع صار يقدر يشتغل على قاعدة بيانات Supabase (مجانية) بدل Vercel Blob، فما في حد 2,000 عملية،
والحفظ (التسجيل، المفضلة، التواصل، تعديل الإدارة، اشتراكات الإشعارات، السحب) يرجع يشتغل.

## الجداول (ملف `schema.sql`)

| الجدول | من وين بيجي | أهم الأعمدة |
|---|---|---|
| `users` | `db/users.json` | id, name, email, google_sub, verified, notify, created_at (+ المفضلة وكلمة السر المشفّرة داخل data) |
| `admins` | `db/admins.json` | id, name, email, disabled, must_change, created_at, last_login_at |
| `audit_log` | `db/auditlog.json` | id, at, action, by_admin_id |
| `messages` | `db/messages.json` | id, kind, name, email, phone, submitted_at |
| `ratings` | `db/ratings.json` | id, stars, user_id, device, at |
| `team_applications` | `db/team.json` | id, name, whatsapp, email, status, user_id, at |
| `volunteer_certificates` | `db/volcerts.json` | serial, name_ar, name_en, team_id, status, issued_at |
| `moe_requests` | `db/moe.json` | user_id, at, seat_no |
| `push_subscriptions` | `db/push.json` | endpoint, user_id, levels, created_at |
| `scholarships` | `db/content.json` | id, title, university, country, degree_level, coverage_type, deadline, featured, created_at |
| `announcements` | `db/content.json` | id, title, urgent, published_at |
| `giveaway_entries` | `giveaway/<id>/u<user>.json` | giveaway_id, user_id, at |
| `documents` | باقي كل ملف | name, data, version (مثل nextId، دخول المدير العام، كاش الترجمة، نتيجة السحب) |

- كل صف فيه العنصر كامل بعمود `data` (jsonb)، فما بيضيع ولا حقل، والأعمدة المهمة محسوبة منه تلقائياً.
- العلاقات: `ratings.user_id`، `team_applications.user_id`، `moe_requests.user_id`، `push_subscriptions.user_id`،
  `giveaway_entries.user_id` ← `users.id`؛ `volunteer_certificates.team_id` ← `team_applications.id`؛
  والمفضلة بالعرض `user_favorites` (user_id ← scholarship_id).
- الحماية مفعّلة (RLS) وما في أي صلاحية للمفاتيح العامة، فالبيانات ما بتنقرأ من المتصفح. الموقع بيوصلها من السيرفر بس.

## خطوات التشغيل (بالترتيب)

### قبل النشر (ما بتأثر على الموقع الحالي)

1. **أنشئ المشروع:** ادخل supabase.com ← New project (الخطة المجانية). اختار المنطقة **East US (North Virginia)**
   لأنها الأقرب لسيرفرات Vercel الافتراضية. كلمة سر القاعدة احفظها عندك، الموقع ما بيحتاجها.
2. **أنشئ الجداول:** SQL Editor ← New query ← الصق محتوى `web/supabase/schema.sql` كامل ← Run.
   بعدها افتح query جديد والصق `web/supabase/verify.sql` ← Run. لازم تشوف `"schema_version": 1` و`"open_to_browser": []`.
3. **انسخ المفاتيح:** Project Settings ← API Keys: انسخ الـ **Secret key** (بيبدأ بـ `sb_secret_`، مش `sb_publishable_`).
   ومن Project Settings ← Data API انسخ **Project URL** (مثل `https://xxxx.supabase.co`).
4. **أضفها في Vercel:** مشروع tawjihi-scholarships ← Settings ← Environment Variables، بيئة **Production**:
   - `SUPABASE_URL` = رابط المشروع
   - `SUPABASE_SECRET_KEY` = المفتاح السري (لا تحطه بأي مكان تاني ولا تبعته لحدا)
   - `STORE_BACKEND` = `supabase`
   - خلّي `BLOB_READ_WRITE_TOKEN` زي ما هو، ولا تضيف `BLOB_WRITES`.
   المتغيرات الجديدة ما بتشتغل إلا مع النشر الجاي، فالموقع الحالي ما بيتأثر.

### النشر

5. **انشر الفرع** (بعد موافقتك). من أول لحظة الموقع بيحفظ بالقاعدة، وبيقرأ اللي لسا ما انتقل من Blob (قراءة بس).

### بعد النشر

6. **افحص الربط:** ادخل `/admin` كمدير عام ← تبويب **📜 سجل النشاط** ← خانة **🗄️ قاعدة البيانات** ← **🩺 فحص الربط**.
   لازم تشوف "✅ الربط جاهز". إذا في مشكلة، بيكتبلك شو الناقص (بدون ما يظهر أي مفتاح).
7. **انقل البيانات:** اضغط **🔍 فحص بدون نقل**، وبعدها **📦 انقل البيانات من Blob**.
   لازم تشوف "✅ كل البيانات القديمة موجودة بالقاعدة" وعمود **ناقص** = 0 لكل ملف.
   - النقل ما بيحذف ولا بيغيّر إشي على Blob، وبياخد عمليتين list بس. وإذا عدته، الملفات اللي صارت بالقاعدة بتتخطّى.
   - إذا القاعدة فيها عناصر أكثر من Blob فهاد طبيعي: هاي حفظات جديدة صارت بعد النشر.
8. **جرّب:** افتح `https://minahgaza.org/api/health` وتأكد إنه مكتوب `"backend":"supabase"`.
   سجّل حساب تجريبي، أضف منحة للمفضلة، وابعت رسالة من صفحة التواصل.
9. **خلّي Blob كنسخة احتياطية** كم أسبوع وما تحذفه، ولا تحذف `BLOB_READ_WRITE_TOKEN` قبل ما يقول الفحص إن النقل كامل.
   ولا تفتح المخزن من لوحة Vercel (التصفح بينحسب عمليات).

### إذا نشرت بدون متغيرات Supabase

الموقع بيشتغل على Blob والحفظ متوقف (`BLOB_WRITES` مش موجود = متوقف): الصفحات بتفتح، والتسجيل والمفضلة والتواصل
وتعديل الإدارة بيعطوا رسالة "الحفظ متوقف مؤقتاً". أضف المتغيرات (الخطوة 4) واعمل Redeploy، وكمّل من الخطوة 6.

## الرجوع للوضع القديم

احذف `STORE_BACKEND` (أو خليه `blob`) ← Redeploy. الموقع بيرجع يقرأ من Blob، والحفظ بيتحكم فيه `BLOB_WRITES`.
انتبه: أي إشي انحفظ بالقاعدة بعد النقل مش موجود على Blob.

## من الكمبيوتر بدل الزر (اختياري)

```
cd web
vercel env pull .env.local --environment=production
node --env-file=.env.local scripts/check-supabase.js               # فحص الربط والجداول وعدد الصفوف
node --env-file=.env.local scripts/check-supabase.js --compare     # + مقارنة مع Blob (قراءة بس)
node --env-file=.env.local scripts/migrate-to-supabase.js          # فحص النقل بس
node --env-file=.env.local scripts/migrate-to-supabase.js --write  # نقل
rm .env.local                                                      # احذف نسخة المفاتيح لما تخلص
```

السكربتات ما بتطبع أي مفتاح: بس نعم/لا ونوع المفتاح والأرقام. ملف `.env.local` ما بينرفع على GitHub.

## متغيرات البيئة

| المتغير | القيمة | ملاحظة |
|---|---|---|
| `SUPABASE_URL` | `https://xxxx.supabase.co` | من Project Settings ← Data API |
| `SUPABASE_SECRET_KEY` | `sb_secret_...` | سري. (المفتاح القديم `SUPABASE_SERVICE_ROLE_KEY` بيشتغل كمان، بس Supabase رح توقفه 2027) |
| `STORE_BACKEND` | `supabase` | قبل النشر، مع المتغيرين اللي فوق |
| `BLOB_READ_WRITE_TOKEN` | موجود أصلاً | خليه: بيلزم للنقل وللقراءة من النسخة القديمة |

## ليش Supabase؟

- مجاني: قاعدة 500MB وما في حد لعدد عمليات الحفظ مثل Blob.
- فيها لوحة جداول بتقدر تشوف منها البيانات من الجوال.
- الموقع بيوصلها عبر HTTPS بدون مكتبات إضافية، وهاد مناسب لسيرفرات Vercel.
- البدائل: Neon (Postgres مجاني من Vercel Marketplace) كويس كمان، بس بدو مكتبة اتصال وما فيه لوحة بسهولة Supabase.
- انتبه: المشروع المجاني بيتوقف إذا ما انستخدم أسبوع كامل. موقعك عليه زوار كل يوم، فهاد ما رح يصير.
