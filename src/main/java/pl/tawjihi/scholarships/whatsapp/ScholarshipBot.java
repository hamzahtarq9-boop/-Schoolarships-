package pl.tawjihi.scholarships.whatsapp;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.tawjihi.scholarships.entity.Announcement;
import pl.tawjihi.scholarships.entity.Scholarship;
import pl.tawjihi.scholarships.repository.AnnouncementRepository;
import pl.tawjihi.scholarships.repository.ScholarshipRepository;
import pl.tawjihi.scholarships.whatsapp.WhatsAppClient.Button;
import pl.tawjihi.scholarships.whatsapp.WhatsAppClient.Row;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * The bot's conversation logic: decides what to reply to each incoming message.
 * Scholarships and news come straight from the website's database, so anything the admin
 * adds on the site shows up in the bot immediately.
 */
@Service
@RequiredArgsConstructor
public class ScholarshipBot {

    static final String MENU = "MENU";
    static final String ALL = "ALL";
    static final String FULL = "FULL";
    static final String DEADLINES = "DEADLINES";
    static final String NEWS = "NEWS";
    static final String SEARCH = "SEARCH";
    static final String SITE = "SITE";
    static final String SCHOLARSHIP_PREFIX = "SCH_";

    private static final Set<String> GREETINGS = Set.of(
            "مرحبا", "مرحبه", "هلا", "اهلا", "هاي", "السلام عليكم", "سلام", "القائمه", "قائمه", "البدايه",
            "منيو", "ابدا", "hi", "hello", "hey", "menu", "start", "0");

    private static final Map<String, String> MENU_NUMBERS = Map.of(
            "1", ALL, "2", FULL, "3", DEADLINES, "4", NEWS, "5", SEARCH, "6", SITE);

    private static final Map<String, String> DEGREE_WORDS = Map.of(
            "بكالوريوس", "Bachelor", "بكالوريس", "Bachelor", "توجيهي", "Bachelor",
            "ماجستير", "Master", "ماستر", "Master",
            "دكتوراه", "PhD", "دكتوراة", "PhD", "دكتوراء", "PhD");

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy/MM/dd");

    private final ScholarshipRepository scholarships;
    private final AnnouncementRepository announcements;
    private final WhatsAppClient wa;
    private final WhatsAppProperties props;

    /**
     * @param from  the sender's phone number (WhatsApp ID)
     * @param input the text they typed, or the id of the menu row / button they tapped
     */
    @Transactional(readOnly = true)
    public void handle(String from, String input) {
        String raw = input == null ? "" : input.trim();

        if (raw.startsWith(SCHOLARSHIP_PREFIX)) {
            showScholarship(from, raw.substring(SCHOLARSHIP_PREFIX.length()));
            return;
        }
        String command = switch (raw) {
            case MENU, ALL, FULL, DEADLINES, NEWS, SEARCH, SITE -> raw;
            default -> toCommand(raw);
        };
        switch (command == null ? "" : command) {
            case MENU -> sendMenu(from);
            case ALL -> sendScholarshipList(from, "🎓 هاي كل المنح المتوفرة:", sorted(scholarships.findAll()));
            case FULL -> sendScholarshipList(from, "💰 المنح الممولة بالكامل:",
                    sorted(scholarships.findAll().stream().filter(ScholarshipBot::isFullyFunded).toList()));
            case DEADLINES -> sendDeadlines(from);
            case NEWS -> sendNews(from);
            case SEARCH -> wa.sendText(from, """
                    🔎 اكتبلي شو بدك تدور، مثلاً:
                    • اسم بلد: *تركيا* ، *ألمانيا*
                    • المرحلة: *بكالوريوس* ، *ماجستير* ، *دكتوراه*
                    • أو اسم منحة: *DAAD*""");
            case SITE -> sendSiteLinks(from);
            default -> search(from, raw);
        }
    }

    // ---------------------------------------------------------------- menu

    private String toCommand(String raw) {
        String n = normalize(raw);
        if (n.isEmpty() || GREETINGS.contains(n)) return MENU;
        if (MENU_NUMBERS.containsKey(n)) return MENU_NUMBERS.get(n);
        return null;
    }

    private void sendMenu(String to) {
        wa.sendList(to,
                "أهلاً فيك ببوت *Tawjihi Channel* للمنح الدراسية 🎓\n\n"
                        + "اضغط على *القائمة* تحت واختار شو بدك،\n"
                        + "أو اكتب اسم بلد أو مرحلة دراسية للبحث (مثلاً: تركيا، ماجستير).",
                "القائمة", "اختار",
                List.of(
                        new Row(ALL, "🎓 كل المنح", "كل المنح المتوفرة على الموقع"),
                        new Row(FULL, "💰 منح ممولة بالكامل", "رسوم + راتب + سكن"),
                        new Row(DEADLINES, "⏰ مواعيد قريبة", "المنح اللي رح يسكّر التقديم عليها قريباً"),
                        new Row(NEWS, "📰 آخر الأخبار", "آخر الإعلانات من القناة"),
                        new Row(SEARCH, "🔎 بحث", "دوّر حسب البلد أو المرحلة الدراسية"),
                        new Row(SITE, "🌐 الموقع والتيليجرام", "روابط الموقع وقناة التيليجرام")));
    }

    private void sendBackButtons(String to, String text) {
        wa.sendButtons(to, text, List.of(
                new Button(MENU, "🏠 القائمة"),
                new Button(ALL, "🎓 كل المنح")));
    }

    // ---------------------------------------------------------------- scholarships

    private void sendScholarshipList(String to, String title, List<Scholarship> list) {
        if (list.isEmpty()) {
            sendBackButtons(to, "ما في منح هون حالياً 😕\nتابع قناة التيليجرام ليوصلك كل جديد.");
            return;
        }
        List<Row> rows = new ArrayList<>();
        for (Scholarship s : list.subList(0, Math.min(list.size(), WhatsAppClient.MAX_ROWS))) {
            rows.add(new Row(SCHOLARSHIP_PREFIX + s.getId(), s.getTitle(), shortInfo(s)));
        }
        String body = title + "\nاضغط على *عرض المنح* واختار منحة لتشوف تفاصيلها.";
        if (list.size() > rows.size()) {
            body += "\n\n(عرضت أول " + rows.size() + " من أصل " + list.size() + ". الباقي على الموقع"
                    + (props.siteBase().isEmpty() ? ")" : ": " + props.siteBase() + "/#/scholarships)");
        }
        wa.sendList(to, body, "عرض المنح", "المنح", rows);
    }

    private void showScholarship(String to, String idText) {
        Optional<Scholarship> found;
        try {
            found = scholarships.findById(Long.parseLong(idText));
        } catch (NumberFormatException e) {
            found = Optional.empty();
        }
        if (found.isEmpty()) {
            sendBackButtons(to, "هاي المنحة مش موجودة أو انحذفت 😕");
            return;
        }
        Scholarship s = found.get();
        StringBuilder sb = new StringBuilder();
        sb.append("🎓 *").append(s.getTitle()).append("*\n\n");
        line(sb, "🏛 الجامعة", s.getUniversity());
        line(sb, "🌍 البلد", s.getCountry());
        line(sb, "📚 المرحلة", degreeAr(s.getDegreeLevel()));
        line(sb, "💰 التمويل", coverageAr(s.getCoverageType()));
        sb.append("⏰ آخر موعد: ").append(s.getDeadline() == null ? "غير محدد بعد" : s.getDeadline().format(DATE))
                .append(isClosed(s) ? " (انتهى التقديم)" : "").append('\n');
        bullets(sb, "📋 *الشروط:*", s.getCriteria());
        bullets(sb, "🎁 *المزايا:*", s.getBenefits());
        if (WhatsAppProperties.notBlank(s.getApplyUrl())) {
            sb.append("\n🔗 *رابط التقديم الرسمي:*\n").append(s.getApplyUrl()).append('\n');
        }
        if (!props.siteBase().isEmpty()) {
            sb.append("\n🌐 التفاصيل على الموقع:\n").append(props.siteBase()).append("/#/scholarship/").append(s.getId());
        }
        wa.sendText(to, sb.toString().trim());
        sendBackButtons(to, "بدك تشوف شي تاني؟");
    }

    private void sendDeadlines(String to) {
        LocalDate today = LocalDate.now();
        List<Scholarship> upcoming = scholarships.findAll().stream()
                .filter(s -> s.getDeadline() != null && !s.getDeadline().isBefore(today))
                .sorted(Comparator.comparing(Scholarship::getDeadline))
                .toList();
        if (upcoming.isEmpty()) {
            sendBackButtons(to, "⏰ ما في مواعيد نهائية محددة حالياً.\nتابعنا ليوصلك أول ما تنفتح المنح.");
            return;
        }
        sendScholarshipList(to, "⏰ المنح حسب أقرب موعد نهائي:", upcoming);
    }

    private void search(String to, String query) {
        String q = normalize(query);
        String degree = DEGREE_WORDS.entrySet().stream()
                .filter(e -> q.contains(normalize(e.getKey())))
                .map(Map.Entry::getValue).findFirst().orElse(null);

        List<Scholarship> matches = scholarships.findAll().stream()
                .filter(s -> degree != null
                        ? degree.equalsIgnoreCase(s.getDegreeLevel())
                        : contains(s.getTitle(), q) || contains(s.getCountry(), q) || contains(s.getUniversity(), q))
                .toList();

        if (matches.isEmpty()) {
            sendBackButtons(to, "ما لقيت منح عن \"" + query + "\" 😕\n"
                    + "جرّب اسم بلد (مثلاً: تركيا) أو مرحلة (بكالوريوس، ماجستير، دكتوراه)، أو ارجع للقائمة.");
            return;
        }
        sendScholarshipList(to, "🔎 نتائج البحث عن \"" + query + "\":", sorted(matches));
    }

    // ---------------------------------------------------------------- news & links

    private void sendNews(String to) {
        List<Announcement> latest = announcements.findAllByOrderByPublishedAtDesc();
        if (latest.isEmpty()) {
            sendBackButtons(to, "📰 ما في أخبار جديدة حالياً.");
            return;
        }
        StringBuilder sb = new StringBuilder("📰 *آخر الأخبار:*\n");
        for (Announcement a : latest.subList(0, Math.min(latest.size(), 3))) {
            sb.append("\n").append(a.isUrgent() ? "🔴 " : "▫️ ").append('*').append(a.getTitle()).append("*\n");
            if (WhatsAppProperties.notBlank(a.getBody())) {
                sb.append(WhatsAppClient.cut(a.getBody(), 400)).append('\n');
            }
        }
        if (!props.siteBase().isEmpty()) {
            sb.append("\nكل الأخبار: ").append(props.siteBase()).append("/#/news");
        }
        wa.sendText(to, sb.toString().trim());
        sendBackButtons(to, "بدك تشوف شي تاني؟");
    }

    private void sendSiteLinks(String to) {
        StringBuilder sb = new StringBuilder("🌐 *روابطنا:*\n");
        if (!props.siteBase().isEmpty()) sb.append("\n• الموقع: ").append(props.siteBase());
        if (WhatsAppProperties.notBlank(props.telegramUrl())) sb.append("\n• قناة التيليجرام: ").append(props.telegramUrl());
        sb.append("\n\nتابعونا ليوصلكم كل جديد عن المنح 🎓");
        wa.sendText(to, sb.toString());
        sendBackButtons(to, "بدك تشوف شي تاني؟");
    }

    // ---------------------------------------------------------------- helpers

    /** Open before closed, then featured first, then nearest deadline. */
    private static List<Scholarship> sorted(List<Scholarship> list) {
        return list.stream().sorted(Comparator
                .comparing(ScholarshipBot::isClosed)
                .thenComparing((Scholarship s) -> !s.isFeatured())
                .thenComparing(Scholarship::getDeadline, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(Scholarship::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
    }

    private static boolean isClosed(Scholarship s) {
        return s.getDeadline() != null && s.getDeadline().isBefore(LocalDate.now());
    }

    private static boolean isFullyFunded(Scholarship s) {
        String c = s.getCoverageType();
        return c != null && (c.toLowerCase().contains("full") || c.contains("كامل"));
    }

    private static String shortInfo(Scholarship s) {
        List<String> parts = new ArrayList<>();
        if (WhatsAppProperties.notBlank(s.getCountry())) parts.add(s.getCountry());
        if (WhatsAppProperties.notBlank(s.getDegreeLevel())) parts.add(degreeAr(s.getDegreeLevel()));
        if (isClosed(s)) parts.add("انتهى التقديم");
        else if (s.getDeadline() != null) parts.add("آخر موعد " + s.getDeadline().format(DATE));
        else if (isFullyFunded(s)) parts.add("ممولة بالكامل");
        return String.join(" · ", parts);
    }

    static String degreeAr(String d) {
        if (d == null) return null;
        return switch (d.toLowerCase()) {
            case "bachelor" -> "بكالوريوس";
            case "master" -> "ماجستير";
            case "phd" -> "دكتوراه";
            default -> d;
        };
    }

    static String coverageAr(String c) {
        if (c == null) return null;
        return switch (c.toLowerCase()) {
            case "fully funded" -> "ممولة بالكامل";
            case "partial", "partially funded" -> "تمويل جزئي";
            default -> c;
        };
    }

    private static void line(StringBuilder sb, String label, String value) {
        if (WhatsAppProperties.notBlank(value)) sb.append(label).append(": ").append(value).append('\n');
    }

    private static void bullets(StringBuilder sb, String title, String text) {
        if (!WhatsAppProperties.notBlank(text)) return;
        sb.append('\n').append(title).append('\n');
        for (String l : text.split("\\R")) {
            if (!l.isBlank()) sb.append("• ").append(l.trim()).append('\n');
        }
    }

    private static boolean contains(String field, String normalizedQuery) {
        return field != null && !normalizedQuery.isEmpty() && normalize(field).contains(normalizedQuery);
    }

    /** Lower-case, strip Arabic diacritics and unify letter variants so "ألمانيا" matches "المانيا". */
    static String normalize(String s) {
        if (s == null) return "";
        return s.toLowerCase()
                .replaceAll("[\\u064B-\\u0652\\u0640]", "")
                .replaceAll("[أإآ]", "ا")
                .replace('ة', 'ه')
                .replace('ى', 'ي')
                .replaceAll("[؟?!.,،]", "")
                .replaceAll("\\s+", " ")
                .trim();
    }
}
