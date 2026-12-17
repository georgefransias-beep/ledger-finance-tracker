
package com.ledger.budget;

import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import com.ledger.common.Categories;
import com.ledger.transaction.Transaction;
import com.ledger.transaction.TransactionRepository;
import com.ledger.transaction.TransactionType;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/api/budgets")
public class BudgetController {

    public record BudgetRequest(
            @NotBlank(message = "Choose a category.") String category,
            @Size(max = 60, message = "Keep the budget name under 60 characters.") String displayName,
            @NotNull @Positive(message = "Enter a limit greater than zero.") Long monthlyLimit) {}

    public record BudgetView(
            String id,
            String category,
            String displayName,
            long monthlyLimit,
            long spent,
            long remaining,
            int percentUsed) {}

    private final BudgetRepository budgets;
    private final TransactionRepository transactions;

    public BudgetController(BudgetRepository budgets, TransactionRepository transactions) {
        this.budgets = budgets;
        this.transactions = transactions;
    }

    @GetMapping
    public List<BudgetView> list(@AuthenticationPrincipal String userId) {
        LocalDate today = LocalDate.now();

        List<Transaction> thisMonth =
                transactions.findByUserIdOrderByTxDateDescIdDesc(userId).stream()
                .filter(t -> t.getType() == TransactionType.EXPENSE)
                .filter(t -> t.getTxDate().getYear() == today.getYear()
                        && t.getTxDate().getMonth() == today.getMonth())
                .toList();

        return budgets.findByUserIdOrderByCategoryAsc(userId).stream().map(b -> {
            long spent = thisMonth.stream()
                    .filter(t -> t.getCategory().equals(b.getCategory()))
                    .mapToLong(Transaction::getAmount)
                    .sum();

            long limit = b.getMonthlyLimit();
            int pct = limit == 0 ? 0
                    : (int) Math.min(999, Math.round(spent * 100.0 / limit));

            return new BudgetView(
                    b.getId(),
                    b.getCategory(),
                    b.getDisplayName(),
                    limit,
                    spent,
                    Math.max(0, limit - spent),
                    pct
            );
        }).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BudgetView create(
            @AuthenticationPrincipal String userId,
            @Valid @RequestBody BudgetRequest req) {

        validateCategory(req.category());

        if (budgets.findByUserIdAndCategory(userId, req.category()).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You already have a budget for " + req.category() + ". Edit it instead."
            );
        }

        Budget b = budgets.save(
                new Budget(userId, req.category(), displayName(req), req.monthlyLimit())
        );

        return list(userId).stream()
                .filter(v -> v.id().equals(b.getId()))
                .findFirst()
                .orElseThrow();
    }

    @PutMapping("/{id}")
    public BudgetView update(
            @AuthenticationPrincipal String userId,
            @PathVariable String id,
            @Valid @RequestBody BudgetRequest req) {

        validateCategory(req.category());

        Budget b = owned(id, userId);

        budgets.findByUserIdAndCategory(userId, req.category())
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "You already have a budget for " + req.category() + "."
                    );
                });

        b.update(req.category(), displayName(req), req.monthlyLimit());

        budgets.save(b);

        return list(userId).stream()
                .filter(v -> v.id().equals(id))
                .findFirst()
                .orElseThrow();
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(
            @AuthenticationPrincipal String userId,
            @PathVariable String id) {

        budgets.delete(owned(id, userId));
    }

    private Budget owned(String id, String userId) {
        return budgets.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Budget not found."
                ));
    }

    private static void validateCategory(String category) {
        if (!Categories.EXPENSE.contains(category)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Budgets can only be set for expense categories."
            );
        }
    }

    private static String displayName(BudgetRequest req) {
        String name = req.displayName();
        if (name == null || name.isBlank()) return req.category();
        return name.trim();
    }
}
