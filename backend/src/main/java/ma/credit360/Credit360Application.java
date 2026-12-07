package ma.credit360;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class Credit360Application {
    public static void main(String[] args) {
        SpringApplication.run(Credit360Application.class, args);
    }
}
