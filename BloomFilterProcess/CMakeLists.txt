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

add_library(bloom-lib STATIC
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

target_include_directories(bloom-lib PUBLIC ${CMAKE_SOURCE_DIR}/include)
target_link_libraries(bloom-lib PRIVATE httplib::httplib)

add_executable(bloom-ipc src/main.cpp)
target_link_libraries(bloom-ipc PRIVATE bloom-lib httplib::httplib)

# --- Tests ---
enable_testing()

FetchContent_Declare(
    googletest
    GIT_REPOSITORY https://github.com/google/googletest.git
    GIT_TAG v1.14.0
)

set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
FetchContent_MakeAvailable(googletest)

add_executable(bloom-tests
    src/bloom/filter/test_StandardBloomFilter.cpp
    src/bloom/filter/test_BloomBuilder.cpp
    src/bloom/bitarray/test_HeapBitArray.cpp
    src/bloom/hasher/test_Murmur3Hasher.cpp
    src/bloom/serialize/test_JsonHeaderBinaryPayloadSerializer.cpp
    src/bloom/index/test_RangeLHIndex.cpp
    src/bloom/test_BloomIPCServer.cpp
)

target_include_directories(bloom-tests
    PRIVATE
        ${CMAKE_SOURCE_DIR}/include
)

target_link_libraries(bloom-tests
    PRIVATE
        GTest::gtest_main
        bloom-lib
)

include(GoogleTest)
gtest_discover_tests(bloom-tests)
