package com.thesis.crm.platform.service;

import com.thesis.crm.platform.dto.request.ChangePlanRequest;
import com.thesis.crm.platform.dto.response.GoiDichVuResponse;
import com.thesis.crm.platform.dto.response.HanMucSuDungResponse;
import com.thesis.crm.platform.dto.response.ThueBaoResponse;

import java.util.List;
import java.util.UUID;

public interface SubscriptionService {
    List<GoiDichVuResponse> getPlans();
    ThueBaoResponse getCurrentSubscription();
    ThueBaoResponse changePlan(ChangePlanRequest request);
    ThueBaoResponse activatePaidPlan(UUID tenantId, UUID targetPlanId, UUID actorUserId);
    HanMucSuDungResponse getCurrentUsage();

    /**
     * Dong bo han muc (usage_records: CONVERSATION, AI_TOKEN, USER, DOCUMENT) theo dinh muc cua goi.
     *
     * <p>Danh cho cac duong ADMIN tu kich hoat/doi goi (xac nhan giao dich thu cong, doi goi doanh
     * nghiep) — vốn chạy trong ngữ cảnh platform-admin. Khac {@code activatePaidPlan}/{@code changePlan},
     * ham nay KHONG goi {@code tenantTransactionScope.apply}: no giu nguyen ngu canh dang co (platform
     * admin ghi duoc usage_records nho policy V123), tranh doi ngu canh RLS giua transaction. Khong co
     * buoc nay thi khach da tra tien/duoc nang goi van bi chan o han muc goi cu.
     */
    void dongBoHanMucTheoGoi(UUID tenantId, UUID subscriptionId, UUID planId);
}
