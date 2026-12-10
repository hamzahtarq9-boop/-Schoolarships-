package pl.tawjihi.scholarships.whatsapp;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * WhatsApp Cloud API settings (from Meta for Developers), read from environment variables.
 *
 * @param verifyToken   any secret word you choose; you type the same word in Meta's webhook settings
 * @param accessToken   the access token Meta gives you (System User token for production)
 * @param phoneNumberId the "Phone number ID" shown in Meta's WhatsApp > API Setup page
 * @param appSecret     the app secret (App settings > Basic), used to check that requests really come from Meta
 * @param apiVersion    Graph API version
 * @param siteUrl       public URL of the website, used for links in replies
 * @param telegramUrl   Telegram channel link
 */
@ConfigurationProperties(prefix = "app.whatsapp")
public record WhatsAppProperties(
        String verifyToken,
        String accessToken,
        String phoneNumberId,
        String appSecret,
        String apiVersion,
        String siteUrl,
        String telegramUrl
) {
    public boolean canSend() {
        return notBlank(accessToken) && notBlank(phoneNumberId);
    }

    public boolean checksSignature() {
        return notBlank(appSecret);
    }

    public String siteBase() {
        if (!notBlank(siteUrl)) return "";
        return siteUrl.endsWith("/") ? siteUrl.substring(0, siteUrl.length() - 1) : siteUrl;
    }

    static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
