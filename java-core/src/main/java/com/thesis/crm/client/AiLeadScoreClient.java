package com.thesis.crm.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.thesis.crm.client.AiSummaryClient.SummarizeMessage;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Chấm điểm tiềm năng khách hàng — gọi đồng bộ {@code POST /v1/ai/score-lead} bên ai-service.
 */
@Component
public class AiLeadScoreClient {

    private final AiServiceClient ai;

    public AiLeadScoreClient(AiServiceClient ai) {
        this.ai = ai;
    }

    public ScoreResponse score(UUID tenantId, ScoreRequest body) {
        return ai.post(tenantId, b -> b.path("/v1/ai/score-lead").build(), body, ScoreResponse.class);
    }

    public record ScoreRequest(
            UUID conversationId,
            List<SummarizeMessage> messages,
            boolean contactHasPhone,
            boolean contactHasEmail,
            String interestedProduct,
            BigDecimal budgetMin,
            BigDecimal budgetMax,
            String urgency) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ScoreFactor(
            @JsonProperty("name") String name,
            @JsonProperty("contribution") int contribution,
            @JsonProperty("value") String value) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ExtractedSignals(
            @JsonProperty("interestedProduct") String interestedProduct,
            @JsonProperty("budgetVnd") BigDecimal budgetVnd,
            @JsonProperty("urgency") String urgency) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ScoreResponse(
            @JsonProperty("score") int score,
            @JsonProperty("modelVersion") String modelVersion,
            @JsonProperty("confidence") String confidence,
            @JsonProperty("topFactors") List<ScoreFactor> topFactors,
            @JsonProperty("features") Map<String, Object> features,
            @JsonProperty("extracted") ExtractedSignals extracted,
            @JsonProperty("computedAt") Instant computedAt) {
    }
}
