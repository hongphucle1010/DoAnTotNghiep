#pragma once

#include <string>

/**
 * Represents an incoming bloom filter request.
 * Designed to be populated from gRPC/protobuf messages later.
 * The dispatcher maps this to the appropriate ICommand.
 */
struct BloomRequest {
    enum class Op {
        Add,
        Remove,
        MightContain,
        PointQuery,
        RangeQuery
    };

    Op op{Op::Add};

    // Add, Remove, MightContain
    std::string item;

    // PointQuery
    std::string key;

    // RangeQuery
    std::string from;
    std::string to;
};
