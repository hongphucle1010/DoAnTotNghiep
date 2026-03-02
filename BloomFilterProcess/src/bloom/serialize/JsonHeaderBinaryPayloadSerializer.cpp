#include "bloom/serialize/JsonHeaderBinaryPayloadSerializer.hpp"
#include "bloom/filter/StandardBloomFilter.hpp"
#include "bloom/bitarray/HeapBitArray.hpp"
#include "bloom/hasher/Murmur3Hasher.hpp"
#include "bloom/index/DoubleHashingStrategy.hpp"

#include <cstring>
#include <sstream>
#include <string>

std::vector<uint8_t> JsonHeaderBinaryPayloadSerializer::toBytes(
    const BloomFilter &bf) const
{
    size_t m = bf.bitSize();
    size_t k = bf.hashCount();
    size_t numBytes = (m + 7) / 8;
    std::vector<uint8_t> payload(numBytes, 0);
    for (size_t i = 0; i < m; ++i)
    {
        if (bf.getBit(i))
        {
            size_t byteIdx = i / 8;
            size_t bitIdx = i % 8;
            payload[byteIdx] |= (1u << bitIdx);
        }
    }
    std::ostringstream header;
    header << "{\"type\":\"StandardBloomFilter\",\"m\":" << m
           << ",\"k\":" << k << ",\"payloadLen\":" << numBytes << "}\n";
    std::string hdr = header.str();
    std::vector<uint8_t> result(hdr.begin(), hdr.end());
    result.insert(result.end(), payload.begin(), payload.end());
    return result;
}

std::unique_ptr<BloomFilter> JsonHeaderBinaryPayloadSerializer::fromBytes(
    const uint8_t *data, size_t size) const
{
    if (!data || size < 2)
        return nullptr;
    size_t newline = 0;
    while (newline < size && data[newline] != '\n')
        ++newline;
    if (newline >= size)
        return nullptr;

    std::string hdr(data, data + newline);
    size_t m = 1024, k = 7;
    if (hdr.find("\"m\":") != std::string::npos)
    {
        size_t pos = hdr.find("\"m\":");
        if (pos != std::string::npos)
            m = static_cast<size_t>(std::stoull(hdr.substr(pos + 4)));
    }
    if (hdr.find("\"k\":") != std::string::npos)
    {
        size_t pos = hdr.find("\"k\":");
        if (pos != std::string::npos)
            k = static_cast<size_t>(std::stoull(hdr.substr(pos + 4)));
    }

    size_t payloadOff = newline + 1;
    size_t payloadLen = size - payloadOff;
    size_t expectedBytes = (m + 7) / 8;
    if (payloadLen < expectedBytes)
        return nullptr;

    auto bits = std::make_unique<HeapBitArray>(m);
    for (size_t i = 0; i < m && i < payloadLen * 8; ++i)
    {
        size_t byteIdx = i / 8;
        size_t bitIdx = i % 8;
        if (payloadOff + byteIdx < size &&
            (data[payloadOff + byteIdx] & (1u << bitIdx)))
            bits->set(i);
    }

    auto indexer = std::make_shared<DoubleHashingStrategy>(
        std::make_shared<Murmur3Hasher>());
    return std::make_unique<StandardBloomFilter>(
        m, k, 0, std::move(bits), indexer);
}
