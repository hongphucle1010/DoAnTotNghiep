#include <gtest/gtest.h>

#include "bloom/bitarray/HeapBitArray.hpp"

TEST(HeapBitArray, InitialState)
{
    HeapBitArray ba(64);
    EXPECT_EQ(ba.length(), 64u);
    for (size_t i = 0; i < 64; ++i)
        EXPECT_FALSE(ba.get(i)) << "bit " << i << " should be 0";
}

TEST(HeapBitArray, SetAndGet)
{
    HeapBitArray ba(128);
    ba.set(0);
    ba.set(7);
    ba.set(8);
    ba.set(127);

    EXPECT_TRUE(ba.get(0));
    EXPECT_TRUE(ba.get(7));
    EXPECT_TRUE(ba.get(8));
    EXPECT_TRUE(ba.get(127));

    EXPECT_FALSE(ba.get(1));
    EXPECT_FALSE(ba.get(63));
}

TEST(HeapBitArray, Clear)
{
    HeapBitArray ba(64);
    ba.set(0);
    ba.set(31);
    ba.clear();

    EXPECT_FALSE(ba.get(0));
    EXPECT_FALSE(ba.get(31));
}

TEST(HeapBitArray, OrWith)
{
    HeapBitArray a(64);
    HeapBitArray b(64);
    a.set(0);
    a.set(1);
    b.set(1);
    b.set(2);

    a.orWith(b);

    EXPECT_TRUE(a.get(0));
    EXPECT_TRUE(a.get(1));
    EXPECT_TRUE(a.get(2));
}

TEST(HeapBitArray, AndWith)
{
    HeapBitArray a(64);
    HeapBitArray b(64);
    a.set(0);
    a.set(1);
    a.set(2);
    b.set(1);
    b.set(2);
    b.set(3);

    a.andWith(b);

    EXPECT_FALSE(a.get(0));
    EXPECT_TRUE(a.get(1));
    EXPECT_TRUE(a.get(2));
    EXPECT_FALSE(a.get(3));
}

TEST(HeapBitArray, Clone)
{
    HeapBitArray a(64);
    a.set(5);
    a.set(10);

    auto b = a.clone();
    ASSERT_NE(b, nullptr);
    EXPECT_EQ(b->length(), 64u);
    EXPECT_TRUE(b->get(5));
    EXPECT_TRUE(b->get(10));
    EXPECT_FALSE(b->get(0));
}

TEST(HeapBitArray, SetOutOfRangeThrows)
{
    HeapBitArray ba(64);
    EXPECT_THROW(ba.set(64), std::out_of_range);
}
