// Starter content written only when the site's data file does not exist yet.
// Deadlines are left empty on purpose: the admin sets them from the dashboard.
const s = (id, title, university, country, degreeLevel, applyUrl, featured, criteria, benefits) => ({
  id, title, university, country, degreeLevel, coverageType: "Fully Funded", deadline: null,
  imageUrl: null, applyUrl, featured, criteria: criteria.join("\n"), benefits: benefits.join("\n"),
  createdAt: new Date().toISOString(),
});

module.exports = () => ({
  nextId: 8,
  scholarships: [
    s(1, "منحة الحكومة التركية (Türkiye Bursları)", "جامعات تركية حكومية", "تركيا", "Bachelor", "https://www.turkiyeburslari.gov.tr", true,
      ["شهادة الثانوية العامة (التوجيهي) بمعدل جيد", "شروط العمر حسب المرحلة الدراسية", "التقديم إلكترونياً عبر البوابة الرسمية"],
      ["إعفاء من الرسوم الدراسية", "راتب شهري", "سكن جامعي", "تأمين صحي", "تذكرة طيران", "سنة تحضيرية للغة التركية"]),
    s(2, "منحة الحكومة المجرية Stipendium Hungaricum", "جامعات المجر", "المجر", "Bachelor", "https://stipendiumhungaricum.hu", true,
      ["التقديم عبر البوابة الرسمية", "الحصول على ترشيح من الجهة المختصة في بلدك", "اجتياز متطلبات الجامعة"],
      ["إعفاء من الرسوم الدراسية", "راتب شهري", "سكن أو بدل سكن", "تأمين صحي"]),
    s(3, "منح DAAD الألمانية للدراسات العليا", "جامعات ألمانية", "ألمانيا", "Master", "https://www.daad.de", true,
      ["شهادة بكالوريوس بتقدير جيد جداً", "خبرة عملية حسب البرنامج", "إتقان اللغة الإنجليزية أو الألمانية"],
      ["راتب شهري", "تأمين صحي", "بدل سفر", "دورة لغة ألمانية حسب البرنامج"]),
    s(4, "منحة Chevening البريطانية", "جامعات المملكة المتحدة", "بريطانيا", "Master", "https://www.chevening.org", false,
      ["شهادة بكالوريوس", "خبرة عمل سنتين على الأقل", "العودة إلى البلد الأم بعد انتهاء الدراسة"],
      ["رسوم دراسية كاملة", "راتب شهري", "تذكرة طيران", "بدلات إضافية"]),
    s(5, "منحة الحكومة اليابانية MEXT", "جامعات يابانية", "اليابان", "PhD", "https://www.studyinjapan.go.jp", false,
      ["شهادة ماجستير (للدكتوراه)", "خطة بحث واضحة", "الترشيح عبر السفارة اليابانية أو الجامعة"],
      ["رسوم دراسية كاملة", "راتب شهري", "تذكرة طيران"]),
    s(6, "منح إيراسموس موندوس Erasmus Mundus", "جامعات أوروبية", "أوروبا", "Master", "https://erasmus-plus.ec.europa.eu", false,
      ["شهادة بكالوريوس", "إتقان اللغة الإنجليزية", "التقديم مباشرة لكل برنامج"],
      ["رسوم دراسية كاملة", "راتب شهري", "تغطية السفر والإقامة"]),
  ],
  announcements: [
    {
      id: 7, urgent: false, publishedAt: new Date().toISOString(),
      title: "أهلاً بكم في موقع Tawjihi Channel للمنح الدراسية 🎓",
      body: "هنا ستجدون أحدث المنح الدراسية مع الشروط وروابط التقديم الرسمية. تابعونا على قناة التيليجرام ليصلكم كل جديد.",
    },
  ],
});
