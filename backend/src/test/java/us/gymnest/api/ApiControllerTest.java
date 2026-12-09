package us.gymnest.api;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"gymnest.api-key=", "gymnest.data-dir=${java.io.tmpdir}/gymnest-test-${random.uuid}"})
@AutoConfigureMockMvc
@DirtiesContext
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ApiControllerTest {

    @Autowired MockMvc mvc;

    static String gym() {
        LocalDate t = LocalDate.now();
        return """
            {"gym":{"name":"Test Gym","graceDays":3},
             "plans":[{"id":"mo","name":"Monthly","price":60,"period":"month"},
                      {"id":"yr","name":"Yearly","price":600,"period":"year"},
                      {"id":"pk","name":"Pack","price":50,"period":"pack","credits":5}],
             "members":[
               {"id":"a","code":"GN-1001","first":"Ana","last":"Ruiz","planId":"mo","status":"active","renewal":"%s","waiver":"x"},
               {"id":"b","code":"GN-1002","first":"Ben","last":"Ode","planId":"mo","status":"active","renewal":"%s","waiver":"x"},
               {"id":"c","code":"GN-1003","first":"Cy","last":"Lam","planId":"yr","status":"frozen","renewal":"%s"},
               {"id":"d","code":"GN-1004","first":"Di","last":"Fox","planId":"pk","status":"active","credits":1,"waiver":"x"},
               {"id":"e","code":"GN-1005","first":"Ed","last":"Yu","planId":"mo","status":"active","renewal":"%s"}],
             "payments":[{"id":"p1","memberId":"a","amount":60,"date":"%s"}],
             "checkins":[]}
            """.formatted(t.plusDays(20), t.minusDays(10), t.plusDays(100), t.minusDays(2), t);
    }

    @Test @Order(1)
    void healthAndEmpty() throws Exception {
        mvc.perform(get("/api/health")).andExpect(status().isOk()).andExpect(jsonPath("$.app").value("GymNest"));
        mvc.perform(get("/api/workspace")).andExpect(status().isNotFound());
        mvc.perform(get("/api/summary")).andExpect(status().isNotFound());
    }

    @Test @Order(2)
    void rejectsBadBodies() throws Exception {
        mvc.perform(put("/api/workspace").contentType(MediaType.APPLICATION_JSON).content("{\"x\":1}")).andExpect(status().isBadRequest());
        mvc.perform(put("/api/workspace").contentType(MediaType.APPLICATION_JSON).content("not json")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/checkins").contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isBadRequest());
    }

    @Test @Order(3)
    void saveLoadAndSummary() throws Exception {
        mvc.perform(put("/api/workspace").contentType(MediaType.APPLICATION_JSON).content(gym()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.members").value(5));
        mvc.perform(get("/api/workspace")).andExpect(status().isOk()).andExpect(jsonPath("$.gym.name").value("Test Gym"));
        mvc.perform(get("/api/summary")).andExpect(status().isOk())
                .andExpect(jsonPath("$.activeMembers").value(4))
                .andExpect(jsonPath("$.frozen").value(1))
                .andExpect(jsonPath("$.overdue").value(2))
                .andExpect(jsonPath("$.overdueAmount").value(120.0))
                .andExpect(jsonPath("$.mrr").value(180.0))
                .andExpect(jsonPath("$.revenueThisMonth").value(60.0));
    }

    @Test @Order(4)
    void checkinRules() throws Exception {
        String json = MediaType.APPLICATION_JSON_VALUE;
        mvc.perform(post("/api/checkins").contentType(json).content("{\"code\":\"GN-1001\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.ok").value(true)).andExpect(jsonPath("$.member").value("Ana Ruiz"));
        mvc.perform(post("/api/checkins").contentType(json).content("{\"code\":\"gn-1002\"}"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.reasons[0]", containsString("overdue by 10")));
        mvc.perform(post("/api/checkins").contentType(json).content("{\"code\":\"GN-1003\"}")).andExpect(status().isForbidden());
        mvc.perform(post("/api/checkins").contentType(json).content("{\"code\":\"GN-1005\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.reasons", hasItem(containsString("waiver"))));
        mvc.perform(post("/api/checkins").contentType(json).content("{\"code\":\"GN-1004\"}")).andExpect(status().isOk());
        mvc.perform(post("/api/checkins").contentType(json).content("{\"code\":\"GN-1004\"}"))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value("no_credits"));
        mvc.perform(post("/api/checkins").contentType(json).content("{\"code\":\"GN-9999\"}")).andExpect(status().isNotFound());
        mvc.perform(get("/api/workspace")).andExpect(jsonPath("$.checkins", hasSize(3))).andExpect(jsonPath("$.members[3].credits").value(0));
        mvc.perform(get("/api/summary")).andExpect(jsonPath("$.checkinsToday").value(3));
    }
}
