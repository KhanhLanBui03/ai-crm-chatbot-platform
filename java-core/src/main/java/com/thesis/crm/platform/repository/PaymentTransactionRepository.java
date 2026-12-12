package com.thesis.crm.platform.repository;

import com.thesis.crm.platform.entity.PaymentTransaction;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, UUID> {

    List<PaymentTransaction> findTop50ByTenantIdOrderByCreatedAtDesc(UUID tenantId);

    Optional<PaymentTransaction> findByIdAndTenantId(UUID id, UUID tenantId);

    Optional<PaymentTransaction> findByOrderCode(String orderCode);

    boolean existsBySepayTransactionId(String sepayTransactionId);

    @Query(value = "SELECT platform.find_payment_tenant_by_order_code(:orderCode)", nativeQuery = true)
    UUID findTenantIdByOrderCode(@Param("orderCode") String orderCode);
}
