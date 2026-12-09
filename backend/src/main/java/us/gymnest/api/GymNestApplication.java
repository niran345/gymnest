package us.gymnest.api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/** GymNest shared gym API. Stores the gym's data as one JSON document on disk. */
@SpringBootApplication
public class GymNestApplication {
    public static void main(String[] args) {
        SpringApplication.run(GymNestApplication.class, args);
    }
}
