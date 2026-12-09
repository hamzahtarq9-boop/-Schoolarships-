package pl.tawjihi.scholarships;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import pl.tawjihi.scholarships.entity.AdminUser;
import pl.tawjihi.scholarships.repository.AdminUserRepository;

import java.security.SecureRandom;
import java.util.Base64;

/**
 * Makes sure an admin account exists.
 * - If none exists, it is created with ADMIN_USERNAME / ADMIN_PASSWORD (env vars).
 * - If the admin still has the old public default password, it is replaced with ADMIN_PASSWORD.
 * A password changed later from the dashboard is never overwritten on restart.
 */
@Configuration
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);
    private static final String LEGACY_DEFAULT = "ChangeMe123!";

    @Bean
    CommandLineRunner initAdmin(AdminUserRepository repo, PasswordEncoder encoder,
                                @Value("${app.admin.username:admin}") String username,
                                @Value("${app.admin.password:}") String password) {
        return args -> {
            String pwd = password;
            if (pwd == null || pwd.isBlank()) {
                byte[] b = new byte[12];
                new SecureRandom().nextBytes(b);
                pwd = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
                log.warn("ADMIN_PASSWORD is not set. Generated one-time admin password: {}", pwd);
            }
            AdminUser admin = repo.findByUsername(username).orElse(null);
            if (admin == null) {
                admin = new AdminUser();
                admin.setUsername(username);
                admin.setRole("ADMIN");
                admin.setPassword(encoder.encode(pwd));
                repo.save(admin);
                log.info("Admin user '{}' created.", username);
            } else if (encoder.matches(LEGACY_DEFAULT, admin.getPassword()) && (password != null && !password.isBlank())) {
                admin.setPassword(encoder.encode(password));
                repo.save(admin);
                log.info("Admin default password replaced with ADMIN_PASSWORD.");
            }
        };
    }
}
