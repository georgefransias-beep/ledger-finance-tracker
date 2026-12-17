
package com.ledger.budget;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "budgets")
@CompoundIndex(
    name = "uk_budget_user_category",
    def = "{'userId': 1, 'category': 1}",
    unique = true
)
public class Budget {

    @Id
    private String id;

    private String userId;

    private String category;

    // The name shown in the UI. The category stays fixed so spending and color keep working.
    private String displayName;

    // Monthly spending limit in whole rupiah.
    private long monthlyLimit;

    protected Budget() {}

    public Budget(String userId, String category, long monthlyLimit) {
        this(userId, category, category, monthlyLimit);
    }

    public Budget(String userId, String category, String displayName, long monthlyLimit) {
        this.userId = userId;
        this.category = category;
        this.displayName = displayName;
        this.monthlyLimit = monthlyLimit;
    }

    public void update(String category, String displayName, long monthlyLimit) {
        this.category = category;
        this.displayName = displayName;
        this.monthlyLimit = monthlyLimit;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getCategory() { return category; }
    public String getDisplayName() {
        return displayName == null || displayName.isBlank() ? category : displayName;
    }
    public long getMonthlyLimit() { return monthlyLimit; }
}
