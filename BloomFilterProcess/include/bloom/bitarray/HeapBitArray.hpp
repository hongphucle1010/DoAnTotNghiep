#pragma once

#include "bloom/bitarray/BitArray.hpp"

#include <vector>

/**
 * Heap-allocated bit array using std::vector.
 * Suitable for bloom filters that fit in process memory.
 */
class HeapBitArray : public BitArray {
public:
    explicit HeapBitArray(size_t numBits);

    bool get(size_t i) const override;
    void set(size_t i) override;
    void clear() override;
    size_t length() const override;
    void orWith(const BitArray& other) override;
    void andWith(const BitArray& other) override;

    std::unique_ptr<BitArray> clone() const override;

private:
    std::vector<uint8_t> data_;
    size_t numBits_;
};
