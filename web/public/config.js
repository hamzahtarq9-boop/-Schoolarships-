// ============================================================
//  إعدادات الموقع — عدّل هنا فقط
// ============================================================
window.APP_CONFIG = {
  // الموقع والـ API على نفس السيرفر، لذلك نستخدم مساراً نسبياً
  API_BASE: "/api",
  SITE_NAME: "Tawjihi Channel",

  // ---------- روابط مجتمعنا ----------
  TELEGRAM_URL: "https://t.me/minhatawj",
  WHATSAPP_CHANNEL_URL: "https://whatsapp.com/channel/0029Vb0UGaxDuMRoJfUmzx3A",
  WHATSAPP_GROUP_URL: "https://chat.whatsapp.com/C9GaQO7msZH87csIEVAyRR",
  INSTAGRAM_URL: "https://www.instagram.com/minhatawjhe",

  // ---------- قسم "خدماتنا" ----------
  // ✏️ رقم الواتساب اللي بتوصله طلبات الخدمات (محادثة مباشرة).
  //    اكتبه بالصيغة الدولية بدون + أو 00 وبدون مسافات، مثال: "970591234567"
  //    إذا تركته فارغاً: الطلب ينحفظ في لوحة التحكم (تبويب الرسائل) وتتواصل انت مع الطالب.
  SERVICES_WHATSAPP_NUMBER: "",

  // ✏️ الأسعار: اكتب السعر كنص كما تريد أن يظهر، مثال: "15$" أو "50 شيكل".
  //    اتركه null ليظهر "السعر حسب الطلب".
  SERVICE_PRICES: {
    cv: null,          // السيرة الذاتية
    letter: null,      // رسالة الدافع
    application: null, // التقديم الكامل
    consultation: null,// الاستشارة الفردية
    bundle: null,      // الباقة الشاملة (السعر بعد الخصم)
    bundleOld: null    // سعر الباقة قبل الخصم (يظهر مشطوباً) — اختياري
  }
};
