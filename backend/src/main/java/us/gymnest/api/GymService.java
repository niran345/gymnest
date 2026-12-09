package us.gymnest.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Same membership, MRR and check-in rules as web/src/lib/gym.js. */
@Service
public class GymService {

    static final int DUE_SOON_DAYS = 7;
    private static final DateTimeFormatter LOCAL_TS = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    static LocalDate date(JsonNode n) {
        String s = n != null && n.isTextual() ? n.asText() : "";
        return s.length() >= 10 ? LocalDate.parse(s.substring(0, 10)) : null;
    }

    static JsonNode plan(JsonNode ws, JsonNode m) {
        String id = m.path("planId").asText("");
        for (JsonNode p : ws.path("plans")) if (id.equals(p.path("id").asText())) return p;
        return null;
    }

    static double perMonth(String period) {
        return switch (period) {
            case "week" -> 52.0 / 12;
            case "month" -> 1;
            case "quarter" -> 1.0 / 3;
            case "year" -> 1.0 / 12;
            default -> 0;
        };
    }

    /** current · due_soon · overdue · frozen · cancelled · no_credits · low_credits · no_plan */
    public static String status(JsonNode ws, JsonNode m, LocalDate today) {
        String st = m.path("status").asText("active");
        if ("cancelled".equals(st)) return "cancelled";
        if ("frozen".equals(st)) return "frozen";
        JsonNode p = plan(ws, m);
        if (p == null) return "no_plan";
        if ("pack".equals(p.path("period").asText())) {
            int c = m.path("credits").asInt(0);
            return c <= 0 ? "no_credits" : c <= 2 ? "low_credits" : "current";
        }
        LocalDate renewal = date(m.path("renewal"));
        if (renewal == null) return "overdue";
        long d = ChronoUnit.DAYS.between(today, renewal);
        if (d < 0) return "overdue";
        return d <= DUE_SOON_DAYS ? "due_soon" : "current";
    }

    static boolean active(JsonNode m) {
        String st = m.path("status").asText("active");
        return !"cancelled".equals(st) && !"frozen".equals(st);
    }

    public double mrr(JsonNode ws) {
        double sum = 0;
        for (JsonNode m : ws.path("members")) {
            if (!active(m)) continue;
            JsonNode p = plan(ws, m);
            if (p != null) sum += p.path("price").asDouble(0) * perMonth(p.path("period").asText());
        }
        return Math.round(sum * 100) / 100.0;
    }

    public Map<String, Object> summary(JsonNode ws, LocalDate today) {
        int activeCount = 0, frozen = 0, overdue = 0, dueSoon = 0, checkinsToday = 0;
        double owed = 0, revenue = 0;
        for (JsonNode m : ws.path("members")) {
            if ("frozen".equals(m.path("status").asText())) frozen++;
            if (!active(m)) continue;
            activeCount++;
            String st = status(ws, m, today);
            if ("overdue".equals(st) || "no_credits".equals(st)) {
                overdue++;
                JsonNode p = plan(ws, m);
                if (p != null) owed += p.path("price").asDouble(0);
            }
            if ("due_soon".equals(st) || "low_credits".equals(st)) dueSoon++;
        }
        String day = today.toString(), month = day.substring(0, 7);
        for (JsonNode c : ws.path("checkins")) if (c.path("at").asText("").startsWith(day)) checkinsToday++;
        for (JsonNode p : ws.path("payments")) if (p.path("date").asText("").startsWith(month)) revenue += p.path("amount").asDouble(0);
        Map<String, Object> s = new LinkedHashMap<>();
        s.put("gym", ws.path("gym").path("name").asText(""));
        s.put("activeMembers", activeCount);
        s.put("frozen", frozen);
        s.put("checkinsToday", checkinsToday);
        s.put("overdue", overdue);
        s.put("overdueAmount", Math.round(owed * 100) / 100.0);
        s.put("dueSoon", dueSoon);
        s.put("mrr", mrr(ws));
        s.put("revenueThisMonth", Math.round(revenue * 100) / 100.0);
        return s;
    }

    public record CheckinResult(boolean ok, String member, String code, String status, List<String> reasons) {}

    /**
     * Check a member in by member code (e.g. from a QR scanner or door controller).
     * Blocks cancelled, frozen, no-plan and no-credit members, and payments more than
     * gym.graceDays late. Mutates the workspace when allowed.
     */
    public CheckinResult checkin(ObjectNode ws, String code, LocalDateTime now) {
        LocalDate today = now.toLocalDate();
        ObjectNode member = null;
        for (JsonNode m : ws.path("members")) if (code.equalsIgnoreCase(m.path("code").asText())) member = (ObjectNode) m;
        if (member == null) return new CheckinResult(false, null, code, "unknown", List.of("Member code not found."));
        String st = status(ws, member, today);
        List<String> reasons = new ArrayList<>();
        boolean ok = true;
        switch (st) {
            case "cancelled" -> { ok = false; reasons.add("Membership is cancelled."); }
            case "frozen" -> { ok = false; reasons.add("Membership is frozen."); }
            case "no_plan" -> { ok = false; reasons.add("No membership plan."); }
            case "no_credits" -> { ok = false; reasons.add("No class credits left."); }
            case "overdue" -> {
                LocalDate r = date(member.path("renewal"));
                long late = r == null ? 999 : ChronoUnit.DAYS.between(r, today);
                reasons.add(r == null ? "No payment on file." : "Payment overdue by " + late + " days.");
                if (late > ws.path("gym").path("graceDays").asInt(0)) ok = false;
            }
            default -> { }
        }
        if (member.path("waiver").asText("").isEmpty()) reasons.add("Liability waiver not signed.");
        String name = (member.path("first").asText("") + " " + member.path("last").asText("")).trim();
        if (ok) {
            ArrayNode list = ws.has("checkins") && ws.get("checkins").isArray() ? (ArrayNode) ws.get("checkins") : ws.putArray("checkins");
            ObjectNode c = list.addObject();
            c.put("id", "c" + UUID.randomUUID().toString().substring(0, 12));
            c.put("memberId", member.path("id").asText());
            c.put("at", now.format(LOCAL_TS));
            c.put("source", "api");
            JsonNode p = plan(ws, member);
            if (p != null && "pack".equals(p.path("period").asText())) member.put("credits", Math.max(0, member.path("credits").asInt(0) - 1));
        }
        return new CheckinResult(ok, name, member.path("code").asText(), st, reasons);
    }
}
