package us.gymnest.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"gymnest.api-key=s3cret", "gymnest.data-dir=${java.io.tmpdir}/gymnest-key-${random.uuid}"})
@AutoConfigureMockMvc
@DirtiesContext
class ApiKeyTest {

    @Autowired MockMvc mvc;

    @Test
    void keyRequiredExceptHealth() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk());
        mvc.perform(get("/api/workspace")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/workspace").header("X-API-Key", "wrong")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/workspace").header("X-API-Key", "s3cret")).andExpect(status().isNotFound());
        mvc.perform(options("/api/workspace")).andExpect(status().isOk());
    }
}
