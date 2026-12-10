package pl.tawjihi.scholarships.whatsapp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * The URL Meta calls: https://YOUR-SITE/api/whatsapp/webhook
 *  - GET  : one-time check when you save the webhook in Meta's dashboard
 *  - POST : every incoming WhatsApp message
 */
@Slf4j
@RestController
@RequestMapping("/api/whatsapp/webhook")
@RequiredArgsConstructor
public class WhatsAppWebhookController {

    private final WhatsAppProperties props;
    private final ScholarshipBot bot;
    private final ObjectMapper mapper;

    /** Meta may deliver the same message more than once; remember recent ids to answer only once. */
    private final Set<String> seen = Collections.synchronizedSet(Collections.newSetFromMap(
            new LinkedHashMap<String, Boolean>() {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, Boolean> e) {
                    return size() > 1000;
                }
            }));

    @GetMapping(produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> verify(@RequestParam(name = "hub.mode", required = false) String mode,
                                         @RequestParam(name = "hub.verify_token", required = false) String token,
                                         @RequestParam(name = "hub.challenge", required = false) String challenge) {
        if ("subscribe".equals(mode) && WhatsAppProperties.notBlank(props.verifyToken())
                && props.verifyToken().equals(token) && challenge != null) {
            return ResponseEntity.ok(challenge);
        }
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body("verification failed");
    }

    @PostMapping
    public ResponseEntity<Void> receive(@RequestBody byte[] raw,
                                        @RequestHeader(name = "X-Hub-Signature-256", required = false) String signature) {
        if (props.checksSignature() && !validSignature(raw, signature)) {
            log.warn("Rejected WhatsApp webhook with an invalid signature");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            JsonNode root = mapper.readTree(raw);
            for (JsonNode entry : root.path("entry")) {
                for (JsonNode change : entry.path("changes")) {
                    for (JsonNode msg : change.path("value").path("messages")) {
                        handleMessage(msg);
                    }
                }
            }
        } catch (Exception e) {
            // Always answer 200 so Meta doesn't keep re-sending a message that broke the bot.
            log.error("Failed to handle WhatsApp webhook", e);
        }
        return ResponseEntity.ok().build();
    }

    private void handleMessage(JsonNode msg) {
        String id = msg.path("id").asText("");
        if (!id.isEmpty() && !seen.add(id)) return;

        String from = msg.path("from").asText("");
        if (from.isEmpty()) return;

        String input = switch (msg.path("type").asText("")) {
            case "text" -> msg.path("text").path("body").asText("");
            case "interactive" -> {
                JsonNode i = msg.path("interactive");
                yield i.has("list_reply") ? i.path("list_reply").path("id").asText("")
                        : i.path("button_reply").path("id").asText("");
            }
            case "button" -> msg.path("button").path("payload").asText("");
            default -> ""; // images, voice notes, stickers… → show the menu
        };
        bot.handle(from, input);
    }

    private boolean validSignature(byte[] raw, String header) {
        if (header == null || !header.startsWith("sha256=")) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(props.appSecret().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String expected = "sha256=" + HexFormat.of().formatHex(mac.doFinal(raw));
            return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                    header.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }
}
