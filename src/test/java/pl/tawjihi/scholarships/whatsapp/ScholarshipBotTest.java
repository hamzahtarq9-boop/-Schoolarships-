package pl.tawjihi.scholarships.whatsapp;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import pl.tawjihi.scholarships.entity.Announcement;
import pl.tawjihi.scholarships.entity.Scholarship;
import pl.tawjihi.scholarships.repository.AnnouncementRepository;
import pl.tawjihi.scholarships.repository.ScholarshipRepository;
import pl.tawjihi.scholarships.whatsapp.WhatsAppClient.Row;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ScholarshipBotTest {

    ScholarshipRepository scholarships = mock(ScholarshipRepository.class);
    AnnouncementRepository announcements = mock(AnnouncementRepository.class);
    WhatsAppClient wa = mock(WhatsAppClient.class);
    WhatsAppProperties props = new WhatsAppProperties("v", "t", "p", null, null, "https://site.example/", "https://t.me/x");
    ScholarshipBot bot = new ScholarshipBot(scholarships, announcements, wa, props);

    Scholarship turkey = s(1L, "منحة تركيا", "تركيا", "Bachelor", "Fully Funded", LocalDate.now().plusDays(30), false);
    Scholarship germany = s(2L, "منح DAAD", "ألمانيا", "Master", "Fully Funded", null, true);
    Scholarship partial = s(3L, "منحة جزئية", "بولندا", "Master", "Partial", LocalDate.now().minusDays(1), false);

    @BeforeEach
    void setUp() {
        when(scholarships.findAll()).thenReturn(List.of(turkey, germany, partial));
        when(scholarships.findById(1L)).thenReturn(Optional.of(turkey));
    }

    @SuppressWarnings("unchecked")
    private List<Row> sentRows() {
        ArgumentCaptor<List<Row>> rows = ArgumentCaptor.forClass(List.class);
        verify(wa).sendList(eq("970"), anyString(), anyString(), anyString(), rows.capture());
        return rows.getValue();
    }

    @Test
    void greetingShowsMenu() {
        bot.handle("970", "مرحبا");
        assertThat(sentRows()).extracting(Row::id)
                .containsExactly("ALL", "FULL", "DEADLINES", "NEWS", "SEARCH", "SITE");
    }

    @Test
    void allListsFeaturedFirst() {
        bot.handle("970", "ALL");
        assertThat(sentRows()).extracting(Row::id).containsExactly("SCH_2", "SCH_1", "SCH_3");
    }

    @Test
    void numberShortcutWorks() {
        bot.handle("970", "2");
        assertThat(sentRows()).extracting(Row::id).containsExactly("SCH_2", "SCH_1");
    }

    @Test
    void deadlinesSkipPastAndUnset() {
        bot.handle("970", "DEADLINES");
        assertThat(sentRows()).extracting(Row::id).containsExactly("SCH_1");
    }

    @Test
    void searchByCountryIgnoresHamza() {
        bot.handle("970", "المانيا");
        assertThat(sentRows()).extracting(Row::id).containsExactly("SCH_2");
    }

    @Test
    void searchByDegree() {
        bot.handle("970", "منح ماجستير");
        assertThat(sentRows()).extracting(Row::id).containsExactly("SCH_2", "SCH_3");
    }

    @Test
    void unknownSearchOffersButtons() {
        bot.handle("970", "كندا");
        verify(wa).sendButtons(eq("970"), contains("ما لقيت"), anyList());
        verify(wa, never()).sendList(any(), any(), any(), any(), any());
    }

    @Test
    void detailsContainLinks() {
        bot.handle("970", "SCH_1");
        ArgumentCaptor<String> text = ArgumentCaptor.forClass(String.class);
        verify(wa).sendText(eq("970"), text.capture());
        assertThat(text.getValue())
                .contains("منحة تركيا", "بكالوريوس", "ممولة بالكامل", "• شرط", "https://apply.example/1",
                        "https://site.example/#/scholarship/1");
    }

    @Test
    void missingScholarship() {
        bot.handle("970", "SCH_abc");
        verify(wa).sendButtons(eq("970"), contains("مش موجودة"), anyList());
    }

    @Test
    void news() {
        Announcement a = new Announcement();
        a.setTitle("خبر مهم");
        a.setBody("تفاصيل");
        a.setUrgent(true);
        when(announcements.findAllByOrderByPublishedAtDesc()).thenReturn(List.of(a));
        bot.handle("970", "NEWS");
        verify(wa).sendText(eq("970"), contains("🔴 *خبر مهم*"));
    }

    @Test
    void cutRespectsLimit() {
        String cut = WhatsAppClient.cut("منحة الحكومة التركية الطويلة جداً جداً", 24);
        assertThat(cut.codePointCount(0, cut.length())).isEqualTo(24);
        assertThat(cut).endsWith("…");
    }

    private static Scholarship s(Long id, String title, String country, String degree, String coverage,
                                 LocalDate deadline, boolean featured) {
        Scholarship s = new Scholarship();
        s.setId(id);
        s.setTitle(title);
        s.setCountry(country);
        s.setDegreeLevel(degree);
        s.setCoverageType(coverage);
        s.setDeadline(deadline);
        s.setFeatured(featured);
        s.setCriteria("شرط");
        s.setApplyUrl("https://apply.example/" + id);
        return s;
    }
}
