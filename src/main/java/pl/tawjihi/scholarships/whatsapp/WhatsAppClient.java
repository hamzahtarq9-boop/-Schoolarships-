package pl.tawjihi.scholarships.whatsapp;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Sends messages through the WhatsApp Cloud API (graph.facebook.com).
 * When the access token / phone number ID are not set, messages are only written to the log,
 * so the bot can be tried locally without a Meta account.
 */
@Slf4j
@Component
public class WhatsAppClient {

    /** WhatsApp limits (characters). */
    static final int MAX_TEXT = 4096;
    static final int MAX_INTERACTIVE_BODY = 1024;
    static final int MAX_ROW_TITLE = 24;
    static final int MAX_ROW_DESCRIPTION = 72;
    static final int MAX_BUTTON_TITLE = 20;
    static final int MAX_ROWS = 10;
    static final int MAX_BUTTONS = 3;

    public record Row(String id, String title, String description) {}
    public record Button(String id, String title) {}

    private final WhatsAppProperties props;
    private final RestClient rest;

    public WhatsAppClient(WhatsAppProperties props, RestClient.Builder builder) {
        this.props = props;
        String version = WhatsAppProperties.notBlank(props.apiVersion()) ? props.apiVersion() : "v21.0";
        this.rest = builder.baseUrl("https://graph.facebook.com/" + version).build();
    }

    public void sendText(String to, String text) {
        Map<String, Object> body = base(to, "text");
        body.put("text", Map.of("body", cut(text, MAX_TEXT), "preview_url", true));
        send(body);
    }

    /** A message with a "menu" button that opens a list of up to 10 choices. */
    public void sendList(String to, String text, String buttonLabel, String sectionTitle, List<Row> rows) {
        List<Map<String, Object>> rowMaps = new ArrayList<>();
        for (Row r : rows.subList(0, Math.min(rows.size(), MAX_ROWS))) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.id());
            m.put("title", cut(r.title(), MAX_ROW_TITLE));
            if (WhatsAppProperties.notBlank(r.description())) {
                m.put("description", cut(r.description(), MAX_ROW_DESCRIPTION));
            }
            rowMaps.add(m);
        }
        Map<String, Object> interactive = new LinkedHashMap<>();
        interactive.put("type", "list");
        interactive.put("body", Map.of("text", cut(text, MAX_INTERACTIVE_BODY)));
        interactive.put("action", Map.of(
                "button", cut(buttonLabel, MAX_BUTTON_TITLE),
                "sections", List.of(Map.of("title", cut(sectionTitle, MAX_ROW_TITLE), "rows", rowMaps))));
        Map<String, Object> body = base(to, "interactive");
        body.put("interactive", interactive);
        send(body);
    }

    /** A message with up to 3 quick-reply buttons. */
    public void sendButtons(String to, String text, List<Button> buttons) {
        List<Map<String, Object>> btns = new ArrayList<>();
        for (Button b : buttons.subList(0, Math.min(buttons.size(), MAX_BUTTONS))) {
            btns.add(Map.of("type", "reply",
                    "reply", Map.of("id", b.id(), "title", cut(b.title(), MAX_BUTTON_TITLE))));
        }
        Map<String, Object> interactive = new LinkedHashMap<>();
        interactive.put("type", "button");
        interactive.put("body", Map.of("text", cut(text, MAX_INTERACTIVE_BODY)));
        interactive.put("action", Map.of("buttons", btns));
        Map<String, Object> body = base(to, "interactive");
        body.put("interactive", interactive);
        send(body);
    }

    private Map<String, Object> base(String to, String type) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("messaging_product", "whatsapp");
        body.put("recipient_type", "individual");
        body.put("to", to);
        body.put("type", type);
        return body;
    }

    private void send(Map<String, Object> body) {
        if (!props.canSend()) {
            log.info("[WhatsApp not configured] would send: {}", body);
            return;
        }
        try {
            rest.post()
                .uri("/{phoneId}/messages", props.phoneNumberId())
                .header("Authorization", "Bearer " + props.accessToken())
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
        } catch (RestClientException e) {
            log.warn("WhatsApp send failed: {}", e.getMessage());
        }
    }

    /** Shortens text to a WhatsApp limit, counting characters the way WhatsApp does (code points). */
    static String cut(String s, int max) {
        if (s == null) return "";
        if (s.codePointCount(0, s.length()) <= max) return s;
        int end = s.offsetByCodePoints(0, max - 1);
        return s.substring(0, end) + "…";
    }
}
