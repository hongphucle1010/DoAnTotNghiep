#include <gtest/gtest.h>

#include "bloom/hasher/Murmur3Hasher.hpp"

TEST(Murmur3Hasher, Name)
{
    Murmur3Hasher hasher;
    EXPECT_EQ(hasher.name(), "Murmur3");
}

TEST(Murmur3Hasher, Hash128Deterministic)
{
    Murmur3Hasher hasher;
    uint64_t lo1, hi1, lo2, hi2;

    hasher.hash128("hello", 0, lo1, hi1);
    hasher.hash128("hello", 0, lo2, hi2);

    EXPECT_EQ(lo1, lo2);
    EXPECT_EQ(hi1, hi2);
}

TEST(Murmur3Hasher, DifferentSeedsProduceDifferentHashes)
{
    Murmur3Hasher hasher;
    uint64_t lo0, hi0, lo1, hi1;

    hasher.hash128("same", 0, lo0, hi0);
    hasher.hash128("same", 1, lo1, hi1);

    EXPECT_FALSE(lo0 == lo1 && hi0 == hi1);
}

TEST(Murmur3Hasher, DifferentInputsProduceDifferentHashes)
{
    Murmur3Hasher hasher;
    uint64_t loA, hiA, loB, hiB;

    hasher.hash128("apple", 0, loA, hiA);
    hasher.hash128("banana", 0, loB, hiB);

    EXPECT_FALSE(loA == loB && hiA == hiB);
}
