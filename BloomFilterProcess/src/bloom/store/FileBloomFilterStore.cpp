#include "bloom/store/FileBloomFilterStore.hpp"

#include <fstream>
#include <filesystem>

namespace fs = std::filesystem;

FileBloomFilterStore::FileBloomFilterStore(const std::string &basePath,
                                           std::shared_ptr<Serializer> serializer)
    : basePath_(basePath),
      serializer_(std::move(serializer))
{
    if (!serializer_)
        throw std::invalid_argument("FileBloomFilterStore: null serializer");
    fs::create_directories(basePath_);
}

std::string FileBloomFilterStore::pathFor(const std::string &name) const
{
    std::string safe;
    for (char c : name)
    {
        if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
            (c >= '0' && c <= '9') || c == '_' || c == '-')
            safe += c;
    }
    if (safe.empty())
        safe = "unnamed";
    return (fs::path(basePath_) / (safe + ".bf")).string();
}

void FileBloomFilterStore::save(const std::string &name, const BloomFilter &bf)
{
    auto bytes = serializer_->toBytes(bf);
    std::ofstream f(pathFor(name), std::ios::binary);
    if (!f)
        throw std::runtime_error("FileBloomFilterStore: cannot open for write");
    f.write(reinterpret_cast<const char *>(bytes.data()),
            static_cast<std::streamsize>(bytes.size()));
}

std::unique_ptr<BloomFilter> FileBloomFilterStore::load(const std::string &name)
{
    auto path = pathFor(name);
    if (!fs::exists(path))
        return nullptr;
    std::ifstream f(path, std::ios::binary | std::ios::ate);
    if (!f)
        return nullptr;
    auto size = f.tellg();
    f.seekg(0);
    std::vector<uint8_t> data(static_cast<size_t>(size));
    f.read(reinterpret_cast<char *>(data.data()), size);
    return serializer_->fromBytes(data.data(), data.size());
}

bool FileBloomFilterStore::exists(const std::string &name) const
{
    return fs::exists(pathFor(name));
}

void FileBloomFilterStore::remove(const std::string &name)
{
    auto path = pathFor(name);
    if (fs::exists(path))
        fs::remove(path);
}
