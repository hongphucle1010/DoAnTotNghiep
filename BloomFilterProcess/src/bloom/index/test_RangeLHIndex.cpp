#include <gtest/gtest.h>

#include "bloom/index/RangeLHIndex.hpp"

TEST(RangeLHIndex, InsertAndPointQuery)
{
    RangeLHIndex index;
    index.insert("key1", 10);
    index.insert("key1", 20);
    index.insert("key2", 30);

    auto r1 = index.pointQuery("key1");
    ASSERT_EQ(r1.size(), 2u);
    EXPECT_TRUE(r1[0] == 10 || r1[1] == 10);
    EXPECT_TRUE(r1[0] == 20 || r1[1] == 20);

    auto r2 = index.pointQuery("key2");
    ASSERT_EQ(r2.size(), 1u);
    EXPECT_EQ(r2[0], 30);

    auto r3 = index.pointQuery("key3");
    EXPECT_TRUE(r3.empty());
}

TEST(RangeLHIndex, Remove)
{
    RangeLHIndex index;
    index.insert("a", 1);
    index.insert("a", 2);
    index.remove("a", 1);

    auto r = index.pointQuery("a");
    ASSERT_EQ(r.size(), 1u);
    EXPECT_EQ(r[0], 2);
}

TEST(RangeLHIndex, RangeQuery)
{
    RangeLHIndex index;
    index.insert("apple", 1);
    index.insert("banana", 2);
    index.insert("cherry", 3);
    index.insert("date", 4);
    index.insert("elderberry", 5);

    // Range [banana, date) - endpoints implementation-dependent
    auto r = index.rangeQuery("banana", "date");
    EXPECT_GE(r.size(), 2u);  // At least banana, cherry
    EXPECT_LE(r.size(), 3u);  // Possibly date depending on range semantics

    // Subrange [banana, "c") - keys >= banana and < "c" gives only banana
    auto r2 = index.rangeQuery("banana", "c");
    ASSERT_EQ(r2.size(), 1u);
    EXPECT_EQ(r2[0], 2);  // banana
}

TEST(RangeLHIndex, Aggregate)
{
    RangeLHIndex index;
    index.insert("a", 10);
    index.insert("b", 20);
    index.insert("c", 30);

    double sum = index.aggregate("a", "d", [](const std::string &, Pointer p)
                                { return static_cast<double>(p); });
    EXPECT_DOUBLE_EQ(sum, 60.0);
}
