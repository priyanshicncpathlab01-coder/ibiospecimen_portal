package com.example.demo.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Currency;
import java.util.List;

/**
 * Proposal pricing, the one place amounts are calculated. src/utils/proposals.js repeats the same steps for the live
 * preview only; the server's result is what is stored.
 *
 * Rounding is HALF_UP to the currency's minor unit (2 decimals for USD, 0 for JPY):
 *   net price            = round(base price × (1 − included discount % / 100))
 *   line net subtotal    = round(quantity × net price)
 *   net subtotal         = Σ line net subtotals
 *   shipping             = 0 when free shipping is ticked
 *   total proposal amount = net subtotal + shipping + tax amount          (what the client pays)
 *   supplier fee         = round(net subtotal × transaction fee % / 100)  (paid by the supplier, never added to the total)
 *   supplier payout      = total proposal amount − supplier fee
 * The included discount is applied once, inside the net price, and never again to the subtotal or total.
 * Missing values in a draft count as zero.
 */
public final class ProposalPricing {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private ProposalPricing() {
    }

    public record Line(BigDecimal quantity, BigDecimal basePrice) {
    }

    public record LineResult(BigDecimal netPrice, BigDecimal netSubtotal) {
    }

    public record Result(List<LineResult> lines, BigDecimal netSubtotal, BigDecimal shippingCost, BigDecimal taxAmount,
                         BigDecimal totalAmount, BigDecimal transactionFeeAmount, BigDecimal supplierPayout) {
    }

    public static int minorUnits(String currency) {
        int digits = Currency.getInstance(currency).getDefaultFractionDigits();
        return Math.max(digits, 0);
    }

    public static Result calculate(String currency, List<Line> lines, BigDecimal discountPercent,
                                   BigDecimal shippingCost, boolean freeShipping, BigDecimal taxAmount,
                                   BigDecimal transactionFeePercent) {
        int scale = minorUnits(currency);
        BigDecimal factor = BigDecimal.ONE.subtract(orZero(discountPercent).movePointLeft(2));

        List<LineResult> results = lines.stream().map(line -> {
            BigDecimal netPrice = round(orZero(line.basePrice()).multiply(factor), scale);
            BigDecimal subtotal = round(orZero(line.quantity()).multiply(netPrice), scale);
            return new LineResult(netPrice, subtotal);
        }).toList();

        BigDecimal netSubtotal = results.stream().map(LineResult::netSubtotal)
                .reduce(BigDecimal.ZERO.setScale(scale), BigDecimal::add);
        BigDecimal shipping = freeShipping ? BigDecimal.ZERO.setScale(scale) : round(orZero(shippingCost), scale);
        BigDecimal tax = round(orZero(taxAmount), scale);
        BigDecimal total = netSubtotal.add(shipping).add(tax);
        BigDecimal fee = round(netSubtotal.multiply(orZero(transactionFeePercent)).divide(HUNDRED), scale);
        return new Result(results, netSubtotal, shipping, tax, total, fee, total.subtract(fee));
    }

    private static BigDecimal round(BigDecimal value, int scale) {
        return value.setScale(scale, RoundingMode.HALF_UP);
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
