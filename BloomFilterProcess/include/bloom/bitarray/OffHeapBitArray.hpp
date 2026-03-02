#pragma once

#include "bloom/bitarray/BitArray.hpp"

#include <cstddef>
#include <cstdint>

/**
 * Off-heap (raw memory) bit array.
 * Uses raw allocation for large bloom filters to avoid heap overhead.
 */
class OffHeapBitArray : public BitArray
{
public:
    explicit OffHeapBitArray(size_t numBits);
    ~OffHeapBitArray() override;

    OffHeapBitArray(const OffHeapBitArray &) = delete;
    OffHeapBitArray &operator=(const OffHeapBitArray &) = delete;
    OffHeapBitArray(OffHeapBitArray &&) = delete;
    OffHeapBitArray &operator=(OffHeapBitArray &&) = delete;

    bool get(size_t i) const override;
    void set(size_t i) override;
    void clear() override;
    size_t length() const override;
    void orWith(const BitArray &other) override;
    void andWith(const BitArray &other) override;

    std::unique_ptr<BitArray> clone() const override;

private:
    OffHeapBitArray(size_t numBits, const uint8_t *src, size_t srcBytes);

    uint8_t *data_{nullptr};
    size_t numBits_;
    size_t numBytes_;
};
