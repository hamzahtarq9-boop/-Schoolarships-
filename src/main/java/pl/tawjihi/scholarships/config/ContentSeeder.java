package pl.tawjihi.scholarships.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import pl.tawjihi.scholarships.entity.Announcement;
import pl.tawjihi.scholarships.entity.Scholarship;
import pl.tawjihi.scholarships.repository.AnnouncementRepository;
import pl.tawjihi.scholarships.repository.ScholarshipRepository;

/**
 * Adds starter content ONLY when the database is empty, so the site isn't blank on first launch.
 * Deadlines are intentionally left empty: the admin sets them from the dashboard.
 */
@Component
@RequiredArgsConstructor
public class ContentSeeder implements CommandLineRunner {

    private final ScholarshipRepository scholarships;
    private final AnnouncementRepository announcements;

    @Override
    public void run(String... args) {
        if (scholarships.count() == 0) {
            add("منحة الحكومة التركية (Türkiye Bursları)", "جامعات تركية حكومية", "تركيا", "Bachelor", "Fully Funded",
                "https://www.turkiyeburslari.gov.tr", true,
                "شهادة الثانوية العامة (التوجيهي) بمعدل جيد\nشروط العمر حسب المرحلة الدراسية\nالتقديم إلكترونياً عبر البوابة الرسمية",
                "إعفاء من الرسوم الدراسية\nراتب شهري\nسكن جامعي\nتأمين صحي\nتذكرة طيران\nسنة تحضيرية للغة التركية");
            add("منحة الحكومة المجرية Stipendium Hungaricum", "جامعات المجر", "المجر", "Bachelor", "Fully Funded",
                "https://stipendiumhungaricum.hu", true,
                "التقديم عبر البوابة الرسمية\nالحصول على ترشيح من الجهة المختصة في بلدك\nاجتياز متطلبات الجامعة",
                "إعفاء من الرسوم الدراسية\nراتب شهري\nسكن أو بدل سكن\nتأمين صحي");
            add("منح DAAD الألمانية للدراسات العليا", "جامعات ألمانية", "ألمانيا", "Master", "Fully Funded",
                "https://www.daad.de", true,
                "شهادة بكالوريوس بتقدير جيد جداً\nخبرة عملية حسب البرنامج\nإتقان اللغة الإنجليزية أو الألمانية",
                "راتب شهري\nتأمين صحي\nبدل سفر\nدورة لغة ألمانية حسب البرنامج");
            add("منحة Chevening البريطانية", "جامعات المملكة المتحدة", "بريطانيا", "Master", "Fully Funded",
                "https://www.chevening.org", false,
                "شهادة بكالوريوس\nخبرة عمل سنتين على الأقل\nالعودة إلى البلد الأم بعد انتهاء الدراسة",
                "رسوم دراسية كاملة\nراتب شهري\nتذكرة طيران\nبدلات إضافية");
            add("منحة الحكومة اليابانية MEXT", "جامعات يابانية", "اليابان", "PhD", "Fully Funded",
                "https://www.studyinjapan.go.jp", false,
                "شهادة ماجستير (للدكتوراه)\nخطة بحث واضحة\nالترشيح عبر السفارة اليابانية أو الجامعة",
                "رسوم دراسية كاملة\nراتب شهري\nتذكرة طيران");
            add("منح إيراسموس موندوس Erasmus Mundus", "جامعات أوروبية", "أوروبا", "Master", "Fully Funded",
                "https://erasmus-plus.ec.europa.eu", false,
                "شهادة بكالوريوس\nإتقان اللغة الإنجليزية\nالتقديم مباشرة لكل برنامج",
                "رسوم دراسية كاملة\nراتب شهري\nتغطية السفر والإقامة");
        }
        if (announcements.count() == 0) {
            Announcement a = new Announcement();
            a.setTitle("أهلاً بكم في موقع Tawjihi Channel للمنح الدراسية 🎓");
            a.setBody("هنا ستجدون أحدث المنح الدراسية مع الشروط وروابط التقديم الرسمية. تابعونا على قناة التيليجرام ليصلكم كل جديد.");
            a.setUrgent(false);
            announcements.save(a);
        }
    }

    private void add(String title, String uni, String country, String degree, String coverage,
                     String url, boolean featured, String criteria, String benefits) {
        Scholarship s = new Scholarship();
        s.setTitle(title);
        s.setUniversity(uni);
        s.setCountry(country);
        s.setDegreeLevel(degree);
        s.setCoverageType(coverage);
        s.setApplyUrl(url);
        s.setFeatured(featured);
        s.setCriteria(criteria);
        s.setBenefits(benefits);
        scholarships.save(s);
    }
}
