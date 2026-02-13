cmake_minimum_required(VERSION 3.16)
project(BloomFilterProcess)

set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

include(FetchContent)

FetchContent_Declare(
    cpp-httplib
    GIT_REPOSITORY https://github.com/yhirose/cpp-httplib.git
    GIT_TAG v0.18.3
)

FetchContent_MakeAvailable(cpp-httplib)

add_executable(bloom-ipc
    src/main.cpp
    src/bloom/BloomIPCServer.cpp
    src/bloom/controller/BloomController.cpp
    src/bloom/service/BloomService.cpp
    src/bloom/bitarray/HeapBitArray.cpp
    src/bloom/bitarray/OffHeapBitArray.cpp
    src/bloom/hasher/Murmur3Hasher.cpp
    src/bloom/hasher/SipHasher.cpp
    src/bloom/index/DoubleHashingStrategy.cpp
    src/bloom/index/RangeLHIndex.cpp
    src/bloom/filter/StandardBloomFilter.cpp
    src/bloom/filter/BlockedBloomFilter.cpp
    src/bloom/filter/CountingBloomFilter.cpp
    src/bloom/filter/BloomBuilder.cpp
    src/bloom/serialize/JsonHeaderBinaryPayloadSerializer.cpp
    src/bloom/store/FileBloomFilterStore.cpp
    src/bloom/store/RedisBloomFilterStore.cpp
    src/bloom/repository/PersistentBloomFilterRepository.cpp
    src/bloom/coordinator/BloomIndexCoordinator.cpp
)

target_include_directories(bloom-ipc
    PRIVATE
        ${CMAKE_SOURCE_DIR}/include
)

target_link_libraries(bloom-ipc
    PRIVATE
        httplib::httplib
)
