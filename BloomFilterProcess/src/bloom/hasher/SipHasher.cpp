#include "bloom/hasher/SipHasher.hpp"

#include <cstdint>
#include <cstring>

namespace
{

    inline uint64_t rotl64(uint64_t x, int r)
    {
        return (x << r) | (x >> (64 - r));
    }

    void sipRound(uint64_t &v0, uint64_t &v1, uint64_t &v2, uint64_t &v3)
    {
        v0 += v1;
        v2 += v3;
        v1 = rotl64(v1, 13);
        v3 = rotl64(v3, 16);
        v1 ^= v0;
        v3 ^= v2;
        v0 = rotl64(v0, 32);
        v2 += v1;
        v0 += v3;
        v1 = rotl64(v1, 17);
        v3 = rotl64(v3, 21);
        v1 ^= v2;
        v3 ^= v0;
        v2 = rotl64(v2, 32);
    }

    uint64_t sipHash(const uint8_t *in, size_t inlen, uint64_t k0, uint64_t k1)
    {
        uint64_t v0 = 0x736f6d6570736575ULL ^ k0;
        uint64_t v1 = 0x646f72616e646f6dULL ^ k1;
        uint64_t v2 = 0x6c7967656e657261ULL ^ k0;
        uint64_t v3 = 0x7465646279746573ULL ^ k1;

        const uint64_t *blocks = reinterpret_cast<const uint64_t *>(in);
        size_t nblocks = inlen / 8;

        for (size_t i = 0; i < nblocks; i++)
        {
            uint64_t m = blocks[i];
            v3 ^= m;
            sipRound(v0, v1, v2, v3);
            sipRound(v0, v1, v2, v3);
            v0 ^= m;
        }

        uint64_t last = 0;
        size_t off = nblocks * 8;
        switch (inlen & 7)
        {
        case 7:
            last |= static_cast<uint64_t>(in[off + 6]) << 48;
            [[fallthrough]];
        case 6:
            last |= static_cast<uint64_t>(in[off + 5]) << 40;
            [[fallthrough]];
        case 5:
            last |= static_cast<uint64_t>(in[off + 4]) << 32;
            [[fallthrough]];
        case 4:
            last |= static_cast<uint64_t>(in[off + 3]) << 24;
            [[fallthrough]];
        case 3:
            last |= static_cast<uint64_t>(in[off + 2]) << 16;
            [[fallthrough]];
        case 2:
            last |= static_cast<uint64_t>(in[off + 1]) << 8;
            [[fallthrough]];
        case 1:
            last |= static_cast<uint64_t>(in[off + 0]);
            break;
        }
        last |= static_cast<uint64_t>(inlen) << 56;
        v3 ^= last;
        sipRound(v0, v1, v2, v3);
        sipRound(v0, v1, v2, v3);
        v0 ^= last;
        v2 ^= 0xff;
        sipRound(v0, v1, v2, v3);
        sipRound(v0, v1, v2, v3);
        sipRound(v0, v1, v2, v3);
        sipRound(v0, v1, v2, v3);
        return v0 ^ v1 ^ v2 ^ v3;
    }

} // namespace

void SipHasher::hash128(const std::string &item, uint64_t seed,
                        uint64_t &outLo, uint64_t &outHi) const
{
    uint64_t k0 = seed;
    uint64_t k1 = seed ^ 0x9e3779b97f4a7c15ULL;
    outLo = sipHash(reinterpret_cast<const uint8_t *>(item.data()),
                    item.size(), k0, k1);
    outHi = sipHash(reinterpret_cast<const uint8_t *>(item.data()),
                    item.size(), k0 ^ 0xdeadbeef, k1 ^ 0xcafebabe);
}
