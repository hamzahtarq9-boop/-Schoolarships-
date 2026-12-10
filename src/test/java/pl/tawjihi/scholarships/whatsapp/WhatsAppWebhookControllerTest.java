package pl.tawjihi.scholarships.whatsapp;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class WhatsAppWebhookControllerTest {

    ScholarshipBot bot = mock(ScholarshipBot.class);
    WhatsAppProperties props = new WhatsAppProperties("my-token", "t", "p", "secret", null, null, null);
    MockMvc mvc = MockMvcBuilders.standaloneSetup(
            new WhatsAppWebhookController(props, bot, new ObjectMapper())).build();

    static final String TEXT = """
            {"entry":[{"changes":[{"value":{"messages":[
              {"id":"m1","from":"970599","type":"text","text":{"body":"مرحبا"}}]}}]}]}""";
    static final String LIST_REPLY = """
            {"entry":[{"changes":[{"value":{"messages":[
              {"id":"m2","from":"970599","type":"interactive",
               "interactive":{"type":"list_reply","list_reply":{"id":"SCH_5","title":"x"}}}]}}]}]}""";

    @Test
    void verifiesWithCorrectToken() throws Exception {
        mvc.perform(get("/api/whatsapp/webhook")
                        .param("hub.mode", "subscribe").param("hub.verify_token", "my-token").param("hub.challenge", "42"))
                .andExpect(status().isOk()).andExpect(content().string("42"));
    }

    @Test
    void rejectsWrongToken() throws Exception {
        mvc.perform(get("/api/whatsapp/webhook")
                        .param("hub.mode", "subscribe").param("hub.verify_token", "nope").param("hub.challenge", "42"))
                .andExpect(status().isForbidden());
    }

    @Test
    void passesTextToBot() throws Exception {
        postSigned(TEXT);
        verify(bot).handle("970599", "مرحبا");
    }

    @Test
    void passesMenuChoiceIdToBot() throws Exception {
        postSigned(LIST_REPLY);
        verify(bot).handle("970599", "SCH_5");
    }

    @Test
    void duplicateDeliveryHandledOnce() throws Exception {
        postSigned(TEXT);
        postSigned(TEXT);
        verify(bot, times(1)).handle(anyString(), anyString());
    }

    @Test
    void rejectsBadSignature() throws Exception {
        mvc.perform(post("/api/whatsapp/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Hub-Signature-256", "sha256=00").content(TEXT))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(bot);
    }

    private void postSigned(String json) throws Exception {
        byte[] body = json.getBytes(StandardCharsets.UTF_8);
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec("secret".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        mvc.perform(post("/api/whatsapp/webhook").contentType(MediaType.APPLICATION_JSON)
                        .header("X-Hub-Signature-256", "sha256=" + HexFormat.of().formatHex(mac.doFinal(body)))
                        .content(body))
                .andExpect(status().isOk());
    }
}
