#include <gtest/gtest.h>

#include "bloom/filter/StandardBloomFilter.hpp"
#include "bloom/bitarray/HeapBitArray.hpp"
#include "bloom/index/DoubleHashingStrategy.hpp"
#include "bloom/hasher/Murmur3Hasher.hpp"

#include <memory>

namespace
{

    std::unique_ptr<StandardBloomFilter> makeFilter(size_t m = 1024, size_t k = 7, uint64_t seed = 0)
    {
        auto bits = std::make_unique<HeapBitArray>(m);
        auto indexer = std::make_shared<DoubleHashingStrategy>(
            std::make_shared<Murmur3Hasher>());
        return std::make_unique<StandardBloomFilter>(
            m, k, seed, std::move(bits), indexer);
    }

} // namespace

TEST(StandardBloomFilter, AddAndMightContain)
{
    auto bf = makeFilter();
    EXPECT_FALSE(bf->mightContain("foo"));
    EXPECT_FALSE(bf->mightContain("bar"));

    bf->add("foo");
    EXPECT_TRUE(bf->mightContain("foo"));
    EXPECT_FALSE(bf->mightContain("bar"));

    bf->add("bar");
    EXPECT_TRUE(bf->mightContain("foo"));
    EXPECT_TRUE(bf->mightContain("bar"));
}

TEST(StandardBloomFilter, Clear)
{
    auto bf = makeFilter();
    bf->add("foo");
    bf->add("bar");
    EXPECT_TRUE(bf->mightContain("foo"));
    EXPECT_TRUE(bf->mightContain("bar"));

    bf->clear();
    EXPECT_FALSE(bf->mightContain("foo"));
    EXPECT_FALSE(bf->mightContain("bar"));
}

TEST(StandardBloomFilter, BitSizeAndHashCount)
{
    auto bf = makeFilter(2048, 11);
    EXPECT_EQ(bf->bitSize(), 2048u);
    EXPECT_EQ(bf->hashCount(), 11u);
}

TEST(StandardBloomFilter, UnionWith)
{
    auto a = makeFilter();
    auto b = makeFilter();

    a->add("foo");
    b->add("bar");

    a->unionWith(*b);

    EXPECT_TRUE(a->mightContain("foo"));
    EXPECT_TRUE(a->mightContain("bar"));
}

TEST(StandardBloomFilter, IntersectWith)
{
    auto a = makeFilter();
    auto b = makeFilter();

    a->add("foo");
    a->add("bar");
    b->add("foo");
    b->add("baz");

    a->intersectWith(*b);

    EXPECT_TRUE(a->mightContain("foo"));
    EXPECT_FALSE(a->mightContain("bar"));
    EXPECT_FALSE(a->mightContain("baz"));
}

TEST(StandardBloomFilter, GetBit)
{
    auto bf = makeFilter(64, 3); // Small filter for predictable indices
    bf->add("x");

    // After add, some bits should be set (we can't predict which without hash impl detail)
    size_t setCount = 0;
    for (size_t i = 0; i < 64; ++i)
    {
        if (bf->getBit(i))
            ++setCount;
    }
    EXPECT_GT(setCount, 0u);
    EXPECT_LE(setCount, 3u); // At most k bits for one item
}
