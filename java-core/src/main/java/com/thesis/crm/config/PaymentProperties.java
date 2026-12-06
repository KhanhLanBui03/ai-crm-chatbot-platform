package com.thesis.crm.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;

@Configuration
@ConfigurationProperties(prefix = "crm.payment")
public class PaymentProperties {

    private String bankCode = "MB";
    private String accountNumber = "0123456789";
    private String accountName = "CONG TY AI CRM VIET NAM";
    private String qrTemplate = "compact2";
    private String sepayApiKey = "";
    private int orderTtlMinutes = 15;
    private boolean allowDevSimulate = true;

    private static final Logger log = LoggerFactory.getLogger(PaymentProperties.class);

    /** So tai khoan mac dinh — chi la cho giu cho, khong phai tai khoan that. */
    private static final String STK_GIU_CHO = "0123456789";

    /**
     * Chan khoi dong khi cau hinh thanh toan o trang thai nua voi.
     *
     * <p>Hai the hong am tham ma kiem o day bat duoc:
     *
     * <ol>
     *   <li><b>Tat simulate ma khong co API key.</b> Luc do moi webhook tu SePay deu bi
     *       {@code verifySepayApiKey} tra 401 — dung ve bao mat, nhung hau qua la KHONG MOT AI
     *       thanh toan duoc, trong khi khong co loi nao o phia nguoi dung va log thi im. Loi chi
     *       lo ra khi co khach that chuyen tien roi khong duoc kich hoat goi.
     *   <li><b>Tat simulate ma van dung so tai khoan giu cho.</b> Da do: img.vietqr.io tra ve anh
     *       QR binh thuong (HTTP 200, ~46 KB) cho so tai khoan khong ton tai — no KHONG kiem tra.
     *       Nghia la ma QR trong y nhu that tren man hinh, chi khi quet bang app ngan hang moi
     *       biet la rong. Day la kieu loi tu minh cung kho phat hien.
     * </ol>
     *
     * <p>Hong to tieng hon la hong am tham: thieu cau hinh thi app khong len, con hon la len roi
     * nhan tien ma khong kich hoat duoc goi.
     */
    @PostConstruct
    void kiemTraCauHinh() {
        if (allowDevSimulate) {
            log.warn("[THANH TOAN] Dang o che do DEV: cho phep tu bao 'da chuyen khoan' ma khong "
                    + "can tien that (crm.payment.allow-dev-simulate=true). KHONG dung o production.");
            return;
        }
        if (!StringUtils.hasText(sepayApiKey)) {
            throw new IllegalStateException(
                    "Cau hinh thanh toan nua voi: da tat allow-dev-simulate nhung chua dat "
                    + "crm.payment.sepay-api-key. Moi webhook SePay se bi tra 401 va khong khach nao "
                    + "thanh toan duoc. Dat SEPAY_WEBHOOK_API_KEY, hoac bat lai allow-dev-simulate.");
        }
        if (STK_GIU_CHO.equals(accountNumber == null ? null : accountNumber.trim())) {
            throw new IllegalStateException(
                    "Cau hinh thanh toan nua voi: da tat allow-dev-simulate nhung so tai khoan van la "
                    + "cho giu cho " + STK_GIU_CHO + ". Ma QR se hien ra binh thuong nhung khong "
                    + "chuyen khoan duoc. Dat PAYMENT_ACCOUNT_NUMBER thanh so tai khoan that.");
        }
        log.info("[THANH TOAN] Che do THAT: {} - {} ({}), webhook SePay yeu cau API key.",
                bankCode, accountNumber, accountName);
    }

    public String getBankCode() {
        return bankCode;
    }

    public void setBankCode(String bankCode) {
        this.bankCode = bankCode;
    }

    public String getAccountNumber() {
        return accountNumber;
    }

    public void setAccountNumber(String accountNumber) {
        this.accountNumber = accountNumber;
    }

    public String getAccountName() {
        return accountName;
    }

    public void setAccountName(String accountName) {
        this.accountName = accountName;
    }

    public String getQrTemplate() {
        return qrTemplate;
    }

    public void setQrTemplate(String qrTemplate) {
        this.qrTemplate = qrTemplate;
    }

    public String getSepayApiKey() {
        return sepayApiKey;
    }

    public void setSepayApiKey(String sepayApiKey) {
        this.sepayApiKey = sepayApiKey;
    }

    public int getOrderTtlMinutes() {
        return orderTtlMinutes;
    }

    public void setOrderTtlMinutes(int orderTtlMinutes) {
        this.orderTtlMinutes = orderTtlMinutes;
    }

    public boolean isAllowDevSimulate() {
        return allowDevSimulate;
    }

    public void setAllowDevSimulate(boolean allowDevSimulate) {
        this.allowDevSimulate = allowDevSimulate;
    }
}
