package com.example.skillora_platform.payout;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;

import com.example.skillora_platform.commerce.entity.Order;
import com.example.skillora_platform.commerce.entity.OrderItem;
import com.example.skillora_platform.config.PayoutProperties;
import com.example.skillora_platform.config.RefundProperties;
import com.example.skillora_platform.course.entity.Course;
import com.example.skillora_platform.payout.entity.RevenueEntry;
import com.example.skillora_platform.payout.repository.RevenueEntryRepository;
import com.example.skillora_platform.payout.service.RevenueLedger;
import com.example.skillora_platform.user.entity.Role;
import com.example.skillora_platform.user.entity.RoleName;
import com.example.skillora_platform.user.entity.User;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class RevenueLedgerTest {

    private static final LocalDateTime PAID_AT = LocalDateTime.of(2026, 12, 28, 23, 30);

    /** Every line must add up to the price, also when the shares have to be rounded. */
    @ParameterizedTest
    @CsvSource({
            // currency, price, platform %, gateway %, tax %, platform, gateway, tax, net
            "VND, 100000, 30, 0, 0, 30000, 0, 0, 70000",
            "VND, 96667, 30, 0, 0, 29000, 0, 0, 67667",
            "VND, 99999, 30, 2.2, 7, 30000, 2200, 4746, 63053",
            "VND, 1, 50, 50, 0, 1, 0, 0, 0",
            "USD, 9.99, 30, 0, 0, 3.00, 0, 0, 6.99"
    })
    void shouldSplitThePriceWithoutLosingAnything(String currency, BigDecimal price, BigDecimal platformRate,
            BigDecimal gatewayRate, BigDecimal taxRate, BigDecimal platform, BigDecimal gateway, BigDecimal tax,
            BigDecimal net) {
        RevenueEntry line = sell(new PayoutProperties(platformRate, gatewayRate, taxRate),
                RoleName.INSTRUCTOR, currency, price);

        assertThat(line.getPlatformFee()).isEqualByComparingTo(platform);
        assertThat(line.getGatewayFee()).isEqualByComparingTo(gateway);
        assertThat(line.getTaxAmount()).isEqualByComparingTo(tax);
        assertThat(line.getNetAmount()).isEqualByComparingTo(net);
        assertThat(platform.add(gateway).add(tax).add(net)).isEqualByComparingTo(price);
        assertThat(line.getAvailableAt()).isEqualTo(PAID_AT.plusDays(7));
        assertThat(line.getPlatformFeePercent()).isEqualByComparingTo(platformRate);
    }

    @Test
    void shouldKeepAnAdminsOwnCourseForThePlatform() {
        RevenueEntry line = sell(new PayoutProperties(new BigDecimal("30"), BigDecimal.ONE, BigDecimal.TEN),
                RoleName.ADMIN, "VND", new BigDecimal("100000"));

        assertThat(line.getPlatformFee()).isEqualByComparingTo("100000");
        assertThat(line.getNetAmount()).isZero();
    }

    @Test
    void shouldRefuseSharesThatCannotBeRight() {
        BigDecimal zero = BigDecimal.ZERO;
        assertThatThrownBy(() -> new PayoutProperties(new BigDecimal("-1"), zero, zero))
                .hasMessageContaining("platform-fee-percent");
        assertThatThrownBy(() -> new PayoutProperties(new BigDecimal("30.125"), zero, zero))
                .hasMessageContaining("two decimals");
        assertThatThrownBy(() -> new PayoutProperties(new BigDecimal("60"), new BigDecimal("41"), zero))
                .hasMessageContaining("exceed 100");
    }

    private RevenueEntry sell(PayoutProperties properties, RoleName role, String currency, BigDecimal price) {
        RevenueEntryRepository repository = mock(RevenueEntryRepository.class);
        User instructor = User.builder().roles(Set.of(Role.builder().name(role).build())).build();
        Order order = Order.builder().currency(currency).paidAt(PAID_AT).build();
        OrderItem item = OrderItem.builder().id(1L).order(order).finalPrice(price)
                .course(Course.builder().instructor(instructor).build()).build();

        new RevenueLedger(repository, properties, new RefundProperties(Duration.ofDays(7), 20)).recordSale(item);

        ArgumentCaptor<RevenueEntry> saved = ArgumentCaptor.forClass(RevenueEntry.class);
        verify(repository).save(saved.capture());
        return saved.getValue();
    }
}
