#pragma once

#include "bloom/command/ICommand.hpp"
#include "bloom/dispatch/BloomRequest.hpp"
#include <memory>

/**
 * Dispatches BloomRequest to the appropriate ICommand.
 * When gRPC is added, convert protobuf messages to BloomRequest,
 * then call dispatch() to obtain the command.
 */
class BloomRequestDispatcher {
public:
    /// Maps request to command. Returns nullptr if request is invalid.
    std::unique_ptr<ICommand> dispatch(const BloomRequest& request) const;
};
