#include <gtest/gtest.h>

#include "bloom/serialize/JsonHeaderBinaryPayloadSerializer.hpp"
#include "bloom/filter/BloomBuilder.hpp"
#include "bloom/filter/BloomConfig.hpp"

TEST(JsonHeaderBinaryPayloadSerializer, RoundTrip)
{
    JsonHeaderBinaryPayloadSerializer ser;
    BloomBuilder builder;
    auto bf = builder.withConfig(BloomConfig{256, 5, 0}).buildStandard();

    bf->add("foo");
    bf->add("bar");

    auto bytes = ser.toBytes(*bf);
    ASSERT_FALSE(bytes.empty());

    auto restored = ser.fromBytes(bytes.data(), bytes.size());
    ASSERT_NE(restored, nullptr);
    EXPECT_EQ(restored->bitSize(), 256u);
    EXPECT_EQ(restored->hashCount(), 5u);
    EXPECT_TRUE(restored->mightContain("foo"));
    EXPECT_TRUE(restored->mightContain("bar"));
    EXPECT_FALSE(restored->mightContain("baz"));
}

TEST(JsonHeaderBinaryPayloadSerializer, NullDataReturnsNull)
{
    JsonHeaderBinaryPayloadSerializer ser;
    auto result = ser.fromBytes(nullptr, 100);
    EXPECT_EQ(result, nullptr);
}

TEST(JsonHeaderBinaryPayloadSerializer, EmptyDataReturnsNull)
{
    JsonHeaderBinaryPayloadSerializer ser;
    uint8_t data[] = {1};
    auto result = ser.fromBytes(data, 0);
    EXPECT_EQ(result, nullptr);
}
