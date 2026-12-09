package us.gymnest.api;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/** Requires the X-API-Key header on every /api call except health checks and CORS preflight. */
public class ApiKeyFilter extends OncePerRequestFilter {

    private final byte[] key;

    public ApiKeyFilter(String apiKey) {
        this.key = apiKey == null ? new byte[0] : apiKey.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        boolean open = key.length == 0
                || "OPTIONS".equalsIgnoreCase(req.getMethod())
                || "/api/health".equals(req.getRequestURI());
        String sent = req.getHeader("X-API-Key");
        if (open || (sent != null && MessageDigest.isEqual(key, sent.getBytes(StandardCharsets.UTF_8)))) {
            chain.doFilter(req, res);
            return;
        }
        res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        res.setContentType("application/json");
        res.getWriter().write("{\"error\":\"invalid or missing X-API-Key\"}");
    }
}
