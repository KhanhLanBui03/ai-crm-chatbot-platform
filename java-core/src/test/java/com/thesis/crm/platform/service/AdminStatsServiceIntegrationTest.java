package com.thesis.crm.platform.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.thesis.crm.platform.dto.AdminStatsDtos.PhanTichNenTang;
import com.thesis.crm.platform.dto.AdminStatsDtos.ThongKeNenTang;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;

/**
 * {@link AdminStatsService} trên Postgres THẬT.
 *
 * <p>Giá trị của bài kiểm này nằm ở chỗ nó CHẠY mọi câu JPQL của service. Hibernate chỉ phân
 * tích cú pháp {@code createQuery(...)} lúc chạy, nên một tên trường gõ sai hay một phép gộp
 * trả kiểu khác với kiểu đang ép sẽ im lặng qua được bước biên dịch rồi nổ trên máy thật.
 * Bốn phương thức ở đây phủ hết mười câu truy vấn của service.
 *
 * <p>Cơ sở dữ liệu trống là trạng thái hợp lệ: khi đó mọi phép đếm bằng 0 và những chỉ số cần
 * mẫu số như độ trễ trung bình phải là {@code null} — đúng nghĩa "chưa đo được". Chính cái
 * {@code null} đó là thứ ngăn giao diện hiển thị 0 ms như một con số đã đo.
 */
@SpringBootTest
class AdminStatsServiceIntegrationTest {

    static final PostgreSQLContainer<?> PG = new PostgreSQLContainer<>(
            DockerImageName.parse("pgvector/pgvector:pg16").asCompatibleSubstituteFor("postgres"))
            .withDatabaseName("thesis_crm")
            .withUsername("crm_owner")
            .withPassword("changeme")
            .withCopyFileToContainer(
                    MountableFile.forHostPath(Path.of("..", "scripts", "init-db.sql").toAbsolutePath()),
                    "/docker-entrypoint-initdb.d/00-init.sql");

    static {
        PG.start();
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", PG::getJdbcUrl);
        r.add("spring.datasource.username", () -> "crm_app");
        r.add("spring.datasource.password", () -> "changeme");
        r.add("spring.flyway.user", () -> "crm_owner");
        r.add("spring.flyway.password", () -> "changeme");
        r.add("eureka.client.enabled", () -> "false");
        r.add("crm.outbox.publisher.enabled", () -> "false");
    }

    @Autowired AdminStatsService adminStatsService;

    @Test
    void tongQuanChayDuocVaDemKhopTongSoDoanhNghiep() {
        ThongKeNenTang tq = adminStatsService.layTongQuan();

        assertThat(tq).isNotNull();
        assertThat(tq.tinhLuc()).isNotNull();
        assertThat(tq.tongDoanhNghiep()).isGreaterThanOrEqualTo(0);
        // Tổng phải đúng bằng tổng các nhóm trạng thái, nếu không là sót một trạng thái.
        assertThat(tq.doanhNghiepHoatDong()
                + tq.doanhNghiepDungThu()
                + tq.doanhNghiepBiKhoa()
                + tq.doanhNghiepHetHan())
                .isEqualTo(tq.tongDoanhNghiep());
        assertThat(tq.phanBoTheoGoi()).isNotNull();
        assertThat(tq.tangTruongThang()).hasSize(6);
    }

    @Test
    void phanTichChayDuocVaChiSoThieuMauSoThiLaNull() {
        PhanTichNenTang pt = adminStatsService.layPhanTich(30);

        assertThat(pt).isNotNull();
        assertThat(pt.tuNgay()).isBeforeOrEqualTo(pt.denNgay());
        assertThat(pt.tokenTheoNgay()).isNotNull();
        assertThat(pt.phanBoNhanh()).isNotNull();
        assertThat(pt.phanBoMoHinh()).isNotNull();
        assertThat(pt.phanBoKenh()).isNotNull();
        assertThat(pt.topDoanhNghiep()).isNotNull();

        if (pt.chiSo().tongLuotXuLy() == 0) {
            assertThat(pt.chiSo().doTreTrungBinhMs()).isNull();
            assertThat(pt.chiSo().tiLeTuChoi()).isNull();
        }
    }

    @Test
    void taiNguyenAiChayDuocVaSapTheoTokenGiamDan() {
        var ds = adminStatsService.layTaiNguyenAi(30);

        assertThat(ds).isNotNull();
        assertThat(ds).isSortedAccordingTo(
                (a, b) -> Long.compare(b.tokenDaDung(), a.tokenDaDung()));
        ds.forEach(d -> {
            assertThat(d.tenantId()).isNotNull();
            // Chưa có lượt nào thì không có mẫu số để chia — phải là null, không phải 0.
            if (d.soLuotXuLy() == 0) {
                assertThat(d.doTreTrungBinhMs()).isNull();
            }
        });
    }

    @Test
    void danhSachGoiChayDuoc() {
        var goi = adminStatsService.layDanhSachGoi();

        assertThat(goi).isNotNull();
        goi.forEach(g -> {
            assertThat(g.code()).isNotBlank();
            assertThat(g.soDoanhNghiepDangDung()).isGreaterThanOrEqualTo(0);
        });
    }
}
