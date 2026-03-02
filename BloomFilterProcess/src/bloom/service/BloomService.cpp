#include "bloom/service/BloomService.hpp"
#include "bloom/coordinator/BloomIndexCoordinator.hpp"
#include "bloom/repository/PersistentBloomFilterRepository.hpp"
#include "bloom/store/FileBloomFilterStore.hpp"
#include "bloom/serialize/JsonHeaderBinaryPayloadSerializer.hpp"
#include "bloom/filter/BloomBuilder.hpp"
#include "bloom/filter/BloomConfig.hpp"
#include "bloom/index/RangeLHIndex.hpp"

#include <filesystem>

BloomService::BloomService()
{
    auto serializer = std::make_shared<JsonHeaderBinaryPayloadSerializer>();
    std::string basePath = std::filesystem::temp_directory_path().string() + "/bloom-filters";
    auto store = std::make_shared<FileBloomFilterStore>(basePath, serializer);

    BloomConfig config;
    config.m = 4096;
    config.k = 7;
    config.seed = 0x12345678;

    auto bf = BloomBuilder()
                  .withConfig(config)
                  .buildStandard();

    auto bfRepo = std::make_unique<PersistentBloomFilterRepository>(
        "default", std::move(bf), store);
    auto rangeIndex = std::make_unique<RangeLHIndex>();

    coordinator_ = std::make_unique<BloomIndexCoordinator>(
        std::move(bfRepo), std::move(rangeIndex));
}

BloomService::BloomService(std::unique_ptr<BloomIndexCoordinator> coordinator)
    : coordinator_(std::move(coordinator))
{
    if (!coordinator_)
        throw std::invalid_argument("BloomService: null coordinator");
}

BloomService::~BloomService() = default;

void BloomService::add(const std::string &item)
{
    coordinator_->add(item);
}

void BloomService::remove(const std::string &item)
{
    coordinator_->remove(item);
}

bool BloomService::mightContain(const std::string &item)
{
    return coordinator_->mightContain(item);
}

std::vector<Pointer> BloomService::pointQuery(const std::string &key)
{
    return coordinator_->pointQuery(key);
}

std::vector<Pointer> BloomService::rangeQuery(const std::string &from,
                                              const std::string &to)
{
    return coordinator_->rangeQuery(from, to);
}
