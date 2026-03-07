#include <gtest/gtest.h>

#include "bloom/filter/BloomBuilder.hpp"
#include "bloom/filter/BloomConfig.hpp"
#include "bloom/bitarray/HeapBitArray.hpp"

TEST(BloomBuilder, BuildStandardWithDefaults)
{
    BloomBuilder builder;
    auto bf = builder.withConfig(BloomConfig{512, 5, 0}).buildStandard();

    ASSERT_NE(bf, nullptr);
    EXPECT_EQ(bf->bitSize(), 512u);
    EXPECT_EQ(bf->hashCount(), 5u);

    bf->add("test");
    EXPECT_TRUE(bf->mightContain("test"));
    EXPECT_FALSE(bf->mightContain("other"));
}

TEST(BloomBuilder, BuildBlocked)
{
    BloomBuilder builder;
    auto bf = builder.withConfig(BloomConfig{1024, 7, 0}).buildBlocked(64);

    ASSERT_NE(bf, nullptr);
    bf->add("item");
    EXPECT_TRUE(bf->mightContain("item"));
}

TEST(BloomBuilder, BuildCounting)
{
    BloomBuilder builder;
    auto bf = builder.withConfig(BloomConfig{1024, 7, 0}).buildCounting(4);

    ASSERT_NE(bf, nullptr);
    bf->add("item");
    EXPECT_TRUE(bf->mightContain("item"));
}

TEST(BloomBuilder, CustomBitArray)
{
    BloomBuilder builder;
    auto bits = std::make_unique<HeapBitArray>(256);
    auto bf = builder.withConfig(BloomConfig{256, 3, 42})
                  .withBitArray(std::move(bits))
                  .buildStandard();

    ASSERT_NE(bf, nullptr);
    EXPECT_EQ(bf->bitSize(), 256u);
    bf->add("custom");
    EXPECT_TRUE(bf->mightContain("custom"));
}
