package us.gymnest.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ApiController {

    private final WorkspaceStore store;
    private final GymService gym;

    public ApiController(WorkspaceStore store, GymService gym) {
        this.store = store;
        this.gym = gym;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP", "app", "GymNest", "mode", "spring-boot");
    }

    @GetMapping("/workspace")
    public ResponseEntity<?> getWorkspace() {
        return store.load().<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(404).body(Map.of("error", "no gym data yet")));
    }

    @PutMapping("/workspace")
    public ResponseEntity<?> putWorkspace(@RequestBody JsonNode ws) {
        if (ws == null || !ws.isObject() || !ws.path("gym").isObject() || !ws.path("members").isArray()) {
            return ResponseEntity.badRequest().body(Map.of("error", "body must be GymNest data with gym and members"));
        }
        store.save(ws);
        return ResponseEntity.ok(Map.of("ok", true, "savedAt", Instant.now().toString(), "members", ws.path("members").size()));
    }

    @GetMapping("/summary")
    public ResponseEntity<?> summary() {
        return store.load().<ResponseEntity<?>>map(ws -> ResponseEntity.ok(gym.summary(ws, LocalDate.now())))
                .orElseGet(() -> ResponseEntity.status(404).body(Map.of("error", "no gym data yet")));
    }

    /** Check in by member code: {"code":"GN-1001"}. 200 when allowed, 403 when refused, 404 for unknown codes. */
    @PostMapping("/checkins")
    public synchronized ResponseEntity<?> checkin(@RequestBody Map<String, String> body) {
        String code = body == null ? "" : String.valueOf(body.getOrDefault("code", "")).trim();
        if (code.isEmpty()) return ResponseEntity.badRequest().body(Map.of("error", "code is required"));
        var loaded = store.load();
        if (loaded.isEmpty()) return ResponseEntity.status(404).body(Map.of("error", "no gym data yet"));
        ObjectNode ws = (ObjectNode) loaded.get();
        GymService.CheckinResult r = gym.checkin(ws, code, LocalDateTime.now());
        if ("unknown".equals(r.status())) return ResponseEntity.status(404).body(r);
        if (r.ok()) store.save(ws);
        return ResponseEntity.status(r.ok() ? 200 : 403).body(r);
    }

    @ExceptionHandler(org.springframework.http.converter.HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> unreadable() {
        return ResponseEntity.badRequest().body(Map.of("error", "invalid JSON"));
    }
}
